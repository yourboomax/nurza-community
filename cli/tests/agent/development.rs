use super::*;
use nurza_cli::agent::PreviewAction::{Logs, Start, Static, Status, Stop};
use std::net::TcpListener;

fn put(p: &Place, file: &str, contents: &str) {
    let f = p.root.join(file);
    fs::create_dir_all(f.parent().unwrap()).unwrap();
    fs::write(f, contents).unwrap();
}
fn vite(p: &Place, program: &str) {
    put(
        p,
        "package.json",
        r#"{"scripts":{"dev":"vite && echo ignored","predev":"echo not-a-real-hook"},"devDependencies":{"vite":"*","react":"*"} }"#,
    );
    put(p, "index.html", "source that needs transformation");
    put(p, "node_modules/vite/bin/vite.js", program);
}

const SERVER: &str = r#"
const http = require('node:http')
const fs = require('node:fs')
const flag = name => process.argv[process.argv.indexOf(name)+1]
if (flag('--host') !== '127.0.0.1' || !process.argv.includes('--strictPort')) process.exit(1);
process.stdout.write('x'.repeat(200000) + '\nlocal-diagnostic\nAPI_KEY=sk-secretshouldnotbeshown\n')
http.createServer((req,res)=>res.end('Rendered ' + fs.readFileSync('index.html','utf8')))
  .listen(Number(flag('--port')),flag('--host'))
"#;

fn approved() -> User {
    User {
        answers: [Choice::Yes].into(),
        ..Default::default()
    }
}

#[test]
fn proposed_server_returns_to_agent_and_leaves_the_busy_port_alone() {
    let p = place();
    vite(&p, SERVER);
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let occupied = listener.local_addr().unwrap();
    let request = format!("npm run dev -- --host localhost --port {}", occupied.port());
    let brain = Script::new(vec![
        calls(&[(
            "run_command",
            json!({"command":request,"timeout_seconds":1}),
        )]),
        done(),
        done(),
    ]);
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Auto, &stop);
    let mut user = approved();
    a.task("Buka aplikasi saya", &brain, &mut user).unwrap();
    assert_eq!(user.asked.len(), 1);
    assert_eq!(user.commands.len(), 1);
    let (cmd, full) = &user.commands[0];
    assert!(*full && cmd.contains("node_modules/vite/bin/vite.js --host 127.0.0.1"));
    assert!(!cmd.contains("echo"));
    let report = &brain.results()[0];
    let addr = preview_addr(report);
    assert_ne!(addr, occupied.to_string());
    assert_eq!(a.preview_url(), Some(format!("http://{addr}/").as_str()));
    assert!(
        preview_request(addr, "/", addr, "GET")
            .ends_with("Rendered source that needs transformation")
    );
    let logs = a.preview_action(Logs, &mut user).unwrap();
    assert!(logs.contains("local-diagnostic") && logs.chars().count() < 4200);
    assert!(!logs.contains("secretshouldnotbeshown"));
    put(&p, "index.html", "update");
    a.task("Lanjutkan", &brain, &mut user).unwrap();
    assert!(!format!("{:?}", brain.bodies.borrow()).contains("local-diagnostic"));
    for action in [Start, Status] {
        assert_eq!(
            preview_addr(&a.preview_action(action, &mut user).unwrap()),
            addr
        );
    }
    assert!(a.preview_action(Static, &mut user).is_err());
    assert_eq!(user.asked.len(), 1);
    assert!(preview_request(addr, "/", addr, "GET").ends_with("Rendered update"));
    a.preview_action(Stop, &mut user).unwrap();
    assert_stopped(addr);
    assert!(a.preview_url().is_none() && listener.local_addr().unwrap() == occupied);
    let second = a.preview_action(Start, &mut approved()).unwrap();
    drop(a);
    assert_stopped(preview_addr(&second));
}

#[test]
fn a_built_preview_uses_the_reviewed_local_entry_and_never_the_package_shell() {
    let p = place();
    vite(&p, SERVER);
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Ask, &stop);
    let mut user = approved();
    let request = || {
        Script::new(vec![
            calls(&[("run_command", json!({"command":"npm run preview"}))]),
            done(),
        ])
    };
    put(
        &p,
        "package.json",
        r#"{"scripts":{"dev":"vite","preview":"some-other-server"}}"#,
    );
    a.task("Lihat hasil build", &request(), &mut user).unwrap();
    assert!(a.preview_url().is_none() && user.asked.is_empty());
    put(
        &p,
        "package.json",
        r#"{"scripts":{"dev":"vite","preview":"vite preview --host 0.0.0.0 && echo ignored"}}"#,
    );
    a.task("Lihat hasil build", &request(), &mut user).unwrap();
    assert_eq!(user.asked.len(), 1);
    let (cmd, full) = &user.commands[0];
    assert!(*full && cmd.contains("vite.js preview --host 127.0.0.1"));
    assert!(!cmd.contains("echo") && !cmd.contains("0.0.0.0"));
    let url = a.preview_url().unwrap().to_owned();
    a.preview_action(Stop, &mut user).unwrap();
    assert_stopped(preview_addr(&url));
}

#[test]
fn stop_interrupts_startup_and_a_failed_server_never_publishes_an_address() {
    let p = place();
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Ask, &stop);
    vite(&p, "console.error('unavailable');process.exit(2);");
    let failed = a.preview_action(Start, &mut approved()).unwrap_err();
    assert!(failed.contains("/preview logs") && !failed.contains("http://"));
    assert!(a.preview_url().is_none());
    vite(&p, "setInterval(()=>{},1000)");
    let start = Instant::now();
    std::thread::scope(|s| {
        s.spawn(|| {
            std::thread::sleep(Duration::from_millis(350));
            stop.store(true, Ordering::SeqCst);
        });
        assert_eq!(
            a.preview_action(Start, &mut approved()).unwrap_err(),
            STOPPED
        );
    });
    assert!(start.elapsed() < Duration::from_secs(5));
    assert!(a.preview_url().is_none());
}

