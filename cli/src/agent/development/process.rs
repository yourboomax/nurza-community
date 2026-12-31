//! Every supervised server owns a process group (Windows job). The agent
//! never kills an unknown process by port and never waits for a dev server
//! to finish before accepting another task.
use super::plan::{Kind, Service};
use crate::{
    agent::{
        STOPPED,
        guard::{plain, redact_talk, shorten},
        shell::simple,
    },
    t,
};
use std::{
    collections::VecDeque,
    fs,
    io::{self, Read},
    net::{Ipv4Addr, SocketAddr, TcpStream, UdpSocket},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        Arc, Mutex, Weak,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

const LIMIT: usize = 16 * 1024;
const STARTUP: Duration = Duration::from_secs(20);

#[derive(Default, Clone)]
pub(super) struct Log(Arc<Mutex<VecDeque<u8>>>);

impl Log {
    // Drain pipes for the whole session. Only an explicit local command
    // displays the bounded tail. Never include it in a tool result.
    fn drain(&self, mut pipe: impl Read + Send + 'static) -> io::Result<()> {
        let log = self.clone();
        thread::Builder::new()
            .name("preview-output".into())
            .spawn(move || {
                let mut buf = [0; 4096];
                while let Ok(n) = pipe.read(&mut buf) {
                    if n == 0 {
                        break;
                    }
                    let mut tail = log.0.lock().unwrap();
                    let excess = (tail.len() + n).saturating_sub(LIMIT);
                    tail.drain(..excess);
                    tail.extend(&buf[..n]);
                }
            })?;
        Ok(())
    }

    pub fn display(&self) -> String {
        let bytes: Vec<u8> = self.0.lock().unwrap().iter().copied().collect();
        let clean = plain(&String::from_utf8_lossy(&bytes));
        if clean.trim().is_empty() {
            return t!("Belum ada log pratinjau.", "No preview logs yet.").into();
        }
        let title = t!("Log pratinjau lokal", "Local preview logs");
        format!("{title}\n{}", shorten(&redact_talk(clean.trim()), 4_000))
    }
}

struct Process {
    child: Child,
    addr: SocketAddr,
    #[cfg(windows)]
    job: Option<std::os::windows::io::OwnedHandle>,
    hot: Option<PathBuf>,
}

#[cfg(windows)]
fn job(child: &Child) -> io::Result<std::os::windows::io::OwnedHandle> {
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
    use windows_sys::Win32::System::JobObjects::*;
    let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
    info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
    // SAFETY: create a non-inheritable, unnamed job. The returned handle has
    // exactly one owner. Both the child and the limit buffer remain valid
    // until the system calls have returned.
    unsafe {
        let raw = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if raw.is_null() {
            return Err(io::Error::last_os_error());
        }
        let handle = OwnedHandle::from_raw_handle(raw);
        if SetInformationJobObject(
            raw,
            JobObjectExtendedLimitInformation,
            std::ptr::from_ref(&info).cast(),
            std::mem::size_of_val(&info) as u32,
        ) == 0
            || AssignProcessToJobObject(raw, child.as_raw_handle()) == 0
        {
            return Err(io::Error::last_os_error());
        }
        Ok(handle)
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        #[cfg(unix)]
        {
            use rustix::process::{Pid, Signal, kill_process_group, test_kill_process_group};
            let group = Pid::from_child(&self.child);
            let _ = kill_process_group(group, Signal::TERM);
            let until = Instant::now() + Duration::from_millis(600);
            while Instant::now() < until {
                let _ = self.child.try_wait();
                if test_kill_process_group(group).is_err() {
                    break;
                }
                thread::sleep(Duration::from_millis(20));
            }
            if test_kill_process_group(group).is_ok() {
                let _ = kill_process_group(group, Signal::KILL);
            }
        }
        #[cfg(windows)]
        drop(self.job.take());
        let _ = self.child.kill();
        let _ = self.child.wait();
        // laravel-vite-plugin normally removes its own marker on SIGTERM.
        // A forced shutdown may leave one behind. Do not touch other URLs.
        if let Some(hot) = &self.hot
            && hot
                .symlink_metadata()
                .is_ok_and(|m| m.is_file() && m.len() < 128)
            && fs::read_to_string(hot)
                .is_ok_and(|s| s.trim_end_matches('/') == format!("http://{}", self.addr))
        {
            let _ = fs::remove_file(hot);
        }
    }
}

impl Process {
    fn launch(
        root: &Path,
        service: Service,
        log: &Log,
        path: Option<&std::ffi::OsStr>,
        hot: Option<PathBuf>,
    ) -> io::Result<(Self, UdpSocket)> {
        let mut cmd = if service.program.contains('/') {
            Command::new(root.join(service.program))
        } else {
            Command::new(service.program)
        };
        // Do not hand project code the CLI's environment, credentials, or
        // arbitrary NODE_OPTIONS. Frameworks may still read their own .env.
        cmd.env_clear();
        for name in [
            "PATH",
            "HOME",
            "USER",
            "LANG",
            "LC_ALL",
            "TMP",
            "TEMP",
            "TMPDIR",
            "SYSTEMROOT",
            "USERPROFILE",
            "LOCALAPPDATA",
            "APPDATA",
            "COMSPEC",
            "PATHEXT",
            "WINDIR",
        ] {
            if let Some(value) = std::env::var_os(name) {
                cmd.env(name, value);
            }
        }
        if let Some(path) = path {
            cmd.env("PATH", path);
        }
        if service.kind == Kind::React {
            cmd.env("CI", "1")
                .env("HOST", "127.0.0.1")
                .env("PORT", service.port.to_string());
        }
        cmd.current_dir(simple(root))
            .args(&service.args)
            .env("NO_COLOR", "1")
            .env("BROWSER", "none")
            .env("NEXT_TELEMETRY_DISABLED", "1")
            .env("ASTRO_TELEMETRY_DISABLED", "1")
            .env("NG_CLI_ANALYTICS", "false")
            .env("PYTHONDONTWRITEBYTECODE", "1")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(unix)]
        {
            use std::os::unix::process::CommandExt;
            cmd.process_group(0);
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(windows_sys::Win32::System::Threading::CREATE_NO_WINDOW);
        }
        let addr = SocketAddr::from((Ipv4Addr::LOCALHOST, service.port));
        drop(service.reservation);
        let mut process = Self {
            child: cmd.spawn()?,
            addr,
            hot,
            #[cfg(windows)]
            job: None,
        };
        #[cfg(windows)]
        {
            process.job = Some(job(&process.child)?);
        }
        if let Some(pipe) = process.child.stdout.take() {
            log.drain(pipe)?;
        }
        if let Some(pipe) = process.child.stderr.take() {
            log.drain(pipe)?;
        }
        Ok((process, service.claim))
    }

    fn listening(&self) -> bool {
        TcpStream::connect_timeout(&self.addr, Duration::from_millis(80)).is_ok()
    }
}

