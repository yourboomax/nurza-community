use crate::policy::{CHAT, PRIVACY, Site, UPDATES, shell};
use std::sync::Mutex;
use tauri::{
    AppHandle, Manager, Wry,
    menu::{AboutMetadata, Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder},
};

pub struct Zoom(pub Mutex<u8>);

// Native menu items open fixed destinations. Never append the active URL or a draft.
fn menu_destination(id: &str) -> Option<&'static str> {
    match id {
        "browser" => Some(CHAT),
        "privacy" => Some(PRIVACY),
        "updates" => Some(UPDATES),
        "community" => Some("https://github.com/yourboomax/nurza-community"),
        _ => None,
    }
}

fn next_zoom(level: u8, command: &str) -> u8 {
    match command {
        "larger" => (level + 1).min(20),
        "smaller" => level.saturating_sub(1).max(7),
        "actual" => 10,
        _ => level,
    }
}

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let about = AboutMetadata {
        name: Some("NURZA Desktop Beta".into()),
        version: Some(app.package_info().version.to_string()),
        copyright: Some("Universitas Nurdin Hamzah · Inisiatif UNH IT Center".into()),
        website: Some("https://nurza.ai.id/".into()),
        ..Default::default()
    };
    let product = SubmenuBuilder::new(app, "NURZA")
        .about_with_text("Tentang NURZA", Some(about))
        .text("updates", "Pembaruan NURZA…")
        .text("privacy", "Privasi NURZA…")
        .text("community", "NURZA Community di GitHub…")
        .separator();
    #[cfg(target_os = "macos")]
    let product = product
        .hide_with_text("Sembunyikan NURZA")
        .hide_others_with_text("Sembunyikan lainnya")
        .separator();
    let product = product.quit_with_text("Keluar dari NURZA").build()?;
    let shortcut = |id: &str, label: &str, key: &str| {
        MenuItemBuilder::with_id(id, label)
            .accelerator(key)
            .build(app)
    };
    let code = SubmenuBuilder::new(app, "Proyek")
        .item(&shortcut("workspace", "Ruang kode", "CmdOrCtrl+Shift+P")?)
        .item(&shortcut("pick", "Buka folder…", "CmdOrCtrl+O")?)
        .item(&shortcut("chat", "Buka obrolan", "CmdOrCtrl+Shift+C")?)
        .build()?;
    let chat = SubmenuBuilder::new(app, "Obrolan")
        .item(&shortcut("new-chat", "Obrolan baru", "CmdOrCtrl+Shift+O")?)
        .item(&shortcut("find-chat", "Cari chat", "CmdOrCtrl+K")?)
        .separator()
        .item(&shortcut(
            "browser",
            "Buka NURZA di browser",
            "CmdOrCtrl+Shift+B",
        )?)
        .separator()
        .close_window_with_text("Tutup jendela")
        .build()?;
    let edit = SubmenuBuilder::new(app, "Sunting")
        .undo_with_text("Urungkan")
        .redo_with_text("Ulangi")
        .separator()
        .cut_with_text("Potong")
        .copy_with_text("Salin")
        .paste_with_text("Tempel")
        .select_all_with_text("Pilih semua")
        .build()?;
    let view = SubmenuBuilder::new(app, "Tampilan")
        .item(&shortcut("refresh", "Muat ulang", "CmdOrCtrl+R")?)
        .separator()
        .item(&shortcut("larger", "Perbesar", "CmdOrCtrl+Equal")?)
        .item(&shortcut("smaller", "Perkecil", "CmdOrCtrl+Minus")?)
        .item(&shortcut("actual", "Ukuran asli", "CmdOrCtrl+Digit0")?)
        .separator()
        .minimize_with_text("Minimalkan")
        .fullscreen_with_text("Layar penuh")
        .build()?;
    MenuBuilder::new(app)
        .items(&[&product, &code, &chat, &edit, &view])
        .build()
}

pub fn event(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref();
    if let Some(destination) = menu_destination(id) {
        let _ = open::that_detached(destination);
        return;
    }
    if matches!(id, "workspace" | "pick") {
        if crate::show_workspace(app).is_ok() && id == "pick" {
            crate::workspace::focus(app, true);
        }
        return;
    }
    if id == "chat" {
        let _ = crate::show_chat(app);
        return;
    }
    if matches!(id, "new-chat" | "find-chat") && app.get_webview_window("main").is_none() {
        let _ = crate::show_chat(app);
        return;
    }
    if let Some(code) = app
        .get_webview_window("workspace")
        .filter(|w| w.is_focused().unwrap_or(false))
    {
        if matches!(id, "larger" | "smaller" | "actual") {
            if let Ok(mut level) = app.state::<Zoom>().0.lock() {
                let new = next_zoom(*level, id);
                if code.set_zoom(f64::from(new) / 10.).is_ok() {
                    *level = new;
                }
            }
            return;
        }
        if id == "refresh" {
            let _ = code.eval("window.dispatchEvent(new Event('nurza-refresh'))");
            return;
        }
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Ok(url) = window.url() else { return };
    let site = *app.state::<Site>();
    match id {
        "refresh" | "new-chat" if shell(&url) => {
            if let Ok(start) = url.join("index.html") {
                let _ = window.navigate(start);
            }
        }
        "refresh" => {
            let _ = window.reload();
        }
        // Use the existing keyboard paths, so the same dialog and draft guards
        // run in both clients. Never interpolate text or URLs into this script.
        "new-chat" if site.in_app(&url) && url.path().starts_with("/chat") => {
            let _ = window.eval("window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,shiftKey:true,key:'o'}))");
        }
        "new-chat" => {
            let _ = window.navigate(site.chat());
        }
        "find-chat" if site.in_app(&url) => {
            let _ = window
                .eval("window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,key:'k'}))");
        }
        "larger" | "smaller" | "actual" => {
            let zoom = app.state::<Zoom>();
            if let Ok(mut level) = zoom.0.lock() {
                let new = next_zoom(*level, id);
                if window.set_zoom(f64::from(new) / 10.).is_ok() {
                    *level = new;
                }
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn menu_opens_only_fixed_destinations() {
        use super::{CHAT, PRIVACY, UPDATES, menu_destination};
        assert_eq!(menu_destination("updates"), Some(UPDATES));
        assert_eq!(menu_destination("browser"), Some(CHAT));
        assert_eq!(menu_destination("privacy"), Some(PRIVACY));
        assert_eq!(
            menu_destination("community"),
            Some("https://github.com/yourboomax/nurza-community")
        );
        assert_eq!(menu_destination("community?draft=sample"), None);
        assert_eq!(menu_destination("https://example.org"), None);
        assert_eq!(menu_destination("new-chat"), None);
    }

    #[test]
    fn zoom_never_hides_the_window() {
        use super::next_zoom;
        assert_eq!(next_zoom(20, "larger"), 20);
        assert_eq!(next_zoom(7, "smaller"), 7);
        assert_eq!(next_zoom(17, "actual"), 10);
        assert_eq!(next_zoom(10, "larger"), 11);
        assert_eq!(next_zoom(10, "smaller"), 9);
    }
}
