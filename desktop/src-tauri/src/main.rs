#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod menu;
mod policy;
mod workspace;

use policy::{Site, external, shell, suggested_name};
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicUsize, Ordering},
};
#[cfg(debug_assertions)]
mod smoke;
use tauri::{
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder,
    webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionResponse},
};

fn main() {
    let site = Site::current();
    tauri::Builder::default()
        .manage(site)
        .manage(workspace::Hub::default())
        .invoke_handler(tauri::generate_handler![
            workspace::subscribe,
            workspace::workspace
        ])
        .on_window_event(|window, event| {
            if window.label() == "workspace" && matches!(event, tauri::WindowEvent::Destroyed) {
                window.state::<workspace::Hub>().close();
            }
        })
        .manage(menu::Zoom(Mutex::new(10)))
        .menu(menu::build)
        .on_menu_event(menu::event)
        .setup(move |app| {
            #[cfg(debug_assertions)]
            if smoke::enabled() {
                return show_chat(app.handle()).map_err(Into::into);
            }
            show_workspace(app.handle())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Gagal memulai NURZA");
}

fn show_workspace(app: &AppHandle) -> tauri::Result<()> {
    if app.get_webview_window("workspace").is_some() {
        workspace::focus(app, false);
        return Ok(());
    }
    let builder =
        WebviewWindowBuilder::new(app, "workspace", WebviewUrl::App("workspace.html".into()))
            .title("NURZA Beta · Ruang kode")
            .inner_size(1220., 810.)
            .min_inner_size(580., 510.)
            .center()
            .devtools(false)
            .disable_drag_drop_handler()
            .on_navigation(policy::workspace)
            .on_new_window(|_, _| NewWindowResponse::Deny)
            .on_download(|_, _| false)
            .on_permission_request(|_, _| PermissionResponse::Deny);
    #[cfg(debug_assertions)]
    let builder = if smoke::workspace() {
        builder
            .visible(false)
            .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
            .incognito(true)
            .on_page_load(|window, load| {
                if load.event() == PageLoadEvent::Finished && policy::workspace(load.url()) {
                    eprintln!("Native smoke: workspace loaded");
                    if window
                        .eval(include_str!("../../tests/workspace-exercise.js"))
                        .is_err()
                    {
                        eprintln!("Native smoke: could not start workspace exercise");
                        window.app_handle().exit(1);
                    }
                }
            })
            .on_document_title_changed(|window, title| {
                if let Some(step) = title.strip_prefix("NURZA_WORKSPACE_STEP_")
                    && let Ok(step) = step.parse::<u8>()
                {
                    eprintln!("Native smoke: workspace step {step}");
                }
                if title == "NURZA_WORKSPACE_READY" || title.starts_with("NURZA_WORKSPACE_FAILED") {
                    println!("{title}");
                    window
                        .app_handle()
                        .exit(i32::from(title != "NURZA_WORKSPACE_READY"));
                }
            })
    } else {
        builder
    };
    builder.build()?;
    Ok(())
}

fn show_chat(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        window.unminimize()?;
        window.show()?;
        return window.set_focus();
    }
    let site = *app.state::<Site>();
    let generation = Arc::new(AtomicUsize::new(0));
    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("NURZA")
        .inner_size(1160., 800.)
        .min_inner_size(420., 500.)
        .center()
        .devtools(false)
        // Display hint only. No IPC capability or host data is exposed.
        .initialization_script("Object.defineProperty(window,'__NURZA_DESKTOP__',{value:true})")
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
        // Only hidden test windows need to keep processing in the background.
        let builder = if smoke::enabled() {
            builder
                .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
        } else {
            builder
        };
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
}
