//! The list behind /resume: type to search, Enter opens a conversation.
use super::text::{ACCENT, BAD, bold, dim, width};
use nurza_cli::t;
use ratatui::{
    Frame,
    crossterm::event::{KeyCode, KeyEvent, KeyModifiers},
    layout::Rect,
    style::Style,
    text::{Line, Span},
    widgets::{Block, BorderType, Clear, Paragraph},
};
use serde_json::Value;
use std::time::{SystemTime, UNIX_EPOCH};

struct Row {
    id: String,
    title: String,
    updated: u64,
    turns: u64,
    open: bool,
}
#[derive(Default)]
pub struct Picker {
    /// None while the list is loading.
    rows: Option<Vec<Row>>,
    failed: Option<String>,
    filter: String,
    chosen: usize,
    /// Asked once. The next Ctrl+D on the same row deletes it.
    armed: Option<String>,
}
#[derive(Debug, PartialEq)]
pub enum Pick {
    Nothing,
    Close,
    Open(String),
    Delete(String),
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
pub fn age(milliseconds: u64) -> String {
    let minutes = milliseconds / 60_000;
    match minutes {
        0 => t!("baru saja", "just now").into(),
        1..60 => t!(format!("{minutes} mnt lalu"), format!("{minutes} min ago")),
        60..1440 => t!(
            format!("{} jam lalu", minutes / 60),
            format!("{} h ago", minutes / 60)
        ),
        _ => t!(
            format!("{} hari lalu", minutes / 1440),
            format!("{} d ago", minutes / 1440)
        ),
    }
}
/// Cut to a number of columns, not characters.
fn fit(text: &str, room: usize) -> String {
    if width(text) <= room {
        return text.into();
    }
    let mut out = String::new();
    for c in text.chars() {
        if width(&out) + width(&c.to_string()) + 1 > room {
            break;
        }
        out.push(c);
    }
    out.push('…');
    out
}
impl Picker {
    pub fn search(filter: &str) -> Self {
        Self {
            filter: filter.trim().into(),
            ..Self::default()
        }
    }
    pub fn fill(&mut self, event: &Value) {
        let text = |v: &Value| v.as_str().unwrap_or_default().to_owned();
        self.failed = event["failed"].as_str().map(str::to_owned);
        self.rows = Some(
            event["items"]
                .as_array()
                .into_iter()
                .flatten()
                .map(|v| Row {
                    id: text(&v["id"]),
                    title: text(&v["title"]),
                    updated: v["updated"].as_u64().unwrap_or(0),
                    turns: v["turns"].as_u64().unwrap_or(0),
                    open: v["open"] == true,
                })
                .collect(),
        );
        self.armed = None;
        self.chosen = self.chosen.min(self.found().len().saturating_sub(1));
    }
    /// Every word must appear, in any order.
    fn found(&self) -> Vec<&Row> {
        let words: Vec<String> = self
            .filter
            .to_lowercase()
            .split_whitespace()
            .map(str::to_owned)
            .collect();
        self.rows
            .iter()
            .flatten()
            .filter(|r| {
                let title = r.title.to_lowercase();
                words.iter().all(|w| title.contains(w) || r.id == *w)
            })
            .collect()
    }
    pub fn key(&mut self, key: KeyEvent) -> Pick {
        let control = key.modifiers.contains(KeyModifiers::CONTROL);
        let count = self.found().len();
        let current = self
            .found()
            .get(self.chosen)
            .map(|r| (r.id.clone(), r.open));
        let armed = self.armed.take();
        match (key.code, current) {
            (KeyCode::Esc, _) => return Pick::Close,
            (KeyCode::Char('c'), _) if control => return Pick::Close,
            (KeyCode::Char('d'), Some((id, open))) if control => {
                if armed.as_ref() == Some(&id) && !open {
                    return Pick::Delete(id);
                }
                self.armed = Some(id);
            }
            (KeyCode::Enter, Some((id, _))) => return Pick::Open(id),
            (KeyCode::Up, _) if count > 0 => self.chosen = (self.chosen + count - 1) % count,
            (KeyCode::Down, _) if count > 0 => self.chosen = (self.chosen + 1) % count,
            (KeyCode::PageUp, _) => self.chosen = self.chosen.saturating_sub(8),
            (KeyCode::PageDown, _) => self.chosen = (self.chosen + 8).min(count.saturating_sub(1)),
            (KeyCode::Backspace, _) => {
                self.filter.pop();
                self.chosen = 0;
            }
            (KeyCode::Char(c), _)
                if !control
                    && !key.modifiers.contains(KeyModifiers::ALT)
                    && !c.is_control()
                    && !nurza_cli::forbidden(c)
                    && self.filter.chars().count() < 60 =>
            {
                self.filter.push(c);
                self.chosen = 0;
            }
            _ => {}
        }
        Pick::Nothing
    }
    pub fn draw(&self, frame: &mut Frame, area: Rect) {
        let wide = area.width.min(92);
        let found = self.found();
        let tall = area.height.min((found.len() + 5).clamp(8, 24) as u16);
        let bounds = Rect::new(
            area.x + (area.width - wide) / 2,
            area.y + (area.height - tall) / 2,
            wide,
            tall,
        );
        let block = Block::bordered()
            .border_type(BorderType::Rounded)
            .border_style(Style::new().fg(ACCENT))
            .title(Span::styled(
                t!(" Lanjutkan percakapan ", " Resume a conversation "),
                bold(),
            ));
        let inner = block.inner(bounds);
        let room = inner.width as usize;
        let mut lines = vec![Line::from(vec![
            Span::styled(t!(" Cari: ", " Search: "), dim()),
            Span::raw(fit(&self.filter, room.saturating_sub(12))),
            Span::styled("▏", Style::new().fg(ACCENT)),
        ])];
        let view = (inner.height as usize).saturating_sub(2);
        let from = (self.chosen + 1).saturating_sub(view);
        let time = now();
        for (i, row) in found.iter().enumerate().skip(from).take(view) {
            let on = i == self.chosen;
            let mut about = format!(
                "  {} · {}",
                age(time.saturating_sub(row.updated)),
                t!(
                    format!("{} permintaan ", row.turns),
                    format!("{} request(s) ", row.turns)
                )
            );
            if row.open {
                about = format!("  {}{about}", t!("sedang dipakai ·", "open ·"));
            }
            let title = fit(&row.title, room.saturating_sub(width(&about) + 3));
            let gap = room.saturating_sub(width(&title) + width(&about) + 3);
            let style = if on { bold().fg(ACCENT) } else { Style::new() };
            lines.push(Line::from(vec![
                Span::styled(if on { " › " } else { "   " }, style),
                Span::styled(title, style),
                Span::raw(" ".repeat(gap)),
                Span::styled(about, dim()),
            ]));
        }
        if found.is_empty() {
            let text = match (&self.failed, &self.rows) {
                (Some(error), _) => error.as_str(),
                (_, None) => t!("Memuat…", "Loading…"),
                (_, Some(rows)) if rows.is_empty() => t!(
                    "Belum ada percakapan tersimpan di folder ini.",
                    "This folder has no saved conversation yet."
                ),
                _ => t!("Tidak ada yang cocok.", "No match."),
            };
            lines.push(Line::styled(
                format!("   {}", fit(text, room.saturating_sub(4))),
                dim(),
            ));
        }
        lines.resize(1 + view, Line::default());
        lines.push(match &self.armed {
            Some(id) if found.iter().any(|r| r.id == *id && r.open) => Line::styled(
                t!(
                    " Sedang dipakai. Mulai yang baru dulu dengan /baru.",
                    " Open now. Start a new one first with /new."
                ),
                Style::new().fg(BAD),
            ),
            Some(_) => Line::styled(
                t!(
                    " Hapus permanen? Ctrl+D sekali lagi",
                    " Delete for good? Ctrl+D again"
                ),
                Style::new().fg(BAD),
            ),
            None => Line::styled(
                t!(
                    " Enter buka · ↑↓ pilih · Ctrl+D hapus · Esc tutup",
                    " Enter open · ↑↓ choose · Ctrl+D delete · Esc close"
                ),
                dim(),
            ),
        });
        frame.render_widget(Clear, bounds);
        frame.render_widget(Paragraph::new(lines).block(block), bounds);
    }
}
