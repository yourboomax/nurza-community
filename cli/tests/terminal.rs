use nurza_cli::{LOGIN, PROTOCOL, code, opaque, prompt, reply};
use std::{
    io::Write,
    process::{Command, Output, Stdio},
};
fn run(args: &[&str], text: &str) -> Output {
    // An invalid subcommand can exit before the parent gets to write.
    // Preload these tiny fixtures so even fast exits exercise real piped stdin.
    assert!(
        text.len() <= 512,
        "use a concurrent writer for larger fixtures"
    );
    let (reader, mut writer) = std::io::pipe().unwrap();
    writer.write_all(text.as_bytes()).unwrap();
    drop(writer);
    Command::new(env!("CARGO_BIN_EXE_nurza"))
        .args(args)
        .stdin(reader)
        .output()
        .unwrap()
}
#[test]
fn help_version_and_preview_are_offline() {
    let help = run(&["--help"], "");
    assert!(help.status.success());
    assert!(
        String::from_utf8(help.stdout)
            .unwrap()
            .contains("nurza edit")
    );
    let edit = run(&["edit", "filename.txt"], "do not forward this");
    assert!(!edit.status.success());
    assert!(edit.stdout.is_empty());
    assert!(
        !String::from_utf8(edit.stderr)
            .unwrap()
            .contains("filename.txt")
    );
    assert!(run(&["--version"], "").status.success());
    let out = run(&["ask", "--preview", "Jelaskan ini"], "fn main() {}");
    assert!(out.status.success());
    assert_eq!(
        String::from_utf8(out.stdout).unwrap().trim_end(),
        prompt("Jelaskan ini", Some("fn main() {}")).unwrap()
    );
    assert_eq!(
        run(&["ask", "--preview", "Contoh?"], "").stdout,
        b"Contoh?\n"
    );
}
#[test]
fn invalid_inputs_do_not_reach_the_service() {
    for text in [
        "\u{1b}[31mcode",
        "\u{202e}file",
        "password=example",
        "test\u{0000}",
    ] {
        let out = run(&["ask", "--preview", "sample"], text);
        assert!(!out.status.success());
        assert!(out.stdout.is_empty());
        assert!(!String::from_utf8(out.stderr).unwrap().contains(text))
    }
    assert!(!run(&["ask", "--bad"], "").status.success());
    assert!(prompt(&"q".repeat(1001), None).is_err());
    assert!(prompt("example", Some(&"a".repeat(16001))).is_err());
    assert!(prompt("example", Some(&"🍎".repeat(8001))).is_err());
    assert!(prompt("example", Some("```\n~~~")).is_err());
}
#[test]
fn noninteractive_stdin_requires_consent() {
    let result = run(&["ask", "test input"], "let a=1;");
    assert!(!result.status.success());
    assert!(String::from_utf8(result.stderr).unwrap().contains("--yes"))
}
#[test]
fn reject_incomplete_or_oversized_stream() {
    let check = |s: &str| reply(s.as_bytes(), |_| Ok(()));
    assert_eq!(
        check("data: {\"type\":\"delta\",\"text\":\"text\"}\n"),
        Err(PROTOCOL)
    );
    assert_eq!(
        check("data: {\"type\":\"error\",\"status\":401}\n"),
        Err(LOGIN)
    );
    assert_eq!(check("data: {\"type\":\"done\"}\n"), Err(PROTOCOL));
    assert_eq!(check("data: nope\n"), Err(PROTOCOL));
    assert_eq!(
        check(&format!(
            "data: {{\"type\":\"delta\",\"text\":\"{}\"}}\n",
            "q".repeat(160001)
        )),
        Err(PROTOCOL)
    )
}
#[test]
fn stream_keeps_unicode_without_terminal_controls() {
    let text = ": keep-alive\n\ndata: {\"type\":\"delta\",\"text\":\"Hai 🎉\\u001b\"}\r\n\ndata: {\"type\":\"delta\",\"text\":\"!\"}\n\ndata: {\"type\":\"done\"}\n\n";
    let mut s = String::new();
    reply(text.as_bytes(), |p| {
        s.push_str(p);
        Ok(())
    })
    .unwrap();
    assert_eq!(s, "Hai 🎉!");
    assert!(code("ABCDEFG2"));
    assert!(!code("0IO11111"));
    assert!(opaque(&"x".repeat(43)));
    assert!(!opaque(&"?".repeat(43)));
}

