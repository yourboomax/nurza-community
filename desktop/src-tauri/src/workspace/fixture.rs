//! The hidden smoke window has its own temporary home, no device and no model.
use nurza_cli::{
    Outcome,
    agent::{Brain, Call, Reply},
};
use serde_json::{Value, json};
use std::{fs, path::PathBuf};

pub(super) struct Demo {
    pub home: PathBuf,
    pub root: PathBuf,
    _temporary: tempfile::TempDir,
    multiple: bool,
}
impl Demo {
    pub fn new() -> Self {
        let temporary = tempfile::tempdir().expect("temporary workspace");
        let home = temporary.path().join("test-home");
        let root = temporary.path().join("Taman Jambi");
        fs::create_dir_all(&root).unwrap();
        fs::create_dir(&home).unwrap();
        fs::write(root.join("sum.js"), "export const sum = (a, b) => a - b;\n").unwrap();
        fs::write(root.join(".env"), "EXAMPLE=synthetic\n").unwrap();
        Self {
            home,
            root,
            _temporary: temporary,
            multiple: false,
        }
    }
    pub fn smoke() -> Self {
        let mut demo = Self::new();
        fs::write(demo.root.join("obsolete.txt"), "old example").unwrap();
        demo.multiple = true;
        demo
    }
}
impl Brain for Demo {
    fn step(&self, body: Value, update: &mut dyn FnMut(&str)) -> Outcome<Reply> {
        let messages = body["messages"].as_array().unwrap();
        let step = messages
            .iter()
            .rev()
            .take_while(|m| m["role"] != "user")
            .filter(|m| m["role"] == "tool")
            .count();
        let (name, input) = match step {
            0 => ("read_file", json!({"path":"sum.js"})),
            1 => (
                "edit_file",
                json!({"path":"sum.js","old_text":"a - b","new_text":"a + b"}),
            ),
            2 if self.multiple => (
                "write_file",
                json!({"path":"tests/sum.test.js","content":"assert(sum(1, 2) === 3)"}),
            ),
            3 if self.multiple => ("read_file", json!({"path":"obsolete.txt"})),
            4 if self.multiple => ("delete_file", json!({"path":"obsolete.txt"})),
            5 if self.multiple => (
                "run_command",
                json!({"command":"echo test","elevated":true,"reason":"Verifikasi izin"}),
            ),
            _ => {
                if self.multiple {
                    assert!(self.root.join("tests/sum.test.js").is_file());
                    assert!(!self.root.join("obsolete.txt").exists());
                }
                let text = "Selesai menguji contoh lokal.";
                update(text);
                return Ok(Reply {
                    text: text.into(),
                    calls: vec![],
                });
            }
        };
        Ok(Reply {
            text: String::new(),
            calls: vec![Call {
                id: format!("call_{step}"),
                name: name.into(),
                input: input.to_string(),
            }],
        })
    }
}
