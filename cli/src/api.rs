use crate::{
    LOGIN, NETWORK, Outcome, PROTOCOL, SITE,
    agent::{Reply, step_reply},
    code, opaque, reply, status_message,
};
use reqwest::{
    Method,
    blocking::{Client, Response},
    header,
    redirect::Policy,
};
use serde_json::{Value, json};
use std::{
    io::Read,
    thread::sleep,
    time::{Duration, Instant},
};
use time::{OffsetDateTime, format_description::well_known::Rfc3339};

pub struct Api {
    http: Client,
    endpoint: String,
}
pub struct Link {
    pub id: String,
    pub expires: String,
}
impl Api {
    pub fn new() -> Outcome<Self> {
        let http = Client::builder()
            .https_only(true)
            .redirect(Policy::none())
            .connect_timeout(Duration::from_secs(10))
            .user_agent(concat!("NURZA-CLI/", env!("CARGO_PKG_VERSION")))
            .build()
            .map_err(|_| NETWORK)?;
        Ok(Self {
            http,
            endpoint: format!("{SITE}/api/editor"),
        })
    }
    fn request(
        &self,
        name: &str,
        token: Option<&str>,
        data: Option<Value>,
        delete: bool,
    ) -> Outcome<Response> {
        let chat = matches!(name, "chat" | "agent");
        let mime = if chat {
            "text/event-stream"
        } else {
            "application/json"
        };
        let method = if delete {
            Method::DELETE
        } else if data.is_some() {
            Method::POST
        } else {
            Method::GET
        };
        let mut req = self
            .http
            .request(method, format!("{}/{name}", self.endpoint))
            .header("x-nurza", "chat")
            .header("x-nurza-editor", "1")
            .header(header::ACCEPT, mime)
            .header(header::CACHE_CONTROL, "no-store")
            .timeout(Duration::from_secs(if chat { 245 } else { 15 }));
        if let Some(t) = token {
            if !opaque(t) {
                return Err(LOGIN);
            }
            req = req.bearer_auth(t)
        }
        if let Some(input) = data {
            req = req.json(&input)
        }
        let response = req.send().map_err(|_| NETWORK)?;
        if !response.status().is_success() {
            return Err(status_message(response.status().as_u16().into()));
        }
        let content = response
            .headers()
            .get(header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.split(';').next())
            .ok_or(PROTOCOL)?;
        if !content.trim().eq_ignore_ascii_case(mime) {
            return Err(PROTOCOL);
        }
        Ok(response)
    }
    fn json(
        &self,
        name: &str,
        token: Option<&str>,
        data: Option<Value>,
        delete: bool,
    ) -> Outcome<Value> {
        let mut bytes = Vec::new();
        self.request(name, token, data, delete)?
            .take(16385)
            .read_to_end(&mut bytes)
            .map_err(|_| NETWORK)?;
        if bytes.len() > 16384 {
            return Err(PROTOCOL);
        }
        serde_json::from_slice(&bytes).map_err(|_| PROTOCOL)
    }
    pub fn session(&self, token: &str) -> Outcome<Link> {
        let st = self.json("session", Some(token), None, false)?;
        let id = st["id"].as_str().ok_or(PROTOCOL)?;
        let expires = st["expires"].as_str().ok_or(PROTOCOL)?;
        if st["connected"] != true
            || st["client"] != "cli"
            || id.len() != 36
            || !id.bytes().enumerate().all(|(i, b)| {
                if [8, 13, 18, 23].contains(&i) {
                    b == b'-'
                } else {
                    b.is_ascii_hexdigit()
                }
            })
            || OffsetDateTime::parse(expires, &Rfc3339).map_err(|_| PROTOCOL)?
                <= OffsetDateTime::now_utc()
        {
            return Err(LOGIN);
        }
        Ok(Link {
            id: id.to_owned(),
            expires: expires.to_owned(),
        })
    }
    pub fn login(&self, show: impl FnOnce(&str), pause: impl Fn()) -> Outcome<String> {
        self.login_while(show, || {
            pause();
            true
        })
    }

