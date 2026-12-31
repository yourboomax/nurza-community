//! Commands with a time limit. On macOS the default is a Seatbelt sandbox:
//! commands run in a disposable copy without internet, Git writes or access to
//! other folders of the user. Only approved commands touch the real project.
use super::guard::{plain, shorten};
use crate::t;
use regex::Regex;
use std::{
    io::Read,
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        LazyLock,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

static PRIVATE_ENV: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)KEY|TOKEN|SECRET|PASS|CREDENTIAL|AUTH|COOKIE|DATABASE_URL|_DSN")
        .expect("env names")
});
// Everything else in the home folder is unreadable to sandboxed commands.
const TOOLS: [&str; 27] = [
    ".cargo",
    ".rustup",
    ".nvm",
    ".volta",
    ".fnm",
    ".bun",
    ".deno",
    ".pyenv",
    ".rbenv",
    ".asdf",
    ".sdkman",
    ".gem",
    ".local/bin",
    ".local/lib",
    ".local/share/uv",
    ".local/share/mise",
    ".local/share/pnpm",
    ".m2/repository",
    ".gradle/caches",
    ".npm/_cacache",
    "go",
    "Library/Caches",
    "Library/pnpm",
    "Library/Python",
    ".gitconfig",
    ".config/git",
    ".composer/vendor",
];
// Local sites and database files outside the home folder.
const SITES: [&str; 6] = [
    "/Applications/XAMPP/xamppfiles/htdocs",
    "/Applications/XAMPP/xamppfiles/var",
    "/Library/WebServer",
    "/opt/homebrew/var",
    "/usr/local/var",
    "/Volumes",
];
const PROGRAMS: [&str; 12] = [
    "node", "npm", "python3", "cargo", "php", "composer", "go", "ruby", "java", "bun", "deno", "uv",
];
// Local databases are real data. Tests that need one must ask first.
const DATABASES: [u16; 11] = [
    1433, 1521, 2375, 3306, 3307, 5432, 5433, 6379, 9200, 11211, 27017,
];

