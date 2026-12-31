//! MCP stdio bersifat opsional. Hanya konfigurasi pengguna, bukan konfigurasi proyek.
use super::{
    Choice, Screen,
    guard::{plain, redact, shorten},
};
use crate::t;
use serde_json::{Value, json};
use std::{
    collections::BTreeMap,
    fs,
    io::{BufRead, BufReader, Read, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver, RecvTimeoutError},
    },
    thread,
    time::{Duration, Instant},
};

type Result<T> = std::result::Result<T, String>;
const MAX: u64 = 512 * 1024;
const VERSION: &str = "2025-06-18";

#[derive(Debug)]
struct Server {
    program: PathBuf,
    args: Vec<String>,
}
#[derive(Default)]
pub struct Catalog {
    servers: BTreeMap<String, Server>,
    invalid: bool,
}
fn valid(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 80
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_-.:".contains(&b))
}
impl Catalog {
    pub fn load(root: &Path) -> Self {
        let Some(home) = std::env::home_dir() else {
            return Self::default();
        };
        let path = home.join(".nurza/mcp.json");
        if !path.exists() {
            return Self::default();
        }
        Self::read(&path, root).unwrap_or_else(|| Self {
            invalid: true,
            ..Self::default()
        })
    }
    fn read(path: &Path, root: &Path) -> Option<Self> {
        if path.is_symlink()
            || path.parent()?.is_symlink()
            || path.canonicalize().ok()?.starts_with(root)
            || path.metadata().ok()?.len() > 65536
        {
            return None;
        }
        let value: Value = serde_json::from_slice(&fs::read(path).ok()?).ok()?;
        let entries = value.get("mcpServers")?.as_object()?;
        if entries.len() > 12 {
            return None;
        }
        let mut servers = BTreeMap::new();
        for (name, entry) in entries {
            if !valid(name)
                || entry
                    .as_object()?
                    .keys()
                    .any(|k| !matches!(k.as_str(), "command" | "args"))
            {
                return None;
            }
            let program = Path::new(entry.get("command")?.as_str()?);
            if !program.is_absolute() || !program.is_file() {
                return None;
            }
            let program = program.canonicalize().ok()?;
            if program.starts_with(root) || program.to_string_lossy().chars().any(crate::forbidden)
            {
                return None;
            }
            let args: Vec<String> = match entry.get("args") {
                None => vec![],
                Some(v) => serde_json::from_value(v.clone()).ok()?,
            };
            if args.iter().any(|s| {
                s.chars().any(|c| c.is_control() || crate::forbidden(c))
                    || redact(s) != *s
                    || Path::new(s)
                        .canonicalize()
                        .is_ok_and(|p| p.starts_with(root))
            }) {
                return None;
            }
            servers.insert(name.clone(), Server { program, args });
        }
        Some(Self {
            servers,
            invalid: false,
        })
    }
    pub fn names(&self) -> Vec<&str> {
        self.servers.keys().map(String::as_str).collect()
    }
    pub fn status(&self) -> String {
        if self.invalid {
            return t!(
                "Konfigurasi MCP tidak valid. Periksa ~/.nurza/mcp.json.",
                "Invalid MCP configuration. Check ~/.nurza/mcp.json."
            )
            .into();
        }
        if self.servers.is_empty() {
            return t!(
                "Belum ada server MCP. Konfigurasi: ~/.nurza/mcp.json",
                "No MCP servers configured. See ~/.nurza/mcp.json"
            )
            .into();
        }
        format!(
            "MCP · {}: {}",
            t!("tersedia dengan izin", "available with approval"),
            self.names().join(", ")
        )
    }
    pub fn invoke(
        &self,
        input: &Value,
        screen: &mut dyn Screen,
        stop: &AtomicBool,
    ) -> Result<String> {
        let invalid = t!("Permintaan MCP tidak valid.", "Invalid MCP request.");
        let name = input["server"].as_str().ok_or(invalid)?;
        let server = self.servers.get(name).ok_or(invalid)?;
        let tool = input.get("tool").and_then(Value::as_str).unwrap_or("");
        let args = input.get("arguments").cloned().unwrap_or_else(|| json!({}));
        let encoded = args.to_string();
        if (!tool.is_empty() && !valid(tool))
            || !args.is_object()
            || encoded.len() > 8000
            || redact(&encoded) != encoded
        {
            return Err(invalid.into());
        }
        let display = json!({"server":name,"command":server.program,"args":server.args,"tool":tool,"arguments":args});
        screen.command(
            &format!("MCP {}", plain(&display.to_string())),
            t!(
                "Program lokal dengan akses pengguna. Hasil teks akan dikirim ke model.",
                "Local program with user access. Text results will be sent to the model."
            ),
            true,
        );
        if screen.ask(
            t!(
                "Izinkan satu panggilan MCP ini?",
                "Allow this MCP call once?"
            ),
            None,
        ) != Choice::Yes
            || stop.load(Ordering::SeqCst)
        {
            return Err(t!("MCP ditolak.", "MCP denied.").into());
        }
        let mut client = Client::start(server)?;
        let hello=client.call(1,"initialize",json!({"protocolVersion":VERSION,"capabilities":{},"clientInfo":{"name":"nurza","version":env!("CARGO_PKG_VERSION")}}),stop)?;
        if !matches!(
            hello["protocolVersion"].as_str(),
            Some("2024-11-05" | "2025-03-26" | "2025-06-18" | "2025-11-25")
        ) || !hello["capabilities"]["tools"].is_object()
        {
            return Err(invalid.into());
        }
        client.send(json!({"jsonrpc":"2.0","method":"notifications/initialized"}))?;
        let list = client.call(2, "tools/list", json!({}), stop)?;
        let tools = list["tools"].as_array().ok_or(invalid)?;
        if tool.is_empty() {
            return Ok(shorten(&plain(&list["tools"].to_string()), 16000));
        }
        if !tools.iter().any(|t| t["name"] == tool) {
            return Err(invalid.into());
        }
        let result = client.call(3, "tools/call", json!({"name":tool,"arguments":args}), stop)?;
        let values = result["content"].as_array().ok_or(invalid)?;
        let text = values
            .iter()
            .filter(|v| v["type"] == "text")
            .filter_map(|v| v["text"].as_str())
            .collect::<Vec<_>>()
            .join("\n");
        if result["isError"] == true || text.is_empty() {
            return Err(t!(
                "Alat MCP gagal atau tidak mengembalikan teks.",
                "MCP tool failed or returned no text."
            )
            .into());
        }
        Ok(shorten(&plain(&text), 16000))
    }
}
struct Client {
    child: Child,
    writer: ChildStdin,
    messages: Receiver<Value>,
    deadline: Instant,
    _dir: tempfile::TempDir,
}
impl Drop for Client {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Client {
    fn start(server: &Server) -> Result<Self> {
        let dir = tempfile::tempdir().map_err(|_| crate::FAILED)?;
        let mut command = Command::new(&server.program);
        command
            .args(&server.args)
            .env_clear()
            .current_dir(dir.path())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        for key in ["SystemRoot", "WINDIR", "LANG", "LC_ALL"] {
            if let Some(value) = std::env::var_os(key) {
                command.env(key, value);
            }
        }
        let mut child = command.spawn().map_err(|_| {
            t!(
                "Server MCP tidak dapat dimulai.",
                "Cannot start MCP server."
            )
        })?;
        let writer = child.stdin.take().ok_or(crate::FAILED)?;
        let stdout = child.stdout.take().ok_or(crate::FAILED)?;
        let (send, messages) = mpsc::sync_channel(8);
        thread::spawn(move || {
            let mut input = BufReader::new(stdout.take(MAX));
            let mut line = String::new();
            while let Ok(n) = input.read_line(&mut line) {
                if n == 0 || !line.ends_with('\n') {
                    break;
                }
                let Ok(value) = serde_json::from_str(&line) else {
                    break;
                };
                if send.send(value).is_err() {
                    break;
                }
                line.clear();
            }
        });
        Ok(Self {
            child,
            writer,
            messages,
            deadline: Instant::now() + Duration::from_secs(30),
            _dir: dir,
        })
    }
    fn send(&mut self, message: Value) -> Result<()> {
        writeln!(self.writer, "{message}").map_err(|_| crate::PROTOCOL.to_owned())
    }
    fn call(&mut self, id: u64, method: &str, params: Value, stop: &AtomicBool) -> Result<Value> {
        self.send(json!({"jsonrpc":"2.0","id":id,"method":method,"params":params}))?;
        while Instant::now() < self.deadline && !stop.load(Ordering::SeqCst) {
            match self.messages.recv_timeout(Duration::from_millis(100)) {
                Ok(v)
                    if v["jsonrpc"] == "2.0"
                        && v["id"] == id
                        && v.get("method").is_none()
                        && v["result"].is_object() =>
                {
                    return Ok(v["result"].clone());
                }
                Ok(v) if v["method"].is_string() && v.get("id").is_none() => continue,
                Err(RecvTimeoutError::Timeout) => continue,
                _ => return Err(crate::PROTOCOL.into()),
            }
        }
        Err(t!(
            "MCP dihentikan atau waktu habis.",
            "MCP stopped or timed out."
        )
        .into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agent::project::Pending;
    struct Consent(Choice);
    impl Screen for Consent {
        fn ask(&mut self, _: &str, always: Option<&str>) -> Choice {
            assert!(always.is_none());
            self.0
        }
        fn command(&mut self, _: &str, _: &str, elevated: bool) {
            assert!(elevated);
        }
        fn text(&mut self, _: &str) {}
        fn text_end(&mut self) {}
        fn note(&mut self, _: &str) {}
        fn change(&mut self, _: &Pending) {}
        fn result(&mut self, _: &str, _: Option<&[u8]>, _: Option<&[u8]>) {}
        fn output(&mut self, _: &str, _: &str, _: bool) {}
        fn plan(&mut self, _: &[(String, String)]) {}
    }
    #[test]
    fn project_configuration_and_unknown_programs_are_refused() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().canonicalize().unwrap();
        let file = root.join("mcp.json");
        fs::write(
            &file,
            json!({"mcpServers":{"demo":{"command":"./demo"}}}).to_string(),
        )
        .unwrap();
        assert!(Catalog::read(&file, &root).is_none());
        assert!(Catalog::read(&file, &root.join("project")).is_none());
        let catalog = Catalog::default();
        let stop = AtomicBool::new(false);
        assert!(
            catalog
                .invoke(
                    &json!({"server":"anything"}),
                    &mut Consent(Choice::Yes),
                    &stop
                )
                .is_err()
        );
    }
    #[cfg(unix)]
    #[test]
    fn only_an_approved_stdio_call_runs_and_results_are_filtered() {
        use std::os::unix::fs::PermissionsExt;
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().canonicalize().unwrap();
        let exe = root.join("demo");
        let marker = root.join("started");
        fs::write(&exe,r#"#!/bin/sh
set -eu
printf yes > "$1"
read -r line
printf '%s\n' '{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{}}}}'
read -r line
read -r line
printf '%s\n' '{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"demo"}]}}'
read -r line
printf '%s\n' '{"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"ok ghp_abcdefghijklmnopqrstuvwx"}]}}'
"#).unwrap();
        fs::set_permissions(&exe, fs::Permissions::from_mode(0o700)).unwrap();
        let path = root.join("mcp.json");
        fs::write(
            &path,
            json!({"mcpServers":{"sample":{"command":exe,"args":[marker]}}}).to_string(),
        )
        .unwrap();
        let catalog = Catalog::read(&path, &root.join("project")).unwrap();
        let stop = AtomicBool::new(false);
        let call = json!({"server":"sample","tool":"demo","arguments":{}});
        assert!(
            catalog
                .invoke(&call, &mut Consent(Choice::No), &stop)
                .is_err()
        );
        assert!(!marker.exists());
        let result = catalog
            .invoke(&call, &mut Consent(Choice::Yes), &stop)
            .unwrap();
        assert!(marker.is_file());
        assert_eq!(result, "ok [DISENSOR]");
    }
}
