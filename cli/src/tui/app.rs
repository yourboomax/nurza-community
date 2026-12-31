//! State and drawing. Knows nothing about threads or the real terminal, so
//! tests can press keys and read the screen.
use super::{
    input::Input,
    picker::{Pick, Picker},
    text::{ACCENT, BAD, GOOD, WARN, bold, dim, markdown, plain, width, wrap},
};
use nurza_cli::agent::{Choice, Effort, Mode, PreviewAction, bridge::Message};
use nurza_cli::t;
use ratatui::{
    Frame,
    crossterm::event::{KeyCode, KeyEvent, KeyModifiers},
    layout::{Constraint, Layout, Position, Rect},
    style::{Modifier, Style},
    text::{Line, Span, Text},
    widgets::{Block, BorderType, Borders, Clear, Paragraph},
};
use serde_json::Value;
use std::time::{Duration, Instant};

pub const LOGO: [&str; 3] = ["██▄  ██", "██▀█▄██", "██  ▀██"];
const SPIN: [&str; 6] = ["·", "✢", "✳", "✶", "✳", "✢"];
/// An accidental key must never approve a new request. Esc only declines.
const READ: Duration = Duration::from_millis(350);
const MODES: [Mode; 4] = [Mode::Ask, Mode::Edit, Mode::Auto, Mode::Plan];
const COMMANDS: [(&str, &str); 24] = [
    ("/usage", "Pemakaian akun, jatah langkah dan reset"),
    ("/effort", "Tingkat penalaran: low, medium, high"),
    ("/status", "Versi, sesi, folder dan mode"),
    ("/folder", "Pilih folder proyek di perangkat ini"),
    ("/resume", "Lanjutkan percakapan sebelumnya"),
    ("/rename", "Beri nama percakapan ini"),
    ("/compact", "Ringkas percakapan yang panjang"),
    ("/context", "Seberapa penuh riwayat percakapan"),
    ("/diff", "Perubahan berkas di sesi ini"),
    ("/review", "Tinjau perubahan kode di proyek"),
    ("/init", "Buat panduan proyek AGENTS.md"),
    ("/export", "Simpan percakapan ke berkas Markdown"),
    ("/permissions", "Periksa akses dan persetujuan"),
    ("/mcp", "Status koneksi MCP"),
    ("/preview", "Jalankan aplikasi lokal · status, logs, stop"),
    ("/auto", "Kerja sendiri, perintah di salinan uji"),
    ("/edit", "Edit otomatis, perintah ditanya"),
    ("/tanya", "Tanya sebelum mengubah atau menjalankan"),
    ("/rencana", "Hanya membaca dan menyusun rencana"),
    ("/undo", "Kembalikan perubahan sesi agen terakhir"),
    ("/baru", "Mulai percakapan baru"),
    ("/salin", "Keluar sebentar supaya teks bisa disalin"),
    ("/bantuan", "Pintasan keyboard"),
    ("/exit", "Keluar"),
];

const EN_COMMANDS: [(&str, &str); 24] = [
    ("/usage", "Account usage, step limits and resets"),
    ("/effort", "Reasoning effort: low, medium, high"),
    ("/status", "Version, session, folder and mode"),
    ("/folder", "Select a local project folder"),
    ("/resume", "Continue an earlier conversation"),
    ("/rename", "Name this conversation"),
    ("/compact", "Summarize a long conversation"),
    ("/context", "How full the conversation history is"),
    ("/diff", "Files changed in this session"),
    ("/review", "Review code changes in the project"),
    ("/init", "Create the project guide AGENTS.md"),
    ("/export", "Save the conversation as Markdown"),
    ("/permissions", "Check access and approvals"),
    ("/mcp", "MCP connection status"),
    ("/preview", "Run a local app · status, logs, stop"),
    ("/auto", "Edit automatically and run sandboxed commands"),
    ("/edit", "Edit automatically, ask before commands"),
    ("/ask", "Ask before edits and commands"),
    ("/plan", "Read and plan only"),
    ("/undo", "Restore the latest agent session"),
    ("/new", "Start a new conversation"),
    ("/copy", "Show the conversation for copying"),
    ("/help", "Keyboard shortcuts"),
    ("/exit", "Exit"),
];

/// Other names people type out of habit. They are not in the menu.
const ALIASES: [(&str, &str); 9] = [
    ("/clear", "/baru"),
    ("/lanjut", "/resume"),
    ("/continue", "/resume"),
    ("/riwayat", "/resume"),
    ("/ringkas", "/compact"),
    ("/tinjau", "/review"),
    ("/cost", "/usage"),
    ("/quit", "/exit"),
    ("/keluar", "/exit"),
];
/// What `nurza --continue` and `nurza --resume` ask for at the start.
#[derive(Clone, Debug, PartialEq)]
pub enum Opening {
    Latest,
    Pick,
    Saved(String),
}
enum Item {
    User(String),
    Answer(String),
    Note(String),
    Problem(String),
    Change {
        name: String,
        action: String,
        lines: Vec<(char, String)>,
        more: u64,
        full: bool,
    },
    Command {
        text: String,
        reason: String,
        elevated: bool,
    },
    Output {
        text: String,
        summary: String,
        good: bool,
    },
    Plan(Vec<(String, String)>),
    Help,
}
struct Question {
    /// None asks about undo, which this view confirms itself.
    id: Option<u64>,
    text: String,
    options: Vec<(String, Choice)>,
    chosen: usize,
    since: Instant,
}
enum Stage {
    Start,
    SignIn,
    Code(String),
    Ready,
    /// The agent ended. Nothing more can be sent.
    Ended,
}
/// What the terminal loop has to do for the app.
#[derive(Debug, PartialEq)]
pub enum Action {
    Send(Message),
    Usage,
    Browser(String),
    /// Leave the full screen until Enter, so the text can be selected.
    Copy(String),
    Folder(String),
    Quit,
}
#[derive(Default)]
struct UsagePopup {
    report: String,
    failed: bool,
    offset: usize,
    page: usize,
}

pub struct App {
    folder: String,
    effort: Effort,
    project: bool,
    mode: Mode,
    sandbox: bool,
    stage: Stage,
    items: Vec<Item>,
    /// Lines per item for the current width.
    drawn: Vec<Option<Vec<Line<'static>>>>,
    room: usize,
    pub input: Input,
    question: Option<Question>,
    busy: Option<Instant>,
    stopping: bool,
    starting_preview: bool,
    usage: Option<UsagePopup>,
    usage_pending: bool,
    picker: Option<Picker>,
    opening: Option<Opening>,
    /// The list was opened by `nurza --resume`, not from a conversation.
    starting: bool,
    /// The saved conversation, for the hint after leaving.
    pub session: Option<String>,
    doing: &'static str,
    queued: Option<String>,
    /// Lines above the bottom. Zero follows new text.
    scroll: usize,
    view: usize,
    total: usize,
    all: bool,
    menu: usize,
    flash: Option<(String, Instant)>,
    leaving: Option<Instant>,
    pub changed: Vec<String>,
    pub ended: Option<String>,
}

