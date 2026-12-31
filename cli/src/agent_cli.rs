//! `nurza agent` and `nurza undo`. Connects the agent to the signed-in account.
use crate::{
    api::Api,
    connect, current,
    screen::{attended, tell},
    signed_in,
    tui::Opening,
};
use nurza_cli::t;
use nurza_cli::{
    CONFIRM, LOGIN, Outcome,
    agent::{
        Agent, Brain, Choice, Effort, Mode, PreviewAction, Reply, STOPPED, Screen,
        bridge::{Message, Panel, VERSION, listen, pair, serve},
        project::Project,
        sessions::{self, Sessions},
        shell::Shell,
        ui::Terminal,
    },
    prompt,
};
use serde_json::{Value, json};
use std::{
    cell::Cell,
    fs,
    io::{self, IsTerminal, Write},
    path::PathBuf,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
        mpsc::{RecvTimeoutError, channel},
    },
    thread,
    time::Duration,
};

static STOP: AtomicBool = AtomicBool::new(false);
static WORKING: AtomicBool = AtomicBool::new(false);

struct Remote {
    effort: Cell<Effort>,
    api: Arc<Api>,
    token: String,
}
/// Run a request on its own thread, so Stop ends the wait at once.
fn watched<T: Send + 'static>(
    work: impl FnOnce(&mut dyn FnMut(&str) -> Outcome<()>) -> Outcome<T> + Send + 'static,
    update: &mut dyn FnMut(&str),
) -> Outcome<T> {
    enum Event<T> {
        Text(String),
        End(Outcome<T>),
    }
    let (send, receive) = channel();
    thread::spawn(move || {
        let result = work(&mut |text| send.send(Event::Text(text.into())).map_err(|_| STOPPED));
        let _ = send.send(Event::End(result));
    });
    loop {
        if STOP.load(Ordering::SeqCst) {
            return Err(STOPPED);
        }
        match receive.recv_timeout(Duration::from_millis(50)) {
            Ok(Event::Text(text)) => update(&text),
            Ok(Event::End(result)) => return result,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return Err(nurza_cli::NETWORK),
        }
    }
}
impl Brain for Remote {
    fn set_effort(&self, level: Effort) {
        self.effort.set(level);
    }
    fn usage(&self) -> Outcome<String> {
        self.api.usage(&self.token)
    }
    fn step(&self, mut body: Value, update: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        // Klien lama dan server lama sama-sama memakai medium untuk agen.
        if self.effort.get() != Effort::Medium {
            body["effort"] = self.effort.get().name().into();
        }
        let (api, token) = (self.api.clone(), self.token.clone());
        watched(move |show| api.step(&token, body, show), update)
    }
}
fn home() -> Outcome<PathBuf> {
    std::env::home_dir().filter(|p| p.is_dir()).ok_or(t!(
        "Folder pengguna tidak ditemukan.",
        "The user folder was not found."
    ))
}
fn show(error: String) -> &'static str {
    tell(&error);
    t!("Agen tidak dijalankan.", "The agent was not started.")
}
/// The user's own folder is not a project.
pub fn at_home() -> bool {
    let real = |p: PathBuf| p.canonicalize().ok();
    let folder = std::env::current_dir().ok().and_then(real);
    folder.is_some() && folder == home().ok().and_then(real)
}
fn open() -> Outcome<Project> {
    let folder = std::env::current_dir().map_err(|_| {
        t!(
            "Folder kerja tidak tersedia.",
            "The working folder is not available."
        )
    })?;
    Project::open(&folder, &home()?).map_err(show)
}

const HELP: &str =
    "Perintah: /auto  /edit  /tanya  /rencana  /preview  /undo  /baru  /bantuan  /exit
/resume  /rename  /compact  /context  /diff  /review  /export  /usage  /effort  /mcp
Ctrl+C menghentikan langkah yang berjalan.";

