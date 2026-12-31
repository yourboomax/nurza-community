//! What the agent may see and touch. These checks run on the user's computer
//! and do not depend on the model following instructions.
use crate::t;
use regex::{Captures, Regex};
use std::{
    path::{Component, Path, PathBuf},
    sync::LazyLock,
};

pub const MARK: &str = "[DISENSOR]";

static PRIVATE_NAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(?:\.git|\.ssh|\.aws|\.azure|\.gnupg|\.kube|\.docker|\.npmrc|\.pypirc|\.netrc|\.git-credentials|\.nurza|\.env(?:\..+)?|\.envrc|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..+)?|(?:credentials|client[-_]secret.*|service[-_]?account.*|auth)\.json|\.?credentials|.+\.(?:pem|key|p12|pfx|kdbx|keystore|jks|ppk|tfstate|ovpn))$").expect("private names")
});
static SAMPLE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^\.env\.(?:example|sample|dist|template)$").expect("sample names")
});
/// Private files are never listed, read, changed or sent.
pub fn private(path: &Path) -> bool {
    path.components().any(|part| match part {
        Component::Normal(name) => {
            let name = name.to_string_lossy();
            PRIVATE_NAME.is_match(&name) && !SAMPLE.is_match(&name)
        }
        _ => false,
    })
}

/// Resolve a model-supplied path inside the project, following links.
pub fn resolve(root: &Path, raw: &str) -> Result<(PathBuf, String), String> {
    if raw.is_empty() || raw.chars().any(super::super::forbidden) {
        return Err(t!("Jalur berkas tidak valid.", "The file path is not valid.").into());
    }
    let asked = Path::new(raw);
    let joined = if asked.is_absolute() {
        asked.to_owned()
    } else {
        root.join(asked)
    };
    if joined
        .components()
        .any(|c| matches!(c, Component::ParentDir))
    {
        return Err(t!(
            "Gunakan jalur di dalam proyek tanpa '..'.",
            "Use a path inside the project without '..'."
        )
        .into());
    }
    // A new file has no real path yet. Resolve its closest existing parent.
    let mut base = joined.as_path();
    let mut rest = Vec::new();
    while base.symlink_metadata().is_err() {
        rest.push(base.file_name().ok_or(t!(
            "Jalur berkas tidak valid.",
            "The file path is not valid."
        ))?);
        base = base.parent().ok_or(t!(
            "Jalur berkas tidak valid.",
            "The file path is not valid."
        ))?;
    }
    let mut real = base.canonicalize().map_err(|_| {
        t!(
            "Tautan berkas tidak dapat dibuka.",
            "The file link cannot be opened."
        )
    })?;
    real.extend(rest.iter().rev());
    let relative = real.strip_prefix(root).map_err(|_| {
        t!(
            "Di luar folder proyek. Akses ditolak.",
            "Outside the project folder. Access denied."
        )
    })?;
    if private(relative) || joined.strip_prefix(root).is_ok_and(private) {
        return Err(t!(
            "Berkas privat. NURZA tidak membaca atau mengubahnya.",
            "Private file. NURZA does not read or change it."
        )
        .into());
    }
    let name = relative.to_string_lossy().replace('\\', "/");
    Ok((real, name))
}

static SECRETS: LazyLock<Vec<Regex>> = LazyLock::new(|| {
    [
        r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----|\z)",
        r"\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA|ASIA|glpat-|re_|npm_)[A-Za-z0-9_-]{14,}",
        r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}",
    ]
    .iter()
    .map(|r| Regex::new(r).expect("secret pattern"))
    .collect()
});
static ASSIGNED: LazyLock<Vec<Regex>> = LazyLock::new(|| {
    [
        r"(\b[a-zA-Z][a-zA-Z0-9+.-]{0,30}://[^\s/@:]*:)([^\s/@]+)(@)",
        r#"(?i)([\w-]*(?:password|passwd|secret|api[-_]?key|access[-_]?key|private[-_]?key|token)[\w-]*["']?\s*(?:=>|:=|[:=])\s*["'])([^"'\s]{8,})(["'])"#,
        r"(?m)(^\s*(?:export\s+)?[A-Z0-9_]*(?:PASSWORD|SECRET|API_KEY|ACCESS_KEY|PRIVATE_KEY|APP_KEY|TOKEN)[A-Z0-9_]*=)([^\s$]{8,})()",
        r"(?i)(\bauthorization:\s*(?:bearer|basic)\s+)([A-Za-z0-9+/=_.-]{12,})()",
    ]
    .iter()
    .map(|r| Regex::new(r).expect("assignment pattern"))
    .collect()
});
/// Ordinary code such as `password => 'required|min:8'` must stay readable.
fn looks_real(value: &str) -> bool {
    !value.contains(['|', '{', '<', '$', '(', '['])
        && (value.len() >= 24 || value.bytes().any(|b| b.is_ascii_digit()))
}
pub fn redact(text: &str) -> String {
    let mut out = text.to_owned();
    for r in SECRETS.iter() {
        out = r.replace_all(&out, MARK).into_owned();
    }
    for (i, r) in ASSIGNED.iter().enumerate() {
        out = r
            .replace_all(&out, |c: &Captures| {
                if i == 0 || i == 3 || looks_real(&c[2]) {
                    format!("{}{MARK}{}", &c[1], &c[3])
                } else {
                    c[0].to_owned()
                }
            })
            .into_owned();
    }
    out
}

/// "kata sandinya adalah kuda-7" in a sentence. Too broad for source code, so
/// it only covers what people and answers say in a saved conversation.
static TOLD: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(\b(?:(?:kata )?sandi|password|passwd|passcode|passphrase|pin|otp|token|secret|(?:api|access|private)[ -]?key|kunci (?:api|akses|rahasia))(?:nya|ku|mu)?\b[^\n.!?:=]{0,40}?(?:\b(?:adalah|ialah|yaitu|yakni|is|was)\b|[:=])\s*[\x22'`*]*)([^\s\x22'`*,;]{4,})")
        .expect("spoken pattern")
});
pub fn redact_talk(text: &str) -> String {
    TOLD.replace_all(&redact(text), |c: &Captures| {
        if looks_real(&c[2]) {
            format!("{}{MARK}", &c[1])
        } else {
            c[0].to_owned()
        }
    })
    .into_owned()
}

static ANSI: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[@-Z\\-_])")
        .expect("terminal sequences")
});
/// Text for the terminal and the model, without control sequences or secrets.
pub fn plain(raw: &str) -> String {
    let text = ANSI.replace_all(raw, "").replace("\r\n", "\n");
    redact(&super::super::clean(&text.replace('\r', "\n")))
}
/// Keep the beginning and the end, where commands usually report failures.
pub fn shorten(text: &str, max: usize) -> String {
    let count = text.chars().count();
    if count <= max {
        return text.to_owned();
    }
    let head: String = text.chars().take(max / 3).collect();
    let tail: String = text.chars().skip(count - (max - max / 3)).collect();
    t!(
        format!("{head}\n… {} karakter dilewati …\n{tail}", count - max),
        format!("{head}\n… {} characters skipped …\n{tail}", count - max)
    )
}
