//! The text field: several lines, a cursor and earlier entries.
use nurza_cli::clean;
use unicode_width::UnicodeWidthChar;

#[derive(Default)]
pub struct Input {
    text: Vec<char>,
    cursor: usize,
    history: Vec<String>,
    /// Position while browsing earlier entries.
    browsing: Option<usize>,
}
impl Input {
    pub fn value(&self) -> String {
        self.text.iter().collect()
    }
    pub fn is_empty(&self) -> bool {
        self.text.is_empty()
    }
    pub fn set(&mut self, text: &str) {
        self.text = text.chars().collect();
        self.cursor = self.text.len();
    }
    pub fn clear(&mut self) {
        self.set("");
        self.browsing = None;
    }
    pub fn take(&mut self) -> String {
        let value = self.value();
        if !value.trim().is_empty() && self.history.last() != Some(&value) {
            self.history.push(value.clone());
        }
        self.clear();
        value
    }
    pub fn insert(&mut self, text: &str) {
        let text = clean(&text.replace("\r\n", "\n").replace('\r', "\n"));
        let added = text.chars().count();
        self.text.splice(self.cursor..self.cursor, text.chars());
        self.cursor += added;
        self.browsing = None;
    }
    pub fn backspace(&mut self) {
        if self.cursor > 0 {
            self.cursor -= 1;
            self.text.remove(self.cursor);
        }
    }
    pub fn delete(&mut self) {
        if self.cursor < self.text.len() {
            self.text.remove(self.cursor);
        }
    }
    pub fn delete_word(&mut self) {
        let end = self.cursor;
        self.word_left();
        self.text.drain(self.cursor..end);
    }
    pub fn delete_to_start(&mut self) {
        let end = self.cursor;
        self.home();
        self.text.drain(self.cursor..end);
    }
    pub fn left(&mut self) {
        self.cursor = self.cursor.saturating_sub(1);
    }
    pub fn right(&mut self) {
        self.cursor = (self.cursor + 1).min(self.text.len());
    }
    pub fn word_left(&mut self) {
        while self.cursor > 0 && self.text[self.cursor - 1].is_whitespace() {
            self.cursor -= 1;
        }
        while self.cursor > 0 && !self.text[self.cursor - 1].is_whitespace() {
            self.cursor -= 1;
        }
    }
    pub fn word_right(&mut self) {
        let end = self.text.len();
        while self.cursor < end && self.text[self.cursor].is_whitespace() {
            self.cursor += 1;
        }
        while self.cursor < end && !self.text[self.cursor].is_whitespace() {
            self.cursor += 1;
        }
    }
    pub fn home(&mut self) {
        while self.cursor > 0 && self.text[self.cursor - 1] != '\n' {
            self.cursor -= 1;
        }
    }
    pub fn end(&mut self) {
        while self.cursor < self.text.len() && self.text[self.cursor] != '\n' {
            self.cursor += 1;
        }
    }
    pub fn earlier(&mut self) {
        let next = match self.browsing {
            None if self.history.is_empty() => return,
            None => self.history.len() - 1,
            Some(n) => n.saturating_sub(1),
        };
        self.set(&self.history[next].clone());
        self.browsing = Some(next);
    }
    pub fn later(&mut self) {
        match self.browsing {
            Some(n) if n + 1 < self.history.len() => {
                self.set(&self.history[n + 1].clone());
                self.browsing = Some(n + 1);
            }
            Some(_) => self.clear(),
            None => {}
        }
    }
    /// Posisi tiap karakter dihitung sekali, termasuk baris yang terbungkus.
    fn layout(&self, room: usize) -> (Vec<String>, Vec<(usize, usize)>) {
        let room = room.max(2);
        let mut rows = vec![String::new()];
        let mut positions = Vec::with_capacity(self.text.len() + 1);
        let mut col = 0;
        for &c in &self.text {
            let size = c.width().unwrap_or(0);
            if c != '\n' && col + size > room {
                rows.push(String::new());
                col = 0;
            }
            positions.push((col, rows.len() - 1));
            if c == '\n' {
                rows.push(String::new());
                col = 0;
            } else {
                rows.last_mut().unwrap().push(c);
                col += size;
            }
        }
        if col >= room {
            rows.push(String::new());
            col = 0;
        }
        positions.push((col, rows.len() - 1));
        (rows, positions)
    }
    pub fn rows(&self, room: usize) -> (Vec<String>, (usize, usize)) {
        let (rows, positions) = self.layout(room);
        (rows, positions[self.cursor])
    }
    pub fn vertical(&mut self, down: bool, room: usize) -> bool {
        let (_, positions) = self.layout(room);
        let (x, y) = positions[self.cursor];
        let to = if down { y + 1 } else { y.wrapping_sub(1) };
        let best = positions
            .iter()
            .enumerate()
            .filter(|(_, p)| p.1 == to)
            .min_by_key(|(_, p)| p.0.abs_diff(x));
        if let Some((i, _)) = best {
            self.cursor = i;
            true
        } else {
            false
        }
    }
}
