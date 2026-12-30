mod agent_cli;
mod api;
use api::{Api, Link};
use keyring::{Entry, Error as VaultError};
use nurza_cli::{CONFIRM, LOGIN, Outcome, SIZE, opaque, prompt};
use std::{
    env,
    fs::File,
    io::{self, BufRead, BufReader, IsTerminal, Read, Write},
    process::ExitCode,
};

const HELP: &str = "NURZA · Terminal 0.3.0
Universitas Nurdin Hamzah · Inisiatif UNH IT Center

  nurza                         Sesi interaktif, setiap pertanyaan berdiri sendiri
  nurza login [--open]          Hubungkan akun terdaftar melalui browser
  nurza status                  Periksa sambungan dan tanggal kedaluwarsa
  nurza ask \"pertanyaan\"       Kirim pertanyaan Coding sementara
  cat contoh.rs | nurza ask \"jelaskan fungsi ini\"
  nurza ask --preview \"cek fungsi ini\" < contoh.rs
  nurza agent                   Agen di folder ini, bertanya sebelum mengubah
  nurza agent \"tugas\"           Kerjakan satu tugas lalu selesai
  nurza agent --auto \"tugas\"    Edit otomatis, perintah di salinan uji (macOS)
  nurza agent --edit | --plan   Edit otomatis saja, atau hanya buat rencana
  nurza undo                    Kembalikan perubahan sesi agen terakhir
  nurza edit                    Ubah kode yang disorot di VS Code melalui ekstensi
  nurza logout                  Cabut sambungan dan hapus akses lokal
  nurza --version               Versi CLI

Cuplikan dari stdin selalu ditinjau sebelum dikirim. Gunakan --yes hanya
jika sudah diperiksa. --preview tidak membutuhkan akun dan tidak mengirim
data. Hindari rahasia. Hanya 'nurza agent' yang membaca folder, mengubah berkas
atau menjalankan perintah, setelah folder dan mode dipilih.";
const VAULT: &str = "Penyimpanan kredensial sistem tidak tersedia. Periksa akses pengguna.";
const OUTPUT: &str = "Keluaran terminal tidak tersedia.";
const CANCEL: &str = "Dibatalkan. Tidak ada teks yang dikirim.";
fn vault() -> Outcome<Entry> {
    Entry::new("id.ai.nurza.cli", "device").map_err(|_| VAULT)
}
fn stored(v: &Entry) -> Outcome<Option<String>> {
    match v.get_password() {
        Ok(t) if opaque(&t) => Ok(Some(t)),
        Err(VaultError::NoEntry) => Ok(None),
        Ok(_) => Err(LOGIN),
        _ => Err(VAULT),
    }
}
fn erase(v: &Entry, token: &str) -> Outcome<()> {
    if stored(v)?.as_deref() == Some(token) {
        match v.delete_credential() {
            Ok(()) | Err(VaultError::NoEntry) => {}
            Err(_) => return Err(VAULT),
        }
    }
    Ok(())
}
fn info(link: Link) {
    println!(
        "NURZA CLI · {} · Terhubung hingga {}",
        &link.id[..6],
        link.expires
    )
}
fn account(command: &str, browser: bool) -> Outcome<()> {
    let api = Api::new()?;
    let key = vault()?;
    let prior = stored(&key)?;
    if command == "logout" {
        if let Some(token) = prior {
            let revoked = api.logout(&token);
            erase(&key, &token)?;
            if let Err(message) = revoked
                && message != LOGIN
            {
                return Err(
                    "Akses lokal dihapus. Cabut sambungan CLI di Pengaturan NURZA melalui web.",
                );
            }
        }
        println!("NURZA CLI telah keluar.");
        return Ok(());
    }
    if let Some(token) = prior {
        match api.session(&token) {
            Ok(link) => {
                info(link);
                return Ok(());
            }
            Err(message) if message == LOGIN => erase(&key, &token)?,
            Err(message) => return Err(message),
        }
    }
    if command == "status" {
        return Err(LOGIN);
    }
    if !io::stderr().is_terminal() {
        return Err("Gunakan terminal interaktif untuk login.");
    }
    info(connect(&api, &key, |code| {
        eprintln!(
            "Buka {CONFIRM}\nMasuk dan konfirmasi kode terminal {code} dalam 5 menit.\nJangan bagikan kode ini. Tekan Ctrl+C untuk batal."
        );
        if browser && open::that_detached(CONFIRM).is_err() {
            eprintln!("Buka alamat di atas melalui browser.")
        }
    })?);
    Ok(())
}
/// Pair this device and keep the grant in the system credential store.
fn connect(api: &Api, key: &Entry, show: impl FnOnce(&str)) -> Outcome<Link> {
    let token = api.login(show, Api::wait)?;
    let finish = || -> Outcome<Link> {
        let link = api.session(&token)?;
        if stored(key)?.is_some() {
            return Err("Sambungan lain sudah aktif. Periksa 'nurza status'.");
        }
        key.set_password(&token).map_err(|_| VAULT)?;
        Ok(link)
    };
    finish().inspect_err(|_| {
        let _ = api.logout(&token);
    })
}
fn confirm() -> Outcome<()> {
    if !io::stderr().is_terminal() {
        return Err("Tinjau dengan --preview. Gunakan --yes untuk mengonfirmasi stdin.");
    }
    eprint!("Kirim cuplikan di atas ke NURZA? [y/N] ");
    io::stderr().flush().map_err(|_| OUTPUT)?;
    let path = if cfg!(windows) { "CONIN$" } else { "/dev/tty" };
    let tty = File::open(path).map_err(|_| CANCEL)?;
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
        return Err(
            "Gunakan 'nurza edit' tanpa argumen. Pilih kode dan tulis instruksi di VS Code.",
        );
    }
    launch(EDIT).map_err(
        |_| "Tidak bisa membuka VS Code. Gunakan perintah 'NURZA: Ubah kode pilihan' di editor.",
    )?;
    eprintln!(
        "Lanjutkan di VS Code dengan ekstensi NURZA. Jika tidak muncul, pilih kode lalu jalankan 'NURZA: Ubah kode pilihan'."
    );
    Ok(())
}

