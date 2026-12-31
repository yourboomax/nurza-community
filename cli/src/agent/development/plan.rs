//! Build a reviewable command list from project markers. Do not execute npm
//! lifecycle hooks, install dependencies, edit .env or run migrations.
use super::request::{Request, Target};
use crate::{agent::guard::resolve, t};
use serde_json::Value;
use std::{
    fs::File,
    io::Read,
    net::{TcpListener, UdpSocket},
    path::Path,
};

#[derive(Debug, Clone, Copy, Eq, PartialEq)]
pub(super) enum Kind {
    Laravel,
    Php,
    Vite,
    VitePreview,
    Next,
    NextStart,
    React,
    Astro,
    AstroPreview,
    Angular,
    Django,
}

use Kind::*;

impl Kind {
    pub(super) fn label(self) -> &'static str {
        match self {
            Laravel => "Laravel",
            Php => "PHP",
            Vite => "Vite",
            VitePreview => "Vite preview",
            Next => "Next.js",
            NextStart => "Next.js start",
            React => "React",
            Astro => "Astro",
            AstroPreview => "Astro preview",
            Angular => "Angular",
            Django => "Django",
        }
    }

    fn preferred(self) -> u16 {
        match self {
            Laravel | Php | Django => 8000,
            Vite => 5173,
            VitePreview => 4173,
            Next | NextStart | React => 3000,
            Angular => 4200,
            Astro | AstroPreview => 4321,
        }
    }

    fn entry(self) -> &'static str {
        match self {
            Laravel => "artisan",
            Php => "public/index.php",
            Django => "manage.py",
            Next | NextStart => "node_modules/next/dist/bin/next",
            React => "node_modules/react-scripts/scripts/start.js",
            Angular => "node_modules/@angular/cli/bin/ng.js",
            Astro | AstroPreview => "node_modules/astro/bin/astro.mjs",
            Vite | VitePreview => "node_modules/vite/bin/vite.js",
        }
    }
}

pub(super) struct Service {
    pub kind: Kind,
    pub label: &'static str,
    pub program: &'static str,
    pub args: Vec<String>,
    pub port: u16,
    // Hold the port until the user has approved, including when choosing
    // two ports for a single project.
    pub reservation: TcpListener,
    pub claim: UdpSocket,
}

impl Service {
    pub fn describe(&self) -> String {
        let env = if self.kind == React {
            format!("HOST=127.0.0.1 PORT={} BROWSER=none ", self.port)
        } else {
            String::new()
        };
        format!("{env}{} {}", self.program, self.args.join(" "))
    }

    fn new(root: &Path, kind: Kind, requested: Option<u16>, pkg: &Value) -> Result<Self, String> {
        let entry = kind.entry();
        if !file(root, entry)? {
            return Err(match kind {
                Laravel | Php | Django => unsupported(),
                _ => {
                    let name = kind.label();
                    let install = if root.join("pnpm-lock.yaml").is_file() {
                        "pnpm install"
                    } else if root.join("yarn.lock").is_file() {
                        "yarn install"
                    } else if root.join("bun.lock").is_file() || root.join("bun.lockb").is_file() {
                        "bun install"
                    } else {
                        "npm install"
                    };
                    t!(
                        format!(
                            "{name} belum terpasang. Periksa dependensi proyek, lalu jalankan {install} dan /preview."
                        ),
                        format!(
                            "{name} is missing. Review the project dependencies, then run {install} and /preview."
                        )
                    )
                }
            });
        }
        let unavailable = |_| {
            t!(
                "Port lokal tidak tersedia.",
                "A local port is not available."
            )
        };
        let (reservation, claim) =
            super::super::preview::reserve(requested.unwrap_or_else(|| kind.preferred()))
                .map_err(unavailable)?;
        let port = reservation.local_addr().map_err(unavailable)?.port();
        let p = port.to_string();
        let host = "127.0.0.1";
        let addr = format!("{host}:{port}");
        let mut program = "node";
        let args = match kind {
            Laravel => {
                program = "php";
                vec![
                    "artisan",
                    "serve",
                    "--host",
                    host,
                    "--port",
                    &p,
                    "--no-reload",
                    "--tries=1",
                ]
            }
            Php => {
                program = "php";
                vec!["-S", &addr, "-t", "public"]
            }
            Django => {
                program = if cfg!(windows) { "python" } else { "python3" };
                for interpreter in if cfg!(windows) {
                    [".venv/Scripts/python.exe", "venv/Scripts/python.exe"]
                } else {
                    [".venv/bin/python", "venv/bin/python"]
                } {
                    if root.join(interpreter).is_file() {
                        program = interpreter;
                        break;
                    }
                }
                vec![entry, "runserver", &addr, "--noreload"]
            }
            Next => vec![entry, "dev", "--hostname", host, "--port", &p],
            NextStart => vec![entry, "start", "--hostname", host, "--port", &p],
            Vite => vec![entry, "--host", host, "--port", &p, "--strictPort"],
            VitePreview => vec![
                entry,
                "preview",
                "--host",
                host,
                "--port",
                &p,
                "--strictPort",
            ],
            React => vec![entry],
            Astro => vec![entry, "dev", "--host", host, "--port", &p],
            AstroPreview => vec![entry, "preview", "--host", host, "--port", &p],
            Angular => vec![entry, "serve", "--host", host, "--port", &p],
        };
        let label = match kind {
            Vite if has(pkg, "react") => "React · Vite",
            Vite if has(pkg, "vue") => "Vue · Vite",
            Vite if has(pkg, "svelte") => "Svelte · Vite",
            _ => kind.label(),
        };
        Ok(Self {
            kind,
            label,
            program,
            args: args.into_iter().map(String::from).collect(),
            port,
            reservation,
            claim,
        })
    }
}

