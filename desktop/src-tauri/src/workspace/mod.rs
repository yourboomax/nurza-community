//! All local project access is owned by a dedicated worker, not by the remote
//! chat. Its input protocol deliberately has no path, shell or URL arguments.
mod account;
mod control;
#[cfg(any(test, debug_assertions))]
mod fixture;
mod screen;
#[cfg(test)]
mod tests;

use account::{Device, Engine};
use control::{Control, Link};
use nurza_cli::{
    LOGIN,
    agent::{
        Agent, Brain, Effort, Mode, PreviewAction, STOPPED, mcp::Catalog, project::Project,
        shell::Shell,
    },
};
use screen::Display;
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    path::PathBuf,
    sync::{Mutex, mpsc::channel},
    thread,
};
use tauri::{AppHandle, Manager, WebviewWindow, ipc::Channel};

type Result<T> = std::result::Result<T, String>;
#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub(super) enum Action {
    Pick,
    CloseFolder,
    StartPreview {
        mode: String,
    },
    StopPreview,
    PreviewLogs,
    OpenPreview,
    Connect,
    OpenLogin,
    Disconnect,
    Refresh,
    Preview {
        index: usize,
    },
    Task {
        text: String,
        mode: String,
        effort: String,
        mcp: bool,
    },
    New,
    Undo,
    Usage,
    Stop,
    AllowTaskEdits {
        id: u64,
    },
    Answer {
        id: u64,
        allow: bool,
    },
    Chat,
    Guide,
}
#[derive(Default)]
pub struct Hub(Mutex<Option<Link>>);

impl Hub {
    pub fn close(&self) {
        self.0.lock().unwrap().take();
        nurza_cli::agent::stop_previews_on_exit();
    }
}
fn check(window: &WebviewWindow) -> Result<()> {
    if window.label() != "workspace"
        || !window.url().is_ok_and(|url| crate::policy::workspace(&url))
    {
        return Err("Hanya tersedia di ruang kode lokal.".into());
    }
    Ok(())
}
#[tauri::command]
pub fn subscribe(
    window: WebviewWindow,
    hub: tauri::State<'_, Hub>,
    events: Channel<Value>,
) -> Result<()> {
    check(&window)?;
    let mut slot = hub.0.lock().unwrap();
    if slot.is_some() {
        return Err("Ruang kode sudah terhubung.".into());
    }
    let control = Control::new(move |event| events.send(event).is_ok());
    let (jobs, rx) = channel();
    let home = std::env::home_dir()
        .filter(|p| p.is_dir())
        .ok_or("Folder pengguna tidak ditemukan.")?;
    #[cfg(debug_assertions)]
    let testing = crate::smoke::workspace();
    let worker = control.clone();
    thread::Builder::new()
        .name("nurza-workspace".into())
        .spawn(move || {
            let mut session = Session::new(&worker, home);
            #[cfg(debug_assertions)]
            if testing {
                session.demo = Some(fixture::Demo::smoke());
                worker.bind_usage(|| Ok("Data uji lokal".into()));
            }
            session.snapshot();
            for action in rx {
                if worker.closed() {
                    break;
                }
                session.handle(action);
            }
        })
        .map_err(|_| "Ruang kode gagal dimulai.")?;
    *slot = Some(Link { control, jobs });
    Ok(())
}
#[tauri::command]
pub async fn workspace(
    window: WebviewWindow,
    hub: tauri::State<'_, Hub>,
    action: Action,
) -> Result<()> {
    check(&window)?;
    let slot = hub.0.lock().unwrap();
    let link = slot.as_ref().ok_or("Ruang kode belum siap.")?;
    match action {
        Action::Chat => {
            drop(slot);
            crate::show_chat(window.app_handle())
                .map_err(|_| "Jendela chat tidak dapat dibuka.".into())
        }
        Action::Guide => open::that_detached("https://nurza.ai.id/docs/desktop")
            .map_err(|_| "Browser tidak dapat dibuka.".into()),
        Action::OpenLogin => open::that_detached(link.control.login_url()?)
            .map_err(|_| "Browser tidak dapat dibuka.".into()),
        other => link.send(other),
    }
}

pub fn focus(app: &AppHandle, pick: bool) {
    if let Some(window) = app.get_webview_window("workspace") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        if pick && check(&window).is_ok() {
            let _ = window.eval("window.dispatchEvent(new Event('nurza-pick'))");
        }
    }
}

