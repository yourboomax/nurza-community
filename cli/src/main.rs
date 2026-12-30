mod api;
use api::{Api, Link};
use keyring::{Entry, Error as VaultError};
use nurza_cli::{CONFIRM, LOGIN, Outcome, SIZE, opaque, prompt};
use std::{
    env,
    fs::File,
    io::{self, IsTerminal, Read, Write},
    process::ExitCode,
};

const HELP: &str = "NURZA · Terminal 0.1.0
Universitas Nurdin Hamzah · Inisiatif UNH IT Center

  nurza                         Sesi interaktif, setiap pertanyaan berdiri sendiri
  nurza login [--open]          Hubungkan akun terdaftar melalui browser
  nurza status                  Periksa sambungan dan tanggal kedaluwarsa
  nurza ask \"pertanyaan\"       Kirim pertanyaan Coding sementara
  cat contoh.rs | nurza ask \"jelaskan fungsi ini\"
  nurza ask --preview \"cek fungsi ini\" < contoh.rs
  nurza logout                  Cabut sambungan dan hapus akses lokal
  nurza --version               Versi CLI

Cuplikan dari stdin selalu ditinjau sebelum dikirim. Gunakan --yes hanya
jika sudah diperiksa. --preview tidak membutuhkan akun dan tidak mengirim
data. Hindari rahasia. NURZA tidak membaca folder atau menjalankan jawaban.";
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
    let token=api.login(|code|{
        eprintln!("Buka {CONFIRM}\nMasuk dan konfirmasi kode terminal {code} dalam 5 menit.\nJangan bagikan kode ini. Tekan Ctrl+C untuk batal.");
        if browser && open::that_detached(CONFIRM).is_err(){eprintln!("Buka alamat di atas melalui browser.")}
    },Api::wait)?;
    let finish = || -> Outcome<Link> {
        let link = api.session(&token)?;
        if stored(&key)?.is_some() {
            return Err("Sambungan lain sudah aktif. Periksa 'nurza status'.");
        }
        key.set_password(&token).map_err(|_| VAULT)?;
        Ok(link)
    };
    match finish() {
        Ok(link) => {
            info(link);
            Ok(())
        }
        Err(err) => {
            let _ = api.logout(&token);
            Err(err)
        }
    }
}
fn confirm() -> Outcome<()> {
    if !io::stderr().is_terminal() {
        return Err("Tinjau dengan --preview. Gunakan --yes untuk mengonfirmasi stdin.");
    }
    eprint!("Kirim cuplikan di atas ke NURZA? [y/N] ");
    io::stderr().flush().map_err(|_| OUTPUT)?;
    let mut yes = [0; 1];
    let path = if cfg!(windows) { "CONIN$" } else { "/dev/tty" };
    File::open(path)
        .and_then(|mut tty| tty.read_exact(&mut yes))
        .map_err(|_| CANCEL)?;
    if yes[0].eq_ignore_ascii_case(&b'y') {
        Ok(())
    } else {
        Err(CANCEL)
    }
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