/// First signal stops the task. Another, or one while idle, leaves.
fn signals(notice: &'static str) -> Outcome<()> {
    ctrlc::set_handler(move || {
        if !WORKING.load(Ordering::SeqCst) || STOP.swap(true, Ordering::SeqCst) {
            crate::tui::leave();
            nurza_cli::agent::stop_previews_on_exit();
            std::process::exit(130);
        }
        if !crate::tui::active() {
            tell(notice);
        }
    })
    .map_err(|_| t!("Ctrl+C tidak dapat disiapkan.", "Ctrl+C cannot be set up."))
}
/// The agent for an editor panel. Nothing but JSON lines goes to stdout.
fn bridge() -> Outcome<()> {
    signals(t!("Menghentikan.", "Stopping."))?;
    report(
        &mut Panel::new(io::stdout(), listen(io::stdin(), &STOP)),
        |panel| attached(panel, None, None),
    )
}
/// Tell the other side why the work ended.
fn report<W: Write>(
    panel: &mut Panel<W>,
    work: impl FnOnce(&mut Panel<W>) -> Outcome<()>,
) -> Outcome<()> {
    let result = work(panel);
    if let Err(message) = result {
        let code = if message == LOGIN { "login" } else { "failed" };
        panel.emit(json!({"type":"failed","version":VERSION,"code":code,"message":nurza_cli::lang::tr(message)}));
    }
    result
}
/// The saved sign-in, or a new one. None if the user closed the panel.
fn panel_token<W: Write>(api: &Api, panel: &mut Panel<W>) -> Outcome<Option<String>> {
    if let Some((token, _)) = current(api)? {
        return Ok(Some(token));
    }
    panel.emit(json!({"type":"signin","version":VERSION}));
    loop {
        match panel.wait() {
            Message::Login => break,
            Message::Close => return Ok(None),
            _ => {}
        }
    }
    // The other side ends this process to cancel a pending code.
    let (token, _) = connect(api, |code| {
        panel.emit(json!({"type":"code","code":code,"url":CONFIRM}))
    })?;
    Ok(Some(token))
}
/// Conversations stay on this computer unless the user turns this off.
fn remember(agent: &mut Agent, token: &str) -> Outcome<()> {
    sessions::expire(&home()?);
    if std::env::var_os("NURZA_NO_HISTORY").is_none_or(|v| v.is_empty() || v == "0") {
        let sessions = Sessions::open(&home()?, token, &agent.project.root);
        sessions.tidy();
        agent.sessions = Some(sessions);
    }
    Ok(())
}
fn bind_usage(source: &crate::tui::UsageSource, api: &Arc<Api>, token: &str) {
    let (api, token) = (api.clone(), token.to_owned());
    source.bind(move || api.usage(&token));
}

