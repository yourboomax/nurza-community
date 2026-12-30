//! `nurza agent` and `nurza undo`. Connects the agent to the signed-in account.
use crate::{
    api::Api,
    connect, current,
    screen::{attended, tell},
    signed_in,
};
use nurza_cli::{
    CONFIRM, LOGIN, Outcome,
    agent::{
        Agent, Brain, Choice, Mode, Reply, STOPPED, Screen,
        bridge::{Message, Panel, VERSION, listen, serve},
        project::Project,
        shell::Shell,
        ui::Terminal,
    },
};
use serde_json::{Value, json};
use std::{
    fs,
    io::{self, IsTerminal},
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
    api: Arc<Api>,
    token: String,
}
enum Event {
    Text(String),
    End(Outcome<Reply>),
}
impl Brain for Remote {
    /// The request runs on its own thread so Ctrl+C can end the wait at once.
    fn step(&self, body: Value, update: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        let (send, receive) = channel();
        let (api, token) = (self.api.clone(), self.token.clone());
        thread::spawn(move || {
            let result = api.step(&token, body, |text| {
                send.send(Event::Text(text.into())).map_err(|_| STOPPED)
            });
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
}
fn home() -> Outcome<PathBuf> {
    std::env::home_dir()
        .filter(|p| p.is_dir())
        .ok_or("Folder pengguna tidak ditemukan.")
}
fn show(error: String) -> &'static str {
    tell(&error);
    "Agen tidak dijalankan."
}
/// The user's own folder is not a project.
pub fn at_home() -> bool {
    let real = |p: PathBuf| p.canonicalize().ok();
    let folder = std::env::current_dir().ok().and_then(real);
    folder.is_some() && folder == home().ok().and_then(real)
}
fn open() -> Outcome<Project> {
    let folder = std::env::current_dir().map_err(|_| "Folder kerja tidak tersedia.")?;
    Project::open(&folder, &home()?).map_err(show)
}

const HELP: &str = "Perintah: /auto  /edit  /tanya  /rencana  /undo  /baru  /bantuan  /exit
Ctrl+C menghentikan langkah yang berjalan.";

/// First signal stops the task. Another, or one while idle, leaves.
fn signals(notice: &'static str) -> Outcome<()> {
    ctrlc::set_handler(move || {
        if !WORKING.load(Ordering::SeqCst) || STOP.swap(true, Ordering::SeqCst) {
            std::process::exit(130);
        }
        tell(notice);
    })
    .map_err(|_| "Ctrl+C tidak dapat disiapkan.")
}
/// The agent for an editor panel. Nothing but JSON lines goes to stdout.
fn bridge() -> Outcome<()> {
    let mut panel = Panel::new(io::stdout(), listen(io::stdin(), &STOP));
    let result = attached(&mut panel);
    if let Err(message) = result {
        let code = if message == LOGIN { "login" } else { "failed" };
        panel.emit(json!({"type":"failed","version":VERSION,"code":code,"message":message}));
    }
    result
}
fn attached(panel: &mut Panel<io::Stdout>) -> Outcome<()> {
    signals("Menghentikan.")?;
    let refuse = |panel: &mut Panel<io::Stdout>, error: String| {
        panel.emit(json!({"type":"note","text":error}));
        "Agen tidak dijalankan di folder ini."
    };
    let folder = std::env::current_dir().map_err(|_| "Folder kerja tidak tersedia.")?;
    let project = Project::open(&folder, &home()?).map_err(|e| refuse(panel, e))?;
    let api = Arc::new(Api::new()?);
    let token = match current(&api)? {
        Some((token, _)) => token,
        None => {
            panel.emit(json!({"type":"signin","version":VERSION}));
            loop {
                match panel.wait() {
                    Message::Login => break,
                    Message::Close => return Ok(()),
                    _ => {}
                }
            }
            // The editor ends this process to cancel a pending code.
            connect(&api, |code| {
                panel.emit(json!({"type":"code","code":code,"url":CONFIRM}))
            })?
            .0
        }
    };
    trust(&project, false, panel)?;
    let shell = Shell::new(&project.root, &home()?).map_err(|e| refuse(panel, e))?;
    project.tidy();
    let brain = Remote { api, token };
    let mut agent = Agent::new(project, shell, Mode::Ask, &STOP);
    serve(&mut agent, &brain, panel, &STOP, &WORKING)
}

pub fn agent(args: &[String]) -> Outcome<()> {
    if args == ["--bridge"] {
        return bridge();
    }
    let (mut mode, mut yes, mut options, mut words) = (Mode::Ask, false, true, Vec::new());
    for arg in args {
        match arg.as_str() {
            "--auto" if options => mode = Mode::Auto,
            "--edit" if options => mode = Mode::Edit,
            "--plan" if options => mode = Mode::Plan,
            "--yes" if options => yes = true,
            "--" if options => options = false,
            option if options && option.starts_with('-') => {
                return Err("Opsi tidak dikenal. Lihat 'nurza --help'.");
            }
            _ => words.push(arg.as_str()),
        }
    }
    let task = words.join(" ");
    let interactive = attended() && io::stdout().is_terminal();
    if !interactive && (task.trim().is_empty() || !yes || mode == Mode::Ask) {
        return Err("Tanpa terminal interaktif, pakai: nurza agent --auto --yes \"tugas\".");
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
            "Sandbox perintah tidak tersedia di sistem ini. Setiap perintah tetap meminta izin."
        );
    }
    signals("\nMenghentikan. Tekan Enter jika sedang ditanya, atau Ctrl+C lagi untuk keluar.")?;
    project.tidy();
    let brain = Remote { api, token };
    let mut agent = Agent::new(project, shell, mode, &STOP);
    if !task.trim().is_empty() {
        let result = work(&mut agent, &task, &brain, &mut screen);
        finish(&agent, &screen);
        return result;
    }
    println!("{HELP}\n");
    loop {
        let prompt = screen.paint("1", "agen › ");
        let Some(line) = screen.read(&prompt) else {
            break;
        };
        match line.trim() {
            "" => {}
            "/exit" | "/keluar" => break,
            "/bantuan" | "/help" => println!("{HELP}"),
            "/baru" => {
                agent.forget();
                println!("Percakapan baru.")
            }
            "/undo" => {
                if let Err(e) = restore(&mut agent.project, &mut screen, false) {
                    println!("{e}")
                }
            }
            command @ ("/auto" | "/edit" | "/tanya" | "/rencana") => {
                agent.mode = match command {
                    "/auto" => Mode::Auto,
                    "/edit" => Mode::Edit,
                    "/tanya" => Mode::Ask,
                    _ => Mode::Plan,
                };
                println!("Mode {}", screen.mode(agent.mode))
            }
            other if other.starts_with('/') && !other.contains(' ') => println!("{HELP}"),
            task => match work(&mut agent, task, &brain, &mut screen) {
                Err(LOGIN) => {
                    finish(&agent, &screen);
                    return Err(LOGIN);
                }
                Err(error) => println!("{error}"),
                Ok(()) => {}
            },
        }
    }
    finish(&agent, &screen);
    Ok(())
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
            "{}\n  {}\nTinjau dengan git diff. Kembalikan dengan 'nurza undo'.",
            screen.paint("1", &format!("{} berkas berubah", changed.len())),
            changed.join("\n  ")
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
    screen.text(&format!(
        "Folder: {name}\nNURZA akan membaca berkas di folder ini dan mengirim bagian yang diperlukan ke layanan NURZA dan penyedia modelnya. Berkas .env, kunci dan kredensial dilewati. Penyaring tidak sempurna, jadi pakai hanya untuk kode yang boleh dibagikan."
    ));
    screen.text_end();
    if screen.ask("Percayai folder ini?", None) != Choice::Yes {
        return Err("Dibatalkan. Tidak ada berkas yang dibaca.");
    }
    known.push(name);
    let saved = list
        .parent()
        .map(fs::create_dir_all)
        .and_then(|_| serde_json::to_vec(&known).ok())
        .is_some_and(|bytes| fs::write(&list, bytes).is_ok());
    if !saved {
        screen.note("Pilihan ini tidak tersimpan dan akan ditanya lagi.");
    }
    Ok(())
}
fn restore(project: &mut Project, screen: &mut Terminal, yes: bool) -> Outcome<()> {
    let names = project.last_changes();
    if names.is_empty() {
        return Err("Belum ada perubahan agen yang bisa dikembalikan.");
    }
    println!("Sesi terakhir mengubah:\n  {}", names.join("\n  "));
    if !yes && screen.ask("Kembalikan semuanya?", None) != Choice::Yes {
        return Err("Dibatalkan.");
    }
    let (restored, skipped) = project.undo().map_err(show)?;
    println!("{} berkas dikembalikan.", restored.len());
    if !skipped.is_empty() {
        println!(
            "Dilewati karena sudah berubah lagi:\n  {}",
            skipped.join("\n  ")
        );
    }
    Ok(())
}
pub fn undo(args: &[String]) -> Outcome<()> {
    let yes = match args {
        [] => false,
        [one] if one == "--yes" => true,
        _ => return Err("Gunakan 'nurza undo' di folder proyek."),
    };
    restore(&mut open()?, &mut Terminal::default(), yes)
}