#[test]
fn bridge_writes_only_protocol_lines() {
    // A home folder is never a project, so this ends before any account check.
    let home = std::env::home_dir().unwrap();
    let out = Command::new(env!("CARGO_BIN_EXE_nurza"))
        .args(["agent", "--bridge"])
        .current_dir(home)
        .stdin(Stdio::null())
        .output()
        .unwrap();
    assert!(!out.status.success());
    let text = String::from_utf8(out.stdout).unwrap();
    let events: Vec<serde_json::Value> = text
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect();
    assert_eq!(events.last().unwrap()["type"], "failed");
    assert_eq!(events.last().unwrap()["version"], 1);
}
#[test]
fn unknown_words_do_not_start_the_agent() {
    for args in [
        &["lgoin"][..],
        &["login", "extra"],
        &["status", "x"],
        &["update", "x"],
    ] {
        let out = run(args, "");
        assert!(!out.status.success(), "{args:?}");
        assert!(!String::from_utf8(out.stderr).unwrap().contains("Agent"));
    }
    // Without a terminal nobody can approve steps or a sign-in.
    for args in [&[][..], &["perbaiki tes ini"], &["--auto", "tugas"]] {
        let out = run(args, "");
        assert!(!out.status.success(), "{args:?}");
        assert!(out.stdout.is_empty() && !out.stderr.is_empty(), "{args:?}");
    }
}

#[test]
fn language_options_are_offline_and_do_not_change_code() {
    let sample = "fn harga() -> i32 { 50 }";
    for (lang, heading) in [("id", "Agen pemrograman"), ("en", "Terminal coding agent")] {
        let help = run(&["--lang", lang, "--help"], "");
        assert!(help.status.success());
        assert!(String::from_utf8(help.stdout).unwrap().contains(heading));
        let preview = run(&["--lang", lang, "ask", "--preview", "Test"], sample);
        assert!(String::from_utf8(preview.stdout).unwrap().contains(sample));
    }
    assert!(!run(&["--lang", "xx", "--help"], "").status.success());
}

#[cfg(unix)]
#[test]
fn saved_language_can_be_overridden_and_reset() {
    let home = tempfile::tempdir().unwrap();
    let check = |args: &[&str], expected: &str| {
        let result = Command::new(env!("CARGO_BIN_EXE_nurza"))
            .env("HOME", home.path())
            .env_remove("NURZA_LANG")
            .args(args)
            .output()
            .unwrap();
        assert!(result.status.success());
        assert!(String::from_utf8(result.stdout).unwrap().contains(expected));
    };
    check(&["lang", "id"], "Indonesia");
    check(&["--lang", "en", "--help"], "Terminal coding agent");
    check(&["--help"], "Agen pemrograman");
    check(&["lang", "en"], "English");
    check(&["--help"], "Terminal coding agent");
    check(&["lang", "auto"], "(");
    assert!(!home.path().join(".nurza/language").exists());
}

#[test]
fn saved_conversations_need_a_sign_in_and_are_only_deleted_on_request() {
    let keep = tempfile::tempdir().unwrap();
    let home = keep.path().canonicalize().unwrap();
    let project = home.join("toko");
    let saved = home.join(".nurza/sessions/x");
    std::fs::create_dir_all(&project).unwrap();
    std::fs::create_dir_all(&saved).unwrap();
    let run = |args: &[&str]| {
        Command::new(env!("CARGO_BIN_EXE_nurza"))
            .args(args)
            .current_dir(&project)
            .env("HOME", &home)
            .env("USERPROFILE", &home)
            .env("NURZA_LANG", "en")
            .stdin(Stdio::null())
            .output()
            .unwrap()
    };
    // Asking the macOS Keychain with another home folder could open a dialog.
    if cfg!(not(target_os = "macos")) {
        let list = run(&["sessions"]);
        assert!(!list.status.success() && list.stdout.is_empty());
    }
    let vague = run(&["--resume", "--auto", "--yes", "task"]);
    assert!(
        String::from_utf8(vague.stderr)
            .unwrap()
            .contains("Add an ID")
    );
    for args in [
        &["sessions", "clear"][..],
        &["sessions", "clear", "x"],
        &["sessions", "x"],
    ] {
        assert!(!run(args).status.success(), "{args:?}");
        assert!(saved.exists());
    }
    assert!(run(&["sessions", "clear", "--yes"]).status.success());
    assert!(!saved.exists() && home.join(".nurza").exists());
}
