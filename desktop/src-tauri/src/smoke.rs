//! Local rendering checks. This module is excluded from release builds.
use crate::policy::{Site, shell};
use tauri::{Manager, Url, WebviewWindow};

pub fn enabled() -> bool {
    std::env::args_os().any(|arg| arg == "--smoke" || arg == "--smoke-offline")
}

pub fn after_load(window: &WebviewWindow, site: Site, url: &Url) {
    if !enabled() {
        return;
    }
    if site == Site::Offline && shell(url) && url.path() == "/offline.html" {
        let _ = window
            .eval("if(document.querySelector('a.retry'))document.title='NURZA_OFFLINE_READY'");
    }
    if site == Site::Demo && site.in_app(url) && url.path() == "/chat" {
        let _ = window.eval(include_str!("../../tests/exercise.js"));
    }
}

pub fn check(window: &WebviewWindow, site: Site, title: &str) {
    if !enabled() {
        return;
    }
    if matches!(
        (site, title),
        (Site::Demo, "NURZA_CHAT_READY") | (Site::Offline, "NURZA_OFFLINE_READY")
    ) {
        println!("{title}");
        window.app_handle().exit(0);
    }
}

pub fn workspace() -> bool {
    std::env::args_os().any(|arg| arg == "--smoke-workspace")
}