pub struct Shell {
    root: PathBuf,
    temporary: PathBuf,
    profile: Option<String>,
    ready: bool,
    pub(super) desktop_path: Option<std::ffi::OsString>,
}
static COUNT: AtomicUsize = AtomicUsize::new(0);
pub struct Output {
    pub code: Option<i32>,
    pub text: String,
    pub seconds: f32,
    pub ended: Option<&'static str>,
}
fn quote(path: &Path) -> Option<String> {
    let s = path.to_str()?;
    (!s.contains(['"', '\\']) && !s.chars().any(char::is_control)).then(|| format!("\"{s}\""))
}
/// Tools installed in unusual places, found through PATH.
fn installed(home: &Path) -> Vec<PathBuf> {
    let path = std::env::var_os("PATH").unwrap_or_default();
    let mut found = Vec::new();
    for dir in std::env::split_paths(&path) {
        for name in PROGRAMS {
            let Ok(real) = dir.join(name).canonicalize() else {
                continue;
            };
            // ~/tools/node/bin/node needs ~/tools/node, never ~ or ~/tools itself.
            if let Some(base) = real
                .parent()
                .filter(|p| p.ends_with("bin"))
                .and_then(Path::parent)
                && base
                    .strip_prefix(home)
                    .is_ok_and(|r| r.components().count() >= 2)
            {
                found.push(base.to_owned());
            }
        }
    }
    found.sort();
    found.dedup();
    found
}
fn profile(root: &Path, home: &Path, temporary: &Path) -> Option<String> {
    let (project, temp) = (quote(root)?, quote(temporary)?);
    let place = |p: &Path| quote(p).map(|p| format!("(subpath {p}) "));
    let mut hidden = place(home)?;
    // Neighbouring projects are private too.
    if let Some(parent) = root.parent().filter(|p| p.components().count() > 2) {
        hidden.push_str(&place(parent)?);
    }
    for site in SITES {
        hidden.push_str(&place(Path::new(site))?);
    }
    let tools = TOOLS
        .iter()
        .map(|d| home.join(d))
        .chain(installed(home))
        .map(|p| place(&p))
        .collect::<Option<String>>()?;
    let keys = quote(&home.join(".cargo/credentials.toml"))?;
    let databases: String = DATABASES
        .iter()
        .map(|p| format!("(remote ip \"localhost:{p}\") "))
        .collect();
    Some(format!(
        r##"(version 1)
(allow default)
(deny network*)
(allow network-bind (local ip "localhost:*"))
(allow network-inbound (local ip "localhost:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny network-outbound {databases})
(deny file-write*)
(allow file-write* (subpath {temp}) (literal "/dev/null") (literal "/dev/zero") (literal "/dev/dtracehelper") (regex #"^/dev/fd/"))
(deny file-write* (regex #"/[.]git(/|$)"))
(deny file-read-data {hidden})
(allow file-read-data {tools} (subpath {project}) (subpath {temp}))
(deny file-read-data (literal {keys}))
(deny file-read-data file-write* (regex #"/[.]env([.][^/]*)?$"))
(allow file-read-data (regex #"/[.]env[.](example|sample|dist|template)$"))
(deny job-creation)
(deny appleevent-send)
(deny mach-lookup (global-name "com.apple.SecurityServer") (global-name "com.apple.securityd.xpc") (global-name "com.apple.pasteboard.1"))
(deny process-exec (literal "/bin/launchctl") (literal "/usr/bin/open") (literal "/usr/bin/osascript") (literal "/usr/bin/security") (literal "/usr/bin/crontab") (literal "/usr/bin/at"))
"##
    ))
}
impl Shell {
    pub fn new(root: &Path, home: &Path) -> Result<Self, String> {
        let base = std::env::temp_dir().join(format!(
            "nurza-agent-{}-{}",
            std::process::id(),
            COUNT.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(base.join("tmp")).map_err(|_| {
            t!(
                "Folder sementara tidak tersedia.",
                "The temporary folder is not available."
            )
        })?;
        let temporary = base.canonicalize().map_err(|_| {
            t!(
                "Folder sementara tidak tersedia.",
                "The temporary folder is not available."
            )
        })?;
        let home = home.canonicalize().unwrap_or_else(|_| home.to_owned());
        // Probe the exact profile. A sandbox that cannot start must not count.
        let profile = cfg!(target_os = "macos")
            .then(|| profile(root, &home, &temporary))
            .flatten()
            .filter(|p| {
                Command::new("/usr/bin/sandbox-exec")
                    .args(["-p", p, "/usr/bin/true"])
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status()
                    .is_ok_and(|s| s.success())
            });
        Ok(Self {
            root: root.to_owned(),
            temporary,
            profile,
            ready: false,
            desktop_path: None,
        })
    }
    /// Add paths commonly absent when launching a bundle from Finder.
    /// This does not affect terminal shells or mutate the process environment.
    #[cfg(target_os = "macos")]
    pub fn use_finder_tools(&mut self) {
        // Finder apps inherit a minimal PATH. Keep existing paths ahead of
        // the standard Homebrew directories without sourcing a shell profile.
        {
            let path =
                std::env::var_os("PATH").unwrap_or_else(|| "/usr/bin:/bin:/usr/sbin:/sbin".into());
            let mut dirs: Vec<_> = std::env::split_paths(&path)
                .filter(|dir| !dir.as_os_str().is_empty())
                .collect();
            for dir in ["/opt/homebrew/bin", "/usr/local/bin"] {
                let dir = PathBuf::from(dir);
                if dir.is_dir() && !dirs.contains(&dir) {
                    dirs.push(dir);
                }
            }
            if let Ok(path) = std::env::join_paths(dirs) {
                self.desktop_path = Some(path);
            }
        }
    }
    /// The disposable copy. Clones share disk blocks on APFS, so this is cheap.
    pub fn copy(&mut self) -> Result<PathBuf, String> {
        let name = self.root.file_name().ok_or(t!(
            "Folder proyek tidak valid.",
            "The project folder is not valid."
        ))?;
        let place = self.temporary.join("work");
        let copy = place.join(name);
        if !self.ready {
            self.discard();
            std::fs::create_dir_all(&place).map_err(|_| {
                t!(
                    "Salinan uji tidak dapat dibuat.",
                    "The test copy cannot be created."
                )
            })?;
            // Unreadable or special files may be skipped. Source files are
            // compared with the project afterwards.
            let _ = Command::new("/bin/cp")
                .args(["-cRp"])
                .arg(&self.root)
                .arg(&place)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
            if !copy.is_dir() {
                return Err(t!(
                    "Salinan uji tidak dapat dibuat.",
                    "The test copy cannot be created."
                )
                .into());
            }
            self.ready = true;
        }
        Ok(copy)
    }
    /// Start from the project again, for example after installing packages.
    pub fn discard(&mut self) {
        self.ready = false;
        let _ = std::fs::remove_dir_all(self.temporary.join("work"));
    }
    pub fn sandboxed(&self) -> bool {
        self.profile.is_some()
    }
    pub fn run(
        &self,
        folder: &Path,
        command: &str,
        elevated: bool,
        limit: Duration,
        stop: &AtomicBool,
    ) -> Result<Output, String> {
        let mut cmd = match (&self.profile, elevated) {
            (Some(profile), false) => {
                let mut c = Command::new("/usr/bin/sandbox-exec");
                c.args(["-p", profile, "/bin/sh", "-c", command]);
                c.env("TMPDIR", self.temporary.join("tmp"))
                    .env("npm_config_cache", self.temporary.join("npm"))
                    .env("GOCACHE", self.temporary.join("go"));
                c
            }
            _ if cfg!(windows) => windows_shell(command),
            _ => {
                let mut c = Command::new("/bin/sh");
                c.args(["-c", command]);
                c
            }
        };
        for (name, _) in std::env::vars_os() {
            if PRIVATE_ENV.is_match(&name.to_string_lossy()) {
                cmd.env_remove(name);
            }
        }
        if let Some(path) = &self.desktop_path {
            cmd.env("PATH", path);
        }
        cmd.current_dir(simple(folder))
            .env("NO_COLOR", "1")
            .env("CI", "1")
            .env("PYTHONDONTWRITEBYTECODE", "1")
            .env("GIT_TERMINAL_PROMPT", "0")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(unix)]
        {
            use std::os::unix::process::CommandExt;
            cmd.process_group(0);
        }
        let start = Instant::now();
        let mut child = cmd.spawn().map_err(|_| {
            t!(
                "Perintah tidak dapat dimulai.",
                "The command cannot be started."
            )
        })?;
        let readers = [
            child
                .stdout
                .take()
                .map(|r| thread::spawn(move || collect(r))),
            child
                .stderr
                .take()
                .map(|r| thread::spawn(move || collect(r))),
        ];
        let mut ended = None;
        let code = loop {
            match child.try_wait() {
                Ok(Some(status)) => break status.code(),
                Ok(None) => {}
                Err(_) => break None,
            }
            if stop.load(Ordering::SeqCst) {
                ended = Some(t!("Dihentikan pengguna.", "Stopped by the user."));
            } else if start.elapsed() > limit {
                ended = Some(t!("Batas waktu habis.", "Timed out."));
            }
            if ended.is_some() {
                kill(&mut child);
                let _ = child.wait();
                break None;
            }
            thread::sleep(Duration::from_millis(25));
        };
        // A leftover background process would keep the pipes open.
        kill(&mut child);
        let mut text = String::new();
        // A program that outlives the command may hold the output open. Do not
        // wait for it forever.
        let patience = Instant::now() + Duration::from_secs(5);
        while readers.iter().flatten().any(|r| !r.is_finished()) && Instant::now() < patience {
            thread::sleep(Duration::from_millis(10));
        }
        let complete = readers.into_iter().flatten().filter(|r| r.is_finished());
        for part in complete.filter_map(|r| r.join().ok()) {
            if !text.is_empty() && !part.is_empty() && !text.ends_with('\n') {
                text.push('\n');
            }
            text.push_str(&part);
        }
        // Show project paths, not the location of the temporary copy.
        let text = text.replace(&*folder.to_string_lossy(), ".");
        Ok(Output {
            code,
            text: shorten(plain(&text).trim_end(), 24_000),
            seconds: start.elapsed().as_secs_f32(),
            ended,
        })
    }
}
impl Drop for Shell {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.temporary);
    }
}
#[cfg(windows)]
fn windows_shell(command: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let mut c = Command::new("cmd");
    // cmd has its own quoting rules. Pass the approved text unchanged.
    c.args(["/D", "/S", "/C"]).raw_arg(format!("\"{command}\""));
    c
}
#[cfg(not(windows))]
fn windows_shell(_: &str) -> Command {
    unreachable!("only used on Windows")
}
/// cmd cannot start in the long form (\\\\?\\C:\\…) of a Windows path.
pub(super) fn simple(path: &Path) -> PathBuf {
    match path.to_str().and_then(|p| p.strip_prefix(r"\\?\")) {
        Some(short) if short.as_bytes().get(1) == Some(&b':') => short.into(),
        _ => path.to_owned(),
    }
}
fn kill(child: &mut Child) {
    // Also end programs that the command started.
    #[cfg(windows)]
    let _ = Command::new("taskkill")
        .args(["/T", "/F", "/PID", &child.id().to_string()])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
    #[cfg(unix)]
    let _ = Command::new("/bin/kill")
        .args(["-KILL", "--", &format!("-{}", child.id())])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
    let _ = child.kill();
}
/// Drain everything so the command cannot block, but keep a bounded amount.
fn collect(mut source: impl Read) -> String {
    let (mut head, mut tail) = (Vec::new(), Vec::new());
    let mut buffer = [0; 16_384];
    while let Ok(n) = source.read(&mut buffer) {
        if n == 0 {
            break;
        }
        if head.len() < 200_000 {
            head.extend_from_slice(&buffer[..n]);
        } else {
            tail.extend_from_slice(&buffer[..n]);
            if tail.len() > 400_000 {
                tail.drain(..200_000);
            }
        }
    }
    let mut out = String::from_utf8_lossy(&head).into_owned();
    out.push_str(&String::from_utf8_lossy(&tail));
    out
}