fn file(root: &Path, name: &str) -> Result<bool, String> {
    if root.join(name).symlink_metadata().is_err() {
        return Ok(false);
    }
    Ok(resolve(root, name)?.0.is_file())
}

fn package(root: &Path) -> Result<Value, String> {
    if !file(root, "package.json")? {
        return Ok(Value::Null);
    }
    const MAX: u64 = 1024 * 1024;
    let invalid = t!(
        "Periksa package.json (maksimal 1 MiB).",
        "Check package.json (up to 1 MiB)."
    );
    let mut bytes = Vec::new();
    File::open(resolve(root, "package.json")?.0)
        .and_then(|f| f.take(MAX + 1).read_to_end(&mut bytes))
        .map_err(|_| invalid)?;
    if bytes.len() as u64 > MAX {
        return Err(invalid.into());
    }
    serde_json::from_slice(&bytes).map_err(|_| invalid.into())
}

fn has(pkg: &Value, name: &str) -> bool {
    ["dependencies", "devDependencies"]
        .iter()
        .any(|key| pkg[key][name].is_string())
}

fn built_entry(pkg: &Value, script: &str) -> Option<Kind> {
    let mut words = pkg["scripts"][script].as_str()?.split_ascii_whitespace();
    match (words.next()?, words.next()?) {
        ("vite", "preview") => Some(VitePreview),
        ("astro", "preview") => Some(AstroPreview),
        ("next", "start") => Some(NextStart),
        _ => None,
    }
}

fn frontend(pkg: &Value) -> Option<Kind> {
    // A framework often brings Vite along as a dependency. Respect the
    // project's dev entry first, but never pass the script text to a shell.
    for key in ["dev", "start", "serve"] {
        if let Some(script) = pkg["scripts"][key].as_str() {
            match script.split_ascii_whitespace().next() {
                Some("vite") => return Some(Vite),
                Some("next") => return Some(Next),
                Some("react-scripts") => return Some(React),
                Some("astro") => return Some(Astro),
                Some("ng") => return Some(Angular),
                _ => {}
            }
        }
    }
    [
        ("next", Next),
        ("astro", Astro),
        ("@angular/cli", Angular),
        ("react-scripts", React),
        ("vite", Vite),
    ]
    .into_iter()
    .find_map(|(name, kind)| has(pkg, name).then_some(kind))
}

fn unsupported() -> String {
    t!(
        "Buka folder aplikasi yang berisi artisan, package.json, manage.py, public/index.php atau index.html. Gunakan /folder untuk berpindah.",
        "Open the app folder containing artisan, package.json, manage.py, public/index.php or index.html. Use /folder to switch."
    ).into()
}

pub(super) fn prepare(root: &Path, request: Request) -> Result<Vec<Service>, String> {
    let pkg = package(root)?;
    let front = frontend(&pkg);
    let primary = match request.target {
        Target::Auto if file(root, "artisan")? => Laravel,
        Target::Auto if file(root, "manage.py")? => Django,
        Target::Auto if front.is_none() && file(root, "public/index.php")? => Php,
        Target::Auto if front.is_none() && file(root, "index.html")? => return Ok(vec![]),
        Target::Package | Target::PackageStart | Target::Only(Vite)
            if file(root, "artisan")? && has(&pkg, "laravel-vite-plugin") =>
        {
            Laravel
        }
        Target::Only(Php) if file(root, "artisan")? => Laravel,
        Target::PackagePreview => built_entry(&pkg, "preview").ok_or_else(|| {
            t!(
                "Skrip preview ini belum didukung. Gunakan /preview untuk server pengembangan.",
                "This preview script is not supported. Use /preview for the development server."
            )
            .to_owned()
        })?,
        Target::PackageStart => built_entry(&pkg, "start")
            .or(front)
            .ok_or_else(unsupported)?,
        Target::Package | Target::Auto => front.ok_or_else(unsupported)?,
        Target::Only(kind) => kind,
    };
    let mut kinds = vec![primary];
    if matches!(primary, Laravel | Php)
        && root
            .join("public")
            .symlink_metadata()
            .is_ok_and(|meta| meta.is_symlink())
    {
        return Err(t!(
            "Gunakan folder public asli untuk pratinjau PHP.",
            "PHP preview needs a real public directory, not a link."
        )
        .into());
    }
    if primary == Laravel {
        if !file(root, "artisan")? || !file(root, "public/index.php")? {
            return Err(unsupported());
        }
        if !file(root, "vendor/autoload.php")? {
            return Err(t!(
                "Dependensi Laravel belum tersedia. Periksa composer.json, lalu jalankan composer install dan /preview.",
                "Laravel dependencies are missing. Review composer.json, then run composer install and /preview."
            ).into());
        }
        if has(&pkg, "laravel-vite-plugin") {
            if root.join("public/hot").symlink_metadata().is_ok() {
                return Err(t!(
                    "public/hot sudah ada. Periksa server Vite yang sedang berjalan sebelum memulai pratinjau.",
                    "public/hot already exists. Check for a running Vite server before starting a preview."
                ).into());
            }
            if file(root, Vite.entry())? || !file(root, "public/build/manifest.json")? {
                kinds.push(Vite);
            }
        }
    }
    kinds
        .into_iter()
        .map(|kind| {
            Service::new(
                root,
                kind,
                if kind == primary { request.port } else { None },
                &pkg,
            )
        })
        .collect()
}
