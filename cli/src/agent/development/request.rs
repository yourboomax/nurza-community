//! Only recognize stand-alone development commands. Arguments from a model
//! never become shell code, paths or arbitrary options of the server we start.
use super::plan::Kind;
use crate::t;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Target {
    Auto,
    Package,
    PackageStart,
    PackagePreview,
    Only(Kind),
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(in crate::agent) struct Request {
    pub(super) target: Target,
    pub(super) port: Option<u16>,
}

impl Request {
    pub(super) const AUTO: Self = Self {
        target: Target::Auto,
        port: None,
    };
}

fn invalid() -> String {
    t!(
        "Gunakan /preview untuk menjalankan server di 127.0.0.1 tanpa opsi tambahan.",
        "Use /preview to start the server on 127.0.0.1 without extra options."
    )
    .into()
}

fn local(host: &str) -> bool {
    matches!(host, "127.0.0.1" | "localhost" | "::1")
}

fn port(number: &str) -> Result<u16, String> {
    number
        .parse::<u16>()
        .ok()
        .filter(|p| *p >= 1024 || *p == 0)
        .ok_or_else(invalid)
}

fn options(target: Target, args: &[&str]) -> Result<Request, String> {
    let mut args = args.iter().copied().peekable();
    let mut selected = None;
    while let Some(option) = args.next() {
        let (flag, value) = match option.split_once('=') {
            Some((flag, value)) => (flag, Some(value)),
            None => (option, None),
        };
        let mut next = || value.or_else(|| args.next()).ok_or_else(invalid);
        match flag {
            "--" | "--strictPort" | "--no-reload" | "--noreload" if value.is_none() => (),
            "--host" | "--hostname" | "-H" if local(next()?) => (),
            "--port" | "-p" if selected.is_none() => selected = Some(port(next()?)?),
            "-t" if target == Target::Only(Kind::Php)
                && matches!(next()?, "public" | "public/") => {}
            address
                if selected.is_none()
                    && matches!(target, Target::Only(Kind::Django | Kind::Php)) =>
            {
                let number = match address.rsplit_once(':') {
                    Some((host, number)) if local(host) => number,
                    _ => address,
                };
                selected = Some(port(number)?);
            }
            _ => return Err(invalid()),
        }
    }
    Ok(Request {
        target,
        port: selected,
    })
}

pub(in crate::agent) fn parse(command: &str) -> Option<Result<Request, String>> {
    use Kind::*;
    use Target::{Only, Package};
    let words: Vec<_> = command.split_ascii_whitespace().collect();
    let (target, args) = match words.as_slice() {
        ["php", "artisan", "serve", args @ ..]
        | ["composer", "run" | "run-script", "dev", args @ ..] => (Only(Laravel), args),
        ["php", "-S", args @ ..] => (Only(Php), args),
        [
            "python" | "python3" | "py",
            "manage.py",
            "runserver",
            args @ ..,
        ] => (Only(Django), args),
        [
            "npm" | "pnpm" | "yarn" | "bun",
            "run" | "run-script",
            script @ ("dev" | "start" | "serve" | "preview"),
            args @ ..,
        ]
        | [
            "pnpm" | "yarn" | "bun",
            script @ ("dev" | "start" | "serve" | "preview"),
            args @ ..,
        ]
        | ["npm", script @ "start", args @ ..] => (
            match *script {
                "start" => Target::PackageStart,
                "preview" => Target::PackagePreview,
                _ => Package,
            },
            args,
        ),
        _ => {
            let direct = match words.as_slice() {
                ["pnpm" | "npm", "exec", "--", rest @ ..] => rest,
                ["npx" | "bunx", rest @ ..] | ["pnpm" | "npm", "exec", rest @ ..] => rest,
                rest => rest,
            };
            match direct {
                [
                    "vite",
                    "build" | "optimize" | "--version" | "-v" | "--help",
                    ..,
                ] => return None,
                ["vite", "preview", rest @ ..] => (Only(VitePreview), rest),
                ["vite", "dev" | "serve", rest @ ..] | ["vite", rest @ ..] => (Only(Vite), rest),
                ["next", "dev", rest @ ..] => (Only(Next), rest),
                ["next", "start", rest @ ..] => (Only(NextStart), rest),
                ["astro", "dev", rest @ ..] => (Only(Astro), rest),
                ["astro", "preview", "stop" | "status" | "logs", ..] => return None,
                ["astro", "preview", rest @ ..] => (Only(AstroPreview), rest),
                ["react-scripts", "start", rest @ ..] => (Only(React), rest),
                ["ng", "serve", rest @ ..] => (Only(Angular), rest),
                _ => return None,
            }
        }
    };
    Some(options(target, args))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognize_servers_without_interpreting_shell_text() {
        for command in [
            "npm run dev -- --host 127.0.0.1 --port 4111",
            "pnpm dev --port=4111",
            "yarn start -p 4111",
            "bun run dev --port 4111",
            "php artisan serve --host=localhost --port=4111",
            "npx next dev -H localhost -p 4111",
            "npm run preview -- --port 4111",
            "npm exec -- vite preview --port 4111",
            "yarn preview --port 4111",
            "next start -p 4111",
            "astro preview --port 4111",
            "python3 manage.py runserver 127.0.0.1:4111",
            "php -S 127.0.0.1:4111 -t public",
        ] {
            assert_eq!(parse(command).unwrap().unwrap().port, Some(4111));
        }
        for command in [
            "npm run dev -- --host 0.0.0.0",
            "yarn dev --host",
            "next dev -p 65536",
            "php artisan serve &",
            "php -S localhost:8000 -t ..",
            "vite --config /tmp/vite.js",
            "npx vite preview --host 0.0.0.0",
            "astro preview --background",
            "npm start && echo hi",
            "php artisan serve --port=1234 --port=2345",
            "python manage.py runserver 0.0.0.0:8111",
        ] {
            assert!(parse(command).unwrap().is_err(), "{command}");
        }
        for command in [
            "npm run build",
            "php artisan migrate",
            "npx vite build",
            "astro preview status",
            "php -v",
            "npm test",
            "python3 -m http.server 8000",
        ] {
            assert!(parse(command).is_none(), "{command}");
        }
    }
}
