use std::{path::Path, time::Duration};
use tauri::Url;

pub const UPDATES: &str = "https://nurza.ai.id/pembaruan";
pub const CHAT: &str = "https://nurza.ai.id/chat";
pub const PRIVACY: &str = "https://nurza.ai.id/privasi.html";

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Site {
    Official,
    // The release binary accepts no host override from arguments, files or the environment.
    #[cfg(debug_assertions)]
    Demo,
    #[cfg(debug_assertions)]
    Offline,
}

impl Site {
    pub fn current() -> Self {
        #[cfg(debug_assertions)]
        for arg in std::env::args_os().skip(1) {
            if arg == "--demo" || arg == "--smoke" {
                return Self::Demo;
            }
            if arg == "--smoke-offline" {
                return Self::Offline;
            }
        }
        Self::Official
    }

    pub fn chat(self) -> Url {
        let address = match self {
            Self::Official => CHAT,
            #[cfg(debug_assertions)]
            Self::Demo => "http://127.0.0.1:4185/chat",
            #[cfg(debug_assertions)]
            Self::Offline => "http://127.0.0.1:1/chat",
        };
        Url::parse(address).expect("alamat bawaan NURZA")
    }

    fn same_origin(self, url: &Url) -> bool {
        clean(url) && url.origin() == self.chat().origin() && url.has_host()
    }

    pub fn in_app(self, url: &Url) -> bool {
        if !self.same_origin(url) || url.query().is_some() {
            return false;
        }
        match url.path() {
            "/" | "/chat" | "/chat/" | "/masuk" | "/daftar" | "/konfirmasi" | "/privasi.html"
            | "/offline.html" | "/pembaruan" | "/docs" | "/fitur" | "/settings" => true,
            path if path.starts_with("/settings/") || path.starts_with("/docs/") => {
                let slug = path.split('/').nth(2).unwrap_or_default();
                path.matches('/').count() == 2
                    && !slug.is_empty()
                    && slug.len() <= 48
                    && slug.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
            }
            path => path.strip_prefix("/chat/").is_some_and(is_id),
        }
    }

    pub fn download(self, url: &Url) -> bool {
        if url.query().is_some() || url.fragment().is_some() {
            return false;
        }
        // Only an object created in NURZA or the in-app short film.
        if url.scheme() == "blob" {
            return Url::parse(url.path()).is_ok_and(|inner| {
                self.same_origin(&inner) && inner.path().strip_prefix('/').is_some_and(is_id)
            });
        }
        self.same_origin(url) && url.path().starts_with("/assets/") && url.path().ends_with(".mp4")
    }

    pub async fn reachable(self) -> bool {
        #[cfg(debug_assertions)]
        if self == Self::Offline {
            return false;
        }
        let mut health = self.chat();
        health.set_path("/api/health");
        let Ok(client) = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(8))
            .build()
        else {
            return false;
        };
        client.get(health).send().await.is_ok_and(|response| {
            response.status() == reqwest::StatusCode::OK
                && response
                    .headers()
                    .get("content-type")
                    .and_then(|h| h.to_str().ok())
                    .and_then(|h| h.split(';').next())
                    .is_some_and(|mime| mime.trim().eq_ignore_ascii_case("application/json"))
        })
    }
}

fn clean(url: &Url) -> bool {
    url.username().is_empty() && url.password().is_none()
}

fn is_id(value: &str) -> bool {
    value.len() == 36
        && value.bytes().enumerate().all(|(i, b)| match i {
            8 | 13 | 18 | 23 => b == b'-',
            _ => b.is_ascii_hexdigit(),
        })
}

fn local(url: &Url) -> bool {
    let native = if cfg!(target_os = "windows") {
        url.scheme() == "http" && url.host_str() == Some("tauri.localhost")
    } else {
        url.scheme() == "tauri" && url.host_str() == Some("localhost")
    };
    native
        && clean(url)
        && url.port().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
}
pub fn shell(url: &Url) -> bool {
    local(url) && matches!(url.path(), "/" | "/index.html" | "/offline.html")
}
pub fn workspace(url: &Url) -> bool {
    local(url) && url.path() == "/workspace.html"
}

pub fn external(url: &Url) -> bool {
    if !clean(url) || url.scheme() != "https" || url.port().is_some() || url.as_str().len() > 4096 {
        return false;
    }
    let Some(host) = url.domain() else {
        return false;
    };
    if host == "nurza.ai.id" {
        return matches!(
            url.as_str(),
            CHAT | PRIVACY
                | UPDATES
                | "https://nurza.ai.id/"
                | "https://nurza.ai.id/docs"
                | "https://nurza.ai.id/docs/terminal"
                | "https://nurza.ai.id/pasang"
        );
    }
    host.contains('.')
        && !host.ends_with('.')
        && !["localhost", "local", "internal", "lan"]
            .iter()
            .any(|suffix| host.ends_with(&format!(".{suffix}")))
}

