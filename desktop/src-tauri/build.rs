fn main() {
    let commands = tauri_build::AppManifest::new().commands(&["subscribe", "workspace"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("failed to build NURZA permissions");
}
