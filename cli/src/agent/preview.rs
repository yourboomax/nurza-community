//! A bounded static preview for an interactive project. No Python, shell,
//! project code or directory listing is involved. HTTP can only look up
//! names in the snapshot that the project file policy has already admitted.
use super::{guard::resolve, project::Project};
use crate::t;
use percent_encoding::percent_decode_str;
use std::{
    collections::HashMap,
    fs::File,
    io::{self, Read, Write},
    net::{Ipv4Addr, TcpListener, TcpStream, UdpSocket},
    path::Path,
    sync::{Arc, RwLock, mpsc},
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};

const MAX_BYTES: u64 = 64 * 1024 * 1024;
type Files = HashMap<String, (&'static str, Vec<u8>)>;
type Site = Arc<RwLock<Arc<Files>>>;

// A framework needs the TCP socket released before it can bind. Hold the
// matching loopback UDP port as a cross-process claim during that gap, so a
// second NURZA session cannot mistake the first server for its own. No data
// is sent or read on the claim. Static previews already own their TCP socket.
pub(super) fn reserve(preferred: u16) -> io::Result<(TcpListener, UdpSocket)> {
    let bind = |port| {
        let claim = UdpSocket::bind((Ipv4Addr::LOCALHOST, port))?;
        let listener = TcpListener::bind(claim.local_addr()?)?;
        Ok((listener, claim))
    };
    let mut result = bind(preferred);
    for _ in 0..12 {
        if result.is_ok() {
            break;
        }
        result = bind(0);
    }
    result
}

#[test]
fn concurrent_preview_skips_the_port_being_handed_to_a_framework() {
    let (listener, _claim) = reserve(0).unwrap();
    let address = listener.local_addr().unwrap();
    drop(listener);
    let (other, _) = reserve(address.port()).unwrap();
    assert_ne!(other.local_addr().unwrap(), address);
    let _framework = TcpListener::bind(address).unwrap();
}

pub(super) struct Preview {
    pub(super) url: String,
    site: Site,
    close: mpsc::Sender<()>,
    worker: Option<JoinHandle<()>>,
}

impl Drop for Preview {
    fn drop(&mut self) {
        // Invalidate idle browser connections as well as closing the listener.
        if let Ok(mut data) = self.site.write() {
            *data = Arc::new(Files::new());
        }
        let _ = self.close.send(());
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

// Recognise standalone static previews only. Never parse shell expressions
// into executable commands or use a model-provided host or filesystem path.
pub(super) fn python(command: &str) -> Option<Result<u16, String>> {
    let mut args = command.split_ascii_whitespace();
    if !matches!(args.next(), Some("python3" | "python" | "py"))
        || args.next() != Some("-m")
        || args.next() != Some("http.server")
    {
        return None;
    }
    let invalid = || {
        t!(
            "Gunakan /preview di folder index.html. Opsi server ini tidak didukung.",
            "Run /preview in the folder with index.html. These server options are unsupported."
        )
        .to_owned()
    };
    let mut port = None;
    while let Some(arg) = args.next() {
        match arg {
            "-b" | "--bind" if matches!(args.next(), Some("127.0.0.1" | "localhost" | "::1")) => (),
            "-d" | "--directory" if matches!(args.next(), Some("." | "./")) => (),
            "--bind=127.0.0.1" | "--bind=localhost" | "--directory=." => (),
            p if port.is_none() && p.bytes().all(|v| v.is_ascii_digit()) => {
                let Ok(n) = p.parse::<u16>() else {
                    return Some(Err(invalid()));
                };
                port = Some(n);
            }
            _ => return Some(Err(invalid())),
        }
    }
    Some(Ok(port.unwrap_or(8000)))
}

fn mime(path: &str) -> Option<&'static str> {
    if path.contains(['\\', ':'])
        || path.split('/').any(|part| {
            part.starts_with('.')
                || part.is_empty()
                || matches!(part, "node_modules" | "vendor" | "target")
        })
    {
        return None;
    }
    Some(
        match Path::new(path)
            .extension()?
            .to_str()?
            .to_ascii_lowercase()
            .as_str()
        {
            "html" | "htm" => "text/html; charset=utf-8",
            "css" => "text/css; charset=utf-8",
            "js" | "mjs" => "text/javascript; charset=utf-8",
            "png" => "image/png",
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            "avif" => "image/avif",
            "ico" => "image/x-icon",
            "svg" => "image/svg+xml",
            "gif" => "image/gif",
            "woff" => "font/woff",
            "woff2" => "font/woff2",
            "ttf" => "font/ttf",
            "otf" => "font/otf",
            "mp4" => "video/mp4",
            "webm" => "video/webm",
            _ => return None,
        },
    )
}

fn snapshot(project: &Project) -> Result<Files, String> {
    let mut files = Files::new();
    let mut left = MAX_BYTES;
    for name in project.files() {
        let Some(kind) = mime(&name) else { continue };
        let Ok((path, actual)) = resolve(&project.root, &name) else {
            continue;
        };
        if actual != name || !path.symlink_metadata().is_ok_and(|m| m.is_file()) {
            continue;
        }
        let mut bytes = Vec::new();
        File::open(path)
            .and_then(|f| f.take(left + 1).read_to_end(&mut bytes))
            .map_err(|_| {
                t!(
                    "Gagal membaca aset pratinjau.",
                    "Could not read a preview asset."
                )
            })?;
        left = left.checked_sub(bytes.len() as u64).ok_or(t!(
            "Aset pratinjau melebihi 64 MiB. Pilih folder situs yang lebih kecil.",
            "Preview assets exceed 64 MiB. Choose a smaller site directory."
        ))?;
        files.insert(name, (kind, bytes));
    }
    if !files.contains_key("index.html") {
        return Err(t!(
            "Pratinjau statis memerlukan index.html di folder proyek.",
            "Static preview needs an index.html in the project folder."
        )
        .into());
    }
    Ok(files)
}

impl Preview {
    pub(super) fn start(
        slot: &mut Option<Self>,
        project: &Project,
        port: u16,
    ) -> Result<String, String> {
        let files = Arc::new(snapshot(project)?);
        let error = || {
            t!(
                "Pratinjau lokal tidak dapat dimulai.",
                "Could not start the local preview."
            )
            .to_owned()
        };
        if let Some(running) = slot
            && running.worker.as_ref().is_some_and(|h| !h.is_finished())
        {
            *running.site.write().map_err(|_| error())? = files;
            return Ok(running.url.clone());
        }
        let (listener, _) = reserve(port).map_err(|_| error())?;
        listener.set_nonblocking(true).map_err(|_| error())?;
        let addr = listener.local_addr().map_err(|_| error())?.to_string();
        let url = format!("http://{addr}/");
        let (close, closed) = mpsc::channel();
        let site = Arc::new(RwLock::new(files));
        let current = site.clone();
        let worker = thread::Builder::new()
            .name("preview".into())
            .spawn(move || {
                let clients = Arc::new(());
                loop {
                    if closed.try_recv().is_ok() {
                        break;
                    }
                    match listener.accept() {
                        Ok((socket, _)) => {
                            if Arc::strong_count(&clients) > 8 {
                                continue;
                            }
                            let lease = clients.clone();
                            let addr = addr.clone();
                            let site = current.clone();
                            let _ = thread::Builder::new()
                                .name("preview-response".into())
                                .spawn(move || {
                                    let _lease = lease;
                                    let _ = serve(socket, &addr, &site);
                                });
                        }
                        Err(e) if e.kind() == io::ErrorKind::WouldBlock => {
                            if !matches!(
                                closed.recv_timeout(Duration::from_millis(20)),
                                Err(mpsc::RecvTimeoutError::Timeout)
                            ) {
                                break;
                            }
                        }
                        Err(_) => break,
                    }
                }
            })
            .map_err(|_| error())?;
        *slot = Some(Self {
            url: url.clone(),
            site,
            close,
            worker: Some(worker),
        });
        Ok(url)
    }
}

fn serve(mut socket: TcpStream, addr: &str, site: &Site) -> io::Result<()> {
    socket.set_nonblocking(false)?;
    socket.set_read_timeout(Some(Duration::from_secs(2)))?;
    socket.set_write_timeout(Some(Duration::from_secs(2)))?;
    let deadline = Instant::now() + Duration::from_secs(3);
    let mut buf = [0u8; 16 * 1024];
    let mut len = 0;
    loop {
        let n = socket.read(&mut buf[len..])?;
        if n == 0 || Instant::now() > deadline {
            return Ok(());
        }
        len += n;
        let mut headers = [httparse::EMPTY_HEADER; 64];
        let mut request = httparse::Request::new(&mut headers);
        match request.parse(&buf[..len]) {
            Ok(httparse::Status::Partial) => continue,
            Err(_) => return Ok(()),
            Ok(httparse::Status::Complete(_)) => (),
        }
        let mut hosts = request
            .headers
            .iter()
            .filter(|h| h.name.eq_ignore_ascii_case("host"));
        if !matches!(request.method, Some("GET" | "HEAD"))
            || hosts.next().map(|h| h.value) != Some(addr.as_bytes())
            || hosts.next().is_some()
        {
            return socket.write_all(
                b"HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
            );
        }
        let raw = request
            .path
            .unwrap_or_default()
            .split('?')
            .next()
            .unwrap_or_default();
        let path = percent_decode_str(raw).decode_utf8_lossy();
        let key = if path.ends_with('/') {
            format!("{path}index.html")
        } else {
            path.into_owned()
        };
        let files = site
            .read()
            .map_err(|_| io::Error::other("preview"))?
            .clone();
        let Some((kind, bytes)) = key.strip_prefix('/').and_then(|name| files.get(name)) else {
            return socket.write_all(
                b"HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
            );
        };
        write!(
            socket,
            "HTTP/1.1 200 OK\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n",
            bytes.len()
        )?;
        if request.method == Some("GET") {
            socket.write_all(bytes)?
        }
        return Ok(());
    }
}