// The page may suggest a name, never a directory. A native dialog always
// asks the user to choose the path. Never start the downloaded file.
pub fn suggested_name(path: &Path) -> String {
    let fallback = "NURZA.txt";
    let Some(name) = path.file_name().and_then(|s| s.to_str()) else {
        return fallback.to_owned();
    };
    if name.starts_with('.')
        || name.len() > 240
        || name.trim() != name
        || name.chars().any(|c| {
            c.is_control()
                || "\\/:*?\"<>|".contains(c)
                || matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
    {
        return fallback.to_owned();
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "txt" | "md" | "pdf" | "docx" | "json" | "csv" | "png" | "webp" | "jpeg" | "jpg"
        | "mp4" => name.to_owned(),
        _ => format!("{name}.txt"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn url(value: &str) -> Url {
        Url::parse(value).unwrap()
    }

    #[test]
    fn only_official_app_routes() {
        for path in [
            "/",
            "/masuk",
            "/daftar",
            "/chat",
            "/privasi.html",
            "/settings/usage",
            "/settings/archived-chats",
            "/docs/terminal",
            "/pembaruan",
            "/chat/67d73c5a-14c3-4f65-b49f-4c9ad0638829",
        ] {
            assert!(Site::Official.in_app(&url(&format!("https://nurza.ai.id{path}"))));
        }
        for value in [
            "https://nurza.ai.id.evil.example/chat",
            "https://example.org@nurza.ai.id/chat",
            "https://nurza.ai.id:7888/chat",
            "https://nurza.ai.id/api/session",
            "https://nurza.ai.id/settings/usage?draft=sample",
            "https://nurza.ai.id/docs/next/other",
            "https://nurza.ai.id/settings/%2f",
            "https://nurza.ai.id/docs/abc123",
            "https://nurza.ai.id/random",
            "http://nurza.ai.id/chat",
            "file:///chat",
            "http://127.0.0.1:4185/chat",
            "https://nurza.ai.id/chat/not-an-id",
            "https://nurza.ai.id/chat?next=remote",
            "blob:https://nurza.ai.id/chat",
            "data:text/html,test",
        ] {
            assert!(!Site::Official.in_app(&url(value)), "{value}");
        }
    }

    #[test]
    fn shell_is_static() {
        let base = if cfg!(target_os = "windows") {
            "http://tauri.localhost"
        } else {
            "tauri://localhost"
        };
        for path in ["/", "/index.html", "/offline.html"] {
            assert!(shell(&url(&format!("{base}{path}"))));
        }
        for path in ["/other", "/?redirect=1", "/#secret", "/chat"] {
            assert!(!shell(&url(&format!("{base}{path}"))));
        }
        assert!(!shell(&url("https://localhost/")));
        assert!(workspace(&url(&format!("{base}/workspace.html"))));
        assert!(!shell(&url(&format!("{base}/workspace.html"))));
        for route in [
            "/",
            "/index.html",
            "/offline.html",
            "/workspace.html?task=edit",
            "/workspace.html#file",
            "/chat",
        ] {
            assert!(!workspace(&url(&format!("{base}{route}"))));
        }
        for uri in [
            "https://nurza.ai.id/workspace.html",
            "https://localhost/workspace.html",
            "tauri://other/workspace.html",
            "http://127.0.0.1:4185/workspace.html",
        ] {
            assert!(!workspace(&url(uri)));
        }
    }

    #[test]
    fn system_browser_has_no_app_session_in_the_link() {
        assert!(external(&url(CHAT)));
        assert!(external(&url(PRIVACY)));
        assert!(external(&url(UPDATES)));
        assert!(external(&url("https://nurza.ai.id/docs/terminal")));
        assert!(external(&url("https://nurza.ai.id/pasang")));
        assert!(external(&url(
            "https://docs.example.org/info?version=2#api"
        )));
        for value in [
            "https://nurza.ai.id/konfirmasi#secret",
            "https://nurza.ai.id/chat#x",
            "https://nurza.ai.id/api/account",
            "https://nurza.ai.id/pembaruan?draft=sample",
            "https://nurza.ai.id/docs#secret",
            "https://nurza.ai.id/settings/usage",
            "https://127.0.0.1/data",
            "file:///tmp/foo",
            "https://account@site.example.org/",
            "https://site.local/",
            "vscode://settings",
            "http://example.org/",
            "https://portal.example.org:9999/",
            "https://localhost/",
        ] {
            assert!(!external(&url(value)), "{value}");
        }
    }

    #[test]
    fn exports_come_only_from_the_app() {
        let id = "35055094-e305-4f74-8d7c-3b513705e9e9";
        assert!(Site::Official.download(&url(&format!("blob:https://nurza.ai.id/{id}"))));
        assert!(Site::Official.download(&url("https://nurza.ai.id/assets/vision.mp4")));
        assert!(!Site::Official.download(&url(&format!("blob:https://other.example.org/{id}"))));
        assert!(!Site::Official.download(&url("https://nurza.ai.id/api/chat")));
        assert!(!Site::Official.download(&url("blob:https://nurza.ai.id/file")));
    }

    #[test]
    fn names_are_suggestions_only() {
        assert_eq!(
            suggested_name(Path::new("/tmp/Contoh catatan.md")),
            "Contoh catatan.md"
        );
        assert_eq!(suggested_name(Path::new("/tmp/code.ps1")), "code.ps1.txt");
        assert_eq!(suggested_name(Path::new("a\u{202e}cmd.pdf")), "NURZA.txt");
        assert_eq!(suggested_name(Path::new(".env")), "NURZA.txt");
    }
}
