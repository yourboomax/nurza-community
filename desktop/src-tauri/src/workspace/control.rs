//! One local window, one serial worker. Only the active review can be answered.
use nurza_cli::{
    Outcome,
    agent::{Choice, STOPPED},
};
use serde_json::{Value, json};
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicBool, Ordering},
    mpsc::{Sender, channel},
};

use super::{Action, Result};

type Usage = Arc<dyn Fn() -> Outcome<String> + Send + Sync>;
type Sink = dyn Fn(Value) -> bool + Send + Sync;
#[derive(Default)]
struct Gate {
    closed: bool,
    busy: bool,
    next: u64,
    question: Option<(u64, Sender<Choice>, bool)>,
    code: Option<String>,
    usage: Option<Usage>,
    loading: bool,
}

pub(super) struct Control {
    pub stop: AtomicBool,
    gate: Mutex<Gate>,
    sink: Box<Sink>,
}
impl Control {
    pub fn new(sink: impl Fn(Value) -> bool + Send + Sync + 'static) -> Arc<Self> {
        Arc::new(Self {
            stop: AtomicBool::new(false),
            gate: Mutex::new(Gate::default()),
            sink: Box::new(sink),
        })
    }
    pub fn emit(&self, event: Value) {
        if !(self.sink)(event) {
            self.close();
        }
    }
    pub fn stopped(&self) -> bool {
        self.stop.load(Ordering::SeqCst)
    }
    pub fn closed(&self) -> bool {
        self.gate.lock().unwrap().closed
    }
    pub fn begin(&self) -> Result<()> {
        let mut state = self.gate.lock().unwrap();
        if state.closed || state.busy {
            return Err("Tunggu proses yang sedang berjalan.".into());
        }
        self.stop.store(false, Ordering::SeqCst);
        state.busy = true;
        Ok(())
    }
    pub fn finish(&self) {
        let mut state = self.gate.lock().unwrap();
        state.busy = false;
        state.question = None;
        state.code = None;
    }
    pub fn bind_usage(&self, load: impl Fn() -> Outcome<String> + Send + Sync + 'static) {
        let mut state = self.gate.lock().unwrap();
        state.usage = Some(Arc::new(load));
        state.loading = false;
    }
    pub fn detach(&self) {
        let mut state = self.gate.lock().unwrap();
        state.usage = None;
        state.loading = false;
    }
    // Usage reads do not acquire the task gate or write to its stop flag.
    pub fn usage(self: &Arc<Self>) -> Result<()> {
        let load = {
            let mut state = self.gate.lock().unwrap();
            if state.closed {
                return Err("Sesi berakhir.".into());
            }
            if state.loading {
                return Ok(());
            }
            let load = state.usage.clone().ok_or("Hubungkan akun NURZA dahulu.")?;
            state.loading = true;
            load
        };
        let worker = self.clone();
        std::thread::Builder::new()
            .name("nurza-usage".into())
            .spawn(move || {
                nurza_cli::lang::set_here(nurza_cli::lang::Lang::Id);
                let report = load().unwrap_or_else(|err| nurza_cli::lang::tr(err).into());
                let mut state = worker.gate.lock().unwrap();
                if state.closed
                    || !state
                        .usage
                        .as_ref()
                        .is_some_and(|current| Arc::ptr_eq(&load, current))
                {
                    return;
                }
                state.loading = false;
                drop(state);
                worker.emit(json!({"type":"usage","text":report}));
            })
            .map_err(|_| {
                self.gate.lock().unwrap().loading = false;
                "Pemakaian belum dapat dimuat.".to_owned()
            })?;
        Ok(())
    }
    pub fn pairing(&self, code: &str) {
        let mut state = self.gate.lock().unwrap();
        if !self.stopped() {
            state.code = Some(code.to_owned());
        }
    }
    pub fn login_url(&self) -> Result<String> {
        let state = self.gate.lock().unwrap();
        let code = state.code.as_deref().ok_or("Tidak ada kode aktif.")?;
        Ok(format!("{}/{code}", nurza_cli::CONFIRM))
    }
    pub fn cancel(&self) {
        let mut state = self.gate.lock().unwrap();
        self.stop.store(true, Ordering::SeqCst);
        state.question = None;
        state.code = None;
    }
    pub fn close(&self) {
        self.gate.lock().unwrap().closed = true;
        self.detach();
        self.cancel();
    }
    pub fn review(&self, detail: Value) -> Result<bool> {
        self.request(detail, false)
            .map(|reply| reply == Choice::Yes)
    }
    pub fn request(&self, detail: Value, editable: bool) -> Result<Choice> {
        let (tx, rx) = channel();
        let id = {
            let mut state = self.gate.lock().unwrap();
            if state.closed || self.stopped() || !state.busy || state.question.is_some() {
                return Err(STOPPED.into());
            }
            state.next += 1;
            let id = state.next;
            state.question = Some((id, tx, editable));
            id
        };
        self.emit(json!({"type":"review","id":id,"detail":detail,"editable":editable}));
        let yes = rx.recv().map_err(|_| STOPPED)?;
        if self.stopped() {
            Err(STOPPED.into())
        } else {
            Ok(yes)
        }
    }
    pub fn answer(&self, id: u64, allow: bool) -> Result<()> {
        self.decide(id, if allow { Choice::Yes } else { Choice::No })
    }
    pub fn decide(&self, id: u64, decision: Choice) -> Result<()> {
        let mut state = self.gate.lock().unwrap();
        let stale = "Persetujuan ini sudah tidak berlaku.";
        if self.stopped() || state.question.as_ref().map(|q| q.0) != Some(id) {
            return Err(stale.into());
        }
        if decision == Choice::Always
            || (decision == Choice::TaskEdits && !state.question.as_ref().is_some_and(|q| q.2))
        {
            return Err("Izin beberapa edit tidak berlaku untuk tindakan ini.".into());
        }
        let (_, tx, _) = state.question.take().ok_or(stale)?;
        tx.send(decision).map_err(|_| stale.into())
    }
}

pub(super) struct Link {
    pub control: Arc<Control>,
    pub jobs: Sender<Action>,
}
impl Link {
    pub fn send(&self, action: Action) -> Result<()> {
        match action {
            Action::Usage => self.control.usage()?,
            Action::Stop => self.control.cancel(),
            Action::AllowTaskEdits { id } => self.control.decide(id, Choice::TaskEdits)?,
            Action::Answer { id, allow } => self.control.answer(id, allow)?,
            _ => {
                self.control.begin()?;
                if self.jobs.send(action).is_err() {
                    self.control.close();
                    return Err("Sesi berakhir. Buka kembali ruang kode.".into());
                }
            }
        }
        Ok(())
    }
}
impl Drop for Link {
    fn drop(&mut self) {
        self.control.close();
    }
}
