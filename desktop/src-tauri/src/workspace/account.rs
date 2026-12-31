//! Pair as an editor device. The webview receives a short code and a connection
//! status, never a device grant, an API endpoint or the contents of the keychain.
use super::{Result, control::Control};
use nurza_cli::{
    LOGIN, Outcome,
    agent::{Brain, Effort, Reply, STOPPED},
    api::Api,
    store,
};
use serde_json::{Value, json};
use std::{
    sync::{
        Arc,
        mpsc::{RecvTimeoutError, sync_channel},
    },
    thread,
    time::Duration,
};

#[derive(Clone)]
pub(super) struct Device {
    api: Arc<Api>,
    token: String,
}
impl Device {
    pub fn connect(control: &Control) -> Result<Self> {
        let api = Arc::new(Api::new()?);
        if let Some(token) = store::load()? {
            match api.session(&token) {
                Ok(_) => return Ok(Self { api, token }),
                Err(LOGIN) => store::erase(&token)?,
                Err(err) => return Err(err.into()),
            }
        }
        let token = api.login_while(
            |code| {
                control.pairing(code);
                control.emit(json!({"type":"pair","code":code}));
            },
            || {
                for _ in 0..20 {
                    if control.stopped() {
                        return false;
                    }
                    thread::sleep(Duration::from_millis(100));
                }
                !control.stopped()
            },
        )?;
        let persist = || -> Result<()> {
            api.session(&token)?;
            if control.stopped() {
                return Err(STOPPED.into());
            }
            if store::load()?.is_some() {
                return Err("Perangkat telah dihubungkan dari sesi lain. Hubungkan ulang.".into());
            }
            store::save(&token)?;
            Ok(())
        };
        if let Err(msg) = persist() {
            let _ = api.logout(&token);
            return Err(msg);
        }
        Ok(Self { api, token })
    }
    pub fn usage(&self) -> Outcome<String> {
        self.check()?;
        self.api.usage(&self.token)
    }
    pub fn check(&self) -> Outcome<()> {
        if store::load()?.as_deref() != Some(&self.token) {
            return Err(LOGIN);
        }
        Ok(())
    }
}

pub(super) struct Engine<'a> {
    pub device: &'a Device,
    pub control: &'a Control,
    pub effort: Effort,
}
impl Brain for Engine<'_> {
    fn step(&self, mut body: Value, update: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        body["effort"] = self.effort.name().into();
        let api = self.device.api.clone();
        let token = self.device.token.clone();
        // Keep Stop responsive, including while the service hasn't sent its first byte.
        // Dropping rx makes the next streamed write terminate the request.
        enum Event {
            Text(String),
            End(Outcome<Reply>),
        }
        let (tx, rx) = sync_channel(32);
        thread::spawn(move || {
            let response = api.step(&token, body, |text| {
                tx.send(Event::Text(text.into())).map_err(|_| STOPPED)
            });
            let _ = tx.send(Event::End(response));
        });
        loop {
            if self.control.stopped() {
                return Err(STOPPED);
            }
            match rx.recv_timeout(Duration::from_millis(50)) {
                Ok(Event::Text(text)) => update(&text),
                Ok(Event::End(reply)) => return reply,
                Err(RecvTimeoutError::Timeout) => (),
                Err(RecvTimeoutError::Disconnected) => return Err(nurza_cli::NETWORK),
            }
        }
    }
}
