//! Where the sign-in is kept: macOS Keychain, Windows Credential Manager, or a
//! file only the user can read on Linux, where a keyring is often missing.
use nurza_cli::{LOGIN, Outcome, opaque};

const FAILED: &str = "Penyimpanan kredensial sistem tidak tersedia. Periksa akses pengguna.";

#[cfg(target_os = "macos")]
mod system {
    //! The system tool owns the item, so an update of this program does not
    //! make macOS ask for the login password again.
    use std::{
        io::Write,
        process::{Command, Stdio},
    };
    const TOOL: &str = "/usr/bin/security";
    const ITEM: [&str; 4] = ["-a", "device", "-s", "NURZA CLI"];
    const MISSING: i32 = 44;

    pub fn load() -> Result<Option<String>, ()> {
        let out = Command::new(TOOL)
            .arg("find-generic-password")
            .args(ITEM)
            .arg("-w")
            .stdin(Stdio::null())
            .output()
            .map_err(|_| ())?;
        match out.status.code() {
            Some(0) => Ok(Some(String::from_utf8_lossy(&out.stdout).trim().into())),
            Some(MISSING) => Ok(None),
            _ => Err(()),
        }
    }
    pub fn save(token: &str) -> Result<(), ()> {
        // Send the token through stdin. Arguments are visible to other processes.
        let mut child = Command::new(TOOL)
            .arg("-i")
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| ())?;
        let line = format!("add-generic-password -U -a device -s \"NURZA CLI\" -w {token}\n");
        let sent = child.stdin.take().ok_or(())?.write_all(line.as_bytes());
        let status = child.wait().map_err(|_| ())?;
        // Interactive mode can exit with 0 after a failed command.
        if sent.is_ok() && status.success() && load()?.as_deref() == Some(token) {
            Ok(())
        } else {
            Err(())
        }
    }
    pub fn erase() -> Result<(), ()> {
        let status = Command::new(TOOL)
            .arg("delete-generic-password")
            .args(ITEM)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map_err(|_| ())?;
        matches!(status.code(), Some(0 | MISSING))
            .then_some(())
            .ok_or(())
    }
}
#[cfg(windows)]
mod system {
    use keyring::{Entry, Error};
    fn entry() -> Result<Entry, ()> {
        Entry::new("id.ai.nurza.cli", "device").map_err(|_| ())
    }
    pub fn load() -> Result<Option<String>, ()> {
        match entry()?.get_password() {
            Ok(token) => Ok(Some(token)),
            Err(Error::NoEntry) => Ok(None),
            Err(_) => Err(()),
        }
    }
    pub fn save(token: &str) -> Result<(), ()> {
        entry()?.set_password(token).map_err(|_| ())
    }
    pub fn erase() -> Result<(), ()> {
        match entry()?.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(_) => Err(()),
        }
    }
}
#[cfg(not(any(windows, target_os = "macos")))]
mod system {
    use std::path::PathBuf;
    fn path() -> Result<PathBuf, ()> {
        std::env::home_dir()
            .filter(|p| p.is_dir())
            .map(|p| p.join(".nurza/credentials"))
            .ok_or(())
    }
    pub fn load() -> Result<Option<String>, ()> {
        super::file::load(&path()?)
    }
    pub fn save(token: &str) -> Result<(), ()> {
        super::file::save(&path()?, token)
    }
    pub fn erase() -> Result<(), ()> {
        super::file::erase(&path()?)
    }
}
#[cfg(all(unix, any(test, not(target_os = "macos"))))]
mod file {
    use std::{
        fs::{self, DirBuilder, OpenOptions, Permissions},
        io::{ErrorKind, Write},
        os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt},
        path::Path,
    };
    pub fn load(path: &Path) -> Result<Option<String>, ()> {
        match fs::read_to_string(path) {
            Ok(token) => Ok(Some(token.trim().into())),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(_) => Err(()),
        }
    }
    pub fn save(path: &Path, token: &str) -> Result<(), ()> {
        let folder = path.parent().ok_or(())?;
        let write = || -> std::io::Result<()> {
            DirBuilder::new()
                .recursive(true)
                .mode(0o700)
                .create(folder)?;
            fs::set_permissions(folder, Permissions::from_mode(0o700))?;
            // A new file has private permissions from its first byte.
            let temporary = folder.join(format!(".credentials-{}", std::process::id()));
            let _ = fs::remove_file(&temporary);
            let mut file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .mode(0o600)
                .open(&temporary)?;
            file.write_all(token.as_bytes())?;
            file.sync_all()?;
            fs::rename(&temporary, path)
        };
        write().map_err(|_| ())
    }
    pub fn erase(path: &Path) -> Result<(), ()> {
        match fs::remove_file(path) {
            Err(e) if e.kind() != ErrorKind::NotFound => Err(()),
            _ => Ok(()),
        }
    }
}

pub fn load() -> Outcome<Option<String>> {
    match system::load() {
        Ok(Some(token)) if opaque(&token) => Ok(Some(token)),
        Ok(None) => Ok(None),
        Ok(Some(_)) => Err(LOGIN),
        Err(()) => Err(FAILED),
    }
}
pub fn save(token: &str) -> Outcome<()> {
    if !opaque(token) {
        return Err(FAILED);
    }
    system::save(token).map_err(|_| FAILED)
}
/// Remove this token, but keep a newer sign-in from another terminal.
pub fn erase(token: &str) -> Outcome<()> {
    if load()?.as_deref() == Some(token) {
        system::erase().map_err(|_| FAILED)?;
    }
    Ok(())
}

#[cfg(all(test, unix))]
mod tests {
    use super::file::{erase, load, save};
    use std::os::unix::fs::PermissionsExt;
    #[test]
    fn credential_file_is_private_and_replaced_whole() {
        let home = tempfile::tempdir().unwrap();
        let path = home.path().join(".nurza/credentials");
        assert_eq!(load(&path), Ok(None));
        save(&path, "satu").unwrap();
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o644)).unwrap();
        save(&path, "dua").unwrap();
        assert_eq!(load(&path), Ok(Some("dua".into())));
        let mode = |p: &std::path::Path| p.metadata().unwrap().permissions().mode() & 0o777;
        assert_eq!((mode(&path), mode(path.parent().unwrap())), (0o600, 0o700));
        assert_eq!(
            std::fs::read_dir(path.parent().unwrap()).unwrap().count(),
            1
        );
        erase(&path).unwrap();
        erase(&path).unwrap();
        assert_eq!(load(&path), Ok(None));
    }
}
