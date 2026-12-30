//! Messages for the person at the terminal.
use std::io::{self, IsTerminal, Write};

/// Shell themes can leave stderr pointing at /dev/null. If only stdout reaches
/// the terminal, use it, so a code or an error never disappears.
fn on_stdout() -> bool {
    !io::stderr().is_terminal() && io::stdout().is_terminal()
}
pub fn show(text: &str) {
    if on_stdout() {
        let _ = write!(io::stdout(), "{text}").and_then(|()| io::stdout().flush());
    } else {
        let _ = write!(io::stderr(), "{text}").and_then(|()| io::stderr().flush());
    }
}
pub fn tell(text: &str) {
    show(&format!("{text}\n"));
}
/// Someone can read messages here.
pub fn visible() -> bool {
    io::stderr().is_terminal() || io::stdout().is_terminal()
}
/// Someone can read messages and answer them.
pub fn attended() -> bool {
    io::stdin().is_terminal() && visible()
}