type Group = Mutex<Vec<Process>>;
// Exit via the signal handler skips Rust destructors. Keep weak handles so
// even a forced CLI exit can release children without retaining a session.
static ACTIVE: Mutex<Vec<Weak<Group>>> = Mutex::new(Vec::new());

pub fn stop_previews_on_exit() {
    let groups = std::mem::take(&mut *ACTIVE.lock().unwrap());
    for group in groups.into_iter().filter_map(|g| g.upgrade()) {
        group.lock().unwrap().clear();
    }
}

pub(super) struct Session {
    group: Arc<Group>,
    pub url: String,
    pub label: String,
}

impl Drop for Session {
    fn drop(&mut self) {
        self.group.lock().unwrap().clear();
    }
}

impl Session {
    pub fn live(&self) -> bool {
        Self::check(&self.group)
    }
    fn check(handle: &Group) -> bool {
        let mut group = handle.lock().unwrap();
        if !group.is_empty()
            && group
                .iter_mut()
                .all(|p| matches!(p.child.try_wait(), Ok(None)))
        {
            return true;
        }
        group.clear();
        false
    }

    pub fn start(
        root: &Path,
        services: Vec<Service>,
        log: &Log,
        path: Option<&std::ffi::OsStr>,
        stop: &AtomicBool,
    ) -> Result<Self, String> {
        let session = Self {
            group: Arc::default(),
            url: format!("http://127.0.0.1:{}/", services[0].port),
            label: services
                .iter()
                .map(|s| s.label)
                .collect::<Vec<_>>()
                .join(" · "),
        };
        {
            let mut active = ACTIVE.lock().unwrap();
            active.retain(|g| g.strong_count() > 0);
            active.push(Arc::downgrade(&session.group));
        }
        let laravel = services[0].kind == Kind::Laravel;
        let mut claims = Vec::with_capacity(services.len());
        for service in services {
            if stop.load(Ordering::SeqCst) {
                return Err(STOPPED.into());
            }
            let program = service.program;
            let hot = (laravel && service.kind == Kind::Vite).then(|| root.join("public/hot"));
            if hot.as_ref().is_some_and(|p| p.symlink_metadata().is_ok()) {
                return Err(t!("public/hot sudah ada.", "public/hot already exists.").into());
            }
            let mut group = session.group.lock().unwrap();
            let (process, claim) =
                Process::launch(root, service, log, path, hot).map_err(|_| {
                    t!(
                        format!("Tidak dapat menjalankan {program}. Periksa instalasi dan PATH."),
                        format!("Could not launch {program}. Check the installation and PATH.")
                    )
                })?;
            group.push(process);
            claims.push(claim);
        }
        let start = Instant::now();
        let mut listening = None;
        loop {
            if stop.load(Ordering::SeqCst) {
                return Err(STOPPED.into());
            }
            if !session.live() {
                return Err(t!(
                    "Server berhenti saat dimulai. Periksa /preview logs.",
                    "Server exited during startup. Check /preview logs."
                )
                .into());
            }
            if session.group.lock().unwrap().iter().all(Process::listening) {
                if listening.get_or_insert_with(Instant::now).elapsed()
                    >= Duration::from_millis(150)
                {
                    // Reap an unexpected exit even while the terminal is idle.
                    // Losing either half of a Laravel preview stops the pair.
                    let handle = Arc::downgrade(&session.group);
                    thread::Builder::new()
                        .name("preview-watch".into())
                        .spawn(move || {
                            loop {
                                thread::sleep(Duration::from_millis(500));
                                let Some(group) = handle.upgrade() else { break };
                                if !Self::check(&group) {
                                    break;
                                }
                            }
                        })
                        .map_err(|_| {
                            t!(
                                "Gagal memantau pratinjau.",
                                "Could not monitor the preview."
                            )
                        })?;
                    return Ok(session);
                }
            } else {
                listening = None;
            }
            if start.elapsed() >= STARTUP {
                return Err(t!(
                    "Server belum siap setelah 20 detik. Pratinjau dihentikan. Periksa /preview logs.",
                    "Server not ready after 20 seconds. Preview stopped. Check /preview logs."
                ).into());
            }
            thread::sleep(Duration::from_millis(70));
        }
    }
}
