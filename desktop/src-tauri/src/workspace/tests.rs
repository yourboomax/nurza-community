use super::*;
use nurza_cli::{
    Outcome,
    agent::{Call, Choice, Reply, Screen},
};
use std::{
    cell::Cell,
    fs,
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
        mpsc::{Receiver, channel},
    },
    time::{Duration, Instant},
};

fn control() -> (Arc<Control>, Receiver<Value>) {
    let (tx, rx) = channel();
    (Control::new(move |e| tx.send(e).is_ok()), rx)
}
// Ensure a failing test never leaves its worker blocked waiting for consent.
struct CancelOnDrop<'a>(&'a Control);
impl Drop for CancelOnDrop<'_> {
    fn drop(&mut self) {
        if std::thread::panicking() {
            self.0.cancel();
        }
    }
}
fn event(rx: &Receiver<Value>) -> Value {
    rx.recv_timeout(Duration::from_secs(10))
        .expect("worker did not send an event")
}
fn task(mode: &str) -> Action {
    Action::Task {
        text: "perbaiki penjumlahan".into(),
        mode: mode.into(),
        effort: "high".into(),
        mcp: false,
    }
}
fn demo(control: &Control) -> Session<'_> {
    let fixture = fixture::Demo::new();
    let mut session = Session::new(control, fixture.home.clone());
    session.demo = Some(fixture);
    session
}
fn perform(
    session: &mut Session<'_>,
    rx: &Receiver<Value>,
    action: Action,
    answers: &[bool],
) -> Vec<Value> {
    let gate = session.control;
    gate.begin().unwrap();
    thread::scope(|scope| {
        let worker = scope.spawn(move || session.handle(action));
        let _cancel = CancelOnDrop(gate);
        let mut events = Vec::new();
        let mut answers = answers.iter();
        loop {
            let e = event(rx);
            if e["type"] == "review" {
                let id = e["id"].as_u64().unwrap();
                assert!(gate.answer(id + 1, true).is_err());
                // Never block a scoped thread if a regression adds an unexpected question.
                let allow = answers.next();
                gate.answer(id, allow.copied().unwrap_or(false)).unwrap();
                assert!(allow.is_some(), "unexpected review {e}");
                assert!(gate.answer(id, true).is_err());
            }
            let end = e["type"] == "idle";
            events.push(e);
            if end {
                break;
            }
        }
        worker.join().unwrap();
        assert!(answers.next().is_none(), "missing review");
        events
    })
}

#[test]
fn read_only_and_declined_edits_preserve_the_original_and_undo_respects_external_edits() {
    let (c, rx) = control();
    let mut s = demo(&c);
    let root = s.demo.as_ref().unwrap().root.clone();
    let file = root.join("sum.js");
    let before = fs::read(&file).unwrap();
    perform(&mut s, &rx, Action::Pick, &[false]);
    assert!(s.agent.is_none() && s.files.is_empty());
    let opened = perform(&mut s, &rx, Action::Pick, &[true]);
    assert_eq!(s.files, ["sum.js"]);
    assert_eq!(opened[0]["detail"]["kind"], "folder");
    assert!(!s.folder().unwrap().project.context().contains(".env"));
    perform(&mut s, &rx, task("plan"), &[]);
    assert_eq!(fs::read(&file).unwrap(), before);
    let denied = perform(&mut s, &rx, task("ask"), &[false]);
    let item = &denied.iter().find(|e| e["type"] == "review").unwrap()["detail"]["items"][0];
    assert_eq!(item["action"], "edit");
    assert!(item["lines"].to_string().contains("a + b"));
    assert!(item["lines"].to_string().contains("a - b"));
    assert_eq!(fs::read(&file).unwrap(), before);
    perform(&mut s, &rx, task("ask"), &[true]);
    assert!(fs::read_to_string(&file).unwrap().contains("a + b"));
    assert_eq!(s.folder().unwrap().project.last_changes(), ["sum.js"]);
    perform(&mut s, &rx, Action::Undo, &[false]);
    assert!(fs::read_to_string(&file).unwrap().contains("a + b"));
    fs::write(&file, "// perubahan pengguna").unwrap();
    let events = perform(&mut s, &rx, Action::Undo, &[true]);
    assert!(
        events
            .iter()
            .any(|e| e["type"] == "undone" && e["skipped"] == json!(["sum.js"]))
    );
    assert_eq!(fs::read_to_string(&file).unwrap(), "// perubahan pengguna");
    perform(&mut s, &rx, Action::CloseFolder, &[]);
    assert!(s.agent.is_none() && s.files.is_empty());
    assert!(s.act(task("edit")).is_err());
}