fn attached<W: Write>(
    panel: &mut Panel<W>,
    selected: Option<PathBuf>,
    usage: Option<&crate::tui::UsageSource>,
) -> Outcome<()> {
    fn refuse<W: Write>(panel: &mut Panel<W>, error: String) -> &'static str {
        panel.emit(json!({"type":"note","text":error}));
        t!(
            "Agen tidak dijalankan di folder ini.",
            "The agent was not started in this folder."
        )
    }
    let folder = std::env::current_dir().map_err(|_| {
        t!(
            "Folder kerja tidak tersedia.",
            "The working folder is not available."
        )
    })?;
    let project = Project::open(selected.as_deref().unwrap_or(&folder), &home()?)
        .map_err(|e| refuse(panel, e))?;
    let api = Arc::new(Api::new()?);
    let Some(token) = panel_token(&api, panel)? else {
        return Ok(());
    };
    trust(&project, false, panel)?;
    if let Some(source) = usage {
        bind_usage(source, &api, &token);
    }
    let shell = Shell::new(&project.root, &home()?).map_err(|e| refuse(panel, e))?;
    project.tidy();
    let brain = Remote {
        api,
        token,
        effort: Cell::new(Effort::Medium),
    };
    let mut agent = Agent::new(project, shell, Mode::Ask, &STOP);
    agent.mcp = nurza_cli::agent::mcp::Catalog::load(&agent.project.root);
    // The editor panel has its own conversation view.
    if usage.is_some() {
        remember(&mut agent, &brain.token)?;
    }
    serve(&mut agent, &brain, panel, &STOP, &WORKING)
}
/// Questions without a project. Each one is a new temporary conversation.
fn questions<W: Write>(panel: &mut Panel<W>, usage: &crate::tui::UsageSource) -> Outcome<()> {
    let api = Arc::new(Api::new()?);
    let Some(token) = panel_token(&api, panel)? else {
        return Ok(());
    };
    bind_usage(usage, &api, &token);
    let mut effort = Effort::Low;
    panel.emit(json!({"type":"ready","version":VERSION,"mode":"chat"}));
    loop {
        match panel.wait() {
            Message::Close => return Ok(()),
            Message::Usage => panel.usage(api.usage(&token)),
            Message::Effort(level) => effort = level,
            Message::Task(text) => {
                panel.begin(&STOP);
                WORKING.store(true, Ordering::SeqCst);
                let result = prompt(&text, None).and_then(|question| {
                    let (api, token) = (api.clone(), token.clone());
                    watched(
                        move |show| api.ask_with_effort(&token, &question, effort, show),
                        &mut |text| panel.text(text),
                    )
                });
                WORKING.store(false, Ordering::SeqCst);
                panel.text_end();
                panel.emit(
                    json!({"type":"done","ok":result.is_ok(),"message":result.err().map(nurza_cli::lang::tr),
                    "changed":[],"mode":"chat"}),
                );
                if result == Err(LOGIN) {
                    return result;
                }
            }
            _ => {}
        }
    }
}
/// Open the full-screen view on top of the same agent.
fn full_screen(
    start: Mode,
    task: String,
    mut opening: Option<Opening>,
    project: bool,
) -> Outcome<()> {
    signals(t!("Menghentikan.", "Stopping."))?;
    let folder = std::env::current_dir().map_err(|_| {
        t!(
            "Folder kerja tidak tersedia.",
            "The working folder is not available."
        )
    })?;
    let (mut folder, mut project, mut mode, mut task) = (folder, project, start, task);
    loop {
        STOP.store(false, Ordering::SeqCst);
        let (control, inbox) = pair(&STOP);
        let selected = folder.clone();
        let next = crate::tui::run(
            control,
            mode,
            task,
            opening.take(),
            &folder,
            project,
            move |events, usage| {
                let mut panel = Panel::new(events, inbox);
                let _ = if project {
                    report(&mut panel, |panel| {
                        attached(panel, Some(selected), Some(&usage))
                    })
                } else {
                    report(&mut panel, |panel| questions(panel, &usage))
                };
            },
        )?;
        let Some(next) = next else { return Ok(()) };
        // Jangan bawa izin otomatis atau percakapan ke proyek lain.
        folder = next;
        project = true;
        mode = Mode::Ask;
        task = String::new();
    }
}
pub fn chat() -> Outcome<()> {
    full_screen(Mode::Ask, String::new(), None, false)
}