fn label(mode: Mode) -> (&'static str, Style) {
    match mode {
        Mode::Ask => (t!("tanya dulu", "ask first"), dim()),
        Mode::Edit => (
            t!("edit otomatis", "automatic edits"),
            Style::new().fg(ACCENT),
        ),
        Mode::Auto => (t!("otomatis", "automatic"), Style::new().fg(WARN)),
        Mode::Plan => (t!("rencana saja", "plan only"), Style::new().fg(GOOD)),
    }
}
/// The command behind another name.
fn real(name: &str) -> &str {
    ALIASES
        .iter()
        .find(|(alias, _)| *alias == name)
        .map_or(name, |(_, command)| command)
}
fn text(value: &Value) -> String {
    value.as_str().unwrap_or_default().to_owned()
}
impl App {
    pub fn new(folder: String, project: bool, mode: Mode, task: String) -> Self {
        Self {
            folder,
            effort: if project { Effort::Medium } else { Effort::Low },
            project,
            mode,
            sandbox: false,
            stage: Stage::Start,
            items: Vec::new(),
            drawn: Vec::new(),
            room: 0,
            input: Input::default(),
            question: None,
            busy: None,
            stopping: false,
            starting_preview: false,
            usage: None,
            usage_pending: false,
            picker: None,
            opening: None,
            starting: false,
            session: None,
            doing: t!("Berpikir", "Thinking"),
            queued: (!task.trim().is_empty()).then_some(task),
            scroll: 0,
            view: 0,
            total: 0,
            all: false,
            menu: 0,
            flash: None,
            leaving: None,
            changed: Vec::new(),
            ended: None,
        }
    }
    pub fn opening(mut self, opening: Option<Opening>) -> Self {
        self.opening = opening;
        self
    }
    fn add(&mut self, item: Item) {
        self.items.push(item);
        self.drawn.push(None);
    }
    fn tell(&mut self, text: &str) {
        self.flash = Some((text.into(), Instant::now()));
    }
    pub fn moving(&self) -> bool {
        self.busy.is_some()
            || !matches!(self.stage, Stage::Ready | Stage::SignIn | Stage::Ended)
            || self.flash.is_some()
    }