#[test]
fn project_switch_resets_automatic_permissions_and_untrusted_paths_are_not_opened() {
    let (c, rx) = control();
    let mut s = demo(&c);
    assert!(s.choose(s.home.clone()).is_err());
    assert!(s.act(Action::Preview { index: 0 }).is_err());
    perform(&mut s, &rx, Action::Pick, &[true]);
    assert!(s.act(Action::Preview { index: 42 }).is_err());
    assert!(s.act(task("unknown")).is_err());
    perform(&mut s, &rx, task("edit"), &[]);
    let original = s.folder().unwrap().project.root.clone();
    assert_eq!(s.folder().unwrap().mode, Mode::Edit);
    let first = s.demo.replace(fixture::Demo::new());
    perform(&mut s, &rx, Action::Pick, &[false]);
    assert_eq!(s.folder().unwrap().project.root, original);
    perform(&mut s, &rx, Action::Pick, &[true]);
    assert_ne!(s.folder().unwrap().project.root, original);
    assert_eq!(s.folder().unwrap().mode, Mode::Ask);
    assert!(s.folder().unwrap().project.changed().is_empty());
    drop(first);
    #[cfg(unix)]
    {
        let path = s.folder().unwrap().project.root.join("sum.js");
        fs::remove_file(&path).unwrap();
        std::os::unix::fs::symlink(s.home.join("outside.txt"), path).unwrap();
        fs::write(s.home.join("outside.txt"), "sensitive").unwrap();
        assert!(s.act(Action::Preview { index: 0 }).is_err());
        perform(&mut s, &rx, Action::Refresh, &[]);
        assert!(!s.files.contains(&"sum.js".into()));
    }
}

#[test]
fn cancellation_and_closed_windows_reject_pending_approvals() {
    for close in [false, true] {
        let (c, rx) = control();
        c.begin().unwrap();
        assert!(c.begin().is_err());
        c.pairing("ABCDEFGH");
        assert!(c.login_url().unwrap().ends_with("/ABCDEFGH"));
        thread::scope(|scope| {
            let waiter = scope.spawn(|| c.review(json!({"kind":"undo","names":[]})));
            let id = event(&rx)["id"].as_u64().unwrap();
            if close {
                c.close()
            } else {
                c.cancel()
            }
            assert_eq!(waiter.join().unwrap(), Err(STOPPED.into()));
            assert!(c.answer(id, true).is_err());
            assert!(c.login_url().is_err());
        });
        c.finish();
        if close {
            assert!(c.begin().is_err())
        } else {
            c.begin().unwrap();
            assert!(!c.stopped());
        }
    }
}

#[test]
fn usage_reports_are_independent_single_flight_and_expire_on_disconnect() {
    let (c, rx) = control();
    c.begin().unwrap();
    let (tx, gate) = channel();
    let gate = Mutex::new(gate);
    let calls = Arc::new(AtomicUsize::new(0));
    let count = calls.clone();
    let (done, complete) = channel();
    c.bind_usage(move || {
        count.fetch_add(1, Ordering::SeqCst);
        gate.lock()
            .unwrap()
            .recv_timeout(Duration::from_secs(3))
            .unwrap();
        done.send(()).unwrap();
        Ok("old account".into())
    });
    c.usage().unwrap();
    c.usage().unwrap();
    assert!(!c.stopped());
    assert!(c.begin().is_err());
    c.detach();
    assert!(c.usage().is_err());
    c.bind_usage(|| Ok("new account".into()));
    c.usage().unwrap();
    assert_eq!(event(&rx), json!({"type":"usage","text":"new account"}));
    tx.send(()).unwrap();
    complete.recv_timeout(Duration::from_secs(3)).unwrap();
    assert!(rx.recv_timeout(Duration::from_millis(100)).is_err());
    assert_eq!(calls.load(Ordering::SeqCst), 1);
    assert!(!c.stopped());
}

