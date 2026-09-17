#[cfg(target_os = "linux")]
use notify_rust::Notification;
#[cfg(target_os = "linux")]
use rqs_lib::{
    channel::{ChannelAction, ChannelDirection, ChannelMessage},
    Visibility,
};
use tauri::AppHandle;
#[cfg(target_os = "linux")]
use tauri::Manager;
#[cfg(not(target_os = "linux"))]
use tauri_plugin_notification::NotificationExt;

#[cfg(target_os = "linux")]
use crate::cmds;

pub fn send_request_notification(name: String, id: String, app_handle: &AppHandle) {
    let body = format!("{name} wants to initiate a transfer");

    #[cfg(not(target_os = "linux"))]
    let _ = app_handle
        .notification()
        .builder()
        .title("RQuickShare")
        .body(&body)
        .show();

    #[cfg(target_os = "linux")]
    match Notification::new()
        .summary("RQuickShare")
        .body(&body)
        .action("accept", "Accept")
        .action("reject", "Reject")
        .show()
    {
        Ok(n) => {
            let capp_handle = app_handle.clone();
            tokio::task::spawn_blocking(move || {
                n.wait_for_action(|action| match action {
                    "default" => {
                        crate::open_main_window(&capp_handle);
                    }
                    "accept" => {
                        let _ = cmds::send_to_rs(
                            ChannelMessage {
                                id,
                                direction: ChannelDirection::FrontToLib,
                                action: Some(ChannelAction::AcceptTransfer),
                                ..Default::default()
                            },
                            capp_handle.state(),
                        );
                        crate::open_main_window(&capp_handle);
                    }
                    "reject" => {
                        let _ = cmds::send_to_rs(
                            ChannelMessage {
                                id,
                                direction: ChannelDirection::FrontToLib,
                                action: Some(ChannelAction::RejectTransfer),
                                ..Default::default()
                            },
                            capp_handle.state(),
                        );
                    }
                    _ => (),
                });
            });
        }
        Err(e) => {
            error!("Couldn't show notification: {}", e);
        }
    }
}

pub fn send_completed_notification(
    peer_name: &str,
    file_count: usize,
    is_inbound: bool,
    download_dir: Option<String>,
    app_handle: &AppHandle,
) {
    let summary = if is_inbound { "Transfer Received" } else { "Transfer Sent" };
    let body = if is_inbound {
        if file_count <= 1 {
            format!("Received file from {peer_name}")
        } else {
            format!("Received {file_count} files from {peer_name}")
        }
    } else {
        if file_count <= 1 {
            format!("Sent file to {peer_name} successfully")
        } else {
            format!("Sent {file_count} files to {peer_name} successfully")
        }
    };

    #[cfg(not(target_os = "linux"))]
    let _ = app_handle
        .notification()
        .builder()
        .title(summary)
        .body(&body)
        .show();

    #[cfg(target_os = "linux")]
    {
        let mut builder = Notification::new();
        builder.summary(summary).body(&body);
        if is_inbound && download_dir.is_some() {
            builder.action("open_dir", "Open Folder");
        }

        match builder.show() {
            Ok(n) => {
                let capp_handle = app_handle.clone();
                let dir_to_open = download_dir.clone();
                tokio::task::spawn_blocking(move || {
                    n.wait_for_action(|action| match action {
                        "open_dir" => {
                            if let Some(dir) = dir_to_open {
                                let _ = std::process::Command::new("xdg-open").arg(&dir).spawn();
                            }
                        }
                        "default" => {
                            crate::open_main_window(&capp_handle);
                        }
                        _ => (),
                    });
                });
            }
            Err(e) => {
                error!("Couldn't show completion notification: {}", e);
            }
        }
    }
}

pub fn send_failed_notification(
    peer_name: &str,
    reason: Option<&str>,
    app_handle: &AppHandle,
) {
    let summary = "Transfer Failed";
    let body = match reason {
        Some(r) if !r.is_empty() => format!("Transfer with {peer_name} failed: {r}"),
        _ => format!("Transfer with {peer_name} was interrupted or disconnected"),
    };

    #[cfg(not(target_os = "linux"))]
    let _ = app_handle
        .notification()
        .builder()
        .title(summary)
        .body(&body)
        .show();

    #[cfg(target_os = "linux")]
    match Notification::new()
        .summary(summary)
        .body(&body)
        .show()
    {
        Ok(n) => {
            let capp_handle = app_handle.clone();
            tokio::task::spawn_blocking(move || {
                n.wait_for_action(|action| match action {
                    "default" => {
                        crate::open_main_window(&capp_handle);
                    }
                    _ => (),
                });
            });
        }
        Err(e) => {
            error!("Couldn't show failure notification: {}", e);
        }
    }
}

pub fn send_temporarily_notification(app_handle: &AppHandle) {
    let body = "RQuickShare is temporarily hidden".to_string();

    #[cfg(not(target_os = "linux"))]
    let _ = app_handle
        .notification()
        .builder()
        .title("RQuickShare")
        .body(&body)
        .show();

    #[cfg(target_os = "linux")]
    match Notification::new()
        .summary("RQuickShare")
        .body(&body)
        .action("visible", "Be visible (1m)")
        .action("ignore", "Ignore")
        .id(1919)
        .show()
    {
        Ok(n) => {
            let capp_handle = app_handle.clone();
            tokio::task::spawn_blocking(move || {
                n.wait_for_action(|action| match action {
                    "visible" => {
                        cmds::change_visibility(Visibility::Temporarily, capp_handle.state());
                    }
                    "ignore" => {}
                    _ => (),
                });
            });
        }
        Err(e) => {
            error!("Couldn't show notification: {}", e);
        }
    }
}
