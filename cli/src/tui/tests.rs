use super::app::{Action, App};
use nurza_cli::agent::{Choice, Mode, bridge::Message};
use ratatui::{
    Terminal,
    backend::TestBackend,
    crossterm::event::{KeyCode, KeyEvent, KeyModifiers},
};
use serde_json::{Value, json};
use std::{thread::sleep, time::Duration};

fn app(project: bool) -> App {
    nurza_cli::lang::set_here(nurza_cli::lang::Lang::Id);
    App::new("~/kerja/toko".into(), project, Mode::Ask, String::new())
}
fn screen(app: &mut App, width: u16, height: u16) -> String {
    let mut terminal = Terminal::new(TestBackend::new(width, height)).unwrap();
    terminal.draw(|frame| app.draw(frame)).unwrap();
    let buffer = terminal.backend().buffer().clone();
    let rows = buffer.content().chunks(width as usize);
    rows.map(|r| {
        r.iter()
            .map(|c| c.symbol())
            .collect::<String>()
            .trim_end()
            .to_owned()
            + "\n"
    })
    .collect()
}
fn press(app: &mut App, code: KeyCode) -> Vec<Action> {
    app.key(KeyEvent::new(code, KeyModifiers::NONE))
}
fn control(app: &mut App, c: char) -> Vec<Action> {
    app.key(KeyEvent::new(KeyCode::Char(c), KeyModifiers::CONTROL))
}
fn write(app: &mut App, text: &str) {
    for c in text.chars() {
        press(app, KeyCode::Char(c));
    }
}
fn all(app: &mut App, events: &[Value]) -> Vec<Action> {
    events.iter().flat_map(|e| app.event(e.clone())).collect()
}
fn ready() -> Value {
    json!({"type":"ready","version":1,"mode":"ask","sandbox":true})
}
fn read() {
    sleep(Duration::from_millis(360));
}