#[test]
fn unreviewable_changes_are_rejected_and_commands_are_shown_in_full() {
    let (c, rx) = control();
    c.begin().unwrap();
    let mut screen = Display::new(&c, Mode::Ask);
    screen.result("binary", None, Some(&[1, 0, 2]));
    assert_eq!(screen.ask("Allow?", None), Choice::No);
    assert_eq!(event(&rx)["type"], "note");
    screen.result("large", None, Some(&vec![b'x'; 300_001]));
    assert_eq!(screen.ask("Allow?", None), Choice::No);
    assert_eq!(event(&rx)["type"], "note");
    let cmd = format!("echo {}", "a".repeat(7900));
    screen.command(&cmd, "test", true);
    thread::scope(|scope| {
        let question = scope.spawn(move || screen.ask("Run?", Some("always")));
        let e = event(&rx);
        c.answer(e["id"].as_u64().unwrap(), false).unwrap();
        assert_eq!(e["detail"]["items"][0]["command"], cmd);
        assert_eq!(e["detail"]["items"][0]["elevated"], true);
        assert_eq!(question.join().unwrap(), Choice::No);
    });
}

#[test]
fn no_raw_path_command_or_url_action_is_exposed_to_javascript() {
    for v in [
        json!({"type":"preview","path":"../other"}),
        json!({"type":"preview","index":1,"path":"x"}),
        json!({"type":"run","command":"echo x"}),
        json!({"type":"open","url":"https://example.com"}),
        json!({"type":"answer","allow":true,"id":1,"always":true}),
    ] {
        assert!(serde_json::from_value::<Action>(v).is_err());
    }
}

struct ShellTask<'a> {
    command: &'a str,
    elevated: bool,
    step: Cell<bool>,
}
impl Brain for ShellTask<'_> {
    fn step(&self, body: Value, _: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        let calls = if self.step.replace(true) {
            assert!(
                body["messages"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|m| m["role"] == "tool")
            );
            vec![]
        } else {
            vec![Call{id:"test".into(),name:"run_command".into(),input:json!({"command":self.command,"reason":"Check example","elevated":self.elevated,"timeout_seconds":8}).to_string()}]
        };
        Ok(Reply {
            text: "".into(),
            calls,
        })
    }
}

#[test]
#[cfg(unix)]
fn a_real_test_command_runs_only_when_allowed_and_elevated_refusal_does_not_write() {
    let (c, rx) = control();
    let mut s = demo(&c);
    perform(&mut s, &rx, Action::Pick, &[true]);
    for (command, elevated, allow) in [
        ("test -f sum.js && printf TEST_OK", false, true),
        ("touch should-not-exist", true, false),
    ] {
        c.begin().unwrap();
        let agent = s.agent.as_mut().unwrap();
        thread::scope(|scope| {
            let worker = scope.spawn(|| {
                run(
                    agent,
                    &ShellTask {
                        command,
                        elevated,
                        step: Cell::new(false),
                    },
                    &c,
                    Mode::Ask,
                    "Check the demo",
                    false,
                )
            });
            let _cancel = CancelOnDrop(&c);
            let mut e = event(&rx);
            while e["type"] == "textEnd" || e["type"] == "note" {
                e = event(&rx);
            }
            if e["type"] != "review" {
                c.cancel();
            }
            assert_eq!(e["type"], "review");
            c.answer(e["id"].as_u64().unwrap(), allow).unwrap();
            assert_eq!(e["detail"]["items"][0]["command"], command);
            worker.join().unwrap().unwrap();
        });
        c.finish();
        let events: Vec<_> = rx.try_iter().collect();
        if allow {
            assert!(
                events.iter().any(|e| e["type"] == "output"
                    && e["good"] == true
                    && e["text"].as_str().unwrap().contains("TEST_OK")),
                "{events:?}"
            );
        }
        assert!(
            !s.folder()
                .unwrap()
                .project
                .root
                .join("should-not-exist")
                .exists()
        );
    }
}