    /// An event from the agent.
    pub fn event(&mut self, event: Value) -> Vec<Action> {
        match event["type"].as_str().unwrap_or_default() {
            "signin" => self.stage = Stage::SignIn,
            "code" => {
                let code = text(&event["code"]);
                self.stage = Stage::Code(code.clone());
                return vec![Action::Browser(code)];
            }
            "ready" => {
                self.stage = Stage::Ready;
                self.sandbox = event["sandbox"] == true;
                self.busy = None;
                self.stopping = false;
                // The agent starts by asking. Apply the mode chosen here.
                let mut actions = vec![];
                if self.project {
                    actions.push(Action::Send(Message::Mode(self.mode)));
                    match self.opening.take() {
                        Some(Opening::Latest) => {
                            actions.push(Action::Send(Message::Resume(None)));
                            return actions;
                        }
                        Some(Opening::Saved(id)) => {
                            actions.push(Action::Send(Message::Resume(Some(id))));
                            return actions;
                        }
                        Some(Opening::Pick) => {
                            self.starting = true;
                            actions.extend(self.pick(""));
                            return actions;
                        }
                        None => {}
                    }
                }
                actions.extend(self.next());
                return actions;
            }
            "text" => {
                let new = text(&event["text"]);
                self.doing = t!("Menulis", "Writing");
                match self.items.last_mut() {
                    Some(Item::Answer(all)) => {
                        all.push_str(&new);
                        *self.drawn.last_mut().unwrap() = None;
                    }
                    _ if new.trim().is_empty() => {}
                    _ => self.add(Item::Answer(new.trim_start().into())),
                }
            }
            // The next text belongs to a new step.
            "text_end" if matches!(self.items.last(), Some(Item::Answer(_))) => {
                self.doing = t!("Berpikir", "Thinking");
                self.add(Item::Note(String::new()));
            }
            "note" => {
                self.doing = t!("Berpikir", "Thinking");
                self.add(Item::Note(text(&event["text"])));
            }
            "change" => {
                let lines = event["lines"].as_array().into_iter().flatten();
                self.add(Item::Change {
                    name: text(&event["name"]),
                    action: text(&event["action"]),
                    lines: lines
                        .map(|l| {
                            (
                                l[0].as_str().and_then(|s| s.chars().next()).unwrap_or(' '),
                                text(&l[1]),
                            )
                        })
                        .collect(),
                    more: event["more"].as_u64().unwrap_or(0),
                    full: false,
                });
            }
            "command" => {
                self.doing = t!("Menjalankan perintah", "Running a command");
                self.add(Item::Command {
                    text: text(&event["command"]),
                    reason: text(&event["reason"]),
                    elevated: event["elevated"] == true,
                });
            }
            "output" => {
                self.doing = t!("Berpikir", "Thinking");
                self.add(Item::Output {
                    text: text(&event["text"]),
                    summary: text(&event["summary"]),
                    good: event["good"] == true,
                });
            }
            "plan" => {
                let steps = event["steps"].as_array().into_iter().flatten();
                let steps = steps
                    .map(|s| (text(&s["text"]), text(&s["status"])))
                    .collect();
                // One plan per task that moves along, instead of many copies.
                let since = self
                    .items
                    .iter()
                    .rposition(|i| matches!(i, Item::User(_)))
                    .unwrap_or(0);
                if let Some(n) = self.items[since..]
                    .iter()
                    .position(|i| matches!(i, Item::Plan(_)))
                {
                    self.items.remove(since + n);
                    self.drawn.remove(since + n);
                }
                self.add(Item::Plan(steps));
            }
            "ask" => {
                if !matches!(self.stage, Stage::Ready) {
                    self.stage = Stage::Start;
                }
                let elevated = matches!(
                    self.items.last(),
                    Some(Item::Command { elevated: true, .. })
                );
                // Everything that is being approved must be visible.
                for (i, item) in self.items.iter_mut().enumerate().rev().take(12) {
                    if let Item::Change { full, .. } = item {
                        *full = true;
                        self.drawn[i] = None;
                    }
                }
                let mut options = vec![(t!("Izinkan", "Allow").to_string(), Choice::Yes)];
                // Key 3 stays Refuse. Broader session access is explicit via /edit.
                if event["taskEdits"] == true
                    && matches!(self.items.last(), Some(Item::Change { .. }))
                {
                    options.push((
                        t!(
                            "Izinkan semua edit tugas ini",
                            "Allow all edits for this task"
                        )
                        .into(),
                        Choice::TaskEdits,
                    ));
                } else if event["taskEdits"] != true
                    && let Some(always) = event["always"].as_str()
                {
                    options.push((
                        t!(format!("Izinkan {always}"), format!("Allow {always}")),
                        Choice::Always,
                    ));
                }
                options.push((t!("Tolak", "Refuse").into(), Choice::No));
                self.question = Some(Question {
                    id: event["id"].as_u64(),
                    text: text(&event["question"]),
                    // Full access should never be one careless Enter away.
                    chosen: if elevated { options.len() - 1 } else { 0 },
                    options,
                    since: Instant::now(),
                });
                self.scroll = 0;
            }
            "usage" => {
                self.usage_pending = false;
                // A late reply must never reopen the panel, finish a task or drain its queue.
                if let Some(panel) = &mut self.usage {
                    panel.report = text(&event["text"]);
                    panel.failed = event["failed"] == true;
                    panel.offset = 0;
                }
            }
            "mode" => {}
            "conversations" => {
                if let Some(picker) = &mut self.picker {
                    picker.fill(&event);
                }
            }
            "resumed" => {
                if let Some(error) = event["failed"].as_str() {
                    self.add(Item::Problem(error.into()));
                    self.draft();
                } else {
                    self.show_saved(&event);
                }
                // A task given together with --continue starts now.
                if self.busy.is_none() {
                    return self.next();
                }
            }
            "preview_done" => {
                self.starting_preview = false;
                self.leaving = None;
                self.busy = None;
                self.stopping = false;
                self.question = None;
                let msg = text(&event["text"]);
                self.add(if event["ok"] == true {
                    Item::Note(msg)
                } else {
                    Item::Problem(msg)
                });
                return self.next();
            }
            "done" => {
                self.leaving = None;
                self.busy = None;
                self.stopping = false;
                self.question = None;
                self.mode = match event["mode"].as_str() {
                    Some("plan") => Mode::Plan,
                    Some("ask") => Mode::Ask,
                    Some("edit") => Mode::Edit,
                    Some("auto") => Mode::Auto,
                    _ => self.mode,
                };
                if let Some(message) = event["message"].as_str() {
                    self.add(Item::Problem(message.into()));
                }
                self.changed = event["changed"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .map(text)
                    .collect();
                self.session = event["session"].as_str().map(str::to_owned);
                return self.next();
            }
            "undone" => {
                let count = |v: &Value| v.as_array().map_or(0, Vec::len);
                self.add(Item::Note(t!(
                    format!("{} berkas dikembalikan", count(&event["restored"])),
                    format!("{} file(s) restored", count(&event["restored"]))
                )));
                if count(&event["skipped"]) > 0 {
                    let names: Vec<_> = event["skipped"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .map(text)
                        .collect();
                    self.add(Item::Problem(t!(
                        format!("Dilewati karena sudah berubah lagi: {}", names.join(", ")),
                        format!("Skipped because they changed again: {}", names.join(", "))
                    )));
                }
                self.changed.clear();
                self.session = None;
            }
            "new" => {
                self.session = None;
                self.input = Input::default();
                self.items.clear();
                self.drawn.clear();
                self.scroll = 0;
            }
            "failed" => {
                self.usage = None;
                self.busy = None;
                self.stopping = false;
                self.question = None;
                self.stage = Stage::Ended;
                let message = text(&event["message"]);
                self.ended = Some(message.clone());
                self.add(Item::Problem(message));
            }
            _ => {}
        }
        vec![]
    }
    fn pick(&mut self, filter: &str) -> Vec<Action> {
        self.picker = Some(Picker::search(filter));
        vec![Action::Send(Message::Conversations)]
    }
    /// Never run a waiting task without the conversation it was meant for.
    fn draft(&mut self) {
        if let Some(task) = self.queued.take() {
            self.input.set(&task);
        }
    }
    fn show_saved(&mut self, event: &Value) {
        // A task sent right after the choice already waits behind it.
        let sent = self.busy.and_then(|_| self.items.pop());
        self.items.clear();
        self.drawn.clear();
        self.scroll = 0;
        self.session = event["session"].as_str().map(str::to_owned);
        let earlier = event["earlier"].as_u64().unwrap_or(0);
        if earlier > 0 {
            self.add(Item::Note(t!(
                format!("… {earlier} bagian sebelumnya tidak ditampilkan"),
                format!("… {earlier} earlier parts are not shown")
            )));
        }
        for part in event["lines"].as_array().into_iter().flatten() {
            let body = text(&part[1]);
            self.add(match part[0].as_str() {
                Some("user") => Item::User(body),
                Some("answer") => Item::Answer(body),
                _ => Item::Note(body),
            });
        }
        let title = text(&event["title"]);
        self.add(Item::Note(t!(
            format!("Melanjutkan: {title}\nBerkas bisa sudah berubah sejak percakapan ini. Izin perintah sebelumnya tidak ikut."),
            format!("Continuing: {title}\nFiles may have changed since this conversation. Earlier command permissions do not carry over.")
        )));
        if let Some(item) = sent {
            self.add(item);
        }
    }
    /// Start the waiting task, if there is one.
    fn next(&mut self) -> Vec<Action> {
        self.queued
            .take()
            .map(|task| self.start(task))
            .into_iter()
            .collect()
    }
    fn start(&mut self, task: String) -> Action {
        self.add(Item::User(task.trim().into()));
        if self.project
            && let Some(action) = PreviewAction::shortcut(&task)
        {
            return self.preview(action);
        }
        self.scroll = 0;
        self.doing = t!("Berpikir", "Thinking");
        self.busy = Some(Instant::now());
        Action::Send(Message::Task(task))
    }
    fn preview(&mut self, action: PreviewAction) -> Action {
        self.scroll = 0;
        if !matches!(action, PreviewAction::Status | PreviewAction::Logs) {
            self.busy = Some(Instant::now());
            self.starting_preview = action == PreviewAction::Start;
            self.doing = t!("Pratinjau", "Preview");
        }
        Action::Send(Message::Preview(action))
    }

    pub fn paste(&mut self, text: &str) {
        if self.usage.is_none()
            && self.picker.is_none()
            && self.question.is_none()
            && matches!(self.stage, Stage::Ready | Stage::Start)
        {
            if text.len() > 100_000 || self.input.value().len() + text.len() > 100_000 {
                self.tell(t!("Tempelan terlalu panjang.", "Paste too long."));
                return;
            }
            self.input.insert(text);
            self.menu = 0;
        }
    }
    pub fn key(&mut self, key: KeyEvent) -> Vec<Action> {
        let control = key.modifiers.contains(KeyModifiers::CONTROL);
        let alt = key.modifiers.contains(KeyModifiers::ALT);
        if key.code == KeyCode::Esc && key.kind != ratatui::crossterm::event::KeyEventKind::Press {
            return vec![];
        }
        if let Some(panel) = &mut self.usage {
            match key.code {
                KeyCode::Up => panel.offset = panel.offset.saturating_sub(1),
                KeyCode::Down => panel.offset = panel.offset.saturating_add(1),
                KeyCode::PageUp => panel.offset = panel.offset.saturating_sub(panel.page),
                KeyCode::PageDown => panel.offset = panel.offset.saturating_add(panel.page),
                KeyCode::Home => panel.offset = 0,
                KeyCode::End => panel.offset = usize::MAX,
                KeyCode::Esc | KeyCode::Char('q') | KeyCode::Char('c')
                    if key.code != KeyCode::Char('c') || control =>
                {
                    self.usage = None;
                    // A prompt can arrive while hidden. Give it the full reading
                    // interval after it becomes visible, not while Usage is on top.
                    if let Some(question) = &mut self.question {
                        question.since = Instant::now();
                    }
                }
                _ => {}
            }
            return vec![];
        }
        if let Some(picker) = &mut self.picker {
            match picker.key(key) {
                Pick::Nothing => {}
                Pick::Delete(id) => return vec![Action::Send(Message::Delete(id))],
                Pick::Open(id) => {
                    self.picker = None;
                    let mut actions = vec![];
                    // A mode chosen for one conversation must not reach
                    // another. A mode from the command line still counts.
                    if !std::mem::take(&mut self.starting)
                        && matches!(self.mode, Mode::Edit | Mode::Auto)
                    {
                        self.mode = Mode::Ask;
                        actions.push(Action::Send(Message::Mode(Mode::Ask)));
                    }
                    actions.push(Action::Send(Message::Resume(Some(id))));
                    return actions;
                }
                Pick::Close => {
                    self.picker = None;
                    self.starting = false;
                    self.draft();
                }
            }
            return vec![];
        }
        if control && key.code == KeyCode::Char('c') {
            return self.interrupt();
        }
        if control && key.code == KeyCode::Char('d') && self.input.is_empty() {
            return vec![Action::Quit];
        }
        self.leaving = None;
        match key.code {
            KeyCode::PageUp => self.scroll += (self.view / 2).max(1),
            KeyCode::PageDown => self.scroll = self.scroll.saturating_sub((self.view / 2).max(1)),
            KeyCode::Char('o') if control => {
                self.all = !self.all;
                self.drawn.iter_mut().for_each(|d| *d = None);
            }
            _ if self.question.is_some() => {
                if key.kind != ratatui::crossterm::event::KeyEventKind::Press
                    && !matches!(key.code, KeyCode::Up | KeyCode::Down)
                {
                    return vec![];
                }
                return self.reply(key.code);
            }
            _ => return self.write(key.code, control, alt),
        }
        vec![]
    }
    fn stop(&mut self) -> Vec<Action> {
        if self.busy.is_none() || self.stopping {
            return vec![];
        }
        self.stopping = true;
        self.question = None;
        if let Some(queued) = self.queued.take()
            && self.input.is_empty()
        {
            self.input.set(&queued);
            self.tell(t!(
                "Pesan berikutnya kembali ke draf.",
                "Next message returned to your draft."
            ));
        }
        self.doing = t!("Menghentikan", "Stopping");
        vec![Action::Send(Message::Stop)]
    }
    fn interrupt(&mut self) -> Vec<Action> {
        if self.busy.is_some() {
            if self
                .leaving
                .is_some_and(|t| t.elapsed() < Duration::from_secs(3))
            {
                return vec![Action::Quit];
            }
            self.leaving = Some(Instant::now());
            return self.stop();
        }
        if let Some(question) = self.question.take() {
            return question
                .id
                .map(|id| Action::Send(Message::Answer(id, Choice::No)))
                .into_iter()
                .collect();
        }
        if !self.input.is_empty() {
            self.input.clear();
            return vec![];
        }
        if matches!(self.stage, Stage::Ended)
            || self
                .leaving
                .is_some_and(|t| t.elapsed() < Duration::from_secs(3))
        {
            return vec![Action::Quit];
        }
        self.leaving = Some(Instant::now());
        self.tell(t!(
            "Tekan Ctrl+C sekali lagi untuk keluar",
            "Press Ctrl+C again to leave"
        ));
        vec![]
    }
    fn reply(&mut self, code: KeyCode) -> Vec<Action> {
        let Some(question) = &mut self.question else {
            return vec![];
        };
        let count = question.options.len();
        let pick = match code {
            KeyCode::Up => {
                question.chosen = (question.chosen + count - 1) % count;
                return vec![];
            }
            KeyCode::Down | KeyCode::Tab => {
                question.chosen = (question.chosen + 1) % count;
                return vec![];
            }
            KeyCode::Enter => question.chosen,
            KeyCode::Char('t' | 'n') | KeyCode::Esc => count - 1,
            KeyCode::Char(c @ '1'..='9') if (c as usize - '1' as usize) < count => {
                c as usize - '1' as usize
            }
            _ => return vec![],
        };
        if code != KeyCode::Esc && question.since.elapsed() < READ {
            return vec![];
        }
        let question = self.question.take().unwrap();
        let (name, choice) = &question.options[pick];
        let Some(id) = question.id else {
            return if *choice == Choice::Yes {
                vec![Action::Send(Message::Undo)]
            } else {
                vec![]
            };
        };
        let command = matches!(self.items.last(), Some(Item::Command { .. }));
        let sign = if *choice == Choice::No { "✗" } else { "✓" };
        self.add(Item::Note(format!("{sign} {name}")));
        if matches!(self.stage, Stage::Ready) {
            self.doing = if command && *choice != Choice::No {
                t!("Menjalankan perintah", "Running a command")
            } else {
                t!("Bekerja", "Working")
            };
        }
        vec![Action::Send(Message::Answer(id, *choice))]
    }
    fn available(&self, name: &str) -> bool {
        self.project
            || matches!(
                name,
                "/baru"
                    | "/salin"
                    | "/bantuan"
                    | "/exit"
                    | "/new"
                    | "/copy"
                    | "/help"
                    | "/usage"
                    | "/effort"
                    | "/status"
                    | "/folder"
                    | "/permissions"
                    | "/mcp"
                    | "/resume"
            )
    }
    fn matches(&self) -> Vec<(&'static str, &'static str)> {
        let typed = self.input.value();
        if !typed.starts_with('/') || typed.contains([' ', '\n']) {
            return vec![];
        }
        t!(COMMANDS, EN_COMMANDS)
            .into_iter()
            .filter(|(name, _)| name.starts_with(&typed) && self.available(name))
            .collect()
    }
    fn write(&mut self, code: KeyCode, control: bool, alt: bool) -> Vec<Action> {
        let menu = self.matches();
        let room = self.room.saturating_sub(4);
        match (&self.stage, code) {
            (Stage::SignIn, KeyCode::Enter) => return vec![Action::Send(Message::Login)],
            (Stage::Code(code), KeyCode::Enter) => return vec![Action::Browser(code.clone())],
            (Stage::Ended, KeyCode::Enter) => return vec![Action::Quit],
            (Stage::SignIn | Stage::Code(_) | Stage::Ended, _) => return vec![],
            _ => {}
        }
        match code {
            KeyCode::Enter if alt => self.input.insert("\n"),
            KeyCode::Char('j') if control => self.input.insert("\n"),
            KeyCode::Enter => {
                if let Some((name, _)) = menu.get(self.menu.min(menu.len().saturating_sub(1))) {
                    return self.activate(name);
                }
                return self.submit();
            }
            KeyCode::Tab if !menu.is_empty() => {
                let name = menu[self.menu.min(menu.len() - 1)].0;
                self.input.set(name);
            }
            KeyCode::BackTab => return self.turn(),
            KeyCode::Esc if !menu.is_empty() => self.input.clear(),
            KeyCode::Esc => return self.stop(),
            KeyCode::Up if !menu.is_empty() => {
                self.menu = self
                    .menu
                    .min(menu.len() - 1)
                    .checked_sub(1)
                    .unwrap_or(menu.len() - 1)
            }
            KeyCode::Down if !menu.is_empty() => self.menu = (self.menu + 1) % menu.len(),
            // The mouse wheel arrives as arrow keys. Without text, scroll.
            KeyCode::Up if self.input.is_empty() => self.scroll += 1,
            KeyCode::Down if self.input.is_empty() => self.scroll = self.scroll.saturating_sub(1),
            KeyCode::Up if !self.input.vertical(false, room) => self.input.earlier(),
            KeyCode::Down if !self.input.vertical(true, room) => self.input.later(),
            KeyCode::Char('p') if control => self.input.earlier(),
            KeyCode::Char('n') if control => self.input.later(),
            KeyCode::Left if control || alt => self.input.word_left(),
            KeyCode::Right if control || alt => self.input.word_right(),
            KeyCode::Char('b') if alt => self.input.word_left(),
            KeyCode::Char('f') if alt => self.input.word_right(),
            KeyCode::Left => self.input.left(),
            KeyCode::Right => self.input.right(),
            KeyCode::Home => self.input.home(),
            KeyCode::End => self.input.end(),
            KeyCode::Char('a') if control => self.input.home(),
            KeyCode::Char('e') if control => self.input.end(),
            KeyCode::Char('u') if control => self.input.delete_to_start(),
            KeyCode::Char('w') if control => self.input.delete_word(),
            KeyCode::Backspace if control || alt => self.input.delete_word(),
            KeyCode::Backspace => self.input.backspace(),
            KeyCode::Delete => self.input.delete(),
            KeyCode::Char(c) if !control && !alt => {
                self.input.insert(&c.to_string());
            }
            _ => {}
        }
        if !matches!(code, KeyCode::Up | KeyCode::Down) {
            self.menu = 0;
        }
        vec![]
    }
    fn activate(&mut self, name: &str) -> Vec<Action> {
        if self.busy.is_some()
            && let Some(action) = PreviewAction::parse(name)
            && !(self.starting_preview && action == PreviewAction::Stop)
        {
            self.tell(t!(
                "Tunggu hingga tugas selesai.",
                "Wait for the task to finish."
            ));
            return vec![];
        }
        // Keep the choice while connecting so Enter can retry it once ready.
        if matches!(
            name,
            "/usage"
                | "/mcp"
                | "/preview"
                | "/preview stop"
                | "/preview static"
                | "/preview status"
                | "/preview logs"
                | "/resume"
                | "/rename"
                | "/compact"
                | "/context"
                | "/diff"
                | "/review"
                | "/init"
                | "/export"
        ) && matches!(self.stage, Stage::Start)
        {
            self.tell(t!("Tunggu hingga siap.", "Wait until ready."));
            return vec![];
        }
        self.input.clear();
        self.menu = 0;
        self.flash = None;
        self.command(name)
    }
    fn submit(&mut self) -> Vec<Action> {
        let value = self.input.value();
        if value.trim().is_empty() {
            return vec![];
        }
        if self.starting_preview && PreviewAction::shortcut(&value) == Some(PreviewAction::Stop) {
            return self.activate("/preview stop");
        }
        if self.project && value.trim_start().starts_with("/preview ") {
            if PreviewAction::parse(&value).is_some() {
                return self.activate(value.trim());
            }
            self.tell("/preview [status | logs | stop | static]");
            return vec![];
        }
        if let Some((name, arg)) = value.trim().split_once(' ')
            && self.project
            && let "/resume" | "/rename" = real(name)
        {
            if self.busy.is_some() || !matches!(self.stage, Stage::Ready) {
                self.tell(t!("Tunggu hingga siap.", "Wait until ready."));
                return vec![];
            }
            self.input.clear();
            if real(name) == "/resume" {
                return self.pick(arg);
            }
            return vec![Action::Send(Message::Rename(arg.into()))];
        }
        if let Some((name, arg)) = value.trim().split_once(' ')
            && matches!(name, "/folder" | "/effort")
        {
            if self.busy.is_some() || !matches!(self.stage, Stage::Ready) {
                self.tell(t!("Tunggu hingga siap.", "Wait until ready."));
                return vec![];
            }
            if name == "/folder" {
                if arg.chars().any(char::is_control) {
                    self.tell(t!("Jalur tidak valid.", "Invalid path."));
                    return vec![];
                }
                self.input.clear();
                return vec![Action::Folder(arg.trim().into())];
            }
            if let Some(level) = Effort::parse(arg.trim()) {
                self.input.clear();
                self.effort = level;
                self.add(Item::Note(format!("Effort: {}", level.name())));
                return vec![Action::Send(Message::Effort(level))];
            }
            self.tell("/effort low | medium | high");
            return vec![];
        }
        if value.trim_start().starts_with('/') {
            let typed = value.trim_end_matches(' ');
            if let Some((name, _)) = COMMANDS
                .into_iter()
                .chain(EN_COMMANDS)
                .find(|(n, _)| *n == real(typed) && self.available(n))
            {
                return self.activate(name);
            }
            self.tell(t!(
                "Perintah tidak dikenal. Ketik / untuk melihat daftar",
                "Unknown command. Type / to see the list"
            ));
            return vec![];
        }
        let limit = if self.project { 20_000 } else { 1_000 };
        if value.encode_utf16().count() > limit {
            self.tell(&t!(
                format!("Terlalu panjang. Maksimal {limit} karakter"),
                format!("Too long. Limit: {limit} characters")
            ));
            return vec![];
        }
        let task = self.input.take();
        if self.busy.is_some() || !matches!(self.stage, Stage::Ready) {
            self.queued = Some(match self.queued.take() {
                Some(first) => format!("{first}\n{task}"),
                None => task,
            });
            return vec![];
        }
        vec![self.start(task)]
    }
    /// Shift+Tab: the next mode.
    fn turn(&mut self) -> Vec<Action> {
        let now = MODES.iter().position(|m| *m == self.mode).unwrap_or(0);
        self.switch(MODES[(now + 1) % MODES.len()])
    }
    fn switch(&mut self, mode: Mode) -> Vec<Action> {
        if !self.project {
            return vec![];
        }
        if self.busy.is_some() {
            self.tell(t!(
                "Ganti mode setelah tugas ini selesai",
                "Change the mode after this task"
            ));
            return vec![];
        }
        self.mode = mode;
        if matches!(self.stage, Stage::Ready) {
            vec![Action::Send(Message::Mode(mode))]
        } else {
            vec![]
        }
    }
    fn command(&mut self, name: &str) -> Vec<Action> {
        let name = match name {
            "/help" => "/bantuan",
            "/copy" => "/salin",
            "/new" => "/baru",
            "/ask" => "/tanya",
            "/plan" => "/rencana",
            _ => name,
        };
        if self.project
            && let Some(action) = PreviewAction::parse(name)
        {
            if self.starting_preview && action == PreviewAction::Stop {
                return self.stop();
            }
            return vec![self.preview(action)];
        }
        match name {
            "/exit" => return vec![Action::Quit],
            "/status" | "/permissions" => {
                let access = if self.project {
                    label(self.mode).0
                } else {
                    t!(
                        "Chat tanpa akses berkas. Gunakan /folder untuk memilih proyek.",
                        "Chat has no file access. Use /folder to select a project."
                    )
                };
                let folder = if self.project {
                    self.folder.as_str()
                } else {
                    "—"
                };
                let sandbox = if self.project && self.sandbox {
                    t!("salinan uji", "test copy")
                } else if self.project {
                    t!("izin tiap perintah", "ask for each command")
                } else {
                    "—"
                };
                self.add(Item::Note(format!("NURZA {} · {}\nFolder: {folder}\nMode: {access}\nEffort: {} · Sandbox: {sandbox}",env!("CARGO_PKG_VERSION"),if matches!(self.stage,Stage::Ready){t!("terhubung","connected")}else{t!("menunggu","waiting")},self.effort.name())));
                self.scroll = 0;
            }
            "/mcp" if !self.project => self.add(Item::Note(
                t!(
                    "MCP hanya di agen. Gunakan /folder jalur-proyek.",
                    "MCP is available in agent mode. Use /folder path-to-project."
                )
                .into(),
            )),
            "/mcp" if self.busy.is_none() && matches!(self.stage, Stage::Ready) => {
                return vec![Action::Send(Message::Mcp)];
            }
            "/usage" if matches!(self.stage, Stage::Ready) => {
                self.usage = Some(UsagePopup::default());
                if !self.usage_pending {
                    self.usage_pending = true;
                    return vec![Action::Usage];
                }
            }
            "/effort" => {
                self.add(Item::Note(format!(
                    "Effort: {} · /effort low | medium | high",
                    self.effort.name()
                )));
                self.input.set("/effort ");
            }
            "/folder" if self.busy.is_none() => {
                self.input.set("/folder ");
                self.tell(t!(
                    "Tulis jalur folder, lalu Enter.",
                    "Enter the folder path, then press Enter."
                ));
            }
            "/bantuan" => {
                self.add(Item::Help);
                self.scroll = 0;
            }
            "/salin" => return vec![Action::Copy(self.transcript())],
            "/auto" => return self.switch(Mode::Auto),
            "/edit" => return self.switch(Mode::Edit),
            "/tanya" => return self.switch(Mode::Ask),
            "/rencana" => return self.switch(Mode::Plan),
            _ if self.busy.is_some() => self.tell(t!(
                "Tunggu tugas ini selesai, atau tekan Esc untuk berhenti",
                "Wait for this task, or press Esc to stop"
            )),
            "/resume" if !self.project => self.add(Item::Note(
                t!(
                    "Chat tanpa folder tidak menyimpan riwayat. Percakapan agen tersimpan per folder: gunakan /folder jalur-proyek, lalu /resume.",
                    "Chat without a folder keeps no history. Agent conversations are saved per folder: use /folder path-to-project, then /resume."
                )
                .into(),
            )),
            "/resume" => return self.pick(""),
            "/rename" => {
                self.input.set("/rename ");
                self.tell(t!("Tulis namanya, lalu Enter.", "Enter the name, then press Enter."));
            }
            "/context" => return self.ask_agent(Message::Context),
            "/diff" => return self.ask_agent(Message::Diff),
            "/export" => return self.ask_agent(Message::Export),
            "/compact" => {
                self.scroll = 0;
                self.doing = t!("Meringkas percakapan", "Summarizing the conversation");
                self.busy = Some(Instant::now());
                return vec![Action::Send(Message::Compact)];
            }
            "/review" => {
                self.add(Item::User("/review".into()));
                self.scroll = 0;
                self.doing = t!("Meninjau perubahan", "Reviewing the changes");
                self.busy = Some(Instant::now());
                return vec![Action::Send(Message::Review)];
            }
            "/init" => {
                return vec![self.start(
                    t!(
                        "Pelajari proyek ini, lalu tulis AGENTS.md di folder utamanya. Isi singkat: struktur, perintah untuk menjalankan, menguji dan memeriksa kode, serta aturan yang benar-benar terlihat dari berkas proyek. Jangan menebak. Kalau AGENTS.md, NURZA.md atau CLAUDE.md sudah ada, perbaiki yang ada dan jangan membuat berkas kedua.",
                        "Study this project, then write AGENTS.md in its main folder. Keep it short: the structure, the commands to run, test and check the code, and rules that are really visible in the project files. Do not guess. If AGENTS.md, NURZA.md or CLAUDE.md already exists, improve that file instead of adding a second one."
                    )
                    .into(),
                )];
            }
            "/baru" if self.project => return vec![Action::Send(Message::Forget)],
            "/baru" => {
                self.input = Input::default();
                self.items.clear();
                self.drawn.clear();
            }
            "/undo" => {
                self.question = Some(Question {
                    id: None,
                    text: t!("Kembalikan perubahan sesi agen terakhir? Percakapan dimulai lagi.", "Restore the changes of the latest agent session? The conversation starts over.")
                        .into(),
                    options: vec![
                        (t!("Kembalikan", "Restore").into(), Choice::Yes),
                        (t!("Batal", "Cancel").into(), Choice::No),
                    ],
                    chosen: 1,
                    since: Instant::now(),
                });
            }
            _ => {}
        }
        vec![]
    }
    fn ask_agent(&mut self, message: Message) -> Vec<Action> {
        self.scroll = 0;
        vec![Action::Send(message)]
    }
    fn transcript(&mut self) -> String {
        let mut out = String::new();
        for item in &self.items {
            for line in draw_item(item, 100, true) {
                out.push_str(line.to_string().trim_end());
                out.push('\n');
            }
        }
        out
    }

    pub fn draw(&mut self, frame: &mut Frame) {
        let area = frame.area();
        let room = area.width as usize;
        if room != self.room {
            self.room = room;
            self.drawn.iter_mut().for_each(|d| *d = None);
        }
        if self
            .flash
            .as_ref()
            .is_some_and(|(_, t)| t.elapsed() > Duration::from_secs(3))
        {
            self.flash = None;
        }
        let lower = self.lower(room, area.height as usize);
        // Keep some of the conversation visible, whatever is being asked.
        let height = (lower.lines.len() as u16).min(area.height.saturating_sub(4).max(1));
        let writing = matches!(self.stage, Stage::Start | Stage::Ready) && self.question.is_none();
        let (rows, at) = self.input.rows(room.saturating_sub(4));
        let tall = if writing {
            rows.len().clamp(1, 8) as u16 + 2
        } else {
            0
        };
        let [top, middle, field, status] = Layout::vertical([
            Constraint::Min(0),
            Constraint::Length(height),
            Constraint::Length(tall.min(area.height / 2)),
            Constraint::Length(1),
        ])
        .areas(area);

        self.draw_talk(frame, top);
        if let Some(panel) = &mut self.usage {
            // The underlying input and shortcut hints are inactive while open.
            panel.draw(frame, area, self.usage_pending);
            return;
        }
        if let Some(picker) = &self.picker {
            picker.draw(frame, area);
            return;
        }
        frame.render_widget(Paragraph::new(lower), middle);
        if tall > 0 {
            let border = Style::new().fg(if self.busy.is_some() {
                ratatui::style::Color::DarkGray
            } else {
                ACCENT
            });
            let block = Block::new()
                .borders(Borders::TOP | Borders::BOTTOM)
                .border_type(BorderType::Rounded)
                .border_style(border);
            let inside = block.inner(field);
            frame.render_widget(block, field);
            let shown = inside.height as usize;
            let skip = (at.1 + 1).saturating_sub(shown);
            let mut lines: Vec<Line> = rows
                .iter()
                .skip(skip)
                .take(shown)
                .enumerate()
                .map(|(i, row)| {
                    let lead = if i + skip == 0 {
                        Span::styled("› ", bold().fg(ACCENT))
                    } else {
                        Span::raw("  ")
                    };
                    Line::from(vec![lead, Span::raw(row.clone())])
                })
                .collect();
            if self.input.is_empty() {
                let hint = match (self.project, self.busy.is_some()) {
                    (_, true) => t!(
                        "Tulis pesan berikutnya, dikirim setelah tugas ini selesai",
                        "Write the next message. It is sent after this task"
                    ),
                    (true, _) => t!(
                        "Tulis tugas, misalnya: perbaiki tes yang gagal",
                        "Write a task, for example: fix the failing test"
                    ),
                    (false, _) => t!("Tulis pertanyaan", "Write a question"),
                };
                lines = vec![Line::from(vec![
                    Span::styled("› ", bold().fg(ACCENT)),
                    Span::styled(hint, dim()),
                ])];
            }
            frame.render_widget(Paragraph::new(lines), inside);
            if inside.height > 0 {
                let x = (inside.x + 2 + at.0 as u16).min(area.width.saturating_sub(1));
                frame.set_cursor_position(Position::new(x, inside.y + (at.1 - skip) as u16));
            }
        }
        self.draw_status(frame, status);
    }
    fn draw_talk(&mut self, frame: &mut Frame, area: Rect) {
        let mut lines = self.welcome(area.width as usize);
        let mut tight = false;
        for (i, item) in self.items.iter().enumerate() {
            let drawn = self.drawn[i].get_or_insert_with(|| draw_item(item, self.room, self.all));
            let detail = matches!(item, Item::Note(_) | Item::Output { .. });
            if tight && !detail {
                lines.push(Line::default());
            }
            lines.extend(drawn.iter().cloned());
            tight = match item {
                Item::Note(text) => tight || !text.is_empty(),
                Item::Command { .. } => true,
                _ => false,
            };
        }
        self.total = lines.len();
        self.view = area.height as usize;
        self.scroll = self.scroll.min(self.total.saturating_sub(self.view));
        let start = self.total.saturating_sub(self.view + self.scroll);
        let shown: Vec<Line> = lines.into_iter().skip(start).take(self.view).collect();
        frame.render_widget(Paragraph::new(shown), area);
    }
    fn welcome(&self, room: usize) -> Vec<Line<'static>> {
        let about = [
            Line::from(vec![
                Span::styled("NURZA", bold()),
                Span::styled(concat!("  v", env!("CARGO_PKG_VERSION")), dim()),
            ]),
            Line::styled(
                if self.project {
                    t!(
                        "Agen pemrograman · UNH IT Center",
                        "Coding agent · UNH IT Center"
                    )
                } else {
                    t!("Tanya jawab · UNH IT Center", "Questions · UNH IT Center")
                },
                dim(),
            ),
            Line::styled(self.folder.clone(), dim()),
        ];
        let mut lines = vec![Line::default()];
        for (logo, about) in LOGO.iter().zip(about) {
            let mut spans = vec![
                Span::raw("  "),
                Span::styled(*logo, Style::new().fg(ACCENT)),
                Span::raw("   "),
            ];
            spans.extend(about.spans.into_iter().map(|s| s.patch_style(about.style)));
            lines.push(Line::from(spans));
        }
        lines.push(Line::default());
        if self.items.is_empty() && matches!(self.stage, Stage::Ready | Stage::Start) {
            let tips: &[&str] = if self.project {
                &[
                    t!(
                        "Coba: jelaskan struktur proyek ini dan cara menjalankannya",
                        "Try: explain how this project is organized and how to run it"
                    ),
                    t!(
                        "Ketik / untuk perintah, Shift+Tab untuk ganti mode",
                        "Type / for commands, Shift+Tab to change the mode"
                    ),
                    t!(
                        "Simpan pekerjaan di Git sebelum agen mengubah kode",
                        "Commit your work before the agent changes code"
                    ),
                ]
            } else {
                &[
                    t!(
                        "Ini bukan folder proyek, jadi NURZA tidak membaca berkas",
                        "This is not a project folder, so NURZA reads no files"
                    ),
                    t!(
                        "Untuk membaca kode: /folder jalur-proyek",
                        "To read files: /folder path-to-project"
                    ),
                    t!(
                        "Setiap pertanyaan berdiri sendiri",
                        "Each question stands on its own"
                    ),
                ]
            };
            for tip in tips {
                lines.extend(plain(
                    tip,
                    dim(),
                    room,
                    Span::styled("  · ", dim()),
                    Span::raw("    "),
                ));
            }
            lines.push(Line::default());
        }
        lines
    }
    /// What sits between the conversation and the text field.
    fn lower(&self, room: usize, height: usize) -> Text<'static> {
        let mut lines: Vec<Line> = Vec::new();
        let raw = Span::raw("  ");
        if let Some(q) = &self.question {
            lines.push(Line::styled("─".repeat(room), Style::new().fg(ACCENT)));
            lines.extend(plain(&q.text, bold(), room, raw.clone(), raw.clone()));
            for (i, (name, _)) in q.options.iter().enumerate() {
                let on = i == q.chosen;
                let style = if on {
                    Style::new().fg(ACCENT)
                } else {
                    Style::new()
                };
                let lead = Span::styled(if on { "  › " } else { "    " }, style);
                lines.extend(plain(
                    &format!("{}. {name}", i + 1),
                    style,
                    room,
                    lead,
                    Span::raw("       "),
                ));
            }
            lines.push(Line::styled(
                t!(
                    "  ↑↓ pilih · Enter · Esc tolak · PgUp lihat perubahan",
                    "  ↑↓ choose · Enter · Esc refuse · PgUp view changes"
                ),
                dim(),
            ));
            return Text::from(lines);
        }
        match &self.stage {
            Stage::SignIn => {
                lines.push(Line::styled("─".repeat(room), Style::new().fg(ACCENT)));
                lines.push(Line::styled(
                    t!("  Masuk ke NURZA", "  Sign in to NURZA"),
                    bold(),
                ));
                lines.extend(plain(t!("Pakai akun nurza.ai.id kamu. Belum punya? Bisa daftar gratis di halaman yang sama.", "Use your nurza.ai.id account. New here? Create one for free on the same page."), Style::new(), room, raw.clone(), raw.clone()));
                lines.push(Line::default());
                lines.push(Line::styled(
                    t!(
                        "  › Enter untuk membuka browser",
                        "  › Enter to open your browser"
                    ),
                    Style::new().fg(ACCENT),
                ));
                lines.push(Line::styled(
                    t!(
                        "    Ctrl+C dua kali untuk keluar",
                        "    Ctrl+C twice to leave"
                    ),
                    dim(),
                ));
            }
            Stage::Code(code) => {
                lines.push(Line::styled("─".repeat(room), Style::new().fg(ACCENT)));
                lines.push(Line::from(vec![
                    Span::raw(t!(
                        "  Cocokkan kode ini di browser, lalu klik ",
                        "  Compare this code in your browser, then choose "
                    )),
                    Span::styled(t!("Izinkan", "Izinkan (Allow)"), bold()),
                ]));
                lines.push(Line::default());
                lines.push(Line::styled(format!("      {code}"), bold().fg(ACCENT)));
                lines.push(Line::default());
                lines.extend(plain(
                    &format!("{}/{code}", nurza_cli::CONFIRM),
                    dim(),
                    room,
                    raw.clone(),
                    raw.clone(),
                ));
                lines.extend(plain(
                    t!("Berlaku 5 menit. Jangan bagikan. Enter membuka browser lagi, Ctrl+C dua kali untuk keluar.", "Valid for 5 minutes. Do not share it. Enter opens the browser again, Ctrl+C twice to leave."),
                    dim(),
                    room,
                    raw.clone(),
                    raw,
                ));
            }
            Stage::Start => {
                lines.push(Line::styled(t!("  Menghubungkan…", "  Connecting…"), dim()))
            }
            Stage::Ended => lines.push(Line::styled(
                t!("  Tekan Enter untuk keluar", "  Press Enter to leave"),
                bold(),
            )),
            Stage::Ready => {
                if let Some(since) = self.busy {
                    let sign = SPIN[(since.elapsed().as_millis() / 160) as usize % SPIN.len()];
                    let hint = if !self.matches().is_empty() {
                        t!("Esc tutup menu", "Esc close menu")
                    } else if self.stopping {
                        ""
                    } else {
                        t!("Esc hentikan tugas", "Esc stop task")
                    };
                    lines.push(Line::from(vec![
                        Span::styled(format!("{sign} {}…", self.doing), Style::new().fg(ACCENT)),
                        Span::styled(
                            t!(
                                format!("  {} dtk  {hint}", since.elapsed().as_secs()),
                                format!("  {} s  {hint}", since.elapsed().as_secs())
                            ),
                            dim(),
                        ),
                    ]));
                }
            }
        }
        if let Some(task) = &self.queued {
            let first = task.lines().next().unwrap_or_default();
            lines.extend(
                wrap(
                    &[(first.into(), dim())],
                    room,
                    Span::styled(t!("  Berikutnya: ", "  Next: "), dim()),
                    Span::raw("  "),
                )
                .into_iter()
                .take(1),
            );
        }
        let menu = self.matches();
        let selected = self.menu.min(menu.len().saturating_sub(1));
        let visible = height.saturating_sub(7 + lines.len()).max(1);
        let offset = (selected + 1).saturating_sub(visible);
        for (i, (name, about)) in menu.iter().enumerate().skip(offset).take(visible) {
            let on = i == selected;
            let style = if on {
                Style::new().fg(ACCENT).add_modifier(Modifier::BOLD)
            } else {
                Style::new()
            };
            lines.push(Line::from(vec![
                Span::styled(format!("{} {name:<10}", if on { "›" } else { " " }), style),
                Span::styled(format!(" {about}"), dim()),
            ]));
        }
        Text::from(lines)
    }
    fn draw_status(&self, frame: &mut Frame, area: Rect) {
        let mut spans = vec![Span::raw("  ")];
        let mut right = String::new();
        if let Some((text, _)) = &self.flash {
            spans.push(Span::styled(text.clone(), Style::new().fg(WARN)));
        } else if self.question.is_none() && !self.matches().is_empty() {
            spans.push(Span::styled(
                {
                    let count = self.matches().len();
                    let at = self.menu.min(count - 1) + 1;
                    t!(
                        format!(
                            "{at}/{count} · ↑↓ pilih · Enter jalankan · Tab lengkapi · Esc tutup"
                        ),
                        format!("{at}/{count} · ↑↓ select · Enter run · Tab complete · Esc close")
                    )
                },
                dim(),
            ));
        } else if self.scroll > 0 {
            spans.push(Span::styled(
                t!(
                    format!("↑ {} baris di atas · PgDn kembali ke bawah", self.scroll),
                    format!("↑ {} lines up · PgDn to return", self.scroll)
                ),
                dim(),
            ));
        } else if self.project {
            let (name, style) = label(self.mode);
            spans.push(Span::styled(name, style));
            spans.push(Span::styled(
                t!(" · Shift+Tab ganti", " · Shift+Tab changes"),
                dim(),
            ));
            if matches!(self.stage, Stage::Ready) && !self.sandbox {
                spans.push(Span::styled(
                    t!(" · tanpa sandbox", " · no sandbox"),
                    Style::new().fg(WARN),
                ));
            }
            if !self.changed.is_empty() {
                right = t!(
                    format!("{} berkas berubah · ", self.changed.len()),
                    format!("Files changed: {} · ", self.changed.len())
                );
            }
        } else {
            spans.push(Span::styled(t!("tanya jawab", "questions"), dim()));
        }
        right.push_str(&format!("effort {} · ", self.effort.name()));
        right.push_str(t!("/ perintah  ", "/ commands  "));
        let used: usize = spans.iter().map(|s| width(&s.content)).sum();
        let gap = (area.width as usize).saturating_sub(used + width(&right));
        if gap > 0 {
            spans.push(Span::raw(" ".repeat(gap)));
            spans.push(Span::styled(right, dim()));
        }
        frame.render_widget(Paragraph::new(Line::from(spans)), area);
    }
}

