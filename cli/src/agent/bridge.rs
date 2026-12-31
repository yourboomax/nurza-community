//! `nurza agent --bridge`. One JSON object per line lets an editor show the
//! agent in its own panel. Every check stays in this process: the editor only
//! displays steps and returns the user's answers.
use super::{Agent, Brain, Choice, Effort, Mode, Screen, project::Pending, ui::lines};
use crate::t;
use crate::{Outcome, clean};
use serde_json::{Value, json};
use std::{
    io::{BufRead, BufReader, Read, Write},
    sync::{
        Arc,
        atomic::{AtomicBool, AtomicUsize, Ordering},
        mpsc::{Receiver, Sender, channel},
    },
    thread,
};

pub const VERSION: u32 = 1;
const LINE: u64 = 200_000;

#[derive(Debug, PartialEq)]
pub enum Message {
    Task(String),
    Answer(u64, Choice),
    Mode(Mode),
    Effort(Effort),
    Usage,
    Preview {
        stop: bool,
    },
    Mcp,
    Stop,
    Undo,
    Forget,
    Login,
    /// The editor closed the pipe or sent something unreadable.
    Close,
}
fn message(line: &str) -> Option<Message> {
    let value: Value = serde_json::from_str(line).ok()?;
    Some(match value["type"].as_str()? {
        "task" => Message::Task(value["text"].as_str()?.to_owned()),
        "answer" => Message::Answer(
            value["id"].as_u64()?,
            match value["choice"].as_str()? {
                "yes" => Choice::Yes,
                "always" => Choice::Always,
                "no" => Choice::No,
                _ => return None,
            },
        ),
        "mode" => Message::Mode(mode(value["mode"].as_str()?)?),
        "effort" => Message::Effort(Effort::parse(value["effort"].as_str()?)?),
        "usage" => Message::Usage,
        "stop" => Message::Stop,
        "undo" => Message::Undo,
        "new" => Message::Forget,
        "login" => Message::Login,
        _ => return None,
    })
}
fn mode(name: &str) -> Option<Mode> {
    Some(match name {
        "plan" => Mode::Plan,
        "ask" => Mode::Ask,
        "edit" => Mode::Edit,
        "auto" => Mode::Auto,
        _ => return None,
    })
}
fn mode_name(mode: Mode) -> &'static str {
    match mode {
        Mode::Plan => "plan",
        Mode::Ask => "ask",
        Mode::Edit => "edit",
        Mode::Auto => "auto",
    }
}
/// Messages from the editor, plus the number of Stop or Close messages that
/// have arrived but were not handled yet.
pub struct Inbox {
    messages: Receiver<Message>,
    halts: Arc<AtomicUsize>,
}
/// Sends messages to a `Panel`. Stop and Close take effect at once, also while
/// a command or request runs.
#[derive(Clone)]
pub struct Control {
    send: Sender<Message>,
    halts: Arc<AtomicUsize>,
    stop: &'static AtomicBool,
}
impl Control {
    /// False once the other side has ended.
    pub fn send(&self, next: Message) -> bool {
        if matches!(next, Message::Stop | Message::Close) {
            // Count first. `begin` clears the flag and then reads the count.
            self.halts.fetch_add(1, Ordering::SeqCst);
            self.stop.store(true, Ordering::SeqCst);
        }
        self.send.send(next).is_ok()
    }
}
pub fn pair(stop: &'static AtomicBool) -> (Control, Inbox) {
    let (send, messages) = channel();
    let halts = Arc::new(AtomicUsize::new(0));
    let control = Control {
        send,
        halts: halts.clone(),
        stop,
    };
    (control, Inbox { messages, halts })
}
/// Read on a separate thread so Stop works while a command or request runs.
/// A closed or broken pipe also stops the work: nobody is left to approve it.
pub fn listen(source: impl Read + Send + 'static, stop: &'static AtomicBool) -> Inbox {
    let (control, inbox) = pair(stop);
    thread::spawn(move || {
        let mut source = BufReader::new(source);
        loop {
            let mut line = String::new();
            let next = match source.by_ref().take(LINE).read_line(&mut line) {
                Ok(n) if n > 0 && line.ends_with('\n') => message(&line),
                _ => None,
            }
            .unwrap_or(Message::Close);
            let last = next == Message::Close;
            if !control.send(next) || last {
                return;
            }
        }
    });
    inbox
}