// A socket close can take a moment to reach the loopback interface when
// unrelated tests are spawning processes in parallel.
fn assert_stopped(addr: &str) {
    let until = Instant::now() + Duration::from_secs(2);
    while std::net::TcpStream::connect(addr).is_ok() {
        assert!(
            Instant::now() < until,
            "preview is still accepting connections"
        );
        std::thread::sleep(Duration::from_millis(20));
    }
}

#[test]
fn static_preview_lives_only_for_the_current_project_and_never_uses_a_model_address() {
    let (c, rx) = control();
    let mut s = demo(&c);
    perform(&mut s, &rx, Action::Pick, &[true]);
    let root = s.folder().unwrap().project.root.clone();
    let start = || Action::StartPreview { mode: "ask".into() };
    assert!(s.act(Action::OpenPreview).is_err());
    assert!(s.act(start()).is_err());
    fs::write(root.join("index.html"), "<p>Contoh</p>").unwrap();
    assert!(
        s.act(Action::StartPreview {
            mode: "plan".into()
        })
        .is_err()
    );
    let opened = perform(&mut s, &rx, start(), &[]);
    let url = s.folder().unwrap().preview_url().unwrap().to_owned();
    assert!(url.starts_with("http://127.0.0.1:"));
    assert!(
        opened
            .iter()
            .any(|evt| evt["folder"]["site"] == url && evt["folder"]["framework"].is_null())
    );
    let address = url.trim_start_matches("http://").trim_end_matches('/');
    assert!(std::net::TcpStream::connect(address).is_ok());
    let stopped = perform(&mut s, &rx, Action::StopPreview, &[]);
    assert!(
        stopped
            .iter()
            .any(|e| e["type"] == "state" && e["folder"]["site"].is_null())
    );
    assert_stopped(address);
    assert!(s.folder().unwrap().preview_url().is_none());
    perform(&mut s, &rx, start(), &[]);
    perform(&mut s, &rx, Action::New, &[]);
    assert!(s.folder().unwrap().preview_url().is_none());
}

