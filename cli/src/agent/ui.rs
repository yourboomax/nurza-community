use super::{Choice, Mode, Screen, project::Pending};
use crate::clean;
use similar::{ChangeTag, TextDiff};
use std::io::{self, IsTerminal, Write};

/// Changed lines with their surroundings: '@' position, '-', '+' or ' '.
pub fn lines(before: &str, after: &str) -> Vec<(char, String)> {
    let diff = TextDiff::from_lines(before, after);
    let mut lines = Vec::new();
    for group in diff.grouped_ops(3) {
        lines.push(('@', format!("baris {}", group[0].new_range().start + 1)));
        for part in group.iter().flat_map(|op| diff.iter_changes(op)) {
            let sign = match part.tag() {
                ChangeTag::Delete => '-',
                ChangeTag::Insert => '+',
                ChangeTag::Equal => ' ',
            };
            // Show hidden characters instead of letting them disappear.
            let text = part
                .value()
                .trim_end_matches(['\n', '\r'])
                .chars()
                .map(|c| match crate::forbidden(c) {
                    true => format!("<U+{:04X}>", c as u32),
                    false => c.to_string(),
                })
                .collect();
            lines.push((sign, text));
        }
    }
    lines
}

pub struct Terminal {
    color: bool,
    interactive: bool,
    /// Text is on the current line and needs a line break before other output.
    open: bool,
}
impl Default for Terminal {
    fn default() -> Self {
        Self {
            color: io::stdout().is_terminal() && std::env::var_os("NO_COLOR").is_none(),
            interactive: io::stdin().is_terminal() && io::stdout().is_terminal(),
            open: false,
        }
    }
}
impl Terminal {
    pub fn paint(&self, code: &str, text: &str) -> String {
        if self.color {
            format!("\x1b[{code}m{text}\x1b[0m")
        } else {
            text.into()
        }
    }
    fn line(&mut self, text: &str) {
        self.text_end();
        println!("{text}");
    }
    fn diff(&mut self, name: &str, before: Option<&str>, after: Option<&str>, limit: usize) {
        let action = match (before, after) {
            (None, _) => "Buat",
            (_, None) => "Hapus",
            _ => "Ubah",
        };
        let title = self.paint("1", &format!("{action} {}", clean(name)));
        self.line(&title);
        let lines: Vec<String> = lines(before.unwrap_or(""), after.unwrap_or(""))
            .into_iter()
            .map(|(sign, text)| match sign {
                '@' => self.paint("36", &format!("  @@ {text}")),
                '-' => self.paint("31", &format!("  - {text}")),
                '+' => self.paint("32", &format!("  + {text}")),
                _ => self.paint("2", &format!("    {text}")),
            })
            .collect();
        for line in lines.iter().take(limit) {
            println!("{line}");
        }
        if lines.len() > limit {
            let more = format!("  … {} baris lagi", lines.len() - limit);
            println!("{}", self.paint("2", &more));
        }
    }
    pub fn read(&self, prompt: &str) -> Option<String> {
        // An approved command may have changed the terminal.
        crate::keys::steady(io::stdin());
        print!("{prompt}");
        io::stdout().flush().ok()?;
        let mut line = String::new();
        match io::stdin().read_line(&mut line) {
            Ok(n) if n > 0 => Some(line),
            _ => None,
        }
    }
    pub fn mode(&self, mode: Mode) -> &'static str {
        match mode {
            Mode::Plan => "rencana, hanya membaca",
            Mode::Ask => "tanya sebelum mengubah atau menjalankan",
            Mode::Edit => "edit otomatis, perintah ditanya",
            Mode::Auto => "otomatis, perintah berjalan di salinan uji",
        }
    }
}
pub fn answer(line: &str, always: bool) -> Option<Choice> {
    match line.trim().to_lowercase().as_str() {
        "y" | "ya" | "yes" => Some(Choice::Yes),
        "s" | "semua" if always => Some(Choice::Always),
        "" | "t" | "tidak" | "n" | "no" => Some(Choice::No),
        _ => None,
    }
}
impl Screen for Terminal {
    fn text(&mut self, text: &str) {
        let text = if self.open { text } else { text.trim_start() };
        if text.is_empty() {
            return;
        }
        if !self.open {
            println!();
        }
        print!("{text}");
        let _ = io::stdout().flush();
        self.open = true;
    }
    fn text_end(&mut self) {
        if self.open {
            println!("\n");
            self.open = false;
        }
    }
    fn note(&mut self, text: &str) {
        let text = self.paint("2", &format!("· {}", clean(text).replace('\n', " ")));
        self.line(&text);
    }
    fn change(&mut self, change: &Pending) {
        self.diff(
            &change.name,
            change.before.as_deref(),
            change.after.as_deref(),
            usize::MAX,
        );
    }
    fn result(&mut self, name: &str, before: Option<&[u8]>, after: Option<&[u8]>) {
        let text = |b: Option<&[u8]>| {
            b.map(|b| std::str::from_utf8(b).map(str::to_owned))
                .transpose()
        };
        match (text(before), text(after)) {
            (Ok(before), Ok(after)) => {
                self.diff(name, before.as_deref(), after.as_deref(), 60);
            }
            _ => self.note(&format!("Berkas biner {name}")),
        }
    }
    fn command(&mut self, command: &str, reason: &str, elevated: bool) {
        let label = if elevated {
            self.paint("33", "$ [akses penuh]")
        } else {
            self.paint("36", "$")
        };
        self.line(&format!("{label} {}", command.replace('\n', "\n  ")));
        if !reason.is_empty() {
            println!(
                "{}",
                self.paint("2", &format!("  {}", reason.replace('\n', " ")))
            );
        }
    }
    fn output(&mut self, text: &str, summary: &str, good: bool) {
        let lines: Vec<&str> = text.lines().collect();
        let skipped = lines.len().saturating_sub(if good { 6 } else { 20 });
        if skipped > 0 {
            println!("{}", self.paint("2", &format!("  … {skipped} baris")));
        }
        for line in &lines[skipped..] {
            println!("{}", self.paint("2", &format!("  {line}")));
        }
        println!(
            "{}",
            self.paint(if good { "32" } else { "31" }, &format!("  {summary}"))
        );
    }
    fn plan(&mut self, steps: &[(String, String)]) {
        let title = self.paint("1", "Rencana");
        self.line(&title);
        for (text, status) in steps {
            let sign = match status.as_str() {
                "done" => "✓",
                "active" => "›",
                _ => "○",
            };
            println!("  {sign} {}", text.replace('\n', " "));
        }
    }
    fn ask(&mut self, question: &str, always: Option<&str>) -> Choice {
        self.text_end();
        if !self.interactive {
            println!("{question} Tidak, terminal ini tidak interaktif.");
            return Choice::No;
        }
        let more = always.map(|a| format!(" / s = {a}")).unwrap_or_default();
        loop {
            let prompt = self.paint("1", &format!("{question} [y = ya / T = tidak{more}] "));
            match self.read(&prompt) {
                None => return Choice::No,
                Some(line) => {
                    if let Some(choice) = answer(&line, always.is_some()) {
                        return choice;
                    }
                }
            }
        }
    }
}
