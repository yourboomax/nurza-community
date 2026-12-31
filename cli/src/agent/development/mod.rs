//! Development servers are privileged local programs. A preview request
//! never grants the agent permission to run arbitrary background commands.
mod plan;
mod process;
mod request;

use super::{Agent, Choice, Mode, STOPPED, Screen};
use crate::t;
pub use process::stop_previews_on_exit;
use request::Request;
use std::sync::atomic::Ordering;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PreviewAction {
    Start,
    Status,
    Logs,
    Stop,
    Static,
}

impl PreviewAction {
    // Only short, standalone requests. Tasks that include edits or other
    // instructions still go through the normal agent loop.
    pub fn shortcut(value: &str) -> Option<Self> {
        match value
            .trim()
            .trim_end_matches(['.', '!'])
            .to_ascii_lowercase()
            .as_str()
        {
            "jalankan lokal"
            | "jalankan di lokal"
            | "jalankan lokal saya mau lihat"
            | "jalankan lokal, saya mau lihat"
            | "run locally"
            | "start local preview" => Some(Self::Start),
            "hentikan pratinjau" | "stop local preview" => Some(Self::Stop),
            _ => None,
        }
    }
    pub fn parse(value: &str) -> Option<Self> {
        Some(match value.trim() {
            "/preview" => Self::Start,
            "/preview status" => Self::Status,
            "/preview logs" => Self::Logs,
            "/preview stop" => Self::Stop,
            "/preview static" => Self::Static,
            _ => return None,
        })
    }
}

#[derive(Default)]
pub(super) struct Development {
    session: Option<process::Session>,
    logs: process::Log,
}

impl Development {
    pub(super) fn url(&self) -> Option<&str> {
        self.session
            .as_ref()
            .filter(|s| s.live())
            .map(|s| s.url.as_str())
    }
    pub(super) fn stop(&mut self) -> bool {
        self.session.take().is_some()
    }
    fn running(&mut self) -> Option<String> {
        let session = self.session.as_ref()?;
        if !session.live() {
            self.stop();
            return None;
        }
        let label = &session.label;
        let url = &session.url;
        Some(t!(
            format!(
                "{label} siap di {url}\nLanjutkan bekerja atau ketik /preview stop untuk berhenti."
            ),
            format!("{label} ready at {url}\nKeep working or run /preview stop to stop.")
        ))
    }
}

impl Agent<'_> {
    /// A label chosen by the local runner, absent for static snapshots.
    pub fn preview_framework(&self) -> Option<&str> {
        self.development
            .session
            .as_ref()
            .filter(|s| s.live())
            .map(|s| s.label.as_str())
    }

    pub fn preview_action(
        &mut self,
        action: PreviewAction,
        screen: &mut dyn Screen,
    ) -> Result<String, String> {
        match action {
            PreviewAction::Start => {
                self.open_preview(Request::AUTO, false, screen)
                    .map_err(|error| {
                        if error == STOPPED {
                            crate::lang::tr(STOPPED).to_owned()
                        } else {
                            error
                        }
                    })
            }
            PreviewAction::Static => self.preview(false),
            PreviewAction::Stop => self.preview(true),
            PreviewAction::Logs => Ok(self.development.logs.display()),
            PreviewAction::Status => {
                let started = self.development.session.is_some();
                if let Some(note) = self.development.running() {
                    return Ok(note);
                }
                if started {
                    return Err(t!(
                        "Server berhenti. Periksa /preview logs.",
                        "Server stopped. Check /preview logs."
                    )
                    .into());
                }
                Ok(self.preview.as_ref().map_or_else(
                    || t!("Tidak ada pratinjau aktif.", "No preview is running.").into(),
                    |site| format!("HTML · {}", site.url),
                ))
            }
        }
    }

    pub(super) fn proposed_preview(
        &mut self,
        command: &str,
        screen: &mut dyn Screen,
    ) -> Option<Result<String, String>> {
        let request = if let Some(port) = super::preview::python(command) {
            port.map(|port| Request {
                port: Some(port),
                ..Request::AUTO
            })
        } else {
            request::parse(command)?
        };
        let result = request.and_then(|request| self.open_preview(request, true, screen));
        if let Ok(note) = &result {
            screen.note(note);
        }
        Some(result)
    }

    fn open_preview(
        &mut self,
        request: Request,
        suggested: bool,
        screen: &mut dyn Screen,
    ) -> Result<String, String> {
        self.check_preview()?;
        if let Some(note) = self.development.running() {
            return Ok(note);
        }
        let services = plan::prepare(&self.project.root, request)?;
        let declined = t!("Pratinjau ditolak.", "Preview declined.");
        if services.is_empty() {
            if suggested {
                screen.note(t!("Pratinjau bawaan NURZA untuk index.html dan aset web. Python tidak akan dijalankan.", "Built-in NURZA preview of index.html and web assets. Python will not run."));
                if self.confirm(
                    screen,
                    t!(
                        "Tampilkan situs statis di 127.0.0.1 selama sesi ini?",
                        "Serve the static site on 127.0.0.1 for this session?"
                    ),
                    None,
                ) != Choice::Yes
                {
                    return Err(declined.into());
                }
            }
            return self.start_preview(request.port.unwrap_or(0));
        }
        if self.preview.is_some() {
            return Err(stop_first());
        }
        if self.stop.load(Ordering::SeqCst) {
            return Err(STOPPED.into());
        }
        let commands = services
            .iter()
            .map(plan::Service::describe)
            .collect::<Vec<_>>()
            .join("\n");
        screen.command(
            &commands,
            t!(
                "Kode proyek dapat membaca .env dan mengakses basis data dengan izin akunmu.",
                "Project code can read .env and access databases with your account permissions."
            ),
            true,
        );
        if self.confirm(
            screen,
            t!(
                "Jalankan pratinjau di proyek asli pada 127.0.0.1?",
                "Start a preview in the real project on 127.0.0.1?"
            ),
            None,
        ) != Choice::Yes
        {
            return Err(declined.into());
        }
        self.development.logs = process::Log::default();
        self.development.session = Some(process::Session::start(
            &self.project.root,
            services,
            &self.development.logs,
            self.shell.desktop_path.as_deref(),
            self.stop,
        )?);
        self.development.running().ok_or_else(|| {
            t!(
                "Server berhenti. Periksa /preview logs.",
                "Server stopped. Check /preview logs."
            )
            .into()
        })
    }

    pub(super) fn check_preview(&self) -> Result<(), String> {
        if self.mode == Mode::Plan {
            return Err(t!("Mode rencana hanya membaca.", "Plan mode only reads.").into());
        }
        if !self.interactive_preview {
            return Err(t!(
                "Buka nurza di folder proyek dan jalankan /preview.",
                "Open nurza in the project folder and run /preview."
            )
            .into());
        }
        Ok(())
    }
}

pub(super) fn stop_first() -> String {
    t!(
        "Hentikan pratinjau aktif dengan /preview stop dahulu.",
        "Run /preview stop to close the current preview first."
    )
    .into()
}
