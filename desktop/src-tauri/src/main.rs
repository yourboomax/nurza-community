#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod menu;
mod policy;

use policy::{Site, external, shell, suggested_name};
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicUsize, Ordering},
};
#[cfg(debug_assertions)]
mod smoke;
use tauri::{
    WebviewUrl, WebviewWindowBuilder,
    webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionResponse},
};

fn main() {
    let site = Site::current();
    tauri::Builder::default()
        .manage(site)
        .manage(menu::Zoom(Mutex::new(10)))
        .menu(menu::build)
        .on_menu_event(menu::event)
        .setup(move |app| {
            let generation = Arc::new(AtomicUsize::new(0));
            let builder =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("NURZA")
                    .inner_size(1160., 800.)
                    .min_inner_size(420., 500.)
                    .center()
                    .devtools(false)
                    // Display hint only. No IPC capability or host data is exposed.
                    .initialization_script(
                        "Object.defineProperty(window,'__NURZA_DESKTOP__',{value:true})",
                    )
                    .disable_drag_drop_handler()
                    .on_navigation(move |url| shell(url) || site.in_app(url))
                    .on_permission_request(|_, _| PermissionResponse::Deny)
                    .on_new_window(move |url, _| {
                        if site == Site::Official && external(&url) {
                            let _ = open::that_detached(url.as_str());
                        }
                        NewWindowResponse::Deny
                    })
                    .on_download(move |_, event| {
                        if let DownloadEvent::Requested {
                            url, destination, ..
                        } = event
                        {
                            if !site.download(&url) {
                                return false;
                            }
                            let chosen = rfd::FileDialog::new()
                                .set_title("Simpan berkas dari NURZA")
                                .set_file_name(suggested_name(destination))
                                .save_file();
                            let Some(chosen) = chosen else { return false };
                            *destination = chosen;
                        }
                        true
                    })
                    .on_page_load(move |window, load| {
                        let url = load.url();
                        if load.event() == PageLoadEvent::Started {
                            generation.fetch_add(1, Ordering::SeqCst);
                            return;
                        }
                        #[cfg(debug_assertions)]
                        smoke::after_load(&window, site, url);
                        if shell(url) && url.path() != "/offline.html" {
                            let generation = Arc::clone(&generation);
                            let current = generation.load(Ordering::SeqCst);
                            let Ok(fallback) = url.join("offline.html") else {
                                return;
                            };
                            tauri::async_runtime::spawn(async move {
                                let online = site.reachable().await;
                                if current != generation.load(Ordering::SeqCst) {
                                    return;
                                }
                                if !online || window.navigate(site.chat()).is_err() {
                                    let _ = window.navigate(fallback);
                                }
                            });
                        }
                    });
            #[cfg(debug_assertions)]
            let builder = if site != Site::Official {
                builder
                    .visible(!smoke::enabled())
                    .incognito(true)
                    .on_document_title_changed(move |window, title| {
                        smoke::check(&window, site, &title);
                    })
            } else {
                builder
            };
            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Gagal memulai NURZA");
}