#[test]
fn a_task_from_start_to_finish() {
    let mut a = app(true);
    assert_eq!(
        all(&mut a, &[ready()]),
        [Action::Send(Message::Mode(Mode::Ask))]
    );
    let first = screen(&mut a, 92, 26);
    assert!(
        first.contains("NURZA") && first.contains("~/kerja/toko") && first.contains("tanya dulu")
    );
    write(&mut a, "Perbaiki tes yang gagal");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Task(
            "Perbaiki tes yang gagal".into()
        ))]
    );
    all(
        &mut a,
        &[
            json!({"type":"plan","steps":[{"text":"Baca kode","status":"active"},{"text":"Jalankan tes","status":"pending"}]}),
            json!({"type":"note","text":"Membaca src/cart.js"}),
            json!({"type":"text","text":"Total belum menghitung `qty`. "}),
            json!({"type":"text","text":"Saya **perbaiki** itu."}),
            json!({"type":"text_end"}),
            json!({"type":"plan","steps":[{"text":"Baca kode","status":"done"},{"text":"Jalankan tes","status":"active"}]}),
            json!({"type":"change","name":"src/cart.js","action":"edit","more":0,"lines":[["@","baris 3"],[" ","  let sum = 0;"],["-","  sum += item.price;"],["+","  sum += item.price * item.qty;"]]}),
            json!({"type":"ask","id":4,"question":"Terapkan perubahan ini?","always":"semua edit di sesi ini"}),
        ],
    );
    let asked = screen(&mut a, 92, 34);
    assert!(asked.contains("› 1. Izinkan") && asked.contains("3. Tolak"));
    assert!(asked.contains("- ") && asked.contains("+   sum += item.price * item.qty;"));
    assert_eq!(asked.matches("Rencana").count(), 1);
    // A key typed before the question could be read is not an answer.
    assert_eq!(press(&mut a, KeyCode::Enter), []);
    read();
    press(&mut a, KeyCode::Down);
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Answer(4, Choice::Always))]
    );
    all(
        &mut a,
        &[
            json!({"type":"command","command":"npm test","reason":"Memastikan perbaikan","elevated":false}),
            json!({"type":"output","text":"a\nb\nc\nd\ne\nf\npass 4","summary":"Kode keluar 0 · 0.4 dtk","good":true}),
            json!({"type":"text","text":"Selesai. Empat tes lulus.\n\n- `src/cart.js`: harga dikali jumlah"}),
            json!({"type":"done","ok":true,"message":null,"changed":["src/cart.js"],"mode":"edit"}),
        ],
    );
    let end = screen(&mut a, 92, 46);
    assert!(
        end.contains("edit otomatis")
            && end.contains("1 berkas berubah")
            && end.contains("Kode keluar 0")
    );
    assert!(end.contains("• src/cart.js") && !end.contains('`'));
    screen(&mut a, 48, 30);
}
#[test]
fn full_access_starts_on_refuse() {
    let mut a = app(true);
    all(
        &mut a,
        &[
            ready(),
            json!({"type":"command","command":"npm install lodash","reason":"Memasang paket","elevated":true}),
            json!({"type":"ask","id":9,"question":"Jalankan di proyek asli dengan akses penuh akunmu?","always":null}),
        ],
    );
    assert!(screen(&mut a, 80, 24).contains("› 2. Tolak"));
    read();
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Answer(9, Choice::No))]
    );
    // The question is gone. The same key cannot answer again.
    assert_eq!(press(&mut a, KeyCode::Enter), []);
}
#[test]
fn stop_queue_and_leave() {
    let mut a = app(true);
    write(&mut a, "satu");
    // Sent before the agent is ready: kept, not lost.
    assert_eq!(press(&mut a, KeyCode::Enter), []);
    let sent = all(&mut a, &[ready()]);
    assert_eq!(sent[1], Action::Send(Message::Task("satu".into())));
    write(&mut a, "dua");
    assert_eq!(press(&mut a, KeyCode::Enter), []);
    assert!(screen(&mut a, 80, 24).contains("Berikutnya: dua"));
    assert_eq!(press(&mut a, KeyCode::BackTab), []);
    let done = json!({"type":"done","ok":true,"message":null,"changed":[],"mode":"ask"});
    assert_eq!(
        all(&mut a, std::slice::from_ref(&done)),
        [Action::Send(Message::Task("dua".into()))]
    );
    assert_eq!(press(&mut a, KeyCode::Esc), [Action::Send(Message::Stop)]);
    all(
        &mut a,
        &[json!({"type":"done","ok":false,"message":"Dihentikan.","changed":[],"mode":"ask"})],
    );
    assert!(screen(&mut a, 80, 24).contains("Dihentikan."));
    write(&mut a, "draf");
    assert_eq!(control(&mut a, 'c'), []);
    assert!(a.input.is_empty());
    assert_eq!(control(&mut a, 'c'), []);
    assert_eq!(control(&mut a, 'c'), [Action::Quit]);
}
#[test]
fn sign_in_shows_the_code_and_opens_the_browser() {
    let mut a = app(true);
    all(&mut a, &[json!({"type":"signin","version":1})]);
    assert!(screen(&mut a, 80, 22).contains("Enter untuk membuka browser"));
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Login)]
    );
    let opened = all(&mut a, &[json!({"type":"code","code":"TERM-2345"})]);
    assert_eq!(opened, [Action::Browser("TERM-2345".into())]);
    let shown = screen(&mut a, 80, 22);
    assert!(
        shown.contains("TERM-2345")
            && shown.contains("nurza.ai.id/cli/TERM-2345")
            && !shown.contains('#')
    );
    all(
        &mut a,
        &[json!({"type":"ask","id":1,"question":"Percayai folder ini?","always":null})],
    );
    assert!(!screen(&mut a, 80, 22).contains("TERM-2345"));
    all(
        &mut a,
        &[json!({"type":"failed","code":"failed","message":"Dibatalkan."})],
    );
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Quit]);
}
#[test]
fn commands_menu_and_editing() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "/");
    assert!(screen(&mut a, 80, 30).contains("/usage"));
    press(&mut a, KeyCode::Up);
    assert!(screen(&mut a, 80, 30).contains("/undo"));
    write(&mut a, "au");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Mode(Mode::Auto))]
    );
    write(&mut a, "/salah");
    assert_eq!(press(&mut a, KeyCode::Enter), []);
    control(&mut a, 'c');
    a.paste("baris satu\r\nbaris \u{202e}dua");
    press(&mut a, KeyCode::Up);
    press(&mut a, KeyCode::Home);
    press(&mut a, KeyCode::Char('>'));
    assert_eq!(a.input.value(), ">baris satu\nbaris dua");
    control(&mut a, 'u');
    press(&mut a, KeyCode::Delete);
    assert_eq!(a.input.value(), "aris satu\nbaris dua");
    write(&mut a, "/undo");
    control(&mut a, 'c');
    write(&mut a, "/undo");
    press(&mut a, KeyCode::Enter);
    read();
    // Undo also starts on the safe answer.
    assert_eq!(press(&mut a, KeyCode::Enter), []);
    let mut chat = app(false);
    all(
        &mut chat,
        &[json!({"type":"ready","version":1,"mode":"chat"})],
    );
    write(&mut chat, "/");
    let shown = screen(&mut chat, 80, 24);
    assert!(!shown.contains("/auto") && shown.contains("/exit"));
}
#[test]
fn any_size_and_any_text_can_be_drawn() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    a.paste(&"kata 界🍎 ".repeat(60));
    all(
        &mut a,
        &[
            json!({"type":"text","text":format!("# Judul\n{}\n```rust\n\tfn main() {{}}\n```\n* a **b `c", "panjangtanpaspasi".repeat(20))}),
            json!({"type":"change","name":"界.txt","action":"create","more":3,"lines":(0..90).map(|i| json!(["+", format!("{i} 界🍎")])).collect::<Vec<_>>()}),
            json!({"type":"ask","id":1,"question":"x ".repeat(80),"always":"y"}),
        ],
    );
    for (w, h) in [(1, 1), (2, 3), (7, 5), (20, 8), (40, 60), (200, 12)] {
        screen(&mut a, w, h);
        press(&mut a, KeyCode::PageUp);
        screen(&mut a, w, h);
    }
    // All lines of a change that waits for approval are there.
    let mut seen = String::new();
    for _ in 0..60 {
        press(&mut a, KeyCode::PageDown);
    }
    for _ in 0..40 {
        seen += &screen(&mut a, 60, 30);
        press(&mut a, KeyCode::PageUp);
    }
    for i in 0..90 {
        assert!(seen.contains(&format!("+ {i} ")), "{i}");
    }
}