pub struct Panel<W: Write> {
    out: W,
    inbox: Inbox,
    next: u64,
    closed: bool,
}
impl<W: Write> Panel<W> {
    pub fn new(out: W, inbox: Inbox) -> Self {
        Self {
            out,
            inbox,
            next: 0,
            closed: false,
        }
    }
    fn request_choice(&mut self, question: &str, always: Option<&str>, task_edits: bool) -> Choice {
        self.next += 1;
        let id = self.next;
        self.emit(json!({"type":"ask","id":id,"question":question,"always":always,"taskEdits":task_edits}));
        loop {
            match self.wait() {
                // An answer to an earlier question must not approve this one.
                Message::Answer(to, choice) if to == id => {
                    return match choice {
                        Choice::Always if always.is_none() => Choice::No,
                        Choice::TaskEdits if !task_edits => Choice::No,
                        choice => choice,
                    };
                }
                Message::Stop | Message::Close => return Choice::No,
                _ => {}
            }
        }
    }
    pub fn usage(&mut self, result: Outcome<String>) {
        match result {
            Ok(text) => self.emit(json!({"type":"usage","text":text})),
            Err(error) => {
                self.emit(json!({"type":"usage","text":crate::lang::tr(error),"failed":true}))
            }
        }
    }
    pub fn emit(&mut self, value: Value) {
        if writeln!(self.out, "{value}")
            .and_then(|()| self.out.flush())
            .is_err()
        {
            self.closed = true;
        }
    }
    /// The next message, or Close once the editor is gone.
    pub fn wait(&mut self) -> Message {
        if self.closed {
            return Message::Close;
        }
        let next = self.inbox.messages.recv().unwrap_or(Message::Close);
        match next {
            Message::Close => self.closed = true,
            Message::Stop => {
                self.inbox.halts.fetch_sub(1, Ordering::SeqCst);
            }
            _ => {}
        }
        next
    }
    /// Clear an old Stop, but keep one sent after the task that starts now.
    pub fn begin(&self, stop: &AtomicBool) {
        stop.store(false, Ordering::SeqCst);
        if self.inbox.halts.load(Ordering::SeqCst) > 0 {
            stop.store(true, Ordering::SeqCst);
        }
    }
    fn diff(&mut self, name: &str, before: Option<&str>, after: Option<&str>, limit: usize) {
        let action = match (before, after) {
            (None, _) => "create",
            (_, None) => "delete",
            _ => "edit",
        };
        let all = lines(before.unwrap_or(""), after.unwrap_or(""));
        let more = all.len().saturating_sub(limit);
        let shown: Vec<Value> = all
            .into_iter()
            .take(limit)
            .map(|(sign, text)| json!([sign.to_string(), text]))
            .collect();
        self.emit(
            json!({"type":"change","name":clean(name),"action":action,"lines":shown,
            "more":more,"before":before.unwrap_or(""),"after":after.unwrap_or("")}),
        );
    }
}
impl<W: Write> Screen for Panel<W> {
    fn text(&mut self, text: &str) {
        self.emit(json!({"type":"text","text":text}));
    }
    fn text_end(&mut self) {
        self.emit(json!({"type":"text_end"}));
    }
    fn note(&mut self, text: &str) {
        self.emit(json!({"type":"note","text":clean(text)}));
    }
    fn change(&mut self, change: &Pending) {
        // The user approves this change, so nothing may be left out silently.
        self.diff(
            &change.name,
            change.before.as_deref(),
            change.after.as_deref(),
            usize::MAX,
        );
    }
    fn result(&mut self, name: &str, before: Option<&[u8]>, after: Option<&[u8]>) {
        match (
            before.map(std::str::from_utf8).transpose(),
            after.map(std::str::from_utf8).transpose(),
        ) {
            (Ok(before), Ok(after)) => self.diff(name, before, after, 400),
            _ => self.note(&t!(
                format!("Berkas biner {name}"),
                format!("Binary file {name}")
            )),
        }
    }
    fn command(&mut self, command: &str, reason: &str, elevated: bool) {
        self.emit(json!({"type":"command","command":command,"reason":reason,"elevated":elevated}));
    }
    fn output(&mut self, text: &str, summary: &str, good: bool) {
        self.emit(json!({"type":"output","text":text,"summary":summary,"good":good}));
    }
    fn plan(&mut self, steps: &[(String, String)]) {
        let steps: Vec<Value> = steps
            .iter()
            .map(|(text, status)| json!({"text":text,"status":status}))
            .collect();
        self.emit(json!({"type":"plan","steps":steps}));
    }
    fn ask(&mut self, question: &str, always: Option<&str>) -> Choice {
        self.request_choice(question, always, false)
    }
    fn ask_edit(&mut self, question: &str, session: &str, approved: bool) -> Choice {
        if approved {
            Choice::Yes
        } else {
            self.request_choice(question, Some(session), true)
        }
    }
}

/// Serve tasks until the editor closes the pipe.
pub fn serve<W: Write>(
    agent: &mut Agent,
    brain: &dyn Brain,
    panel: &mut Panel<W>,
    stop: &AtomicBool,
    working: &AtomicBool,
) -> Outcome<()> {
    panel.emit(
        json!({"type":"ready","version":VERSION,"sandbox":agent.shell.sandboxed(),
        "mode":mode_name(agent.mode),"undo":agent.project.last_changes()}),
    );
    loop {
        match panel.wait() {
            Message::Close => return Ok(()),
            Message::Task(text) => {
                panel.begin(stop);
                working.store(true, Ordering::SeqCst);
                let result = agent.task(&text, brain, panel);
                working.store(false, Ordering::SeqCst);
                let changed = agent.project.changed();
                panel.emit(
                    json!({"type":"done","ok":result.is_ok(),"message":result.err().map(crate::lang::tr),
                    "changed":changed,"mode":mode_name(agent.mode)}),
                );
                if result == Err(crate::LOGIN) {
                    return result;
                }
            }
            Message::Usage => panel.usage(brain.usage()),
            Message::Mcp => panel.note(&agent.mcp.status()),
            Message::Preview { stop } => {
                panel.note(&agent.preview(stop).unwrap_or_else(|message| message))
            }
            Message::Effort(level) => brain.set_effort(level),
            Message::Mode(mode) => {
                agent.mode = mode;
                panel.emit(json!({"type":"mode","mode":mode_name(mode)}));
            }
            Message::Undo => match agent.project.undo() {
                Ok((restored, skipped)) => {
                    // The model must not assume its earlier edits still exist.
                    agent.forget();
                    panel.emit(
                        json!({"type":"undone","restored":restored,"skipped":skipped,
                        "undo":agent.project.last_changes()}),
                    );
                }
                Err(error) => panel.emit(json!({"type":"note","text":error})),
            },
            Message::Forget => {
                agent.forget();
                panel.emit(json!({"type":"new"}));
            }
            Message::Answer(..) | Message::Stop | Message::Login => {}
        }
    }
}
