//! Wrapping and light formatting for terminal text.
use ratatui::{
    style::{Color, Modifier, Style},
    text::{Line, Span},
};
use unicode_width::UnicodeWidthChar;

pub const ACCENT: Color = Color::Indexed(69);
pub const GOOD: Color = Color::Indexed(71);
pub const BAD: Color = Color::Indexed(167);
pub const WARN: Color = Color::Indexed(172);
pub fn dim() -> Style {
    Style::new().add_modifier(Modifier::DIM)
}
pub fn bold() -> Style {
    Style::new().add_modifier(Modifier::BOLD)
}
pub fn width(text: &str) -> usize {
    text.chars().map(|c| c.width().unwrap_or(0)).sum()
}

/// Break styled text at spaces. `first` and `rest` are put before the lines.
pub fn wrap(parts: &[(String, Style)], room: usize, first: Span, rest: Span) -> Vec<Line<'static>> {
    let chars: Vec<(char, Style)> = parts
        .iter()
        .flat_map(|(text, style)| text.chars().map(|c| (c, *style)))
        .flat_map(|(c, style)| match c {
            '\t' => vec![(' ', style); 4],
            c => vec![(c, style)],
        })
        .collect();
    let mut lines = Vec::new();
    let mut start = 0;
    loop {
        let lead = if lines.is_empty() { &first } else { &rest };
        let room = room.saturating_sub(width(&lead.content)).max(4);
        let (mut end, mut used, mut space) = (start, 0, None);
        while let Some((c, _)) = chars.get(end) {
            let size = c.width().unwrap_or(0);
            if used + size > room {
                break;
            }
            used += size;
            end += 1;
            if *c == ' ' {
                space = Some(end);
            }
        }
        let full = end < chars.len();
        if full && chars[end].0 != ' ' {
            end = space.filter(|s| *s > start).unwrap_or(end.max(start + 1));
        }
        let mut spans = vec![Span::styled(lead.content.to_string(), lead.style)];
        for (c, style) in &chars[start..end] {
            let started = spans.len() > 1;
            match spans.last_mut() {
                Some(last) if started && last.style == *style => last.content.to_mut().push(*c),
                _ => spans.push(Span::styled(c.to_string(), *style)),
            }
        }
        lines.push(Line::from(spans));
        start = end;
        // A line that ends exactly at a space should not start with one.
        if full && chars.get(start).is_some_and(|(c, _)| *c == ' ') {
            start += 1;
        }
        if start >= chars.len() {
            return lines;
        }
    }
}
pub fn plain(text: &str, style: Style, room: usize, first: Span, rest: Span) -> Vec<Line<'static>> {
    let mut out = Vec::new();
    for (i, line) in text.split('\n').enumerate() {
        let lead = if i == 0 { first.clone() } else { rest.clone() };
        out.extend(wrap(&[(line.into(), style)], room, lead, rest.clone()));
    }
    out
}

fn inline(text: &str, base: Style) -> Vec<(String, Style)> {
    let mut parts = Vec::new();
    let ticks = text.matches('`').count();
    for (i, piece) in text.split('`').enumerate() {
        // An odd number of marks leaves the last piece as ordinary text.
        let closed = i % 2 == 1 && ticks > i;
        if closed {
            parts.push((piece.into(), base.fg(ACCENT)));
            continue;
        }
        if i % 2 == 1 {
            parts.push(("`".into(), base));
        }
        let marks = piece.matches("**").count();
        for (j, word) in piece.split("**").enumerate() {
            let strong = j % 2 == 1 && marks > j;
            parts.push((
                word.into(),
                if strong {
                    base.add_modifier(Modifier::BOLD)
                } else {
                    base
                },
            ));
        }
    }
    parts
}
/// The parts of Markdown that models use most. Everything else stays text.
pub fn markdown(text: &str, room: usize) -> Vec<Line<'static>> {
    let mut out: Vec<Line> = Vec::new();
    let mut code = false;
    for line in text.trim_end().split('\n') {
        let first = out.is_empty();
        let lead = Span::styled(
            if first { "● " } else { "  " },
            if first {
                Style::new().fg(ACCENT)
            } else {
                Style::new()
            },
        );
        if line.trim_start().starts_with("```") {
            code = !code;
            continue;
        }
        if code {
            let bar = Span::styled("  │ ", dim());
            out.extend(wrap(&[(line.into(), Style::new())], room, bar.clone(), bar));
            continue;
        }
        let body = line.trim_start();
        let indent = " ".repeat((line.len() - body.len()).min(8));
        let heading = body.trim_start_matches('#');
        if heading.len() < body.len() && heading.starts_with(' ') {
            out.extend(wrap(
                &inline(heading.trim(), bold()),
                room,
                lead,
                Span::raw("  "),
            ));
        } else if let Some(item) = body.strip_prefix("- ").or(body.strip_prefix("* ")) {
            let mut parts = vec![(format!("{indent}• "), dim())];
            parts.extend(inline(item, Style::new()));
            out.extend(wrap(&parts, room, lead, Span::raw(format!("  {indent}  "))));
        } else {
            let mut parts = vec![(indent.clone(), Style::new())];
            parts.extend(inline(body, Style::new()));
            out.extend(wrap(&parts, room, lead, Span::raw(format!("  {indent}"))));
        }
    }
    out
}