#[test]
fn english_menu_permissions_and_pasted_commands() {
    let mut a = app(true);
    nurza_cli::lang::set_here(nurza_cli::lang::Lang::En);
    all(&mut a, &[ready()]);
    let start = screen(&mut a, 100, 24);
    assert!(start.contains("Coding agent") && start.contains("Write a task"));
    write(&mut a, "/");
    let menu = screen(&mut a, 80, 28);
    assert!(menu.contains("/plan") && menu.contains("/help") && !menu.contains("/rencana"));
    assert!(menu.contains("Enter run"));
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
    all(&mut a, &[json!({"type":"usage","text":"Remaining 299"})]);
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    write(&mut a, "/plan");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Mode(Mode::Plan))]
    );
    all(
        &mut a,
        &[
            json!({"type":"command","command":"npm test","reason":"Tests","elevated":true}),
            json!({"type":"ask","id":8,"question":"Run?","always":null}),
        ],
    );
    a.paste("1\ryes\r");
    assert!(screen(&mut a, 90, 24).contains("› 2. Refuse"));
    read();
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Answer(8, Choice::No))]
    );
    a.paste("let harga = 42;\nlet price = harga;");
    assert_eq!(a.input.value(), "let harga = 42;\nlet price = harga;");
}

#[test]
fn cancel_trust_and_busy_exit_are_not_stuck() {
    let mut a = app(true);
    all(
        &mut a,
        &[json!({"type":"ask","id":1,"question":"Percayai folder ini?","always":null})],
    );
    assert_eq!(
        control(&mut a, 'c'),
        [Action::Send(Message::Answer(1, Choice::No))]
    );
    all(&mut a, &[ready()]);
    write(&mut a, "tes");
    press(&mut a, KeyCode::Enter);
    assert_eq!(control(&mut a, 'c'), [Action::Send(Message::Stop)]);
    assert_eq!(control(&mut a, 'c'), [Action::Quit]);
}

