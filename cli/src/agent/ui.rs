use super::{Choice, Mode, Screen, project::Pending};
use crate::clean;
use crate::t;
use similar::{ChangeTag, TextDiff};
use std::io::{self, IsTerminal, Write};

/// Changed lines with their surroundings: '@' position, '-', '+' or ' '.
pub fn lines(before: &str, after: &str) -> Vec<(char, String)> {
    let diff = TextDiff::from_lines(before, after);
    let mut lines = Vec::new();
    for group in diff.grouped_ops(3) {
        lines.push((
            '@',
            t!(
                format!("baris {}", group[0].new_range().start + 1),
                format!("line {}", group[0].new_range().start + 1)
            ),
        ));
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
            (None, _) => t!("Buat", "Create"),
            (_, None) => t!("Hapus", "Delete"),
            _ => t!("Ubah", "Edit"),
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
            let more = t!(
                format!("  … {} baris lagi", lines.len() - limit),
                format!("  … {} more lines", lines.len() - limit)
            );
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
    fn prompt_choice(&mut self, question: &str, always: Option<&str>, task_edits: bool) -> Choice {
        self.text_end();
        if !self.interactive {
            println!(
                "{}",
                t!(
                    format!("{question} Tidak, terminal ini tidak interaktif."),
                    format!("{question} No, this terminal is not interactive.")
                )
            );
            return Choice::No;
        }
        let mut more = always.map(|a| format!(" / s = {a}")).unwrap_or_default();
        if task_edits {
            more.insert_str(
                0,
                t!(" / k = semua edit tugas ini", " / k = all edits this task"),
            );
        }
        loop {
            let prompt = self.paint(
                "1",
                &t!(
                    format!("{question} [y = ya / T = tidak{more}] "),
                    format!("{question} [y = yes / N = no{more}] ")
                ),
            );
            match self.read(&prompt) {
                None => return Choice::No,
                Some(line) => {
                    if let Some(choice) = parse_choice(&line, always.is_some(), task_edits) {
                        return choice;
                    }
                }
            }
        }
    }
    pub fn mode(&self, mode: Mode) -> &'static str {
        match mode {
            Mode::Plan => t!("rencana, hanya membaca", "plan, read only"),
            Mode::Ask => t!(
                "tanya sebelum mengubah atau menjalankan",
                "ask before changing or running"
            ),
            Mode::Edit => t!(
                "edit otomatis, perintah ditanya",
                "automatic edits, commands ask"
            ),
            Mode::Auto => t!(
                "otomatis, perintah berjalan di salinan uji",
                "automatic, commands run in a test copy"
            ),
        }
    }
}
pub fn answer(line: &str, always: bool) -> Option<Choice> {
    parse_choice(line, always, false)
}
pub fn parse_choice(line: &str, always: bool, task_edits: bool) -> Option<Choice> {
    match line.trim().to_lowercase().as_str() {
        "k" | "tugas" | "task" if task_edits => Some(Choice::TaskEdits),
        "y" | "ya" | "yes" => Some(Choice::Yes),
        "s" | "semua" | "all" if always => Some(Choice::Always),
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
            _ => self.note(&t!(
                format!("Berkas biner {name}"),
                format!("Binary file {name}")
            )),
        }
    }
    fn command(&mut self, command: &str, reason: &str, elevated: bool) {
        let label = if elevated {
            self.paint("33", t!("$ [akses penuh]", "$ [full access]"))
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
            println!(
                "{}",
                self.paint(
                    "2",
                    &t!(
                        format!("  … {skipped} baris"),
                        format!("  … {skipped} lines")
                    )
                )
            );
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
        let title = self.paint("1", t!("Rencana", "Plan"));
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
        self.prompt_choice(question, always, false)
    }
    fn ask_edit(&mut self, question: &str, session: &str, approved: bool) -> Choice {
        if approved {
            Choice::Yes
        } else {
            self.prompt_choice(question, Some(session), true)
        }
    }
}