fn send(value: &str) -> Outcome<()> {
    let api = Api::new()?;
    let v = vault()?;
    let token = stored(&v)?.ok_or(LOGIN)?;
    let mut out = io::stdout().lock();
    let result = api.ask(&token, value, |s| {
        write!(out, "{s}")
            .and_then(|()| out.flush())
            .map_err(|_| OUTPUT)
    });
    writeln!(out).map_err(|_| OUTPUT)?;
    if result == Err(LOGIN) {
        erase(&v, &token)?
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
                return Err("Opsi tidak dikenal. Lihat 'nurza --help'.");
            }
            _ => words.push(arg.as_str()),
        }
    }
    if words.is_empty() {
        return Err("Contoh: nurza ask \"Apa arti borrowing di Rust?\"");
    }
    let mut snippet = String::new();
    if !io::stdin().is_terminal() {
        io::stdin()
            .lock()
            .take((SIZE * 4 + 1) as u64)
            .read_to_string(&mut snippet)
            .map_err(|_| "Gunakan teks UTF-8 hingga 16.000 karakter.")?;
    }
    let input = (!snippet.is_empty()).then_some(snippet.as_str());
    let value = prompt(&words.join(" "), input)?;
    if preview {
        println!("{value}");
        return Ok(());
    }
    if input.is_some() && !yes {
        eprintln!("── Pratinjau ──\n{value}\n───────────────");
        confirm()?
    }
    send(&value)
}
fn interactive() -> Outcome<()> {
    if !io::stdin().is_terminal() {
        return Err("Gunakan 'nurza ask' dengan pertanyaan untuk menerima stdin.");
    }
    account("status", false)?;
    eprintln!("Setiap pertanyaan memakai chat sementara baru. Ketik /exit untuk keluar.");
    loop {
        eprint!("nurza › ");
        io::stderr().flush().map_err(|_| OUTPUT)?;
        let mut s = String::new();
        if io::stdin().read_line(&mut s).map_err(|_| CANCEL)? == 0 || s.trim() == "/exit" {
            return Ok(());
        }
        if s.trim().is_empty() {
            continue;
        }
        match prompt(s.trim(), None).and_then(|q| send(&q)) {
            Err(err) if err == LOGIN => return Err(err),
            Err(err) => eprintln!("{err}"),
            Ok(()) => {}
        }
    }
}
fn run() -> Outcome<()> {
    let a: Vec<_> = env::args().skip(1).collect();
    match a.first().map(String::as_str) {
        None => interactive(),
        Some("-h" | "help" | "--help") => {
            println!("{HELP}");
            Ok(())
        }
        Some("-V" | "--version") => {
            println!("nurza {}", env!("CARGO_PKG_VERSION"));
            Ok(())
        }
        Some("login") if a.len() == 1 || (a.len() == 2 && a[1] == "--open") => {
            account("login", a.len() == 2)
        }
        Some("status" | "logout") if a.len() == 1 => account(&a[0], false),
        Some("ask") => ask(&a[1..]),
        Some("agent") => agent_cli::agent(&a[1..]),
        Some("undo") => agent_cli::undo(&a[1..]),
        Some("edit") => edit(&a[1..], |url| open::that(url)),
        _ => Err("Perintah tidak dikenal. Lihat 'nurza --help'."),
    }
}
fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("NURZA · {e}");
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