// Proses anak ini menjalankan layar sebenarnya tanpa kunci akun dan tanpa jaringan.
#[test]
fn terminal_fixture() {
    if std::env::var_os("NURZA_TEST_PTY").is_none() {
        return;
    }
    static STOP: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    let (control, inbox) = nurza_cli::agent::bridge::pair(&STOP);
    super::run(
        control,
        Mode::Ask,
        String::new(),
        std::path::Path::new("demo"),
        true,
        move |events, usage| {
            let (seen, opened) = std::sync::mpsc::channel();
            usage.bind(move || {
                seen.send(()).unwrap();
                Ok("PTY_USAGE_OK".into())
            });
            let mut panel = nurza_cli::agent::bridge::Panel::new(events, inbox);
            panel.emit(ready());
            loop {
                match panel.wait() {
                    Message::Task(text) => {
                        assert_eq!(text, "test");
                        panel.emit(json!({"type":"text","text":"PTY_OK"}));
                        opened.recv_timeout(Duration::from_secs(15)).unwrap();
                        panel.emit(json!({"type":"change","name":"example.txt","action":"edit","more":0,"lines":[["-","before"],["+","after"]]}));
                        use nurza_cli::agent::Screen;
                        assert_eq!(panel.ask_edit("PTY_EDIT_READY", "session", false), Choice::TaskEdits);
                        panel.emit(json!({"type":"note","text":"PTY_EDIT_OK"}));
                        panel.emit(json!({"type":"done","ok":true,"changed":[],"mode":"ask"}));
                    }
                    Message::Usage | Message::Stop => panic!("usage must not control the agent"),
                    Message::Close => return,
                    _ => {}
                }
            }
        },
    )
    .unwrap();
    println!("RESTORED");
}

#[test]
fn terminal_opens_resizes_accepts_enter_and_exits() {
    use portable_pty::{CommandBuilder, PtySize, native_pty_system};
    use std::{
        io::{Read, Write},
        sync::mpsc,
        thread,
        time::Instant,
    };
    let size = |cols| PtySize {
        rows: 28,
        cols,
        pixel_height: 0,
        pixel_width: 0,
    };
    let pair = native_pty_system().openpty(size(98)).unwrap();
    let mut cmd = CommandBuilder::new(std::env::current_exe().unwrap());
    cmd.args([
        "--exact",
        "tui::tests::terminal_fixture",
        "--nocapture",
        "--test-threads=1",
    ]);
    cmd.env("NURZA_TEST_PTY", "1");
    cmd.env("NURZA_LANG", "en");
    cmd.env("TERM", "xterm-256color");
    let mut child = pair.slave.spawn_command(cmd).unwrap();
    drop(pair.slave);
    let mut reader = pair.master.try_clone_reader().unwrap();
    let mut writer = pair.master.take_writer().unwrap();
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let mut buf = [0; 4096];
        while let Ok(n) = reader.read(&mut buf) {
            if n == 0 || tx.send(buf[..n].to_vec()).is_err() {
                break;
            }
        }
    });
    let deadline = Instant::now() + Duration::from_secs(18);
    let mut data = Vec::new();
    let mut wait = |word: &str, input: &mut dyn Write| {
        while !data.windows(word.len()).any(|w| w == word.as_bytes()) {
            if let Ok(bytes) = rx.recv_timeout(deadline.saturating_duration_since(Instant::now())) {
                // ConPTY meminta posisi kursor dari emulator saat memulai sesi.
                let start = data.len().saturating_sub(3);
                data.extend(bytes);
                if data[start..].windows(4).any(|w| w == b"\x1b[6n") {
                    input.write_all(b"\x1b[1;1R").unwrap();
                    input.flush().unwrap();
                }
            } else {
                let _ = child.kill();
                panic!(
                    "Tidak menemukan {word}: {}",
                    String::from_utf8_lossy(&data)
                        .chars()
                        .take(600)
                        .collect::<String>()
                );
            }
        }
    };
    wait("NURZA", &mut writer);
    pair.master.resize(size(78)).unwrap();
    writer.write_all(b"test\r").unwrap();
    writer.flush().unwrap();
    wait("PTY_OK", &mut writer);
    writer.write_all(b"/").unwrap();
    writer.flush().unwrap();
    wait("/usage", &mut writer);
    writer.write_all(b"\r").unwrap();
    writer.flush().unwrap();
    wait("PTY_USAGE_OK", &mut writer);
    writer.write_all(b"\x1b").unwrap();
    writer.flush().unwrap();
    wait("PTY_EDIT_READY", &mut writer);
    read();
    writer.write_all(b"2").unwrap();
    writer.flush().unwrap();
    wait("PTY_EDIT_OK", &mut writer);
    writer.write_all(b"/exit\r").unwrap();
    writer.flush().unwrap();
    wait("RESTORED", &mut writer);
    assert!(child.wait().unwrap().success());
    #[cfg(unix)]
    assert!(data.windows(8).any(|w| w == b"\x1b[?1049l"));
}

