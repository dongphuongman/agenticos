//! Standup: the console's standup board in a small window of its own that floats
//! over whatever you are doing, opened by a global shortcut (`⌃⌥S` on macOS,
//! `Alt+Shift+S` elsewhere, unless rebound) or from the tray.
//!
//! Like quick ask, the window is the shell's and the page is the console's -
//! `/desktop/standup`, which frames the same `/standup-ui/` board as the
//! console's Standup page, with the console's session. Unlike quick ask it is
//! not built ahead of the shortcut: the board polls the server every couple of
//! seconds, and a hidden window would keep polling for nobody. So it is built
//! when it opens and destroyed when it is put away, and while it does not
//! exist nothing is asked of the server.
//!
//! The shell remembers where it was left and how big (the window-state plugin),
//! so it comes back where the person put it.

use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow};

use crate::appearance::{self, Appearance};

pub const WINDOW: &str = "standup";
pub const PATH: &str = "desktop/standup";
const WIDTH: f64 = 480.0;
const HEIGHT: f64 = 720.0;
const MIN_WIDTH: f64 = 360.0;
const MIN_HEIGHT: f64 = 420.0;

fn build(app: &AppHandle, server: &Url, appearance: Appearance) -> Result<WebviewWindow, String> {
    let page = server.join(PATH).map_err(|e| e.to_string())?;
    let version = app.package_info().version.to_string();
    crate::webview_profile::window(app, WINDOW, WebviewUrl::External(page))
        .and_then(|builder| {
            builder
                .title("Standup")
                .disable_drag_drop_handler()
                .initialization_script(appearance::shell_script(&version, WINDOW))
                .inner_size(WIDTH, HEIGHT)
                .min_inner_size(MIN_WIDTH, MIN_HEIGHT)
                .always_on_top(true)
                .visible_on_all_workspaces(true)
                .skip_taskbar(true)
                // Minimized, it would still poll; closed, it does not.
                .minimizable(false)
                .maximizable(false)
                .theme(appearance::theme(appearance.mode))
                .build()
        })
        .map_err(|e| e.to_string())
}

/// The shortcut and the tray item: open the window, bring it forward if it is
/// behind something, or close it if it is already in front.
pub fn toggle(app: &AppHandle, server: Option<&Url>, appearance: Appearance) -> Result<(), String> {
    match app.get_webview_window(WINDOW) {
        Some(window) if window.is_focused().map_err(|e| e.to_string())? => window.close().map_err(|e| e.to_string()),
        Some(window) => {
            window.show().map_err(|e| e.to_string())?;
            window.set_focus().map_err(|e| e.to_string())
        }
        None => {
            let server = server.ok_or("No server yet - connect the console to one first.")?;
            let window = build(app, server, appearance)?;
            window.set_focus().map_err(|e| e.to_string())
        }
    }
}

/// The window belongs to the server it was opened on: a server changed under it
/// closes it, rather than leaving the old server's board polling.
pub fn close(app: &AppHandle<impl tauri::Runtime>) -> Result<(), String> {
    match app.get_webview_window(WINDOW) {
        Some(window) => window.destroy().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::close;
    use tauri::test::{mock_builder, mock_context, noop_assets};

    #[test]
    fn a_window_that_is_not_open_closes_without_complaint() {
        let app = mock_builder().build(mock_context(noop_assets())).unwrap();
        assert!(close(app.handle()).is_ok());
    }
}
