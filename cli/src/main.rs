mod agent_cli;
mod api;
mod screen;
mod store;
mod tui;
mod usage;
use api::{Api, Link};
use nurza_cli::{CANCEL, OUTPUT, lang, t};
use nurza_cli::{CONFIRM, LOGIN, Outcome, SIZE, keys, prompt};
use screen::{attended, show, tell, visible};
use std::{
    env,
    fs::File,
    io::{self, BufRead, BufReader, IsTerminal, Read, Write},
    process::{Command, ExitCode},
};

const HELP: &str = concat!(
    "NURZA ",
    env!("CARGO_PKG_VERSION"),
    " · Agen pemrograman di terminal
Inisiatif UNH IT Center, Universitas Nurdin Hamzah

  nurza                      Buka agen di folder ini
  nurza \"tugas\"              Kerjakan satu tugas
  nurza --auto \"tugas\"       Edit otomatis, perintah di salinan uji (macOS)
  nurza --edit | --plan      Edit otomatis saja, atau hanya buat rencana
  nurza --continue           Lanjutkan percakapan terakhir di folder ini
  nurza --resume [id]        Pilih percakapan tersimpan
  nurza sessions [clear]     Daftar percakapan di folder ini, atau hapus semua
  nurza --plain              Tanpa layar penuh
  nurza --lang id|en         Pilih bahasa untuk sekali pakai
  nurza lang id|en|auto      Simpan pilihan atau ikuti wilayah perangkat
  nurza undo                 Kembalikan perubahan sesi agen terakhir

  nurza chat                 Tanya jawab tanpa membaca folder
  nurza ask \"pertanyaan\"     Satu pertanyaan. Bisa menerima teks dari pipa
  nurza ask --preview \"…\"    Lihat teks yang akan dikirim
  nurza edit                 Ubah kode yang disorot di VS Code

  nurza login                Masuk lewat browser (--no-browser untuk SSH)
  nurza usage                Pemakaian, token dan batas langkah akun
  nurza status               Periksa sambungan
  nurza logout               Keluar dan cabut akses perangkat ini
  nurza update               Pasang versi terbaru
  nurza --version

Agen membaca folder, mengubah berkas dan menjalankan perintah setelah kamu
menyetujui folder dan sesuai mode. Bagian kode yang dibaca dikirim ke NURZA
dan penyedia modelnya. https://github.com/yourboomax/nurza-community"
);
const HELP_EN: &str = concat!(
    "NURZA ",
    env!("CARGO_PKG_VERSION"),
    r#" · Terminal coding agent
UNH IT Center initiative, Universitas Nurdin Hamzah

  nurza                      Open the agent here, or chat at home
  nurza "task"               Work on a task
  nurza --auto "task"        Apply edits; sandboxed commands on macOS
  nurza --edit | --plan      Apply edits only, or just plan
  nurza --continue           Continue the latest conversation in this folder
  nurza --resume [id]        Choose a saved conversation
  nurza sessions [clear]     List conversations of this folder, or delete all
  nurza --plain              Use a line-by-line display
  nurza --lang id|en         Choose a language for one run
  nurza lang id|en|auto      Save a preference or use your region
  nurza undo                 Restore the last agent session
  nurza chat                 Ask without reading a project
  nurza ask "question"       Ask once, optionally with piped input
  nurza ask --preview "…"    Preview without sending
  nurza edit                 Edit a selection in VS Code
  nurza login                Sign in via browser (--no-browser for SSH)
  nurza usage                Account usage, tokens and step limits
  nurza status               Check your connection
  nurza logout               Sign out and revoke access
  nurza update               Install the latest version
  nurza --version

After you approve a folder, the agent can read files, edit and run commands
according to the mode. Selected code goes to NURZA and its model provider.
https://github.com/yourboomax/nurza-community"#
);
fn info(link: &Link) {
    println!(
        "{}",
        t!(
            format!(
                "NURZA CLI · {} · Terhubung hingga {}",
                &link.id[..6],
                link.expires
            ),
            format!(
                "NURZA CLI · {} · Connected until {}",
                &link.id[..6],
                link.expires
            )
        )
    )
}
/// The saved sign-in, checked with the service. Removes one that has ended.
fn current(api: &Api) -> Outcome<Option<(String, Link)>> {
    let Some(token) = store::load()? else {
        return Ok(None);
    };
    match api.session(&token) {
        Ok(link) => Ok(Some((token, link))),
        Err(LOGIN) => {
            store::erase(&token)?;
            Ok(None)
        }
        Err(message) => Err(message),
    }
}
/// Pair this device and keep the grant in the system credential store.
fn connect(api: &Api, show: impl FnOnce(&str)) -> Outcome<(String, Link)> {
    let token = api.login(show, Api::wait)?;
    let finish = || -> Outcome<Link> {
        let link = api.session(&token)?;
        if store::load()?.is_some() {
            return Err(t!(
                "Sambungan lain sudah aktif. Periksa 'nurza status'.",
                "Another connection is already active. Check 'nurza status'."
            ));
        }
        store::save(&token)?;
        Ok(link)
    };
    match finish() {
        Ok(link) => Ok((token, link)),
        Err(error) => {
            let _ = api.logout(&token);
            Err(error)
        }
    }
}
/// A browser on this computer that the user can see.
pub fn has_browser() -> bool {
    let set = |name: &str| env::var_os(name).is_some_and(|v| !v.is_empty());
    if set("SSH_CONNECTION") || set("SSH_TTY") {
        return false;
    }
    cfg!(any(windows, target_os = "macos")) || set("DISPLAY") || set("WAYLAND_DISPLAY")
}
fn sign_in(api: &Api, browser: bool) -> Outcome<(String, Link)> {
    if !visible() {
        return Err(t!(
            "Login butuh terminal. Jalankan 'nurza login' langsung di terminal.",
            "Sign-in needs a terminal. Run 'nurza login' directly in one."
        ));
    }
    let result = connect(api, |code| {
        // The code is only filled in. The user still compares and approves it.
        let address = format!("{CONFIRM}/{code}");
        let opened = browser && has_browser() && open::that_detached(&address).is_ok();
        tell(&t!(
            format!(
                "\nMasuk ke NURZA\n\n  {}\n  {address}\n\n  Kode  {code}\n\nCocokkan kodenya di browser, lalu klik Izinkan. Berlaku 5 menit.\nJangan bagikan kode ini. Ctrl+C untuk batal.\n",
                if opened {
                    t!(
                        "Browser dibuka. Jika tidak muncul, buka:",
                        "Your browser was opened. If nothing appears, open:"
                    )
                } else {
                    t!(
                        "Buka alamat ini di browser:",
                        "Open this address in a browser:"
                    )
                }
            ),
            format!(
                "\nSign in to NURZA\n\n  {}\n  {address}\n\n  Code  {code}\n\nCompare the code in your browser, then choose Izinkan (Allow). Valid for 5 minutes.\nDo not share this code. Ctrl+C to cancel.\n",
                if opened {
                    t!(
                        "Browser dibuka. Jika tidak muncul, buka:",
                        "Your browser was opened. If nothing appears, open:"
                    )
                } else {
                    t!(
                        "Buka alamat ini di browser:",
                        "Open this address in a browser:"
                    )
                }
            )
        ));
    })?;
    tell(&t!(
        format!("Berhasil masuk · {}\n", &result.1.id[..6]),
        format!("Signed in · {}\n", &result.1.id[..6])
    ));
    Ok(result)
}
/// Continue with the saved sign-in, or start one right away.
fn signed_in(api: &Api) -> Outcome<String> {
    if let Some((token, _)) = current(api)? {
        return Ok(token);
    }
    if !attended() {
        return Err(LOGIN);
    }
    Ok(sign_in(api, true)?.0)
}
fn login(browser: bool) -> Outcome<()> {
    let api = Api::new()?;
    match current(&api)? {
        Some((_, link)) => {
            info(&link);
            println!(
                "{}",
                t!(
                    "Sudah masuk. Jalankan 'nurza logout' untuk mengganti akun.",
                    "Already signed in. Run 'nurza logout' to switch accounts."
                )
            );
        }
        None => {
            sign_in(&api, browser)?;
        }
    }
    Ok(())
}
fn status() -> Outcome<()> {
    let (_, link) = current(&Api::new()?)?.ok_or(LOGIN)?;
    info(&link);
    Ok(())
}
fn logout() -> Outcome<()> {
    if let Some(token) = store::load()? {
        let revoked = Api::new()?.logout(&token);
        store::erase(&token)?;
        agent_cli::forget_all()?;
        if let Err(message) = revoked
            && message != LOGIN
        {
            return Err(t!(
                "Akses lokal dihapus. Cabut sambungan CLI di Pengaturan NURZA melalui web.",
                "Local access was removed. Revoke the CLI connection in NURZA settings on the web."
            ));
        }
    }
    println!("{}", t!("NURZA CLI telah keluar.", "NURZA CLI signed out."));
    Ok(())
}
/// Run the published installer again. It verifies the download itself.
fn update() -> Outcome<()> {
    let mut installer = if cfg!(windows) {
        let mut c = Command::new("powershell");
        c.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command"]);
        c.arg("irm https://nurza.ai.id/install.ps1 | iex");
        c
    } else {
        let mut c = Command::new("/bin/sh");
        c.arg("-c");
        c.arg("set -e; s=$(curl -fsSL https://nurza.ai.id/install.sh); printf '%s\\n' \"$s\" | sh");
        c
    };
    // Replace the copy that is running, wherever it was installed.
    if let Some(folder) = env::current_exe()
        .and_then(|p| p.canonicalize())
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_owned()))
    {
        let folder = folder.to_string_lossy().into_owned();
        installer.env("NURZA_INSTALL_DIR", folder.trim_start_matches(r"\\?\"));
    }
    installer.env("NURZA_LANG", t!("id", "en"));
    match installer.status() {
        Ok(status) if status.success() => Ok(()),
        _ => Err(t!(
            "Pembaruan gagal. Versi lama tetap terpasang.",
            "The update failed. The old version is still installed."
        )),
    }
}
fn confirm() -> Outcome<()> {
    if !visible() {
        return Err(t!(
            "Tinjau dengan --preview. Gunakan --yes untuk mengonfirmasi stdin.",
            "Review with --preview. Use --yes to confirm stdin."
        ));
    }
    show(t!(
        "Kirim cuplikan di atas ke NURZA? [y/N] ",
        "Send the snippet above to NURZA? [y/N] "
    ));
    let path = if cfg!(windows) { "CONIN$" } else { "/dev/tty" };
    let tty = File::open(path).map_err(|_| CANCEL)?;
    keys::steady(&tty);
    consent(BufReader::new(tty))
}
fn consent(mut input: impl BufRead) -> Outcome<()> {
    // Consume the whole response. A word that happens to start with y is not consent.
    let mut reply = String::new();
    input
        .by_ref()
        .take(64)
        .read_line(&mut reply)
        .map_err(|_| CANCEL)?;
    if reply.ends_with('\n')
        && matches!(
            reply.trim().to_ascii_lowercase().as_str(),
            "y" | "yes" | "ya"
        )
    {
        Ok(())
    } else {
        Err(CANCEL)
    }
}
const EDIT: &str = "vscode://yourboomax.nurza/edit";
fn edit(args: &[String], launch: impl FnOnce(&str) -> io::Result<()>) -> Outcome<()> {
    if !args.is_empty() {
        return Err(t!(
            "Gunakan 'nurza edit' tanpa argumen. Pilih kode dan tulis instruksi di VS Code.",
            "Use 'nurza edit' without arguments. Select code in VS Code."
        ));
    }
    launch(EDIT).map_err(|_| {
        t!(
            "Tidak bisa membuka VS Code. Gunakan perintah 'NURZA: Ubah kode pilihan' di editor.",
            "Cannot open VS Code. Use the command 'NURZA: Ubah kode pilihan' in the editor."
        )
    })?;
    tell(t!(
        "Lanjutkan di VS Code dengan ekstensi NURZA. Jika tidak muncul, pilih kode lalu jalankan 'NURZA: Ubah kode pilihan'.",
        "Continue in VS Code with the NURZA extension. If nothing appears, select code and run 'NURZA: Ubah kode pilihan'."
    ));
    Ok(())
}

fn send(value: &str) -> Outcome<()> {
    let api = Api::new()?;
    let token = signed_in(&api)?;
    let mut out = io::stdout().lock();
    let result = api.ask(&token, value, |s| {
        write!(out, "{s}")
            .and_then(|()| out.flush())
            .map_err(|_| OUTPUT)
    });
    writeln!(out).map_err(|_| OUTPUT)?;
    if result == Err(LOGIN) {
        store::erase(&token)?
    }
    result
}
fn ask(args: &[String]) -> Outcome<()> {
    let (mut preview, mut yes, mut options) = (false, false, true);
    let mut words = Vec::new();
    for arg in args {
        match arg.as_str() {
            "--preview" if options => preview = true,
            "--yes" if options => yes = true,
            "--" if options => options = false,
            option if options && option.starts_with('-') => {
                return Err(t!(
                    "Opsi tidak dikenal. Lihat 'nurza --help'.",
                    "Unknown option. See 'nurza --help'."
                ));
            }
            _ => words.push(arg.as_str()),
        }
    }
    if words.is_empty() {
        return Err(t!(
            "Contoh: nurza ask \"Apa arti borrowing di Rust?\"",
            "Example: nurza ask \"What is borrowing in Rust?\""
        ));
    }
    let mut snippet = String::new();
    if !io::stdin().is_terminal() {
        io::stdin()
            .lock()
            .take((SIZE * 4 + 1) as u64)
            .read_to_string(&mut snippet)
            .map_err(|_| {
                t!(
                    "Gunakan teks UTF-8 hingga 16.000 karakter.",
                    "Use UTF-8 text of up to 16,000 characters."
                )
            })?;
    }
    let input = (!snippet.is_empty()).then_some(snippet.as_str());
    let value = prompt(&words.join(" "), input)?;
    if preview {
        println!("{value}");
        return Ok(());
    }
    if input.is_some() && !yes {
        tell(&t!(
            format!("── Pratinjau ──\n{value}\n───────────────"),
            format!("── Preview ──\n{value}\n─────────────")
        ));
        confirm()?
    }
    send(&value)
}
fn chat(plain: bool) -> Outcome<()> {
    if !attended() {
        return Err(t!(
            "Gunakan 'nurza ask' dengan pertanyaan untuk menerima stdin.",
            "Use 'nurza ask' with a question to read stdin."
        ));
    }
    if !plain && io::stdout().is_terminal() && tui::supported() {
        return agent_cli::chat();
    }
    signed_in(&Api::new()?)?;
    tell(t!(
        "Setiap pertanyaan memakai chat sementara baru. Ketik /exit untuk keluar.",
        "Each question starts a new temporary chat. Type /exit to leave."
    ));
    loop {
        show("nurza › ");
        let mut s = String::new();
        if io::stdin().read_line(&mut s).map_err(|_| CANCEL)? == 0 || s.trim() == "/exit" {
            return Ok(());
        }
        if s.trim().is_empty() {
            continue;
        }
        if s.trim().starts_with('/') {
            match s.trim() {
                "/usage" => {
                    let api = Api::new()?;
                    let token = store::load()?.ok_or(LOGIN)?;
                    println!("{}", api.usage(&token)?);
                }
                "/status" => status()?,
                _ => tell(t!(
                    "Mode teks: /usage, /status, /exit. Jalankan nurza untuk menu lengkap.",
                    "Plain chat: /usage, /status, /exit. Run nurza for the full menu."
                )),
            }
            continue;
        }
        match prompt(s.trim(), None).and_then(|q| send(&q)) {
            Err(err) if err == LOGIN => return Err(err),
            Err(err) => tell(lang::tr(err)),
            Ok(()) => {}
        }
    }
}
fn run() -> Outcome<()> {
    let mut a: Vec<_> = env::args().skip(1).collect();
    if a.first().is_some_and(|s| s == "--lang") {
        let choice = a
            .get(1)
            .and_then(|v| lang::parse(v))
            .ok_or("nurza --lang id | en")?;
        lang::set(choice);
        a.drain(..2);
    }
    if a.first().is_some_and(|s| s == "lang") {
        match a.get(1).map(String::as_str) {
            None => (),
            Some(name) if a.len() == 2 => {
                let choice = if name == "auto" {
                    None
                } else {
                    Some(lang::parse(name).ok_or("nurza lang id | en | auto")?)
                };
                lang::save(choice).map_err(|_| {
                    t!(
                        "Pilihan bahasa gagal disimpan.",
                        "Could not save the language setting."
                    )
                })?;
            }
            _ => return Err("nurza lang id | en | auto"),
        }
        println!("{}", t!("Bahasa Indonesia (id)", "English (en)"));
        return Ok(());
    }
    let rest = a.get(1..).unwrap_or_default();
    match a.first().map(String::as_str) {
        None if attended() && agent_cli::at_home() => chat(false),
        Some("--plain") if rest.is_empty() && agent_cli::at_home() => chat(true),
        Some("chat") if rest == ["--plain"] => chat(true),
        None => agent_cli::agent(&[]),
        Some("-h" | "help" | "--help") => {
            println!("{}", t!(HELP, HELP_EN));
            Ok(())
        }
        Some("-V" | "--version") => {
            println!("nurza {}", env!("CARGO_PKG_VERSION"));
            Ok(())
        }
        Some("login") => match rest {
            [] => login(true),
            [one] if one == "--open" => login(true),
            [one] if one == "--no-browser" => login(false),
            _ => Err(t!(
                "Gunakan 'nurza login' atau 'nurza login --no-browser'.",
                "Use 'nurza login' or 'nurza login --no-browser'."
            )),
        },
        Some("usage") if rest.is_empty() => {
            let api = Api::new()?;
            let token = store::load()?.ok_or(LOGIN)?;
            println!("{}", api.usage(&token)?);
            Ok(())
        }
        Some("status") if rest.is_empty() => status(),
        Some("logout") if rest.is_empty() => logout(),
        Some("update") if rest.is_empty() => update(),
        Some("chat") if rest.is_empty() => chat(false),
        Some("ask") => ask(rest),
        Some("agent") => agent_cli::agent(rest),
        Some("undo") => agent_cli::undo(rest),
        Some("sessions") => agent_cli::saved(rest),
        Some("resume") => {
            a[0] = "--resume".into();
            agent_cli::agent(&a)
        }
        Some("edit") => edit(rest, |url| open::that(url)),
        // A mode or a sentence starts the agent. A single unknown word is more
        // likely a mistyped command.
        Some(first)
            if first.starts_with("--")
                || matches!(first, "-c" | "-r")
                || first.trim().contains(' ') =>
        {
            agent_cli::agent(&a)
        }
        _ => Err(t!(
            "Perintah tidak dikenal. Lihat 'nurza --help'.",
            "Unknown command. See 'nurza --help'."
        )),
    }
}
fn main() -> ExitCode {
    #[cfg(windows)]
    let _ = enable_ansi_support::enable_ansi_support();
    keys::steady(io::stdin());
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            tell(&format!("NURZA · {}", lang::tr(e)));
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn editor_link_never_contains_user_text_or_credentials() {
        let mut sent = String::new();
        edit(&[], |url| {
            sent.push_str(url);
            Ok(())
        })
        .unwrap();
        assert_eq!(sent, "vscode://yourboomax.nurza/edit");
        assert!(edit(&["file.rs".into()], |_| panic!("opened with arguments")).is_err());
        assert!(edit(&[], |_| Err(io::Error::other("no editor"))).is_err());
    }
    #[test]
    fn require_a_complete_unambiguous_answer() {
        for value in ["y\n", "Y\r\n", "yes\n", "Ya\n"] {
            assert!(consent(value.as_bytes()).is_ok());
        }
        for value in ["", "\n", "N\n", "y", "y no\n", "yesterday\n", "y\0\n"] {
            assert_eq!(consent(value.as_bytes()), Err(CANCEL));
        }
        let mut lines = &b"no\nyes\n"[..];
        assert_eq!(consent(&mut lines), Err(CANCEL));
        assert!(consent(&mut lines).is_ok());
    }
}