struct Session<'a> {
    control: &'a Control,
    home: PathBuf,
    agent: Option<Agent<'a>>,
    device: Option<Device>,
    files: Vec<String>,
    #[cfg(any(test, debug_assertions))]
    demo: Option<fixture::Demo>,
}
impl<'a> Session<'a> {
    fn new(control: &'a Control, home: PathBuf) -> Self {
        nurza_cli::lang::set_here(nurza_cli::lang::Lang::Id);
        Self {
            control,
            home,
            agent: None,
            device: None,
            files: vec![],
            #[cfg(any(test, debug_assertions))]
            demo: None,
        }
    }
    fn connected(&self) -> bool {
        #[cfg(any(test, debug_assertions))]
        if self.demo.is_some() {
            return true;
        }
        self.device.is_some()
    }
    fn snapshot(&self) {
        let folder = self.agent.as_ref().map(|a| {
            json!({
                "name":a.project.root.file_name().unwrap_or_default().to_string_lossy(),
                "path":a.project.root.to_string_lossy(),
                "sandbox":a.shell.sandboxed(),
                "undo":a.project.last_changes(),
                "site":a.preview_url(),
                "framework":a.preview_framework(),
                "changed":a.project.changed(),
            })
        });
        self.control
            .emit(json!({"type":"state","connected":self.connected(),"folder":folder}));
    }
    fn index(&mut self) {
        self.files = self
            .agent
            .as_ref()
            .map(|a| a.project.files())
            .unwrap_or_default();
        self.control
            .emit(json!({"type":"files","files":self.files}));
    }
    fn handle(&mut self, action: Action) {
        let refresh = matches!(&action, Action::Task { .. } | Action::Undo);
        let result = self.act(action);
        if self.control.closed() {
            return;
        }
        if let Err(err) = &result {
            if err == LOGIN {
                self.control.detach();
                self.device = None;
                self.forget();
                self.control.emit(json!({"type":"error","message":"Sesi perangkat berakhir. Hubungkan kembali akun NURZA."}));
            } else if err != STOPPED {
                self.control.emit(json!({"type":"error","message":err}));
            }
        }
        if refresh {
            self.index();
        }
        let stopped = self.control.stopped();
        self.control.finish();
        self.snapshot();
        self.control
            .emit(json!({"type":"idle","ok":result.is_ok()&&!stopped,"stopped":stopped}));
    }
    fn folder(&self) -> Result<&Agent<'a>> {
        self.agent
            .as_ref()
            .ok_or_else(|| "Pilih folder proyek dahulu.".into())
    }
    fn forget(&mut self) {
        if let Some(agent) = &mut self.agent {
            agent.forget();
            let _ = agent.preview(true);
            agent.shell.discard();
            agent.mcp = Catalog::default();
        }
        self.control.emit(json!({"type":"clear"}));
    }
    fn pick(&mut self) -> Result<()> {
        #[cfg(any(test, debug_assertions))]
        if let Some(demo) = &self.demo {
            self.home = demo.home.clone();
            return self.choose(demo.root.clone());
        }
        if let Some(path) = rfd::FileDialog::new()
            .set_title("Pilih satu folder proyek")
            .pick_folder()
        {
            self.choose(path)?;
        }
        Ok(())
    }
    fn choose(&mut self, root: PathBuf) -> Result<()> {
        let project = Project::open(&root, &self.home)?;
        if !self
            .control
            .review(json!({"kind":"folder","path":project.root.to_string_lossy()}))?
        {
            return Ok(());
        }
        if self.control.stopped() {
            return Err(STOPPED.into());
        }
        // Never carry a previous conversation or privilege over to another root.
        let shell = Shell::new(&project.root, &self.home)?;
        #[cfg(target_os = "macos")]
        let shell = {
            let mut shell = shell;
            shell.use_finder_tools();
            shell
        };
        project.tidy();
        self.agent = Some(Agent::new(project, shell, Mode::Ask, &self.control.stop));
        self.control
            .emit(json!({"type":"clear","folderChanged":true}));
        self.index();
        Ok(())
    }
    fn act(&mut self, action: Action) -> Result<()> {
        if self.control.stopped() {
            return Err(STOPPED.into());
        }
        match action {
            Action::Pick => self.pick()?,
            Action::CloseFolder => {
                self.agent = None;
                self.control
                    .emit(json!({"type":"clear","folderChanged":true}));
                self.index();
            }
            Action::Connect => {
                if !self.connected() {
                    let device = Device::connect(self.control)?;
                    let source = device.clone();
                    self.control.bind_usage(move || source.usage());
                    self.device = Some(device);
                }
            }
            Action::Disconnect => {
                self.control.detach();
                self.device = None;
                self.forget();
            }
            Action::Refresh => {
                self.folder()?;
                self.index();
            }
            Action::Preview { index } => {
                let name = self
                    .files
                    .get(index)
                    .ok_or("Berkas tidak ada. Muat ulang daftar.")?;
                // Preview must not mark a file as already read by the agent.
                let mut preview = Project::open(&self.folder()?.project.root, &self.home)?;
                let body = preview.read(name, 1, 800)?;
                self.control
                    .emit(json!({"type":"preview","name":name,"text":body}));
            }
            Action::Task {
                text,
                mode,
                effort,
                mcp,
            } => self.task(text, &mode, &effort, mcp)?,
            Action::New => self.forget(),
            Action::StartPreview { mode } => {
                if !matches!(mode.as_str(), "ask" | "edit" | "auto") {
                    return Err("Pratinjau tidak tersedia di mode baca saja.".into());
                }
                let agent = self.agent.as_mut().ok_or("Pilih folder dahulu.")?;
                // The button authorizes a static snapshot only. Running
                // project code always requires a separate native review.
                agent.mode = Mode::Ask;
                let mut display = Display::new(self.control, Mode::Ask);
                agent.preview_action(PreviewAction::Start, &mut display)?;
            }
            Action::PreviewLogs => {
                let agent = self.agent.as_mut().ok_or("Pilih folder dahulu.")?;
                let text = agent.preview_action(
                    PreviewAction::Logs,
                    &mut Display::new(self.control, Mode::Ask),
                )?;
                self.control.emit(json!({"type":"previewLogs","text":text}));
            }
            Action::StopPreview => {
                self.agent
                    .as_mut()
                    .ok_or("Pilih folder dahulu.")?
                    .preview(true)?;
            }
            Action::OpenPreview => {
                let url = self
                    .folder()?
                    .preview_url()
                    .ok_or("Pratinjau belum aktif.")?;
                open::that_detached(url).map_err(|_| "Browser tidak dapat dibuka.")?;
            }
            Action::Undo => {
                let names = self.folder()?.project.last_changes();
                if names.is_empty() {
                    return Err("Belum ada perubahan yang bisa dibatalkan.".into());
                }
                if self.control.review(json!({"kind":"undo","names":names}))? {
                    let agent = self.agent.as_mut().ok_or("Pilih folder dahulu.")?;
                    if self.control.stopped() || agent.project.last_changes() != names {
                        return Err(
                            "Daftar perubahan berganti. Periksa ulang sebelum mengurungkan.".into(),
                        );
                    }
                    let (restored, skipped) = agent.project.undo()?;
                    agent.forget();
                    let _ = agent.preview(true);
                    agent.shell.discard();
                    self.control
                        .emit(json!({"type":"undone","restored":restored,"skipped":skipped}));
                }
            }
            _ => return Err("Tindakan tidak tersedia.".into()),
        }
        Ok(())
    }
    fn task(&mut self, text: String, mode: &str, level: &str, mcp: bool) -> Result<()> {
        let effort = Effort::parse(level).ok_or("Tingkat penalaran tidak dikenal.")?;
        let mode = match mode {
            "plan" => Mode::Plan,
            "ask" => Mode::Ask,
            "edit" => Mode::Edit,
            "auto" if self.folder()?.shell.sandboxed() => Mode::Auto,
            _ => return Err("Mode ini tidak tersedia.".into()),
        };
        let agent = self.agent.as_mut().ok_or("Pilih folder proyek dahulu.")?;
        #[cfg(any(test, debug_assertions))]
        if let Some(demo) = self.demo.as_ref() {
            return run(agent, demo, self.control, mode, &text, false);
        }
        let device = self.device.as_ref().ok_or(LOGIN)?;
        device.check()?;
        let brain = Engine {
            device,
            control: self.control,
            effort,
        };
        run(agent, &brain, self.control, mode, &text, mcp)
    }
}
fn run(
    agent: &mut Agent<'_>,
    brain: &dyn Brain,
    control: &Control,
    mode: Mode,
    text: &str,
    mcp: bool,
) -> Result<()> {
    agent.mode = mode;
    agent.mcp = if mcp && mode != Mode::Plan {
        Catalog::load(&agent.project.root)
    } else {
        Catalog::default()
    };
    let mut display = Display::new(control, mode);
    agent.task(text, brain, &mut display).map_err(str::to_owned)
}