#[test]
fn slash_commands_are_local_and_do_not_leak_paths_or_change_permissions() {
    use nurza_cli::agent::Effort;
    for project in [false, true] {
        let mut a = app(project);
        all(&mut a, &[ready()]);
        write(&mut a, "/status");
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        let info = screen(&mut a, 100, 30);
        assert!(info.contains(if project {
            "tanya dulu"
        } else {
            "Chat tanpa akses berkas"
        }));
        write(&mut a, "/effort high");
        assert_eq!(
            press(&mut a, KeyCode::Enter),
            [Action::Send(Message::Effort(Effort::High))]
        );
        write(&mut a, "/usage");
        assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
        all(&mut a, &[json!({"type":"usage","text":"Sisa 299"})]);
        assert!(screen(&mut a, 100, 28).contains("Sisa 299"));
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        write(&mut a, "/folder ~/Contoh Toko");
        assert_eq!(
            press(&mut a, KeyCode::Enter),
            [Action::Folder("~/Contoh Toko".into())]
        );
        write(&mut a, "/effort max");
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        assert_eq!(a.input.value(), "/effort max");
        a.input.clear();
        write(&mut a, "/folder\nsecret");
        assert!(press(&mut a, KeyCode::Enter).is_empty());
    }
}

#[test]
fn selecting_a_folder_rejects_home_private_paths_and_files() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().canonicalize().unwrap();
    std::fs::create_dir(root.join("sample")).unwrap();
    std::fs::create_dir(root.join(".ssh")).unwrap();
    std::fs::write(root.join("a.txt"), "example").unwrap();
    assert_eq!(
        super::project_folder("sample", &root).unwrap(),
        root.join("sample")
    );
    for name in ["~/", ".ssh", "a.txt", "missing", ""] {
        assert!(super::project_folder(name, &root).is_err());
    }
}

#[test]
fn enter_activates_the_highlighted_command_with_only_a_slash() {
    for project in [false, true] {
        let mut a = app(project);
        all(&mut a, &[ready()]);
        write(&mut a, "/");
        assert!(screen(&mut a, 80, 24).contains("› /usage"));
        assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
        assert!(a.input.is_empty());
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        assert!(screen(&mut a, 80, 24).contains("Memuat pemakaian"));
        all(
            &mut a,
            &[json!({"type":"usage","text":"Hari ini: 125 token"})],
        );
        assert!(screen(&mut a, 80, 24).contains("125 token"));
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        write(&mut a, "/");
        for _ in 0..3 {
            press(&mut a, KeyCode::Down);
        }
        assert!(screen(&mut a, 60, 12).contains("› /folder"));
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        assert_eq!(a.input.value(), "/folder ");
        write(&mut a, "demo");
        assert_eq!(
            press(&mut a, KeyCode::Enter),
            [Action::Folder("demo".into())]
        );
    }
}

