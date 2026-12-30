//! Keep Enter and Ctrl+C working.
//!
//! A program that was killed can leave the terminal in raw mode. Enter then
//! arrives as ^M and never ends a line, and Ctrl+C does nothing.
#[cfg(unix)]
pub fn steady(terminal: impl std::os::fd::AsFd) {
    use rustix::{
        process::getpgrp,
        termios::{
            InputModes, LocalModes, OptionalActions, OutputModes, tcgetattr, tcgetpgrp, tcsetattr,
        },
    };
    let Ok(mut modes) = tcgetattr(&terminal) else {
        return;
    };
    let before = (modes.input_modes, modes.local_modes, modes.output_modes);
    modes.input_modes.insert(InputModes::ICRNL);
    modes
        .input_modes
        .remove(InputModes::INLCR | InputModes::IGNCR);
    let line = LocalModes::ICANON | LocalModes::ECHO | LocalModes::ECHOE | LocalModes::ISIG;
    modes.local_modes.insert(line);
    modes
        .output_modes
        .insert(OutputModes::OPOST | OutputModes::ONLCR);
    if before == (modes.input_modes, modes.local_modes, modes.output_modes) {
        return;
    }
    // Changing the terminal from the background would suspend this program.
    if tcgetpgrp(&terminal).is_ok_and(|group| group != getpgrp()) {
        return;
    }
    // Now, not Flush: keep what the user has already typed.
    let _ = tcsetattr(&terminal, OptionalActions::Now, &modes);
}
#[cfg(not(unix))]
pub fn steady<T>(_: T) {}

#[cfg(all(test, unix))]
mod tests {
    use super::steady;
    use rustix::{
        fs::{Mode, OFlags, open},
        pty::{OpenptFlags, grantpt, openpt, ptsname, unlockpt},
        termios::{InputModes, LocalModes, OptionalActions, tcgetattr, tcsetattr},
    };
    #[test]
    fn enter_and_interrupt_work_again_after_raw_mode() {
        let main = openpt(OpenptFlags::RDWR | OpenptFlags::NOCTTY).unwrap();
        grantpt(&main).unwrap();
        unlockpt(&main).unwrap();
        let name = ptsname(&main, Vec::new()).unwrap();
        let side = open(name, OFlags::RDWR | OFlags::NOCTTY, Mode::empty()).unwrap();
        let mut modes = tcgetattr(&side).unwrap();
        modes.make_raw();
        modes.input_modes.insert(InputModes::INLCR);
        tcsetattr(&side, OptionalActions::Now, &modes).unwrap();
        steady(&side);
        // What was typed before stays, and Enter ends the line.
        rustix::io::write(&main, b"/exit\r").unwrap();
        let mut line = [0; 32];
        let size = rustix::io::read(&side, &mut line).unwrap();
        assert_eq!(&line[..size], b"/exit\n");
        let modes = tcgetattr(&side).unwrap();
        assert!(
            modes
                .local_modes
                .contains(LocalModes::ISIG | LocalModes::ECHO)
        );
        assert!(!modes.input_modes.contains(InputModes::INLCR));
        // Anything that is not a terminal is left alone.
        steady(std::fs::File::open("/dev/null").unwrap());
    }
}
