//! Project files plus a journal that can put every recorded change back.
use super::guard::{MARK, private, redact, resolve, shorten};
use crate::t;
use regex::RegexBuilder;
use serde_json::{Value, json};
use std::{
    collections::{BTreeMap, HashMap},
    fs,
    hash::{DefaultHasher, Hash, Hasher},
    io::Write,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};

const FILE: u64 = 2_000_000;
const COPIES: u64 = 96_000_000;
const COUNT: usize = 30_000;
const SKIP: [&str; 12] = [
    "node_modules",
    "vendor",
    "target",
    "dist",
    "build",
    ".next",
    ".venv",
    "venv",
    "__pycache__",
    ".cache",
    "coverage",
    ".idea",
];
pub(super) type Done<T> = Result<T, String>;

pub(super) fn mark(bytes: &[u8]) -> String {
    let mut h = DefaultHasher::new();
    bytes.hash(&mut h);
    format!("{:016x}{:x}", h.finish(), bytes.len())
}
pub(super) fn failed(action: &str) -> impl Fn(std::io::Error) -> String {
    move |e| {
        t!(
            format!("{action} gagal: {}", e.kind()),
            format!("{action} failed: {}", e.kind())
        )
    }
}
pub(super) fn private_dir(path: &Path) -> std::io::Result<()> {
    fs::create_dir_all(path)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(path, fs::Permissions::from_mode(0o700))?;
    }
    Ok(())
}
/// Replace the file in one rename so an interruption cannot leave half a file.
pub(super) fn replace(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let parent = path.parent().ok_or(std::io::ErrorKind::InvalidInput)?;
    fs::create_dir_all(parent)?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let temporary = parent.join(format!(".nurza-{}-{stamp}.tmp", std::process::id()));
    let result = (|| {
        let mut f = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        if let Ok(old) = fs::metadata(path) {
            fs::set_permissions(&temporary, old.permissions())?;
        }
        fs::rename(&temporary, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

fn files(root: &Path) -> Vec<String> {
    // The project may carry its own Git settings. Do not run its monitor hook.
    let listed = Command::new("git")
        .args([
            "-c",
            "core.fsmonitor=false",
            "ls-files",
            "-z",
            "-co",
            "--exclude-standard",
        ])
        .current_dir(root)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output();
    let mut names: Vec<String> = match listed {
        Ok(out) if out.status.success() => out
            .stdout
            .split(|b| *b == 0)
            .filter_map(|b| std::str::from_utf8(b).ok())
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .collect(),
        _ => {
            let mut found = Vec::new();
            walk(root, root, &mut found);
            found
        }
    };
    names.retain(|n| {
        !private(Path::new(n))
            && !n.chars().any(super::super::forbidden)
            && root.join(n).symlink_metadata().is_ok_and(|m| m.is_file())
    });
    names.sort();
    names.dedup();
    names.truncate(COUNT);
    names
}
fn walk(root: &Path, dir: &Path, found: &mut Vec<String>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        if found.len() >= COUNT {
            return;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_dir() {
            if !SKIP.contains(&name.as_str()) && !private(Path::new(&name)) {
                walk(root, &path, found);
            }
        } else if kind.is_file()
            && let Ok(relative) = path.strip_prefix(root)
        {
            found.push(relative.to_string_lossy().replace('\\', "/"));
        }
    }
}

struct Entry {
    before: Option<String>,
    after: Option<String>,
}
type Stamp = (Option<SystemTime>, u64);
fn stamp(path: &Path) -> Option<Stamp> {
    let info = path.symlink_metadata().ok()?;
    Some((info.modified().ok(), info.len()))
}
struct Copy {
    stamp: Stamp,
    bytes: Vec<u8>,
}
pub struct Project {
    pub root: PathBuf,
    store: PathBuf,
    session: PathBuf,
    changes: BTreeMap<String, Entry>,
    saved: usize,
    seen: HashMap<String, String>,
    copies: HashMap<String, Copy>,
    sent: HashMap<String, Stamp>,
    /// False when the project is too large to undo what commands changed.
    pub covered: bool,
}
/// A file changed by a command in the disposable copy.
pub struct Incoming {
    pub name: String,
    from: PathBuf,
    pub before: Option<Vec<u8>>,
    pub after: Option<Vec<u8>>,
}
/// Name, content before and content now.
pub type Change = (String, Option<Vec<u8>>, Option<Vec<u8>>);
/// A checked change that has not been written yet.
pub struct Pending {
    path: PathBuf,
    pub name: String,
    pub before: Option<String>,
    pub after: Option<String>,
}

impl Project {
    pub fn open(root: &Path, home: &Path) -> Done<Self> {
        let root = root
            .canonicalize()
            .map_err(failed(t!("Membuka folder", "Opening the folder")))?;
        let home_real = home.canonicalize().map_err(failed(t!(
            "Membuka folder pengguna",
            "Opening the user folder"
        )))?;
        if !root.is_dir()
            || root
                .to_string_lossy()
                .chars()
                .any(|c| c.is_control() || crate::forbidden(c))
        {
            return Err(t!("Folder tidak valid.", "Invalid folder.").into());
        }
        // A second Windows drive does not contain the home folder.
        if root.parent().is_none() || home_real.starts_with(&root) {
            return Err(t!(
                "Buka folder proyek, bukan folder pengguna atau folder sistem.",
                "Open a project folder, not your user folder or a system folder."
            )
            .into());
        }
        if private(root.strip_prefix(&home_real).unwrap_or(&root)) {
            return Err(t!(
                "Folder ini privat. Pilih folder proyek.",
                "This folder is private. Choose a project folder."
            )
            .into());
        }
        let store = home_real
            .join(".nurza/undo")
            .join(mark(root.to_string_lossy().as_bytes()));
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        Ok(Self {
            session: store.join(format!("{now:015}-{}", std::process::id())),
            root,
            store,
            changes: BTreeMap::new(),
            saved: 0,
            seen: HashMap::new(),
            copies: HashMap::new(),
            sent: HashMap::new(),
            covered: true,
        })
    }

    pub fn files(&self) -> Vec<String> {
        files(&self.root)
    }
    fn within(&self, raw: Option<&str>) -> Done<Vec<String>> {
        let folder = match raw.map(str::trim) {
            None | Some("" | "." | "./") => return Ok(self.files()),
            Some(p) => resolve(&self.root, p)?.1,
        };
        if folder.is_empty() {
            return Ok(self.files());
        }
        let prefix = format!("{folder}/");
        Ok(self
            .files()
            .into_iter()
            .filter(|n| *n == folder || n.starts_with(&prefix))
            .collect())
    }
    pub fn list(&self, path: Option<&str>) -> Done<String> {
        let names = self.within(path)?;
        if names.is_empty() {
            return Ok(t!("Tidak ada berkas.", "No files.").into());
        }
        let shown = names
            .iter()
            .take(800)
            .cloned()
            .collect::<Vec<_>>()
            .join("\n");
        Ok(if names.len() > 800 {
            t!(
                format!(
                    "{shown}\n… {} berkas lain. Pilih folder.",
                    names.len() - 800
                ),
                format!(
                    "{shown}\n… {} more files. Choose a folder.",
                    names.len() - 800
                )
            )
        } else {
            shown
        })
    }
    pub fn search(&self, pattern: &str, path: Option<&str>) -> Done<String> {
        let expression = RegexBuilder::new(pattern)
            .size_limit(2_000_000)
            .build()
            .map_err(|_| {
                t!(
                    "Pola pencarian tidak valid.",
                    "The search pattern is not valid."
                )
            })?;
        let mut found = Vec::new();
        'files: for name in self.within(path)? {
            let Ok(text) = self.text(&self.root.join(&name)) else {
                continue;
            };
            for (i, line) in redact(&text).lines().enumerate() {
                if expression.is_match(line) {
                    found.push(format!(
                        "{name}:{}: {}",
                        i + 1,
                        line.trim().chars().take(240).collect::<String>()
                    ));
                    if found.len() >= 120 {
                        found.push(
                            t!(
                                "… Hasil dibatasi. Persempit pola atau folder.",
                                "… Results are limited. Narrow the pattern or folder."
                            )
                            .into(),
                        );
                        break 'files;
                    }
                }
            }
        }
        Ok(if found.is_empty() {
            t!("Tidak ditemukan.", "Not found.").into()
        } else {
            found.join("\n")
        })
    }
    fn text(&self, path: &Path) -> Done<String> {
        let info = fs::metadata(path).map_err(failed(t!("Membaca berkas", "Reading the file")))?;
        if !info.is_file() {
            return Err(t!("Bukan berkas biasa.", "Not a regular file.").into());
        }
        if info.len() > FILE {
            return Err(t!("Berkas lebih dari 2 MB.", "The file is larger than 2 MB.").into());
        }
        let bytes = fs::read(path).map_err(failed(t!("Membaca berkas", "Reading the file")))?;
        if bytes.contains(&0) {
            return Err(t!("Berkas biner tidak dibaca.", "Binary files are not read.").into());
        }
        String::from_utf8(bytes)
            .map_err(|_| t!("Berkas bukan teks UTF-8.", "The file is not UTF-8 text.").into())
    }
    pub fn read(&mut self, raw: &str, offset: usize, limit: usize) -> Done<String> {
        let (path, name) = resolve(&self.root, raw)?;
        let text = self.text(&path)?;
        self.seen.insert(name, mark(text.as_bytes()));
        let safe = redact(&text);
        let total = safe.lines().count();
        let start = offset.max(1);
        let lines: Vec<String> = safe
            .lines()
            .enumerate()
            .skip(start - 1)
            .take(limit.clamp(1, 800))
            .map(|(i, l)| format!("{}\t{l}", i + 1))
            .collect();
        let end = start - 1 + lines.len();
        let mut out = if lines.is_empty() {
            t!("(kosong)", "(empty)").into()
        } else {
            shorten(&lines.join("\n"), 48_000)
        };
        if end < total {
            out.push_str(&t!(
                format!(
                    "\n… Baris {start}–{end} dari {total}. Lanjutkan dengan offset {}.",
                    end + 1
                ),
                format!(
                    "\n… Lines {start}–{end} of {total}. Continue with offset {}.",
                    end + 1
                )
            ));
        }
        Ok(out)
    }

    pub fn plan_edit(&self, raw: &str, old: &str, new: &str, all: bool) -> Done<Pending> {
        let (path, name) = resolve(&self.root, raw)?;
        let text = self.text(&path)?;
        if old.is_empty() {
            return Err(t!("old_text kosong.", "old_text is empty.").into());
        }
        if new.contains(MARK) || old.contains(MARK) {
            return Err(t!(
                "Bagian ini memuat rahasia yang disembunyikan. Pilih teks di luar bagian itu.",
                "This part has a hidden secret. Choose text outside of it."
            )
            .into());
        }
        let (old, new) = if text.contains("\r\n") && !old.contains("\r\n") {
            (
                old.replace('\n', "\r\n"),
                new.replace("\r\n", "\n").replace('\n', "\r\n"),
            )
        } else {
            (old.to_owned(), new.to_owned())
        };
        let count = text.matches(&old).count();
        if count == 0 {
            return Err(t!(
                "old_text tidak ditemukan. Baca ulang berkas lalu salin teks persisnya.",
                "old_text was not found. Read the file again and copy the exact text."
            )
            .into());
        }
        if count > 1 && !all {
            return Err(t!(
                format!("old_text muncul {count} kali. Tambahkan konteks atau pakai all."),
                format!("old_text appears {count} times. Add context or use all.")
            ));
        }
        let growth = new.len().saturating_sub(old.len()).saturating_mul(count);
        if text.len().saturating_add(growth) as u64 > FILE {
            return Err(t!("Hasil lebih dari 2 MB.", "The result is larger than 2 MB.").into());
        }
        let after = text.replace(&old, &new);
        self.pending(path, name, Some(text), Some(after))
    }
    pub fn plan_write(&self, raw: &str, content: &str) -> Done<Pending> {
        let (path, name) = resolve(&self.root, raw)?;
        if content.contains(MARK) {
            return Err(t!(
                "Isi memuat penanda rahasia. Gunakan edit_file pada bagian lain.",
                "The content has a secret marker. Use edit_file on another part."
            )
            .into());
        }
        let before = if path.exists() {
            let text = self.text(&path)?;
            match self.seen.get(&name) {
                None => {
                    return Err(t!(
                        "Baca berkas ini dulu sebelum menggantinya.",
                        "Read this file before replacing it."
                    )
                    .into());
                }
                Some(old) if *old != mark(text.as_bytes()) => {
                    return Err(t!(
                        "Berkas berubah sejak dibaca. Baca ulang dulu.",
                        "The file changed after it was read. Read it again."
                    )
                    .into());
                }
                _ => Some(text),
            }
        } else {
            None
        };
        self.pending(path, name, before, Some(content.to_owned()))
    }
    pub fn plan_delete(&self, raw: &str) -> Done<Pending> {
        let (path, name) = resolve(&self.root, raw)?;
        let text = self.text(&path)?;
        self.pending(path, name, Some(text), None)
    }
    fn pending(
        &self,
        path: PathBuf,
        name: String,
        before: Option<String>,
        after: Option<String>,
    ) -> Done<Pending> {
        if after.as_ref().is_some_and(|t| t.len() as u64 > FILE) {
            return Err(t!("Hasil lebih dari 2 MB.", "The result is larger than 2 MB.").into());
        }
        if before == after {
            return Err(t!(
                "Tidak ada perbedaan dengan isi sekarang.",
                "No difference from the current content."
            )
            .into());
        }
        Ok(Pending {
            path,
            name,
            before,
            after,
        })
    }
    /// The user may edit while a prompt is open. Check again before writing.
    pub fn apply(&mut self, change: Pending) -> Done<()> {
        let current = change
            .path
            .exists()
            .then(|| self.text(&change.path))
            .transpose()?;
        if current != change.before || resolve(&self.root, &change.name)?.0 != change.path {
            return Err(t!(
                "Berkas berubah saat menunggu persetujuan. Tidak ada yang ditulis.",
                "The file changed while waiting for approval. Nothing was written."
            )
            .into());
        }
        let before = change.before.as_deref().map(str::as_bytes);
        let after = change.after.as_deref().map(str::as_bytes);
        // Save the way back first. Without it, leave the file alone.
        self.record(&change.name, before, after)?;
        match after {
            Some(bytes) => replace(&change.path, bytes)
                .map_err(failed(t!("Menulis berkas", "Writing the file")))?,
            None => fs::remove_file(&change.path)
                .map_err(failed(t!("Menghapus berkas", "Deleting the file")))?,
        }
        match after {
            Some(bytes) => self.seen.insert(change.name, mark(bytes)),
            None => self.seen.remove(&change.name),
        };
        Ok(())
    }

    fn record(&mut self, name: &str, before: Option<&[u8]>, after: Option<&[u8]>) -> Done<()> {
        let fail = failed(t!("Menyimpan cadangan", "Saving the backup"));
        private_dir(&self.session).map_err(&fail)?;
        let after = after.map(mark);
        match self.changes.get_mut(name) {
            Some(entry) if entry.after == before.map(mark) => entry.after = after,
            // The user edited the file after the agent did. From here on, undo
            // must return to the user's version.
            _ => {
                let saved = match before {
                    Some(bytes) => {
                        let file = format!("{}.before", self.saved);
                        self.saved += 1;
                        fs::write(self.session.join(&file), bytes).map_err(&fail)?;
                        Some(file)
                    }
                    None => None,
                };
                let entry = Entry {
                    before: saved,
                    after,
                };
                self.changes.insert(name.into(), entry);
            }
        }
        let list: Vec<Value> = self
            .changes
            .iter()
            .map(|(path, e)| json!({"path":path,"before":e.before,"after":e.after}))
            .collect();
        replace(
            &self.session.join("changes.json"),
            Value::from(list).to_string().as_bytes(),
        )
        .map_err(&fail)
    }
    pub fn changed(&self) -> Vec<&str> {
        self.changes.keys().map(String::as_str).collect()
    }

    /// What this session changed so far.
    pub fn diff(&self) -> Vec<Change> {
        self.changes
            .iter()
            .filter_map(|(name, entry)| {
                let before = match &entry.before {
                    Some(file) => Some(fs::read(self.session.join(file)).ok()?),
                    None => None,
                };
                let now = resolve(&self.root, name)
                    .ok()
                    .and_then(|(path, _)| fs::read(path).ok());
                (before != now).then(|| (name.clone(), before, now))
            })
            .collect()
    }

    /// Uncommitted changes as text. Private files are left out, and settings
    /// of the project cannot replace the diff program.
    pub fn uncommitted(&self) -> Done<String> {
        let git = |args: &[&str], names: &[String]| -> Option<Vec<u8>> {
            let out = Command::new("git")
                .args(["-c", "core.fsmonitor=false", "--literal-pathspecs"])
                .args(args)
                .arg("--")
                .args(names)
                .current_dir(&self.root)
                .stdin(Stdio::null())
                .stderr(Stdio::null())
                .output()
                .ok()?;
            out.status.success().then_some(out.stdout)
        };
        let names = |raw: Vec<u8>| -> Vec<String> {
            raw.split(|b| *b == 0)
                .filter_map(|b| std::str::from_utf8(b).ok())
                .filter(|n| {
                    !n.is_empty()
                        && !private(Path::new(n))
                        && !n.chars().any(super::super::forbidden)
                })
                .take(200)
                .map(str::to_owned)
                .collect()
        };
        let diff = [
            "diff",
            "--no-ext-diff",
            "--no-textconv",
            "--no-color",
            "--relative",
        ];
        let changed = names(
            git(&[&diff[..], &["--name-only", "-z", "HEAD"]].concat(), &[]).ok_or(t!(
                "Peninjauan butuh proyek Git yang sudah punya commit.",
                "A review needs a Git project with at least one commit."
            ))?,
        );
        let added =
            names(git(&["ls-files", "-z", "-o", "--exclude-standard"], &[]).unwrap_or_default());
        if changed.is_empty() && added.is_empty() {
            return Err(t!(
                "Tidak ada perubahan yang belum di-commit.",
                "There are no uncommitted changes."
            )
            .into());
        }
        let mut out = String::new();
        if !added.is_empty() {
            out.push_str(&t!(
                format!("Berkas baru: {}\n", added.join(", ")),
                format!("New files: {}\n", added.join(", "))
            ));
        }
        if !changed.is_empty() {
            let raw = git(&[&diff[..], &["HEAD"]].concat(), &changed).unwrap_or_default();
            out.push_str(&String::from_utf8_lossy(&raw));
        }
        Ok(out)
    }

    /// Remember file contents before a command so its changes can be undone too.
    pub fn before_command(&mut self) {
        let mut total = 0;
        self.covered = true;
        let mut old = std::mem::take(&mut self.copies);
        for name in self.files() {
            let path = self.root.join(&name);
            let Some(stamp) = stamp(&path) else { continue };
            total += stamp.1;
            if stamp.1 > FILE || total > COPIES {
                self.covered = false;
                continue;
            }
            let copy = match old.remove(&name) {
                Some(copy) if copy.stamp == stamp => copy,
                _ => match fs::read(&path) {
                    Ok(bytes) => Copy { stamp, bytes },
                    Err(_) => continue,
                },
            };
            self.copies.insert(name, copy);
        }
    }
    /// Bring edits made in the project into the disposable copy.
    pub fn send(&mut self, copy: &Path) -> Done<()> {
        let fail = failed(t!("Menyiapkan salinan uji", "Preparing the test copy"));
        for (name, known) in &self.copies {
            let path = copy.join(name);
            if fs::read(&path).ok().as_ref() != Some(&known.bytes) {
                if path.symlink_metadata().is_ok_and(|m| !m.is_file()) {
                    return Err(t!(
                        "Salinan uji tidak cocok. Coba lagi.",
                        "The test copy does not match. Try again."
                    )
                    .into());
                }
                replace(&path, &known.bytes).map_err(&fail)?;
                if let Ok(info) = fs::metadata(self.root.join(name)) {
                    let _ = fs::set_permissions(&path, info.permissions());
                }
            }
        }
        for name in files(copy) {
            if !self.root.join(&name).exists() {
                fs::remove_file(copy.join(&name)).map_err(&fail)?;
            }
        }
        self.sent = files(copy)
            .into_iter()
            .filter_map(|n| stamp(&copy.join(&n)).map(|s| (n, s)))
            .collect();
        Ok(())
    }
    /// Source files a command changed in the copy. Nothing is written yet.
    pub fn results(&self, copy: &Path) -> Done<(Vec<Incoming>, Vec<String>)> {
        let mut names: Vec<String> = self
            .sent
            .keys()
            .filter(|n| !copy.join(n).exists())
            .cloned()
            .collect();
        names.extend(
            files(copy)
                .into_iter()
                .filter(|n| self.sent.get(n) != stamp(&copy.join(n)).as_ref()),
        );
        names.sort();
        let (mut found, mut skipped) = (Vec::new(), Vec::new());
        for name in names {
            let from = copy.join(&name);
            let after = match stamp(&from) {
                Some((_, size)) if size > FILE => {
                    skipped.push(name);
                    continue;
                }
                Some(_) => Some(
                    fs::read(&from).map_err(failed(t!("Membaca hasil", "Reading the result")))?,
                ),
                None => None,
            };
            let before = self.copies.get(&name).map(|c| c.bytes.clone());
            // Generated folders are output even if the project forgot to ignore them.
            let generated = before.is_none() && name.split('/').any(|part| SKIP.contains(&part));
            if before != after && !generated {
                found.push(Incoming {
                    name,
                    from,
                    before,
                    after,
                });
            }
        }
        Ok((found, skipped))
    }
    /// False if the project file is private, too large or changed meanwhile.
    pub fn accept(&mut self, item: Incoming) -> Done<bool> {
        let Ok((path, real)) = resolve(&self.root, &item.name) else {
            return Ok(false);
        };
        let current = path
            .exists()
            .then(|| fs::read(&path))
            .transpose()
            .map_err(failed(t!("Membaca berkas", "Reading the file")))?;
        if real != item.name || current != item.before {
            return Ok(false);
        }
        self.record(&item.name, item.before.as_deref(), item.after.as_deref())?;
        match item.after {
            Some(bytes) => {
                replace(&path, &bytes).map_err(failed(t!("Menulis berkas", "Writing the file")))?;
                if let Ok(info) = fs::metadata(&item.from) {
                    let _ = fs::set_permissions(&path, info.permissions());
                }
            }
            None => fs::remove_file(&path)
                .map_err(failed(t!("Menghapus berkas", "Deleting the file")))?,
        }
        Ok(true)
    }
    /// Record what an approved full-access command changed in the project itself.
    pub fn after_command(&mut self) -> Done<Vec<String>> {
        let now = self.files();
        let mut touched = Vec::new();
        let copies = std::mem::take(&mut self.copies);
        for (name, copy) in &copies {
            let path = self.root.join(name);
            let current = stamp(&path);
            if current == Some(copy.stamp) {
                continue;
            }
            let bytes = current.and_then(|_| fs::read(&path).ok());
            if bytes.as_ref() != Some(&copy.bytes) {
                self.record(name, Some(&copy.bytes), bytes.as_deref())?;
                touched.push(name.clone());
            }
        }
        // Without a complete earlier copy, an unknown file may not be new.
        if self.covered {
            for name in now.iter().filter(|n| !copies.contains_key(*n)) {
                if let Ok(bytes) = fs::read(self.root.join(name)) {
                    self.record(name, None, Some(&bytes))?;
                    touched.push(name.clone());
                }
            }
        }
        self.copies = copies;
        touched.sort();
        Ok(touched)
    }

    fn sessions(&self) -> Vec<PathBuf> {
        let mut found: Vec<PathBuf> = fs::read_dir(&self.store)
            .into_iter()
            .flatten()
            .flatten()
            .map(|e| e.path())
            .filter(|p| p.join("changes.json").is_file())
            .collect();
        found.sort();
        found
    }
    pub fn last_changes(&self) -> Vec<String> {
        self.sessions()
            .last()
            .and_then(|s| fs::read(s.join("changes.json")).ok())
            .and_then(|b| serde_json::from_slice::<Vec<Value>>(&b).ok())
            .unwrap_or_default()
            .iter()
            .filter_map(|v| v["path"].as_str().map(str::to_owned))
            .collect()
    }
    /// Restore the latest session. Files edited afterwards are left alone.
    pub fn undo(&mut self) -> Done<(Vec<String>, Vec<String>)> {
        let session = self.sessions().pop().ok_or(t!(
            "Belum ada perubahan agen yang bisa dikembalikan.",
            "There are no agent changes to undo."
        ))?;
        let broken = || {
            t!(
                "Catatan perubahan rusak. Tidak ada yang dikembalikan.",
                "The change record is damaged. Nothing was restored."
            )
            .to_string()
        };
        let raw = fs::read(session.join("changes.json"))
            .map_err(failed(t!("Membaca cadangan", "Reading the backup")))?;
        let list: Vec<Value> = serde_json::from_slice(&raw).map_err(|_| broken())?;
        let (mut restored, mut skipped, mut left) = (Vec::new(), Vec::new(), Vec::new());
        for item in list {
            let name = item["path"].as_str().ok_or_else(broken)?.to_owned();
            let done = (|| -> Done<bool> {
                let (path, _) = resolve(&self.root, &name)?;
                let current = path
                    .is_file()
                    .then(|| fs::read(&path))
                    .transpose()
                    .map_err(failed(t!("Membaca berkas", "Reading the file")))?;
                if current.as_deref().map(mark).as_deref() != item["after"].as_str() {
                    return Ok(false);
                }
                match item["before"].as_str() {
                    Some(file) => {
                        let bytes = fs::read(session.join(file))
                            .map_err(failed(t!("Membaca cadangan", "Reading the backup")))?;
                        replace(&path, &bytes)
                            .map_err(failed(t!("Mengembalikan berkas", "Restoring the file")))?;
                    }
                    None if path.is_file() => fs::remove_file(&path)
                        .map_err(failed(t!("Menghapus berkas", "Deleting the file")))?,
                    None => {}
                }
                Ok(true)
            })();
            if done == Ok(true) {
                restored.push(name);
            } else {
                skipped.push(name);
                left.push(item);
            }
        }
        if left.is_empty() {
            let _ = fs::remove_dir_all(&session);
        } else {
            replace(
                &session.join("changes.json"),
                Value::from(left).to_string().as_bytes(),
            )
            .map_err(failed(t!("Menyimpan cadangan", "Saving the backup")))?;
        }
        self.changes.clear();
        self.seen.clear();
        self.copies.clear();
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        self.session = self.store.join(format!("{now:015}-{}", std::process::id()));
        Ok((restored, skipped))
    }
    /// Keep the ten latest sessions for this project.
    pub fn tidy(&self) {
        let found = self.sessions();
        for old in found.iter().take(found.len().saturating_sub(10)) {
            let _ = fs::remove_dir_all(old);
        }
    }

    /// Relative names and the project's own conventions. No absolute path.
    pub fn context(&self) -> String {
        let files = self.files();
        let mut out = format!(
            "Folder: {}\nSistem: {} (perintah dijalankan {})\nBerkas ({}):\n{}\n",
            self.root.file_name().unwrap_or_default().to_string_lossy(),
            std::env::consts::OS,
            if cfg!(windows) { "cmd.exe" } else { "sh" },
            files.len(),
            files
                .iter()
                .take(150)
                .cloned()
                .collect::<Vec<_>>()
                .join("\n")
        );
        for name in ["NURZA.md", "AGENTS.md", "CLAUDE.md"] {
            if let Ok((path, _)) = resolve(&self.root, name)
                && let Ok(text) = self.text(&path)
            {
                out.push_str(&format!(
                    "\nKonvensi dari {name}:\n{}\n",
                    shorten(&redact(&text), 9_000)
                ));
                break;
            }
        }
        super::super::clean(&shorten(&out, 20_000))
    }
}