#[test]
fn slash_menu_tab_escape_and_paste_keep_the_selection_predictable() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "/");
    press(&mut a, KeyCode::Up);
    assert!(screen(&mut a, 60, 18).contains("› /exit"));
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    a.paste("/");
    assert!(screen(&mut a, 60, 18).contains("› /usage"));
    assert!(press(&mut a, KeyCode::Tab).is_empty());
    assert_eq!(a.input.value(), "/usage");
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
    all(
        &mut a,
        &[json!({"type":"usage","text":"Laporan gagal", "failed":true})],
    );
    assert!(screen(&mut a, 80, 18).contains("Laporan gagal"));
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    write(&mut a, "/");
    press(&mut a, KeyCode::Down);
    assert!(press(&mut a, KeyCode::Enter).is_empty());
    assert_eq!(a.input.value(), "/effort ");
    write(&mut a, "high");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Effort(
            nurza_cli::agent::Effort::High
        ))]
    );
}

#[test]
fn usage_with_a_trailing_space_and_while_connecting_is_not_silent() {
    let mut a = app(false);
    write(&mut a, "/usage");
    assert!(press(&mut a, KeyCode::Enter).is_empty());
    assert!(screen(&mut a, 80, 20).contains("Tunggu hingga siap"));
    all(&mut a, &[ready()]);
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
    all(&mut a, &[json!({"type":"usage","text":"Sisa 299"})]);
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    a.paste("/usage ");
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
}

#[test]
fn escape_dismisses_usage_without_interrupting_the_task_or_queue() {
    for project in [true, false] {
        let mut a = app(project);
        all(&mut a, &[ready()]);
        write(&mut a, "first");
        assert_eq!(
            press(&mut a, KeyCode::Enter),
            [Action::Send(Message::Task("first".into()))]
        );
        write(&mut a, "second");
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        write(&mut a, "/u");
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        write(&mut a, "/usage");
        assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
        assert!(screen(&mut a, 58, 18).contains("Esc tutup"));
        assert!(!screen(&mut a, 58, 18).contains("Esc hentikan"));
        a.paste("ignored");
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        write(&mut a, "/usage");
        assert!(press(&mut a, KeyCode::Enter).is_empty());
        assert!(screen(&mut a, 58, 18).contains("Memuat pemakaian"));
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        write(&mut a, "draft");
        assert!(
            a.event(json!({"type":"usage","text":"late usage"}))
                .is_empty()
        );
        assert!(!screen(&mut a, 58, 18).contains("late usage"));
        assert_eq!(a.input.value(), "draft");
        assert_eq!(
            a.event(json!({"type":"done","ok":true})),
            [Action::Send(Message::Task("second".into()))]
        );
        assert_eq!(press(&mut a, KeyCode::Esc), [Action::Send(Message::Stop)]);
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        a.event(json!({"type":"done","ok":false}));
        assert!(press(&mut a, KeyCode::Esc).is_empty());
        assert_eq!(a.input.value(), "draft");
    }
}
#[test]
fn usage_is_scrollable_private_and_never_confirms_an_underlying_prompt() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "/usage");
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
    a.event(json!({"type":"usage","text":"account\n2\n3\n4\n5\n6\n7\n8\n9\nprivate_end"}));
    a.event(json!({"type":"ask","id":99,"question":"Edit?"}));
    assert!(screen(&mut a, 26, 8).contains("account"));
    press(&mut a, KeyCode::End);
    assert!(screen(&mut a, 26, 8).contains("private_end"));
    assert!(press(&mut a, KeyCode::Enter).is_empty());
    for size in [(1, 1), (3, 2), (24, 6), (95, 24)] {
        screen(&mut a, size.0, size.1);
    }
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    assert_eq!(
        press(&mut a, KeyCode::Esc),
        [Action::Send(Message::Answer(99, Choice::No))]
    );
    assert!(!screen(&mut a, 92, 28).contains("private_end"));
    write(&mut a, "/salin");
    let actions = press(&mut a, KeyCode::Enter);
    assert!(!format!("{actions:?}").contains("private_end"));
}