impl UsagePopup {
    fn draw(&mut self, frame: &mut Frame, area: Rect, pending: bool) {
        let width = area.width.min(92);
        let report = if pending {
            t!("Memuat pemakaian…", "Loading usage…")
        } else {
            &self.report
        };
        let style = if self.failed {
            Style::new().fg(BAD)
        } else {
            Style::new()
        };
        let mut lines = plain(
            report,
            style,
            width.saturating_sub(3).into(),
            Span::raw(" "),
            Span::raw(" "),
        );
        let height = area.height.min((lines.len() + 3).clamp(5, 30) as u16);
        let bounds = Rect::new(
            area.x + (area.width - width) / 2,
            area.y + (area.height - height) / 2,
            width,
            height,
        );
        let block = Block::bordered()
            .border_type(BorderType::Rounded)
            .border_style(Style::new().fg(ACCENT))
            .title(Span::styled(t!(" Pemakaian ", " Usage "), bold()));
        let inner = block.inner(bounds);
        self.page = inner.height.saturating_sub(1) as usize;
        let max = lines.len().saturating_sub(self.page);
        self.offset = self.offset.min(max);
        let mut visible: Vec<_> = lines.drain(self.offset..).take(self.page).collect();
        visible.resize(self.page, Line::default());
        let mut hint = t!(" Esc tutup", " Esc close").to_owned();
        if max > 0 {
            hint += &format!("  ↑↓  {}/{}", self.offset + 1, max + 1);
        }
        visible.push(Line::styled(hint, bold().fg(ACCENT)));
        frame.render_widget(Clear, bounds);
        frame.render_widget(Paragraph::new(visible).block(block), bounds);
    }
}