    /// A native window may close while an approval code is pending.
    pub fn login_while(
        &self,
        show: impl FnOnce(&str),
        pause: impl Fn() -> bool,
    ) -> Outcome<String> {
        let start = Instant::now();
        let pair = self.json("start", None, Some(json!({"client":"cli"})), false)?;
        let device = pair["device"]
            .as_str()
            .filter(|s| opaque(s))
            .ok_or(PROTOCOL)?;
        let pin = pair["code"].as_str().filter(|s| code(s)).ok_or(PROTOCOL)?;
        if pair["client"] != "cli" || pair["seconds"] != 300 {
            return Err(PROTOCOL);
        }
        show(&format!("{}-{}", &pin[..4], &pin[4..]));
        while start.elapsed() < Duration::from_secs(300) {
            if !pause() {
                return Err(crate::agent::STOPPED);
            }
            if start.elapsed() >= Duration::from_secs(300) {
                break;
            }
            let grant = self.json("claim", None, Some(json!({"device":device})), false)?;
            match grant["state"].as_str() {
                Some("pending") => continue,
                Some("connected") => {
                    return grant["token"]
                        .as_str()
                        .filter(|s| opaque(s))
                        .map(str::to_owned)
                        .ok_or(PROTOCOL);
                }
                _ => return Err(PROTOCOL),
            }
        }
        Err(status_message(410))
    }
    pub fn wait() {
        sleep(Duration::from_secs(2))
    }
    pub fn logout(&self, token: &str) -> Outcome<()> {
        let data = self.json("session", Some(token), Some(json!({})), true)?;
        if data["ok"] != true {
            return Err(PROTOCOL);
        }
        Ok(())
    }
    pub fn usage(&self, token: &str) -> Outcome<String> {
        let data = self.json("usage", Some(token), None, false)?;
        crate::usage::describe(&data)
    }
    pub fn step(
        &self,
        token: &str,
        body: Value,
        update: impl FnMut(&str) -> Outcome<()>,
    ) -> Outcome<Reply> {
        step_reply(
            self.request("agent", Some(token), Some(body), false)?,
            update,
        )
    }
    pub fn ask(
        &self,
        token: &str,
        prompt: &str,
        update: impl FnMut(&str) -> Outcome<()>,
    ) -> Outcome<()> {
        self.ask_with_effort(token, prompt, crate::agent::Effort::Low, update)
    }
    pub fn ask_with_effort(
        &self,
        token: &str,
        prompt: &str,
        effort: crate::agent::Effort,
        update: impl FnMut(&str) -> Outcome<()>,
    ) -> Outcome<()> {
        self.session(token)?;
        let level = if effort == crate::agent::Effort::Low {
            "default"
        } else {
            effort.name()
        };
        let turn = json!({"prompt":prompt,"mode":"coding","level":level,"temporary":true,
        "newConversation":true,"history":[],"attachments":[]});
        reply(
            self.request("chat", Some(token), Some(turn), false)?,
            update,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{BufRead, BufReader, Write},
        net::TcpListener,
        thread,
    };
    fn mock(replies: Vec<(&'static str, u16, String)>) -> (Api, thread::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let endpoint = format!("http://{}/api/editor", listener.local_addr().unwrap());
        let h = thread::spawn(move || {
            for (step, status, reply) in replies {
                let (mut stream, _) = listener.accept().unwrap();
                let mut reader = BufReader::new(&stream);
                let mut first = String::new();
                reader.read_line(&mut first).unwrap();
                assert!(first.starts_with(&format!("{step} HTTP/1.1")));
                let mut size = 0;
                let mut auth = false;
                loop {
                    let mut s = String::new();
                    reader.read_line(&mut s).unwrap();
                    if s.trim().is_empty() {
                        break;
                    }
                    let s = s.to_lowercase();
                    if let Some(n) = s.strip_prefix("content-length:") {
                        size = n.trim().parse::<usize>().unwrap()
                    }
                    if s.starts_with("authorization: bearer ") {
                        auth = true
                    }
                    assert!(!s.starts_with("cookie:"));
                }
                assert_eq!(
                    auth,
                    ["chat", "session", "usage", "agent"]
                        .iter()
                        .any(|suffix| step.ends_with(suffix))
                );
                let mut bytes = vec![0; size];
                reader.read_exact(&mut bytes).unwrap();
                if step.ends_with("start") {
                    assert_eq!(
                        serde_json::from_slice::<Value>(&bytes).unwrap(),
                        json!({"client":"cli"})
                    )
                }
                if step.ends_with("chat") {
                    let body: Value = serde_json::from_slice(&bytes).unwrap();
                    assert_eq!(
                        body,
                        json!({"prompt":"sample","mode":"coding","level":"default","history":[],"attachments":[],"newConversation":true,"temporary":true})
                    );
                }
                if step.ends_with("agent") {
                    let body: Value = serde_json::from_slice(&bytes).unwrap();
                    assert_eq!(body["effort"], "high");
                    assert_eq!(body["readonly"], false);
                    assert!(body.get("token").is_none());
                }
                let mime = if step.ends_with("chat") || step.ends_with("agent") {
                    "text/event-stream"
                } else {
                    "application/json"
                };
                write!(stream,"HTTP/1.1 {status} Test\r\nConnection: close\r\nContent-Type: {mime}\r\nContent-Length: {}\r\n\r\n{reply}",reply.len()).unwrap();
            }
        });
        (
            Api {
                http: Client::builder()
                    .no_proxy()
                    .redirect(Policy::none())
                    .build()
                    .unwrap(),
                endpoint,
            },
            h,
        )
    }
    #[test]
    fn authenticated_pair_send_and_revoke() {
        let (api,h)=mock(vec![
    ("POST /api/editor/start",200,json!({"client":"cli","seconds":300,"code":"TEST2345","device":"x".repeat(43)}).to_string()),
    ("POST /api/editor/claim",200,json!({"state":"pending"}).to_string()),
    ("POST /api/editor/claim",200,json!({"state":"connected","token":"a".repeat(43)}).to_string()),
    ("GET /api/editor/session",200,json!({"id":"11111111-1111-1111-1111-111111111111","expires":"2099-01-01T00:00:00Z","connected":true,"client":"cli"}).to_string()),
    ("POST /api/editor/chat",200,"data: {\"type\":\"delta\",\"text\":\"Hi\"}\n\ndata: {\"type\":\"done\"}\n\n".into()),
    ("DELETE /api/editor/session",200,json!({"ok":true}).to_string()),
    ("GET /api/editor/session",401,"{}".into())
   ]);
        let t = api.login(|s| assert_eq!(s, "TEST-2345"), || {}).unwrap();
        let mut output = String::new();
        api.ask(&t, "sample", |s| {
            output.push_str(s);
            Ok(())
        })
        .unwrap();
        assert_eq!(output, "Hi");
        api.logout(&t).unwrap();
        assert_eq!(api.ask(&t, "sample", |_| Ok(())), Err(LOGIN));
        h.join().unwrap();
    }
    #[test]
    fn closing_native_pairing_does_not_claim_the_device() {
        let (api, h) = mock(vec![(
            "POST /api/editor/start",
            200,
            json!({"client":"cli","seconds":300,"code":"TEST2345","device":"x".repeat(43)})
                .to_string(),
        )]);
        assert_eq!(
            api.login_while(|code| assert_eq!(code, "TEST-2345"), || false),
            Err(crate::agent::STOPPED)
        );
        h.join().unwrap();
    }

    #[test]
    fn shared_device_stream_delivers_only_complete_edits_and_separate_usage() {
        let input = json!({"path":"sample.txt","content":"sample"}).to_string();
        let call = json!({"type":"calls","calls":[{"id":"one","name":"write_file","input":input}]});
        let delta = json!({"type":"delta","text":"Working"});
        let done = json!({"type":"done"});
        let values = json!({"tokens":23,"estimatedTokens":7,"requests":3,"unreported":1,"failed":0,"stopped":0});
        let usage = json!({"today":values,"month":values,"breakdown":[],"limits":{"hour":{"used":3,"limit":300,"resetAt":null},"day":{"used":8,"limit":1200,"resetAt":null}}});
        let (api, h) = mock(vec![
            (
                "POST /api/editor/agent",
                200,
                format!("data: {delta}\n\ndata: {call}\n\ndata: {done}\n\n"),
            ),
            ("GET /api/editor/usage", 200, usage.to_string()),
            ("POST /api/editor/agent", 200, format!("data: {call}\n\n")),
        ]);
        let token = "b".repeat(43);
        let body = json!({"effort":"high","readonly":false,"project":"fixture","messages":[{"role":"user","content":"test"}]});
        let mut received = String::new();
        let reply = api
            .step(&token, body.clone(), |text| {
                received.push_str(text);
                Ok(())
            })
            .unwrap();
        assert_eq!(received, "Working");
        assert_eq!(reply.calls.len(), 1);
        assert_eq!(reply.calls[0].input, input);
        let report = api.usage(&token).unwrap();
        assert!(report.contains("3/300") && report.contains("8/1200"));
        assert_eq!(api.step(&token, body, |_| Ok(())), Err(crate::NETWORK));
        h.join().unwrap();
    }
    #[test]
    fn cannot_use_editor_grant_for_cli() {
        let (api,h)=mock(vec![("GET /api/editor/session",200,json!({"id":"11111111-1111-1111-1111-111111111111","expires":"2099-01-01T00:00:00Z","connected":true,"client":"vscode"}).to_string())]);
        assert_eq!(api.ask(&"b".repeat(43), "sample", |_| Ok(())), Err(LOGIN));
        h.join().unwrap()
    }
}
