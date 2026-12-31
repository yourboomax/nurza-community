//! Saved conversations, so a task can continue after the terminal closes.
//! They stay on this computer in a folder only its user can open, apart for
//! each sign-in. Likely secrets are masked once more before they are written.
use super::guard::redact_talk;
use super::project::{Done, failed, mark, private_dir, replace};
use crate::{clean, t};
use serde_json::{Value, json};
use std::{
    fs,
    io::{BufRead, BufReader, Read},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const KEEP: usize = 30;
const DAYS: u64 = 30;
/// Above the history limit of the agent, with room for JSON escapes.
const SIZE: u64 = 4_000_000;
const TITLE: usize = 80;

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
/// Names come from the command line, so they must never form a path.
pub fn valid(id: &str) -> bool {
    id.len() == 15
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
/// One short line without control characters.
fn line(text: &str) -> String {
    let safe = clean(&text.replace('\r', " "));
    let joined = safe.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut out: String = joined.chars().take(TITLE).collect();
    if joined.chars().count() > TITLE {
        out.push('…');
    }
    out
}

#[derive(Clone, Debug, PartialEq)]
pub struct Saved {
    pub id: String,
    pub title: String,
    /// Milliseconds since 1970.
    pub updated: u64,
    pub turns: u64,
}
pub struct Sessions {
    dir: PathBuf,
    id: Option<String>,
    title: Option<String>,
    /// The last version this process wrote or read.
    version: u64,
}
impl Sessions {
    /// `owner` identifies the sign-in. Another one starts with an empty list.
    pub fn open(home: &Path, owner: &str, root: &Path) -> Self {
        Self {
            dir: home
                .join(".nurza/sessions")
                .join(mark(owner.as_bytes()))
                .join(mark(root.to_string_lossy().as_bytes())),
            id: None,
            title: None,
            version: 0,
        }
    }
    pub fn id(&self) -> Option<&str> {
        self.id.as_deref()
    }
    pub fn title(&self) -> Option<&str> {
        self.title.as_deref()
    }
    fn path(&self, id: &str) -> PathBuf {
        self.dir.join(format!("{id}.jsonl"))
    }
    /// The first line describes the conversation, so a list stays fast.
    fn head(&self, id: &str) -> Option<Value> {
        let mut first = String::new();
        BufReader::new(fs::File::open(self.path(id)).ok()?.take(4_000))
            .read_line(&mut first)
            .ok()?;
        serde_json::from_str(&first).ok()
    }
    /// Newest first.
    pub fn list(&self) -> Vec<Saved> {
        let mut found: Vec<Saved> = fs::read_dir(&self.dir)
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| {
                let name = e.file_name().to_string_lossy().into_owned();
                let id = name.strip_suffix(".jsonl").filter(|id| valid(id))?;
                let head = self.head(id)?;
                Some(Saved {
                    id: id.into(),
                    title: line(head["title"].as_str()?),
                    updated: head["updated"].as_u64()?,
                    turns: head["turns"].as_u64()?,
                })
            })
            .collect();
        found.sort_by(|a, b| (b.updated, &b.id).cmp(&(a.updated, &a.id)));
        found
    }
    pub fn save(&mut self, history: &[Value]) -> Done<()> {
        if history.is_empty() {
            return Ok(());
        }
        let fail = failed(t!("Menyimpan percakapan", "Saving the conversation"));
        private_dir(&self.dir).map_err(&fail)?;
        // Another terminal continued the same conversation. Keep both.
        if let Some(id) = &self.id
            && self
                .head(id)
                .is_some_and(|h| h["updated"].as_u64() != Some(self.version))
        {
            self.id = None;
        }
        let id = self.id.clone().unwrap_or_else(|| {
            let mut at = now();
            loop {
                let id = format!("{at:011x}{:04x}", std::process::id() & 0xffff);
                if !self.path(&id).exists() {
                    return id;
                }
                at += 1;
            }
        });
        let mut history = history.to_vec();
        for message in &mut history {
            if message["role"] != "tool"
                && let Some(text) = message["content"].as_str().map(redact_talk)
            {
                message["content"] = text.into();
            }
        }
        let title = self.title.clone().unwrap_or_else(|| {
            line(
                history
                    .iter()
                    .find(|m| m["role"] == "user")
                    .and_then(|m| m["content"].as_str())
                    .unwrap_or_default(),
            )
        });
        let turns = history.iter().filter(|m| m["role"] == "user").count();
        let updated = now().max(self.version + 1);
        let text = format!(
            "{}\n{}\n",
            json!({"title":title,"updated":updated,"turns":turns}),
            Value::from(history)
        );
        replace(&self.path(&id), text.as_bytes()).map_err(&fail)?;
        (self.id, self.title, self.version) = (Some(id), Some(title), updated);
        Ok(())
    }
    /// Open a saved conversation. Later saves go to the same place.
    pub fn load(&mut self, id: &str) -> Done<Vec<Value>> {
        let missing = || {
            t!(
                "Percakapan tidak ditemukan di folder ini.",
                "This folder has no such conversation."
            )
            .to_string()
        };
        let broken = || {
            t!(
                "Percakapan ini rusak dan tidak bisa dibuka.",
                "This conversation is damaged and cannot be opened."
            )
            .to_string()
        };
        if !valid(id) {
            return Err(missing());
        }
        let mut raw = String::new();
        fs::File::open(self.path(id))
            .map_err(|_| missing())?
            .take(SIZE)
            .read_to_string(&mut raw)
            .map_err(|_| broken())?;
        let (head, body) = raw.split_once('\n').ok_or_else(broken)?;
        let head: Value = serde_json::from_str(head).map_err(|_| broken())?;
        let history: Vec<Value> = serde_json::from_str(body).map_err(|_| broken())?;
        if !sound(&history) {
            return Err(broken());
        }
        self.version = head["updated"].as_u64().ok_or_else(broken)?;
        self.title = Some(line(head["title"].as_str().ok_or_else(broken)?));
        self.id = Some(id.into());
        Ok(history)
    }
    /// The next save starts a new conversation. The old one stays available.
    pub fn fresh(&mut self) {
        (self.id, self.title, self.version) = (None, None, 0);
    }
    pub fn rename(&mut self, title: &str, history: &[Value]) -> Done<String> {
        let title = line(&redact_talk(title));
        if title.is_empty() {
            return Err(t!("Tulis namanya: /rename nama", "Add a name: /rename name").into());
        }
        if history.is_empty() {
            return Err(t!(
                "Percakapan masih kosong.",
                "The conversation is still empty."
            )
            .into());
        }
        let before = self.title.replace(title.clone());
        self.save(history).inspect_err(|_| self.title = before)?;
        Ok(title)
    }
    /// The next save becomes a second conversation, so a summary never
    /// replaces the full one.
    pub fn branch(&mut self) {
        self.id = None;
        let end = t!(" · ringkasan", " · summary");
        if let Some(title) = &mut self.title
            && !title.ends_with(end)
        {
            title.push_str(end);
        }
    }
    pub fn delete(&mut self, id: &str) -> Done<()> {
        if !valid(id) {
            return Err(t!("Percakapan tidak ditemukan.", "Conversation not found.").into());
        }
        fs::remove_file(self.path(id)).map_err(failed(t!(
            "Menghapus percakapan",
            "Deleting the conversation"
        )))?;
        if self.id.as_deref() == Some(id) {
            self.fresh();
        }
        Ok(())
    }
    /// Keep the latest conversations of this folder for a limited time.
    pub fn tidy(&self) {
        let oldest = now().saturating_sub(DAYS * 86_400_000);
        for (i, saved) in self.list().iter().enumerate() {
            if (i >= KEEP || saved.updated < oldest) && self.id.as_deref() != Some(&saved.id) {
                let _ = fs::remove_file(self.path(&saved.id));
            }
        }
    }
}
/// Old conversations of any sign-in and folder, also ones no longer opened.
/// Links are never followed, and other files are left alone.
pub fn expire(home: &Path) {
    let entries = |path: PathBuf| fs::read_dir(path).into_iter().flatten().flatten();
    let folder = |e: &fs::DirEntry| e.file_type().is_ok_and(|t| t.is_dir());
    let root = home.join(".nurza/sessions");
    if !root.symlink_metadata().is_ok_and(|m| m.is_dir()) {
        return;
    }
    for owner in entries(root).filter(folder) {
        for project in entries(owner.path()).filter(folder) {
            for file in entries(project.path()) {
                let name = file.file_name().to_string_lossy().into_owned();
                // A crash while saving can leave a temporary copy behind.
                let ours = name.strip_suffix(".jsonl").is_some_and(valid)
                    || (name.starts_with(".nurza-") && name.ends_with(".tmp"));
                let old = file.metadata().is_ok_and(|m| {
                    m.is_file()
                        && m.modified()
                            .is_ok_and(|t| t.elapsed().is_ok_and(|a| a.as_secs() > DAYS * 86_400))
                });
                if ours && old {
                    let _ = fs::remove_file(file.path());
                }
            }
            // Only succeeds once they are empty.
            let _ = fs::remove_dir(project.path());
        }
        let _ = fs::remove_dir(owner.path());
    }
}
/// Remove the saved conversations of every folder.
pub fn clear(home: &Path) -> std::io::Result<()> {
    match fs::remove_dir_all(home.join(".nurza/sessions")) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}
/// The service rejects a call without its result, and the other way around.
fn sound(history: &[Value]) -> bool {
    let mut open: Vec<&str> = Vec::new();
    for (i, message) in history.iter().enumerate() {
        if !message["content"].is_string() || (i == 0 && message["role"] != "user") {
            return false;
        }
        match message["role"].as_str() {
            Some("tool") => {
                let Some(at) = open.iter().position(|id| message["id"] == *id) else {
                    return false;
                };
                open.remove(at);
            }
            Some("user") if open.is_empty() => {}
            Some("assistant") if open.is_empty() => {
                for call in message["calls"].as_array().into_iter().flatten() {
                    let (Some(id), Some(_), Some(_)) = (
                        call["id"].as_str(),
                        call["name"].as_str(),
                        call["input"].as_str(),
                    ) else {
                        return false;
                    };
                    open.push(id);
                }
            }
            _ => return false,
        }
    }
    !history.is_empty() && open.is_empty()
}
/// "edit_file src/cart.js" for a step that was already taken.
pub fn brief(call: &Value) -> String {
    let input: Value =
        serde_json::from_str(call["input"].as_str().unwrap_or_default()).unwrap_or_default();
    let about = ["path", "command", "pattern"]
        .iter()
        .find_map(|k| input[*k].as_str())
        .unwrap_or_default();
    line(&format!(
        "{} {about}",
        call["name"].as_str().unwrap_or_default()
    ))
}
