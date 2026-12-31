//! The full-screen view, opened by `nurza`. It talks to the agent through the
//! same messages as the VS Code panel, so every check stays in one place.
mod app;
mod input;
mod picker;
mod text;
pub use app::Opening;
use app::{Action, App};
use nurza_cli::{
    CONFIRM, Outcome,
    agent::{
        Mode,
        bridge::{Control, Message},
    },
};
use nurza_cli::{SCREEN as FAILED, t};
use ratatui::crossterm::{
    event::{self, DisableBracketedPaste, EnableBracketedPaste, Event, KeyEventKind},
    execute,
    terminal::SetTitle,
};
use serde_json::Value;
use std::{
    io::{self, BufRead, Write},
    path::{Path, PathBuf},
    sync::{
        Arc, OnceLock,
        atomic::{AtomicBool, Ordering},
        mpsc::{Receiver, Sender, channel},
    },
    thread,
    time::{Duration, Instant},
};

static ACTIVE: AtomicBool = AtomicBool::new(false);

pub fn active() -> bool {
    ACTIVE.load(Ordering::SeqCst)
}
pub fn supported() -> bool {
    std::env::var_os("TERM").is_none_or(|t| t != "dumb")
}
/// Give the terminal back. Safe to call twice.
pub fn leave() {
    if ACTIVE.swap(false, Ordering::SeqCst) {
        let _ = execute!(io::stdout(), DisableBracketedPaste, SetTitle(""));
        ratatui::restore();
    }
}
fn enter() -> Outcome<ratatui::DefaultTerminal> {
    let terminal = ratatui::try_init().map_err(|_| {
        // Jika inisialisasi terhenti setelah raw mode aktif, pulihkan terminal saat itu juga.
        let _ = ratatui::try_restore();
        FAILED
    })?;
    ACTIVE.store(true, Ordering::SeqCst);
    let _ = execute!(io::stdout(), EnableBracketedPaste);
    Ok(terminal)
}
/// Turns the lines of the agent into events.
pub struct Events {
    send: Sender<Value>,
    line: Vec<u8>,
}
impl Write for Events {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        for part in bytes.split_inclusive(|b| *b == b'\n') {
            self.line.extend_from_slice(part);
            if part.ends_with(b"\n") {
                let event = serde_json::from_slice(&self.line).unwrap_or_default();
                self.line.clear();
                self.send
                    .send(event)
                    .map_err(|_| io::ErrorKind::BrokenPipe)?;
            }
        }
        Ok(bytes.len())
    }
    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

/// Read-only account requests stay independent of the agent, even while it
/// is running a command or waiting for permission. Each session has one
/// loader bound to the same device grant and at most one request in flight.
type UsageLoader = Box<dyn Fn() -> Outcome<String> + Send + Sync>;
#[derive(Clone)]
pub struct UsageSource {
    load: Arc<OnceLock<UsageLoader>>,
    events: Sender<Value>,
}
impl UsageSource {
    pub fn bind(&self, load: impl Fn() -> Outcome<String> + Send + Sync + 'static) {
        let _ = self.load.set(Box::new(load));
    }
    fn request(&self) {
        let worker = self.clone();
        if thread::Builder::new().name("usage".into()).spawn(move || {
            let result = worker.load.get().ok_or(nurza_cli::LOGIN).and_then(|load| load());
            let event = match result {
                Ok(text) => serde_json::json!({"type":"usage", "text":text}),
                Err(error) => serde_json::json!({"type":"usage", "failed":true, "text":nurza_cli::lang::tr(error)}),
            };
            let _ = worker.events.send(event);
        }).is_err() {
            let _ = self.events.send(serde_json::json!({"type":"usage", "failed":true, "text":t!("Pemakaian tidak dapat dimuat.", "Could not load usage.")}));
        }
    }
}

