//! Indonesian in Indonesia, English everywhere else.
//!
//! Only settings of this computer are used: a saved choice, the region or the
//! time zone. Nothing is looked up online.
use std::{
    cell::Cell,
    path::PathBuf,
    sync::atomic::{AtomicU8, Ordering},
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Lang {
    Id,
    En,
}
/// `t!("Indonesia", "English")`. Only the chosen side is evaluated.
#[macro_export]
macro_rules! t {
    ($id:expr, $en:expr $(,)?) => {
        if $crate::lang::english() { $en } else { $id }
    };
}

static CHOSEN: AtomicU8 = AtomicU8::new(0);
thread_local! {
    static HERE: Cell<Option<Lang>> = const { Cell::new(None) };
}
pub fn parse(name: &str) -> Option<Lang> {
    match name.trim().to_lowercase().as_str() {
        "id" | "indonesia" | "indonesian" => Some(Lang::Id),
        "en" | "english" | "inggris" => Some(Lang::En),
        _ => None,
    }
}
pub fn set(lang: Lang) {
    CHOSEN.store(if lang == Lang::Id { 1 } else { 2 }, Ordering::Relaxed);
}
/// For one thread. Tests run in parallel and must not depend on the computer.
pub fn set_here(lang: Lang) {
    HERE.set(Some(lang));
}
pub fn english() -> bool {
    if let Some(lang) = HERE.get() {
        return lang == Lang::En;
    }
    if CHOSEN.load(Ordering::Relaxed) == 0 {
        set(detect());
    }
    CHOSEN.load(Ordering::Relaxed) == 2
}
/// The person set it for this run or saved it earlier.
fn explicit() -> Option<Lang> {
    let run = std::env::var("NURZA_LANG").ok().and_then(|v| parse(&v));
    run.or_else(|| parse(&std::fs::read_to_string(file()?).ok()?))
}
fn detect() -> Lang {
    explicit().unwrap_or_else(|| if indonesia() { Lang::Id } else { Lang::En })
}
fn file() -> Option<PathBuf> {
    Some(std::env::home_dir()?.join(".nurza/language"))
}
/// Remember the choice. None follows the region again.
pub fn save(lang: Option<Lang>) -> std::io::Result<()> {
    let path = file().ok_or(std::io::ErrorKind::NotFound)?;
    match lang {
        Some(lang) => {
            std::fs::create_dir_all(path.parent().unwrap_or(&path))?;
            std::fs::write(path, if lang == Lang::Id { "id\n" } else { "en\n" })?;
            set(lang);
        }
        None => {
            match std::fs::remove_file(path) {
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e),
                _ => {}
            }
            set(detect());
        }
    }
    Ok(())
}

