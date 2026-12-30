use crate::policy::{CHAT, PRIVACY, Site, shell};
use std::sync::Mutex;
use tauri::{
    AppHandle, Manager, Wry,
    menu::{AboutMetadata, Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder},
};

pub struct Zoom(pub Mutex<u8>);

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
        name: Some("NURZA".into()),
        version: Some(app.package_info().version.to_string()),
        copyright: Some("Universitas Nurdin Hamzah · Inisiatif UNH IT Center".into()),
        website: Some("https://nurza.ai.id/".into()),
        ..Default::default()
    };
    let product = SubmenuBuilder::new(app, "NURZA")
        .about_with_text("Tentang NURZA", Some(about))
        .text("privacy", "Privasi NURZA…")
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
        .items(&[&product, &chat, &edit, &view])
        .build()
}

pub fn event(app: &AppHandle, event: MenuEvent) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Ok(url) = window.url() else { return };
    let id = event.id().as_ref();
    let site = *app.state::<Site>();
    match id {
        "browser" => {
            let _ = open::that_detached(CHAT);
        }
        "privacy" => {
            let _ = open::that_detached(PRIVACY);
        }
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
    fn zoom_never_hides_the_window() {
        use super::next_zoom;
        assert_eq!(next_zoom(20, "larger"), 20);
        assert_eq!(next_zoom(7, "smaller"), 7);
        assert_eq!(next_zoom(17, "actual"), 10);
        assert_eq!(next_zoom(10, "larger"), 11);
        assert_eq!(next_zoom(10, "smaller"), 9);
    }
}