fn draw_item(item: &Item, room: usize, all: bool) -> Vec<Line<'static>> {
    let dot = |style: Style| Span::styled("● ", style);
    let under = Span::styled("  ⎿ ", dim());
    let deep = Span::raw("    ");
    let mut lines = match item {
        Item::User(text) => plain(
            text,
            bold(),
            room,
            Span::styled("› ", bold().fg(ACCENT)),
            Span::raw("  "),
        ),
        Item::Answer(text) => markdown(text, room),
        // An empty note only separates two answers.
        Item::Note(text) if text.is_empty() => return vec![],
        Item::Note(text) => return plain(text, dim(), room, under, deep),
        Item::Problem(text) => plain(
            text,
            Style::new().fg(BAD),
            room,
            dot(Style::new().fg(BAD)),
            Span::raw("  "),
        ),
        Item::Change {
            name,
            action,
            lines,
            more,
            full,
        } => {
            let count = |sign| lines.iter().filter(|(s, _)| *s == sign).count();
            let verb = match action.as_str() {
                "create" => t!("Buat", "Create"),
                "delete" => t!("Hapus", "Delete"),
                _ => t!("Ubah", "Edit"),
            };
            let title = [
                (format!("{verb} "), bold()),
                (name.clone(), Style::new()),
                (format!("  +{}", count('+')), Style::new().fg(GOOD)),
                (format!(" -{}", count('-')), Style::new().fg(BAD)),
            ];
            let mut out = wrap(&title, room, dot(Style::new().fg(GOOD)), Span::raw("  "));
            let limit = if all || *full { usize::MAX } else { 24 };
            for (sign, text) in lines.iter().take(limit) {
                let style = match sign {
                    '+' => Style::new().fg(GOOD),
                    '-' => Style::new().fg(BAD),
                    _ => dim(),
                };
                let sign = if *sign == '@' { ' ' } else { *sign };
                out.extend(wrap(
                    &[(text.clone(), style)],
                    room,
                    Span::styled(format!("    {sign} "), style),
                    Span::raw("      "),
                ));
            }
            let hidden = lines.len().saturating_sub(limit) as u64;
            if hidden + more > 0 {
                let hint = if hidden > 0 {
                    t!(" · Ctrl+O lihat semua", " · Ctrl+O shows all")
                } else {
                    ""
                };
                out.push(Line::styled(
                    t!(
                        format!("    … {} baris lagi{hint}", hidden + more),
                        format!("    … {} more lines{hint}", hidden + more)
                    ),
                    dim(),
                ));
            }
            out
        }
        Item::Command {
            text,
            reason,
            elevated,
        } => {
            let color = Style::new().fg(if *elevated { WARN } else { ACCENT });
            let mut out = plain(
                &format!("$ {text}"),
                Style::new(),
                room,
                dot(color),
                Span::raw("    "),
            );
            if *elevated {
                out.push(Line::styled(
                    t!(
                        "  ⎿ Akses penuh ke proyek asli dan akunmu",
                        "  ⎿ Full access to the real project and your account"
                    ),
                    Style::new().fg(WARN),
                ));
            }
            if !reason.is_empty() {
                out.extend(plain(reason, dim(), room, under, deep));
            }
            // The result follows directly.
            return out;
        }
        Item::Output {
            text,
            summary,
            good,
        } => {
            let rows: Vec<&str> = text.lines().collect();
            let limit = if all {
                usize::MAX
            } else if *good {
                5
            } else {
                16
            };
            let hidden = rows.len().saturating_sub(limit);
            let mut out = Vec::new();
            if hidden > 0 {
                out.push(Line::styled(
                    t!(
                        format!("    … {hidden} baris · Ctrl+O lihat semua"),
                        format!("    … {hidden} lines · Ctrl+O to expand")
                    ),
                    dim(),
                ));
            }
            for row in &rows[hidden..] {
                out.extend(wrap(
                    &[((*row).into(), dim())],
                    room,
                    deep.clone(),
                    deep.clone(),
                ));
            }
            let style = Style::new().fg(if *good { GOOD } else { BAD });
            out.extend(plain(
                summary,
                style,
                room,
                Span::styled("  ⎿ ", style),
                deep,
            ));
            out
        }
        Item::Plan(steps) => {
            let mut out = vec![Line::from(vec![
                dot(Style::new().fg(ACCENT)),
                Span::styled(t!("Rencana", "Plan"), bold()),
            ])];
            for (text, status) in steps {
                let (sign, style) = match status.as_str() {
                    "done" => ("  ✓ ", Style::new().fg(GOOD)),
                    "active" => ("  › ", bold().fg(ACCENT)),
                    _ => ("  ○ ", dim()),
                };
                let body = if status == "active" { bold() } else { dim() };
                out.extend(plain(
                    text,
                    body,
                    room,
                    Span::styled(sign, style),
                    deep.clone(),
                ));
            }
            out
        }
        Item::Help => {
            let mut out = vec![Line::styled(t!("  Pintasan", "  Shortcuts"), bold())];
            for (key, what) in [
                ("Enter", t!("Kirim", "Send")),
                ("Ctrl+J, Alt+Enter", t!("Baris baru", "New line")),
                ("Shift+Tab", t!("Ganti mode", "Change the mode")),
                (
                    "Esc",
                    t!(
                        "Tutup menu, tolak izin, atau hentikan tugas",
                        "Close menu, refuse a request, or stop task"
                    ),
                ),
                (
                    "Ctrl+C",
                    t!("Hentikan. Dua kali untuk keluar", "Stop. Twice to leave"),
                ),
                (
                    t!("PgUp, PgDn, roda", "PgUp, PgDn, wheel"),
                    t!("Gulir percakapan", "Scroll the conversation"),
                ),
                (
                    "Ctrl+O",
                    t!("Tampilkan keluaran lengkap", "Show full output"),
                ),
                (
                    "Ctrl+P, Ctrl+N",
                    t!(
                        "Pesan sebelumnya dan berikutnya",
                        "Previous and next message"
                    ),
                ),
                (
                    "/resume",
                    t!(
                        "Lanjutkan percakapan. Juga: nurza --continue",
                        "Continue a conversation. Also: nurza --continue"
                    ),
                ),
                (
                    t!("/salin", "/copy"),
                    t!(
                        "Tampilkan percakapan untuk disalin",
                        "Show the conversation so you can copy it"
                    ),
                ),
            ] {
                out.push(Line::from(vec![
                    Span::raw(format!("  {key:<20}")),
                    Span::styled(what, dim()),
                ]));
            }
            out
        }
    };
    lines.push(Line::default());
    lines
}
