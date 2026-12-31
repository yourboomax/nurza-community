//! Render the same diffs as the terminal. UI data is sent on a private channel,
//! never interpolated into JavaScript or inserted into an HTML string.
use super::control::Control;
use nurza_cli::{
    agent::{
        Choice, Mode, Screen,
        guard::{redact, shorten},
        project::Pending,
        ui::lines,
    },
    clean,
};
use serde_json::{Value, json};

pub(super) struct Display<'a> {
    control: &'a Control,
    mode: Mode,
    pending: Vec<Value>,
    bytes: usize,
    blocked: bool,
}
impl<'a> Display<'a> {
    pub fn new(control: &'a Control, mode: Mode) -> Self {
        Self {
            control,
            mode,
            pending: vec![],
            bytes: 0,
            blocked: false,
        }
    }
    fn diff(&mut self, name: &str, before: Option<&[u8]>, after: Option<&[u8]>) {
        let action = match (before, after) {
            (None, _) => "create",
            (_, None) => "delete",
            _ => "edit",
        };
        let size = before.map_or(0, <[u8]>::len) + after.map_or(0, <[u8]>::len);
        let render = || {
            if size > 300_000 {
                return None;
            }
            let text = |bytes| {
                std::str::from_utf8(bytes)
                    .ok()
                    .filter(|t| !t.contains('\0'))
            };
            let old = text(before.unwrap_or_default())?;
            let new = text(after.unwrap_or_default())?;
            if old.lines().count() + new.lines().count() > 10_000 {
                return None;
            }
            Some(lines(old, new))
        };
        let diff = render();
        let item =
            json!({"kind":"change","name":clean(name),"action":action,"lines":diff,"bytes":size});
        if self.mode == Mode::Ask {
            self.bytes = self.bytes.saturating_add(size);
            if diff.is_none() || self.bytes > 600_000 || self.pending.len() >= 80 {
                self.blocked = true;
                return;
            }
            self.pending.push(item);
        } else {
            self.control.emit(json!({"type":"activity","item":item}));
        }
    }
}
impl Screen for Display<'_> {
    fn text(&mut self, text: &str) {
        self.control.emit(json!({"type":"text","text":text}));
    }
    fn text_end(&mut self) {
        self.control.emit(json!({"type":"textEnd"}));
    }
    fn note(&mut self, text: &str) {
        self.control
            .emit(json!({"type":"note","text":shorten(&clean(text),8000)}));
    }
    fn change(&mut self, change: &Pending) {
        self.diff(
            &change.name,
            change.before.as_deref().map(str::as_bytes),
            change.after.as_deref().map(str::as_bytes),
        );
    }
    fn result(&mut self, name: &str, before: Option<&[u8]>, after: Option<&[u8]>) {
        self.diff(name, before, after);
    }
    fn command(&mut self, command: &str, reason: &str, elevated: bool) {
        // Never shorten a command the user must consent to.
        let item =
            json!({"kind":"command","command":command,"reason":clean(reason),"elevated":elevated});
        if elevated || self.mode != Mode::Auto {
            self.pending.push(item);
        } else {
            self.control.emit(json!({"type":"activity","item":item}));
        }
    }
    fn output(&mut self, text: &str, summary: &str, good: bool) {
        self.control.emit(json!({"type":"output","text":redact(&clean(text)),"summary":clean(summary),"good":good}));
    }
    fn plan(&mut self, steps: &[(String, String)]) {
        self.control.emit(json!({"type":"plan","steps":steps}));
    }
    fn ask(&mut self, question: &str, _always: Option<&str>) -> Choice {
        self.review(question, false, false)
    }
    fn ask_edit(&mut self, question: &str, _session: &str, approved: bool) -> Choice {
        self.review(question, true, approved)
    }
}
impl Display<'_> {
    fn review(&mut self, question: &str, direct: bool, approved: bool) -> Choice {
        let items = std::mem::take(&mut self.pending);
        self.bytes = 0;
        if std::mem::take(&mut self.blocked) {
            self.note("Perubahan ditolak karena terlalu besar atau biner. Minta NURZA membaginya menjadi perubahan teks yang lebih kecil.");
            return Choice::No;
        }
        // The shared agent owns the lifetime of the grant. Imports from a
        // command remain separate even when their output is plain text.
        let editable = direct
            && self.mode == Mode::Ask
            && !items.is_empty()
            && items
                .iter()
                .all(|item| item["kind"] == "change" && item["lines"].is_array());
        if editable && approved {
            for item in items {
                self.control.emit(json!({"type":"activity","item":item}));
            }
            return Choice::Yes;
        }
        let review = json!({"kind":"agent","question":question,"items":items});
        match self.control.request(review, editable) {
            Ok(Choice::TaskEdits) if editable => {
                self.note(
                    "Izin edit berlaku hingga tugas ini selesai. Perintah tetap memerlukan izin.",
                );
                Choice::TaskEdits
            }
            Ok(Choice::Yes) => Choice::Yes,
            _ => Choice::No,
        }
    }
}