pub fn agent(args: &[String]) -> Outcome<()> {
    if args == ["--bridge"] {
        return bridge();
    }
    let (mut mode, mut yes, mut plain) = (Mode::Ask, false, false);
    let (mut options, mut words) = (true, Vec::new());
    let mut opening = None;
    for arg in args {
        match arg.as_str() {
            "--continue" | "-c" if options => opening = Some(Opening::Latest),
            "--resume" | "-r" if options => opening = Some(Opening::Pick),
            id if options && opening == Some(Opening::Pick) && sessions::valid(id) => {
                opening = Some(Opening::Saved(id.into()));
            }
            "--auto" if options => mode = Mode::Auto,
            "--edit" if options => mode = Mode::Edit,
            "--plan" if options => mode = Mode::Plan,
            "--yes" if options => yes = true,
            "--plain" if options => plain = true,
            "--" if options => options = false,
            option if options && option.starts_with('-') => {
                return Err(t!(
                    "Opsi tidak dikenal. Lihat 'nurza --help'.",
                    "Unknown option. See 'nurza --help'."
                ));
            }
            _ => words.push(arg.as_str()),
        }
    }
    let task = words.join(" ");
    let interactive = attended() && io::stdout().is_terminal();
    if !interactive && (task.trim().is_empty() || !yes || mode == Mode::Ask) {
        return Err(t!(
            "Tanpa terminal interaktif, pakai: nurza agent --auto --yes \"tugas\".",
            "Without an interactive terminal, use: nurza agent --auto --yes \"task\"."
        ));
    }
    if interactive && !plain && !yes && crate::tui::supported() {
        return full_screen(mode, task, opening, true);
    }
    // There is no list to choose from here, and a new conversation would
    // silently lack the context the task relies on.
    if opening == Some(Opening::Pick) && !task.trim().is_empty() {
        return Err(t!(
            "Tambahkan ID: nurza --resume ID \"tugas\". Lihat ID dengan 'nurza sessions', atau pakai --continue.",
            "Add an ID: nurza --resume ID \"task\". Find it with 'nurza sessions', or use --continue."
        ));
    }
    let project = open()?;
    let api = Arc::new(Api::new()?);
    let token = signed_in(&api)?;
    let mut screen = Terminal::default();
    trust(&project, yes, &mut screen)?;
    let shell = Shell::new(&project.root, &home()?).map_err(show)?;
    println!(
        "{} · {}\nMode {}",
        screen.paint("1", "NURZA Agent"),
        project.root.display(),
        screen.mode(mode)
    );
    if !shell.sandboxed() {
        println!(
            "{}",
            t!(
                "Sandbox perintah tidak tersedia di sistem ini. Setiap perintah tetap meminta izin.",
                "There is no command sandbox on this system. Every command still asks."
            )
        );
    }
    signals(t!(
        "\nMenghentikan. Tekan Enter jika sedang ditanya, atau Ctrl+C lagi untuk keluar.",
        "\nStopping. Press Enter if a question is open, or Ctrl+C again to leave."
    ))?;
    project.tidy();
    let brain = Remote {
        api,
        token,
        effort: Cell::new(Effort::Medium),
    };
    let mut agent = Agent::new(project, shell, mode, &STOP);
    agent.mcp = nurza_cli::agent::mcp::Catalog::load(&agent.project.root);
    remember(&mut agent, &brain.token)?;
    match &opening {
        Some(Opening::Pick) => listing(&mut agent),
        Some(open) => {
            let id = match open {
                Opening::Saved(id) => Some(id.as_str()),
                _ => None,
            };
            let title = agent.resume(id).map_err(show)?;
            println!("{}", continuing(&title));
        }
        None => {}
    }
    if !task.trim().is_empty() {
        agent.interactive_preview = false;
        let result = work(&mut agent, &task, &brain, &mut screen);
        finish(&agent, &screen);
        return result;
    }
    let help = t!(
        HELP,
        "Commands: /auto  /edit  /ask  /plan  /preview  /undo  /new  /help  /exit\n/resume  /rename  /compact  /context  /diff  /review  /export  /usage  /effort  /mcp\nCtrl+C stops the current step."
    );
    println!("{help}\n");
    loop {
        let prompt = screen.paint("1", t!("agen › ", "agent › "));
        let Some(line) = screen.read(&prompt) else {
            break;
        };
        match line.trim() {
            "" => {}
            "/exit" | "/keluar" | "/quit" => break,
            "/resume" | "/lanjut" | "/continue" => listing(&mut agent),
            cmd if cmd.starts_with("/resume ") => {
                let wanted = cmd[8..].trim();
                // The number from the list, or the id itself.
                let id = wanted
                    .parse::<usize>()
                    .ok()
                    .filter(|_| !sessions::valid(wanted));
                let id = match id {
                    Some(n) => agent
                        .conversations()
                        .ok()
                        .and_then(|list| list.get(n.checked_sub(1)?).map(|s| s.id.clone())),
                    None => Some(wanted.to_owned()),
                };
                match agent.resume(Some(id.as_deref().unwrap_or_default())) {
                    Ok(title) => {
                        if matches!(agent.mode, Mode::Edit | Mode::Auto) {
                            agent.mode = Mode::Ask;
                        }
                        println!("{}\nMode {}", continuing(&title), screen.mode(agent.mode));
                    }
                    Err(e) => println!("{e}"),
                }
            }
            cmd if cmd == "/rename" || cmd.starts_with("/rename ") => {
                println!("{}", agent.rename(&cmd[7..]).unwrap_or_else(|e| e))
            }
            "/context" => println!("{}", agent.room()),
            "/export" => println!("{}", agent.export().unwrap_or_else(|e| e)),
            "/diff" => {
                if !agent.diff(&mut screen) {
                    println!(
                        "{}",
                        t!(
                            "Belum ada berkas yang berubah di sesi ini.",
                            "No files changed in this session yet."
                        )
                    );
                }
            }
            command @ ("/compact" | "/review") => {
                STOP.store(false, Ordering::SeqCst);
                WORKING.store(true, Ordering::SeqCst);
                let result = if command == "/review" {
                    agent.review(&brain, &mut screen)
                } else {
                    agent.compact(&brain, &mut screen)
                };
                WORKING.store(false, Ordering::SeqCst);
                if let Err(error) = result {
                    println!("{}", nurza_cli::lang::tr(error));
                }
            }
            cmd if cmd == "/preview" || cmd.starts_with("/preview ") => {
                let Some(action) = PreviewAction::parse(cmd) else {
                    println!("/preview [status | logs | stop | static]");
                    continue;
                };
                STOP.store(false, Ordering::SeqCst);
                WORKING.store(true, Ordering::SeqCst);
                let result = agent.preview_action(action, &mut screen);
                WORKING.store(false, Ordering::SeqCst);
                println!("{}", result.unwrap_or_else(|message| message));
            }
            "/mcp" => println!("{}", agent.mcp.status()),
            "/usage" => println!(
                "{}",
                brain
                    .usage()
                    .unwrap_or_else(|e| nurza_cli::lang::tr(e).into())
            ),
            "/effort" => println!("Effort: {}", brain.effort.get().name()),
            cmd if cmd.starts_with("/effort ") => match Effort::parse(cmd[8..].trim()) {
                Some(level) => {
                    brain.set_effort(level);
                    println!("Effort: {}", level.name());
                }
                None => println!("/effort low | medium | high"),
            },
            "/bantuan" | "/help" => println!("{help}"),
            "/baru" | "/new" | "/clear" => {
                agent.forget();
                println!("{}", t!("Percakapan baru.", "New conversation."))
            }
            "/undo" => {
                if let Err(e) = restore(&mut agent.project, &mut screen, false) {
                    println!("{e}")
                }
            }
            command @ ("/auto" | "/edit" | "/tanya" | "/rencana" | "/ask" | "/plan") => {
                agent.mode = match command {
                    "/auto" => Mode::Auto,
                    "/edit" => Mode::Edit,
                    "/tanya" | "/ask" => Mode::Ask,
                    _ => Mode::Plan,
                };
                println!("Mode {}", screen.mode(agent.mode))
            }
            other if other.starts_with('/') => println!("{help}"),
            task => match work(&mut agent, task, &brain, &mut screen) {
                Err(LOGIN) => {
                    finish(&agent, &screen);
                    return Err(LOGIN);
                }
                Err(error) => println!("{}", nurza_cli::lang::tr(error)),
                Ok(()) => {}
            },
        }
    }
    finish(&agent, &screen);
    Ok(())
}
fn continuing(title: &str) -> String {
    t!(
        format!("Melanjutkan: {title}\nBerkas bisa sudah berubah sejak percakapan ini."),
        format!("Continuing: {title}\nFiles may have changed since this conversation.")
    )
}
/// The saved conversations of this folder, for the line-by-line display.
fn listing(agent: &mut Agent) {
    match agent.conversations() {
        Ok(list) if list.is_empty() => println!(
            "{}",
            t!(
                "Belum ada percakapan tersimpan di folder ini.",
                "This folder has no saved conversation yet."
            )
        ),
        Ok(list) => {
            for (i, s) in list.iter().enumerate() {
                println!("{:>3}. {}  ({})", i + 1, s.title, s.id);
            }
            println!(
                "{}",
                t!(
                    "Buka dengan /resume nomor.",
                    "Open one with /resume number."
                )
            );
        }
        Err(error) => println!("{error}"),
    }
}
/// The next person to sign in on this computer must not see these.
pub fn forget_all() -> Outcome<()> {
    sessions::clear(&home()?).map_err(|_| {
        t!(
            "Sudah keluar, tetapi percakapan tersimpan gagal dihapus. Hapus folder ~/.nurza/sessions.",
            "Signed out, but the saved conversations could not be deleted. Delete the folder ~/.nurza/sessions."
        )
    })
}
/// `nurza sessions` lists this folder. `nurza sessions clear` removes all.
pub fn saved(args: &[String]) -> Outcome<()> {
    match args {
        [] => {
            let root = open()?.root;
            let token = crate::store::load()?.ok_or(LOGIN)?;
            let list = Sessions::open(&home()?, &token, &root).list();
            if list.is_empty() {
                println!(
                    "{}",
                    t!(
                        "Belum ada percakapan tersimpan di folder ini.",
                        "This folder has no saved conversation yet."
                    )
                );
            }
            for s in list {
                println!("{}  {}", s.id, s.title);
            }
            Ok(())
        }
        [one, rest @ ..] if one == "clear" && (rest.is_empty() || rest == ["--yes"]) => {
            if rest.is_empty() {
                if !attended() {
                    return Err(t!(
                        "Tanpa terminal interaktif, pakai: nurza sessions clear --yes.",
                        "Without an interactive terminal, use: nurza sessions clear --yes."
                    ));
                }
                let question = t!(
                    "Hapus semua percakapan tersimpan dari setiap folder?",
                    "Delete the saved conversations of every folder?"
                );
                if Terminal::default().ask(question, None) != Choice::Yes {
                    return Err(t!("Dibatalkan.", "Canceled."));
                }
            }
            sessions::clear(&home()?).map_err(|_| {
                t!(
                    "Percakapan tersimpan gagal dihapus.",
                    "Could not delete the saved conversations."
                )
            })?;
            println!(
                "{}",
                t!(
                    "Semua percakapan tersimpan di perangkat ini dihapus.",
                    "All saved conversations on this computer were deleted."
                )
            );
            Ok(())
        }
        _ => Err("nurza sessions | nurza sessions clear [--yes]"),
    }
}
fn work(agent: &mut Agent, task: &str, brain: &Remote, screen: &mut Terminal) -> Outcome<()> {
    STOP.store(false, Ordering::SeqCst);
    WORKING.store(true, Ordering::SeqCst);
    let result = agent.task(task, brain, screen);
    WORKING.store(false, Ordering::SeqCst);
    screen.text_end();
    result
}
fn finish(agent: &Agent, screen: &Terminal) {
    let changed = agent.project.changed();
    if !changed.is_empty() {
        println!(
            "{}",
            t!(
                format!(
                    "{}\n  {}\nTinjau dengan git diff. Kembalikan dengan 'nurza undo'.",
                    screen.paint(
                        "1",
                        &t!(
                            format!("{} berkas berubah", changed.len()),
                            format!("Files changed: {}", changed.len())
                        )
                    ),
                    changed.join("\n  ")
                ),
                format!(
                    "{}\n  {}\nReview with git diff. Restore with 'nurza undo'.",
                    screen.paint(
                        "1",
                        &t!(
                            format!("{} berkas berubah", changed.len()),
                            format!("Files changed: {}", changed.len())
                        )
                    ),
                    changed.join("\n  ")
                )
            )
        );
    }
}
/// Reading a project sends parts of it to the service. Ask once per folder.
fn trust(project: &Project, yes: bool, screen: &mut dyn Screen) -> Outcome<()> {
    let list = home()?.join(".nurza/folders.json");
    let mut known: Vec<String> = fs::read(&list)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default();
    let name = project.root.to_string_lossy().into_owned();
    if yes || known.contains(&name) {
        return Ok(());
    }
    screen.text(&t!(format!(
        "Folder: {name}\nNURZA akan membaca berkas di folder ini dan mengirim bagian yang diperlukan ke layanan NURZA dan penyedia modelnya. Berkas .env, kunci dan kredensial dilewati. Penyaring tidak sempurna, jadi pakai hanya untuk kode yang boleh dibagikan."
    ), format!(
        "Folder: {name}\nNURZA will read files in this folder and send the parts it needs to the NURZA service and its model provider. It skips .env files, keys and credentials. The filter is not perfect, so use it only for code you may share."
    )));
    screen.text_end();
    if screen.ask(t!("Percayai folder ini?", "Trust this folder?"), None) != Choice::Yes {
        return Err(t!(
            "Dibatalkan. Tidak ada berkas yang dibaca.",
            "Canceled. No files were read."
        ));
    }
    known.push(name);
    let saved = list
        .parent()
        .map(fs::create_dir_all)
        .and_then(|_| serde_json::to_vec(&known).ok())
        .is_some_and(|bytes| fs::write(&list, bytes).is_ok());
    if !saved {
        screen.note(t!(
            "Pilihan ini tidak tersimpan dan akan ditanya lagi.",
            "This choice was not saved and will be asked again."
        ));
    }
    Ok(())
}
fn restore(project: &mut Project, screen: &mut Terminal, yes: bool) -> Outcome<()> {
    let names = project.last_changes();
    if names.is_empty() {
        return Err(t!(
            "Belum ada perubahan agen yang bisa dikembalikan.",
            "There are no agent changes to undo."
        ));
    }
    println!(
        "{}",
        t!(
            format!("Sesi terakhir mengubah:\n  {}", names.join("\n  ")),
            format!("The latest session changed:\n  {}", names.join("\n  "))
        )
    );
    if !yes && screen.ask(t!("Kembalikan semuanya?", "Restore everything?"), None) != Choice::Yes {
        return Err(t!("Dibatalkan.", "Canceled."));
    }
    let (restored, skipped) = project.undo().map_err(show)?;
    println!(
        "{}",
        t!(
            format!("{} berkas dikembalikan.", restored.len()),
            format!("{} file(s) restored.", restored.len())
        )
    );
    if !skipped.is_empty() {
        println!(
            "{}",
            t!(
                format!(
                    "Dilewati karena sudah berubah lagi:\n  {}",
                    skipped.join("\n  ")
                ),
                format!(
                    "Skipped because they changed again:\n  {}",
                    skipped.join("\n  ")
                )
            )
        );
    }
    Ok(())
}
pub fn undo(args: &[String]) -> Outcome<()> {
    let yes = match args {
        [] => false,
        [one] if one == "--yes" => true,
        _ => {
            return Err(t!(
                "Gunakan 'nurza undo' di folder proyek.",
                "Use 'nurza undo' in the project folder."
            ));
        }
    };
    restore(&mut open()?, &mut Terminal::default(), yes)
}