/// id_ID, en_ID@calendar=…, id-ID and id all count.
fn local(name: &str) -> bool {
    let name = name.trim().split(['.', '@']).next().unwrap_or_default();
    let mut parts = name.split(['_', '-']);
    let language = parts.next().unwrap_or_default();
    match parts.find(|p| p.len() == 2 && p.bytes().all(|c| c.is_ascii_alphabetic())) {
        Some(region) => region.eq_ignore_ascii_case("id"),
        None => language.eq_ignore_ascii_case("id"),
    }
}
/// Many people keep an English system in Indonesia, so the time zone counts.
#[cfg_attr(windows, allow(dead_code))]
fn zone(name: &str) -> bool {
    [
        "Asia/Jakarta",
        "Asia/Pontianak",
        "Asia/Makassar",
        "Asia/Ujung_Pandang",
        "Asia/Jayapura",
    ]
    .iter()
    .any(|z| {
        name.trim()
            .trim_start_matches(':')
            .split("zoneinfo/")
            .last()
            == Some(*z)
    })
}
#[cfg(unix)]
fn indonesia() -> bool {
    let set = |name: &str| std::env::var(name).unwrap_or_default();
    // A TZ for this shell says more than the clock of a server.
    let clock = match set("TZ") {
        tz if !tz.is_empty() => zone(&tz),
        _ => {
            std::fs::read_link("/etc/localtime").is_ok_and(|p| zone(&p.to_string_lossy()))
                || std::fs::read_to_string("/etc/timezone").is_ok_and(|z| zone(&z))
        }
    };
    let locale = ["LC_ALL", "LC_MESSAGES", "LANG"]
        .into_iter()
        .map(set)
        .find(|s| !s.trim().is_empty())
        .unwrap_or_default();
    // Terminal does not pass every region on, for example en_ID.
    if cfg!(target_os = "macos")
        && let Ok(out) = std::process::Command::new("/usr/bin/defaults")
            .args(["read", "-g", "AppleLocale"])
            .stderr(std::process::Stdio::null())
            .output()
        && out.status.success()
        && !out.stdout.is_empty()
    {
        return local(&String::from_utf8_lossy(&out.stdout));
    }
    local(&locale) || clock
}
#[cfg(windows)]
fn indonesia() -> bool {
    use windows_sys::Win32::Globalization::{GetUserDefaultGeoName, GetUserDefaultLocaleName};
    let read = |call: unsafe extern "system" fn(*mut u16, i32) -> i32| {
        let mut name = [0u16; 85];
        // SAFETY: the buffer is valid and its length is passed along.
        let size = unsafe { call(name.as_mut_ptr(), name.len() as i32) };
        String::from_utf16_lossy(&name[..(size.max(1) - 1) as usize])
    };
    // Windows shares one time zone with Thailand and Vietnam. Use the country.
    match read(GetUserDefaultGeoName).as_str() {
        "" | "ZZ" => local(&read(GetUserDefaultLocaleName)),
        region => region.eq_ignore_ascii_case("ID"),
    }
}

/// Messages that code compares stay one constant and are translated when shown.
pub fn tr(text: &'static str) -> &'static str {
    if !english() {
        return text;
    }
    TABLE
        .iter()
        .find(|(id, _)| *id == text)
        .map_or(text, |(_, en)| en)
}
const TABLE: [(&str, &str); 10] = [
    (
        crate::LOGIN,
        "A NURZA account is required. Run 'nurza login'.",
    ),
    (
        crate::PROTOCOL,
        "The reply from NURZA was incomplete or not recognized.",
    ),
    (
        crate::NETWORK,
        "Cannot reach NURZA. Check your network or the service status.",
    ),
    (crate::BUSY, "The service is busy. Try again later."),
    (crate::FAILED, "The request failed. Try again."),
    (crate::CANCEL, "Canceled. No text was sent."),
    (crate::OUTPUT, "The terminal output is not available."),
    (
        crate::STORE,
        "The system credential store is not available. Check your user permissions.",
    ),
    (
        crate::SCREEN,
        "Full screen is not available. Try 'nurza --plain'.",
    ),
    (crate::agent::STOPPED, "Stopped."),
];

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn region_decides_and_english_systems_in_indonesia_count() {
        for name in [
            "id_ID.UTF-8",
            "en_ID",
            "en_ID@calendar=gregorian",
            "id",
            "id-ID",
            "jv_ID",
            "en-ID",
        ] {
            assert!(local(name), "{name}");
        }
        for name in [
            "",
            "C",
            "C.UTF-8",
            "en_US.UTF-8",
            "ms_MY",
            "de_DE@euro",
            "hi_IN",
            "nl-NL",
            "id-US",
        ] {
            assert!(!local(name), "{name}");
        }
        assert!(zone("/var/db/timezone/zoneinfo/Asia/Jakarta") && zone("Asia/Makassar\n"));
        assert!(!zone("Asia/Singapore") && !zone("UTC"));
        assert_eq!(
            (parse(" EN "), parse("id"), parse("fr")),
            (Some(Lang::En), Some(Lang::Id), None)
        );
    }
    #[test]
    fn compared_messages_have_a_translation() {
        set_here(Lang::En);
        for (id, en) in TABLE {
            assert_eq!(tr(id), en);
        }
        set_here(Lang::Id);
        assert_eq!(tr(crate::LOGIN), crate::LOGIN);
    }
}