#[test]
fn a_vite_project_with_index_html_requires_an_explicit_command_review() {
    let (c, rx) = control();
    let mut s = demo(&c);
    perform(&mut s, &rx, Action::Pick, &[true]);
    let root = s.folder().unwrap().project.root.clone();
    fs::write(root.join("index.html"), "Demo").unwrap();
    fs::write(root.join("package.json"), r#"{"scripts":{"dev":"vite"}}"#).unwrap();
    fs::create_dir_all(root.join("node_modules/vite/bin")).unwrap();
    fs::write(
        root.join("node_modules/vite/bin/vite.js"),
        r#"
const arg = name => process.argv[process.argv.indexOf(name) + 1]
require('node:http').createServer((_, response) => response.end('Demo'))
  .listen(Number(arg('--port')), arg('--host'), () => console.log('demo-running'))
"#,
    )
    .unwrap();
    let denied = perform(
        &mut s,
        &rx,
        Action::StartPreview {
            mode: "auto".into(),
        },
        &[false],
    );
    let review = denied.iter().find(|e| e["type"] == "review").unwrap();
    assert_eq!(review["detail"]["items"][0]["elevated"], true);
    assert!(
        review["detail"]["items"][0]["command"]
            .as_str()
            .unwrap()
            .contains("--host 127.0.0.1")
    );
    assert!(s.folder().unwrap().preview_url().is_none());
    let approved = perform(
        &mut s,
        &rx,
        Action::StartPreview {
            mode: "edit".into(),
        },
        &[true],
    );
    let url = s.folder().unwrap().preview_url().unwrap().to_owned();
    assert!(
        approved
            .iter()
            .any(|e| e["folder"]["site"] == url && e["folder"]["framework"] == "Vite")
    );
    let address = url.trim_start_matches("http://").trim_end_matches('/');
    assert!(std::net::TcpStream::connect(address).is_ok());
    let log = perform(&mut s, &rx, Action::PreviewLogs, &[]);
    assert!(log.iter().any(
        |e| e["type"] == "previewLogs" && e["text"].as_str().unwrap().contains("demo-running")
    ));
    perform(&mut s, &rx, Action::CloseFolder, &[]);
    assert!(s.agent.is_none());
    assert_stopped(address);
}

struct Refactor(Cell<bool>);
impl Brain for Refactor {
    fn step(&self, _: Value, _: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        let mut calls = vec![];
        if !self.0.replace(true) {
            for (name, input) in [
                ("read_file", json!({"path":"sum.js"})),
                (
                    "edit_file",
                    json!({"path":"sum.js","old_text":"a - b","new_text":"a + b"}),
                ),
                (
                    "write_file",
                    json!({"path":"tests/sum.test.js","content":"// test sum\n"}),
                ),
                ("read_file", json!({"path":"obsolete.txt"})),
                ("delete_file", json!({"path":"obsolete.txt"})),
                (
                    "write_file",
                    json!({"path":"../outside.txt","content":"denied"}),
                ),
                ("write_file", json!({"path":".env","content":"denied"})),
                (
                    "run_command",
                    json!({"command":"touch should-not-exist","elevated":true}),
                ),
            ] {
                calls.push(Call {
                    id: format!("sample_{}", calls.len()),
                    name: name.into(),
                    input: input.to_string(),
                });
            }
        }
        Ok(Reply {
            text: String::new(),
            calls,
        })
    }
}

#[test]
fn one_task_can_edit_create_and_delete_across_the_project_then_undo_together() {
    let (c, rx) = control();
    let mut s = demo(&c);
    perform(&mut s, &rx, Action::Pick, &[true]);
    let agent = s.agent.as_mut().unwrap();
    let root = agent.project.root.clone();
    fs::write(root.join("obsolete.txt"), "legacy").unwrap();
    let original = fs::read(root.join("sum.js")).unwrap();
    c.begin().unwrap();
    thread::scope(|scope| {
        let worker = scope.spawn(|| {
            run(
                agent,
                &Refactor(Cell::new(false)),
                &c,
                Mode::Ask,
                "Refactor",
                false,
            )
        });
        let _cancel = CancelOnDrop(&c);
        let mut reviews = 0;
        let mut changes = vec![];
        loop {
            let e = event(&rx);
            if e["type"] == "review" {
                let id = e["id"].as_u64().unwrap();
                if reviews == 0 {
                    assert_eq!(e["editable"], true);
                    assert_eq!(e["detail"]["items"][0]["action"], "edit");
                    c.decide(id, Choice::TaskEdits).unwrap();
                } else {
                    assert_eq!(e["editable"], false);
                    assert_eq!(e["detail"]["items"][0]["elevated"], true);
                    assert!(c.decide(id, Choice::TaskEdits).is_err());
                    c.answer(id, false).unwrap();
                }
                reviews += 1;
            }
            if e["type"] == "activity" {
                changes.push(e["item"]["action"].clone());
            }
            if e["type"] == "textEnd" && reviews > 1 {
                break;
            }
        }
        worker.join().unwrap().unwrap();
        assert_eq!(reviews, 2);
        assert_eq!(changes, [json!("create"), json!("delete")]);
    });
    c.finish();
    assert_eq!(agent.mode, Mode::Ask);
    assert_eq!(agent.project.changed().len(), 3);
    assert!(
        fs::read_to_string(root.join("sum.js"))
            .unwrap()
            .contains("a + b")
    );
    assert!(root.join("tests/sum.test.js").is_file());
    assert!(!root.join("obsolete.txt").exists());
    assert!(!root.join("should-not-exist").exists());
    assert!(!root.parent().unwrap().join("outside.txt").exists());
    assert_eq!(
        fs::read_to_string(root.join(".env")).unwrap(),
        "EXAMPLE=synthetic\n"
    );
    perform(&mut s, &rx, Action::Undo, &[true]);
    assert_eq!(fs::read(root.join("sum.js")).unwrap(), original);
    assert!(!root.join("tests/sum.test.js").exists());
    assert_eq!(
        fs::read_to_string(root.join("obsolete.txt")).unwrap(),
        "legacy"
    );
    // The next task must request permission again.
    perform(&mut s, &rx, task("ask"), &[false]);
    assert_eq!(fs::read(root.join("sum.js")).unwrap(), original);
}