pub fn run(
    control: Control,
    mode: Mode,
    task: String,
    opening: Option<Opening>,
    folder: &Path,
    project: bool,
    work: impl FnOnce(Events, UsageSource) + Send + 'static,
) -> Outcome<Option<PathBuf>> {
    let name = nurza_cli::clean(&shown(folder)).replace(['\n', '\t'], " ");
    let mut app = App::new(name.clone(), project, mode, task).opening(opening);
    let (send, events) = channel();
    let usage = UsageSource {
        load: Arc::default(),
        events: send.clone(),
    };
    let source = usage.clone();
    let mut terminal = enter()?;
    let worker = thread::spawn(move || {
        work(
            Events {
                send,
                line: Vec::new(),
            },
            source,
        )
    });
    let title = name;
    let _ = execute!(io::stdout(), SetTitle(format!("NURZA · {title}")));
    let result = turn(&mut terminal, &mut app, &control, &events, &usage, folder);
    control.send(Message::Close);
    leave();
    nurza_cli::agent::stop_previews_on_exit();
    let limit = Instant::now() + Duration::from_secs(3);
    while !worker.is_finished() && Instant::now() < limit {
        thread::sleep(Duration::from_millis(20));
    }
    if !app.changed.is_empty() {
        println!(
            "{}",
            t!(
                format!(
                    "{} berkas berubah:\n  {}\nTinjau dengan git diff. Kembalikan dengan 'nurza undo'.",
                    app.changed.len(),
                    app.changed.join("\n  ")
                ),
                format!(
                    "{} changed file(s):\n  {}\nReview with git diff. Restore with 'nurza undo'.",
                    app.changed.len(),
                    app.changed.join("\n  ")
                )
            )
        );
    }
    if let Some(id) = &app.session {
        println!(
            "{}",
            t!(
                format!("Lanjutkan percakapan ini: nurza --resume {id}"),
                format!("Continue this conversation: nurza --resume {id}")
            )
        );
    }
    // Repeat the reason outside, where it stays readable.
    if let (Ok(_), Some(reason)) = (&result, &app.ended) {
        crate::screen::tell(&format!("NURZA · {reason}"));
    }
    result
}
/// ~/proyek instead of the full path.
fn shown(folder: &Path) -> String {
    match std::env::home_dir().and_then(|h| folder.strip_prefix(h).ok().map(|p| p.to_owned())) {
        Some(rest) if rest.as_os_str().is_empty() => "~".into(),
        Some(rest) => format!("~{}{}", std::path::MAIN_SEPARATOR, rest.display()),
        None => folder.display().to_string(),
    }
}
fn turn(
    terminal: &mut ratatui::DefaultTerminal,
    app: &mut App,
    control: &Control,
    events: &Receiver<Value>,
    usage: &UsageSource,
    folder: &Path,
) -> Outcome<Option<PathBuf>> {
    loop {
        terminal.draw(|frame| app.draw(frame)).map_err(|_| FAILED)?;
        let mut actions = Vec::new();
        // Wake up for the clock, new events from the agent, or a key.
        let pause = if app.moving() { 60 } else { 150 };
        if event::poll(Duration::from_millis(pause)).map_err(|_| FAILED)? {
            // Take everything that is ready before drawing once.
            while event::poll(Duration::ZERO).map_err(|_| FAILED)? {
                match event::read().map_err(|_| FAILED)? {
                    Event::Key(key) if key.kind != KeyEventKind::Release => {
                        actions.extend(app.key(key))
                    }
                    Event::Paste(text) => app.paste(&text),
                    _ => {}
                }
            }
        }
        for event in events.try_iter() {
            actions.extend(app.event(event));
        }
        for action in actions {
            match action {
                Action::Usage => usage.request(),
                Action::Send(message) => {
                    control.send(message);
                }
                Action::Browser(code) => {
                    if crate::has_browser() {
                        let _ = open::that_detached(format!("{CONFIRM}/{code}"));
                    }
                }
                Action::Copy(text) => {
                    leave();
                    println!(
                        "{}",
                        t!(
                            format!(
                                "{text}\nSorot teks untuk menyalin. Tekan Enter untuk kembali ke NURZA."
                            ),
                            format!(
                                "{text}\nSelect text to copy it. Press Enter to return to NURZA."
                            )
                        )
                    );
                    let _ = io::stdin().lock().read_line(&mut String::new());
                    *terminal = enter()?;
                    let _ = terminal.clear();
                }
                Action::Folder(raw) => match project_folder(&raw, folder) {
                    Ok(path) => return Ok(Some(path)),
                    Err(message) => {
                        app.event(serde_json::json!({"type":"note","text":message}));
                    }
                },
                Action::Quit => return Ok(None),
            }
        }
    }
}
fn project_folder(raw: &str, folder: &Path) -> Result<PathBuf, String> {
    let home = std::env::home_dir().ok_or(t!(
        "Folder pengguna tidak tersedia.",
        "Home folder unavailable."
    ))?;
    let raw = raw.trim();
    let path = if let Some(rest) = raw.strip_prefix("~/") {
        home.join(rest)
    } else {
        folder.join(raw)
    };
    if raw.is_empty()
        || raw
            .chars()
            .any(|c| c.is_control() || nurza_cli::forbidden(c))
        || !path.is_dir()
    {
        return Err(t!(
            "Pilih folder proyek yang ada.",
            "Select an existing project folder."
        )
        .into());
    }
    let target = nurza_cli::agent::project::Project::open(&path, &home)?.root;
    if target
        .to_string_lossy()
        .chars()
        .any(|c| c.is_control() || nurza_cli::forbidden(c))
    {
        return Err(t!("Jalur tidak valid.", "Invalid path.").into());
    }
    Ok(target)
}
#[cfg(test)]
mod tests;