#[test]
fn preview_commands_stay_local_to_a_project() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "/preview");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Preview { stop: false })]
    );
    a.event(json!({"type":"note","text":"http://127.0.0.1:8000/"}));
    assert!(screen(&mut a, 88, 22).contains("127.0.0.1:8000"));
    write(&mut a, "/preview stop");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Preview { stop: true })]
    );
    let mut chat = app(false);
    all(&mut chat, &[ready()]);
    write(&mut chat, "/preview");
    assert!(press(&mut chat, KeyCode::Enter).is_empty());
    assert!(!screen(&mut chat, 88, 22).contains("› /preview "));
}

#[test]
fn stopping_a_long_command_recovers_the_followup_as_an_unsent_draft() {
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "Coba proyek");
    press(&mut a, KeyCode::Enter);
    a.event(json!({"type":"command","command":"npm test","reason":"Uji","elevated":false}));
    a.event(json!({"type":"ask","id":44,"question":"Jalankan?"}));
    read();
    press(&mut a, KeyCode::Enter);
    assert!(screen(&mut a, 86, 24).contains("Menjalankan perintah"));
    write(&mut a, "Cek hasil");
    press(&mut a, KeyCode::Enter);
    assert_eq!(press(&mut a, KeyCode::Esc), [Action::Send(Message::Stop)]);
    assert!(a.event(json!({"type":"done","ok":false})).is_empty());
    assert_eq!(a.input.value(), "Cek hasil");
    assert_eq!(
        press(&mut a, KeyCode::Enter),
        [Action::Send(Message::Task("Cek hasil".into()))]
    );
}

#[test]
fn usage_hides_task_approval_and_held_keys_cannot_confirm_it() {
    use ratatui::crossterm::event::KeyEventKind;
    let mut a = app(true);
    all(&mut a, &[ready()]);
    write(&mut a, "Fix project");
    press(&mut a, KeyCode::Enter);
    write(&mut a, "/usage");
    assert_eq!(press(&mut a, KeyCode::Enter), [Action::Usage]);
    all(
        &mut a,
        &[
            json!({"type":"change","name":"lib.rs","action":"edit","more":0,"lines":[["-","old"],["+","new"]]}),
            json!({"type":"ask","question":"Terapkan?","id":3,"taskEdits":true,"always":"semua edit di sesi ini"}),
        ],
    );
    read();
    assert!(press(&mut a, KeyCode::Char('2')).is_empty());
    assert!(press(&mut a, KeyCode::Esc).is_empty());
    assert!(press(&mut a, KeyCode::Enter).is_empty());
    let view = screen(&mut a, 82, 28);
    assert!(view.contains("2. Izinkan semua edit tugas ini") && view.contains("3. Tolak"));
    assert!(!view.contains("semua edit di sesi ini"));
    read();
    let mut held = KeyEvent::new(KeyCode::Char('2'), KeyModifiers::NONE);
    held.kind = KeyEventKind::Repeat;
    assert!(a.key(held).is_empty());
    assert_eq!(
        press(&mut a, KeyCode::Char('2')),
        [Action::Send(Message::Answer(3, Choice::TaskEdits))]
    );
    all(
        &mut a,
        &[
            json!({"type":"command","command":"npm test","reason":"test","elevated":true}),
            json!({"type":"ask","question":"Akses penuh?","id":4,"always":null}),
        ],
    );
    let view = screen(&mut a, 82, 28);
    assert!(view.contains("› 2. Tolak"));
    assert_eq!(
        press(&mut a, KeyCode::Esc),
        [Action::Send(Message::Answer(4, Choice::No))]
    );
}