#[test]
fn a_dynamic_preview_never_inherits_an_edit_or_command_grant() {
    let p = place();
    vite(&p, "require('fs').writeFileSync('should-not-run','bad')");
    let stop = AtomicBool::new(false);
    for mode in [Mode::Plan, Mode::Auto, Mode::Edit, Mode::Ask] {
        let mut a = agent(&p, mode, &stop);
        for choice in [Choice::No, Choice::Always, Choice::TaskEdits] {
            let mut user = User {
                answers: [choice].into(),
                ..Default::default()
            };
            assert!(a.preview_action(Start, &mut user).is_err());
            assert_eq!(user.asked.len(), usize::from(mode != Mode::Plan));
            assert!(a.preview_url().is_none());
        }
        a.interactive_preview = false;
        let mut screen = approved();
        assert!(a.preview_action(Start, &mut screen).is_err());
        assert!(screen.asked.is_empty());
    }
    assert!(!p.root.join("should-not-run").exists());
}

#[test]
fn project_markers_and_dependencies_take_precedence_over_raw_html() {
    let p = place();
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Ask, &stop);
    let mut user = User::default();
    put(&p, "index.html", "raw");
    put(&p, "package.json", r#"{"scripts":{"dev":"vite"}}"#);
    assert!(
        a.preview_action(Start, &mut user)
            .unwrap_err()
            .contains("npm install")
    );
    assert!(user.asked.is_empty() && a.preview_url().is_none());
    put(&p, "artisan", "");
    put(&p, "public/index.php", "");
    assert!(
        a.preview_action(Start, &mut user)
            .unwrap_err()
            .contains("composer install")
    );
    put(&p, "vendor/autoload.php", "");
    put(
        &p,
        "package.json",
        r#"{"devDependencies":{"laravel-vite-plugin":"*","vite":"*"}}"#,
    );
    put(&p, "node_modules/vite/bin/vite.js", "");
    put(&p, "public/hot", "http://127.0.0.1:4567");
    assert!(
        a.preview_action(Start, &mut user)
            .unwrap_err()
            .contains("public/hot")
    );
    assert_eq!(p.read("public/hot"), "http://127.0.0.1:4567");
    fs::remove_file(p.root.join("public/hot")).unwrap();
    assert!(a.preview_action(Start, &mut user).is_err());
    assert_eq!(user.asked.len(), 1);
    let cmd = &user.commands[0].0;
    assert!(cmd.contains("php artisan serve") && cmd.contains("vite/bin/vite.js"));
    assert!(!cmd.contains("composer run") && !cmd.contains("migrate"));
    assert!(!p.root.join("public/hot").exists());
}

#[test]
fn a_python_file_server_suggestion_does_not_serve_react_source_or_bind_publicly() {
    let p = place();
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Edit, &stop);
    vite(&p, "");
    let brain = Script::new(vec![
        calls(&[
            (
                "run_command",
                json!({"command":"python3 -m http.server 8000"}),
            ),
            (
                "run_command",
                json!({"command":"npm run dev -- --host 0.0.0.0"}),
            ),
        ]),
        done(),
    ]);
    let mut user = User::default();
    a.task("Buka React", &brain, &mut user).unwrap();
    assert_eq!(user.asked.len(), 1);
    assert_eq!(user.commands.len(), 1);
    assert!(user.commands[0].0.contains("vite/bin/vite.js"));
    assert!(a.preview_url().is_none());
}

#[test]
fn standalone_run_locally_is_local_but_work_requests_still_reach_the_agent() {
    let p = place();
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Ask, &stop);
    let mut user = approved();
    let brain = Script::new(vec![done()]);
    vite(&p, SERVER);
    a.task("Jalankan lokal saya mau lihat", &brain, &mut user)
        .unwrap();
    let url = a.preview_url().unwrap().to_owned();
    assert_eq!(user.asked.len(), 1);
    assert!(
        preview_request(preview_addr(&url), "/", preview_addr(&url), "GET")
            .ends_with("Rendered source that needs transformation")
    );
    a.task("run locally!", &brain, &mut user).unwrap();
    assert_eq!(user.asked.len(), 1);
    a.task("Hentikan pratinjau", &brain, &mut user).unwrap();
    assert_stopped(preview_addr(&url));
    assert!(brain.bodies.borrow().is_empty());
    assert!(a.transcript().is_empty());
    a.task("Jalankan lokal dan perbaiki error build", &brain, &mut user)
        .unwrap();
    assert_eq!(brain.bodies.borrow().len(), 1);
}

#[cfg(unix)]
#[test]
fn preview_does_not_follow_an_outside_package_or_serve_a_link_as_public() {
    let p = place();
    let stop = AtomicBool::new(false);
    let mut a = agent(&p, Mode::Ask, &stop);
    let mut user = approved();
    let outside = p.home.join("foreign-package.json");
    fs::write(&outside, r#"{"scripts":{"dev":"vite"}}"#).unwrap();
    std::os::unix::fs::symlink(&outside, p.root.join("package.json")).unwrap();
    assert!(a.preview_action(Start, &mut user).is_err());
    fs::remove_file(p.root.join("package.json")).unwrap();
    put(&p, "index.php", "<?php echo 'hello';");
    std::os::unix::fs::symlink(&p.root, p.root.join("public")).unwrap();
    assert!(a.preview_action(Start, &mut user).is_err());
    assert!(user.asked.is_empty() && a.preview_url().is_none());
}
