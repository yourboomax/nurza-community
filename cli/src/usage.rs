use nurza_cli::{Outcome, PROTOCOL, t};
use serde_json::Value;
use time::{OffsetDateTime, UtcOffset};

pub fn describe(data: &Value) -> Outcome<String> {
    let count = |v: &Value| v.as_u64().ok_or(PROTOCOL);
    let mut lines = vec![t!("Pemakaian akun · WIB", "Account usage · WIB").to_owned()];
    for (key, label) in [
        ("hour", t!("1 jam", "1 hour")),
        ("day", t!("24 jam", "24 hours")),
    ] {
        let limit = &data["limits"][key];
        let used = count(&limit["used"])?;
        let cap = count(&limit["limit"])?;
        let reset = match limit.get("resetAt").ok_or(PROTOCOL)? {
            Value::Null => t!("belum dimulai", "not started").to_owned(),
            value => {
                let at =
                    OffsetDateTime::from_unix_timestamp(value.as_i64().ok_or(PROTOCOL)? / 1000)
                        .map_err(|_| PROTOCOL)?
                        .to_offset(UtcOffset::from_hms(7, 0, 0).unwrap());
                format!(
                    "reset {:02}/{:02} {:02}:{:02} WIB",
                    at.day(),
                    u8::from(at.month()),
                    at.hour(),
                    at.minute()
                )
            }
        };
        lines.push(format!(
            "{} · {label}: {used}/{cap} · {} {} · {reset}",
            t!("Langkah agen", "Agent steps"),
            t!("sisa", "remaining"),
            cap.saturating_sub(used)
        ));
    }
    for (key, label) in [
        ("today", t!("Hari ini", "Today")),
        ("month", t!("30 hari", "30 days")),
    ] {
        let item = &data[key];
        lines.push(format!(
            "{label}: {} {} · {} token · {} {} · {} {}",
            count(&item["requests"])?,
            t!("permintaan", "requests"),
            count(&item["tokens"])?,
            count(&item["failed"])?,
            t!("gagal", "failed"),
            count(&item["stopped"])?,
            t!("dihentikan", "stopped")
        ));
        lines.push(format!(
            "  {}: {} token · {}: {}",
            t!("Estimasi terpisah", "Separate estimate"),
            count(&item["estimatedTokens"])?,
            t!("Tanpa laporan", "Unreported"),
            count(&item["unreported"])?
        ));
    }
    for row in data["breakdown"].as_array().ok_or(PROTOCOL)? {
        let channel = match row["channel"].as_str() {
            Some("cli") => "CLI",
            Some("web") => "Web",
            Some("vscode") => "VS Code",
            Some("agent") => t!("Agen", "Agent"),
            _ => return Err(PROTOCOL),
        };
        let level = match row["effort"].as_str() {
            Some(level @ ("low" | "medium" | "high")) => level,
            Some("other") => t!("lainnya", "other"),
            _ => return Err(PROTOCOL),
        };
        lines.push(format!(
            "  {channel} · {level}: {} {} · {} token",
            count(&row["requests"])?,
            t!("permintaan", "requests"),
            count(&row["tokens"])?
        ));
    }
    lines.push(
        t!(
            "Satu tugas bisa memakai beberapa langkah. Bukan tagihan.",
            "A task may take several steps. Not a bill."
        )
        .into(),
    );
    Ok(lines.join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn counts_limits_and_unknown_usage_stay_distinct() {
        let values = json!({"tokens":23,"estimatedTokens":7,"requests":3,"unreported":1,"failed":1,"stopped":0});
        let mut data = json!({"today":values,"month":values,"breakdown":[],"limits":{"hour":{"used":20,"limit":300,"resetAt":0},"day":{"used":125,"limit":1200,"resetAt":null}}});
        let view = describe(&data).unwrap();
        for expected in [
            "20/300",
            "280",
            "125/1200",
            "07:00 WIB",
            "23 token",
            "7 token",
        ] {
            assert!(view.contains(expected));
        }
        data["month"]["tokens"] = Value::Null;
        assert_eq!(describe(&data), Err(PROTOCOL));
    }
}
