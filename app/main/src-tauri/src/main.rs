#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

#[macro_use]
extern crate log;

use std::sync::{Arc, Mutex};

use rqs_lib::channel::{ChannelDirection, ChannelMessage};
use rqs_lib::{EndpointInfo, SendInfo, State, Visibility, RQS};
use store::get_startminimized;
use tauri::image::Image;
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Window, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;
use tokio::sync::{broadcast, mpsc, watch};

use crate::logger::set_up_logging;
use crate::notification::{send_completed_notification, send_failed_notification, send_request_notification, send_temporarily_notification};
use crate::store::{
    get_download_path, get_port, get_realclose, get_visibility, init_default, set_visibility,
};

mod cmds;
mod logger;
mod notification;
mod store;

pub struct AppState {
    pub message_sender: broadcast::Sender<ChannelMessage>,
    pub dch_sender: broadcast::Sender<EndpointInfo>,
    pub visibility_sender: Arc<Mutex<watch::Sender<Visibility>>>,
    pub sender_file: mpsc::Sender<SendInfo>,
    pub ble_receiver: broadcast::Receiver<()>,
    pub bound_port: u16,
    pub rqs: Mutex<RQS>,
}

#[tokio::main]
async fn main() -> Result<(), anyhow::Error> {
    // Define tauri async runtime to be tokio
    tauri::async_runtime::set(tokio::runtime::Handle::current());

    // Build and run Tauri app
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            trace!("tauri_plugin_single_instance: instance already running");
            open_main_window(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            cmds::change_download_path,
            cmds::change_device_name,
            cmds::change_visibility,
            cmds::start_discovery,
            cmds::stop_discovery,
            cmds::get_hostname,
            cmds::send_payload,
            cmds::send_to_rs,
            cmds::get_files_metadata,
            cmds::get_network_diagnostics,
            cmds::update_tray_status,
        ])
        .setup(|app| {
            // Setting up logging inside file for the app
            set_up_logging(app.app_handle())?;

            debug!("Starting setup of RQuickShare app");

            // Initialize default values for the store
            init_default(app.app_handle());

            // Initialize system Tray
            let header = MenuItemBuilder::new("RQuickShare V2")
                .enabled(false)
                .build(app)?;
            let status_item = MenuItemBuilder::with_id("tray_status", "Status: Ready")
                .enabled(false)
                .build(app)?;
            let toggle = MenuItemBuilder::with_id("toggle", "Show / Hide").build(app)?;
            let open_downloads = MenuItemBuilder::with_id("open_downloads", "Open Received Files").build(app)?;
            let quit = MenuItemBuilder::with_id("quit", "Quit").build(app)?;
            let menu = MenuBuilder::new(app)
                .item(&header)
                .item(&status_item)
                .separator()
                .item(&toggle)
                .item(&open_downloads)
                .separator()
                .item(&quit)
                .build()?;

            #[cfg(target_os = "macos")]
            let icon = Image::from_bytes(include_bytes!("../icons/tray.png")).unwrap_or_else(|_| {
                Image::from_bytes(include_bytes!("../icons/icon.png")).expect("fallback tray icon")
            });
            #[cfg(not(target_os = "macos"))]
            let icon = app.default_window_icon().cloned().unwrap_or_else(|| {
                Image::from_bytes(include_bytes!("../icons/icon.png")).expect("default window icon")
            });

            let tray = TrayIconBuilder::with_id("main-tray")
                .icon(icon)
                .tooltip("RQuickShare: Ready")
                .menu(&menu)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                open_main_window(app);
                            }
                        }
                    }
                })
                .on_menu_event(move |app, event| match event.id().as_ref() {
                    "toggle" => {
                        trace!("tray_toggle");
                        if let Some(window) = app.get_webview_window("main") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                open_main_window(app);
                            }
                        }
                    }
                    "open_downloads" => {
                        if let Some(dl_path) = get_download_path(app) {
                            let _ = std::process::Command::new("xdg-open").arg(dl_path).spawn();
                        }
                    }
                    "quit" => {
                        trace!("tray_quit");
                        kill_app(app.app_handle());
                    }
                    _ => (),
                })
                .build(app)?;

            let _ = tray.set_icon_as_template(true);

            // Fetch initial configuration values
            let visibility = get_visibility(app.app_handle());
            let port_number = get_port(app.app_handle());
            let download_path = get_download_path(app.app_handle());
            let device_name = store::get_device_name(app.app_handle());

            let app_handle = app.app_handle().clone();
            // This is not optimal, but until I find a better way to init log
            // (inside file and stdout) before starting the lib, I'll keep it as
            // is. This allow me to get the whole log :)
            tokio::task::block_in_place(|| {
                tauri::async_runtime::block_on(async move {
                    trace!("Beginning of RQS start");
                    // Start the RQuickShare service
                    let mut rqs = RQS::new(visibility, port_number, download_path, Some(device_name));
                    let (sender_file, ble_receiver) = rqs.run().await.unwrap();
                    let bound_port = rqs.bound_port.unwrap_or(0);

                    // Define state for tauri app
                    app_handle.manage(AppState {
                        message_sender: rqs.message_sender.clone(),
                        dch_sender: broadcast::channel(10).0,
                        visibility_sender: rqs.visibility_sender.clone(),
                        sender_file,
                        ble_receiver,
                        bound_port,
                        rqs: Mutex::new(rqs),
                    });
                });
            });

            spawn_receiver_tasks(app.app_handle());
            Ok(())
        })
        .on_window_event(handle_window_event)
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| match event {
            tauri::RunEvent::Ready { .. } => {
                trace!("RunEvent::Ready");
                if get_startminimized(app_handle) {
                    #[cfg(not(target_os = "macos"))]
                    if let Some(window) = app_handle.get_webview_window("main") {
                        let _ = window.hide();
                    }
                    #[cfg(target_os = "macos")]
                    let _ = app_handle.hide();
                }
            }
            tauri::RunEvent::ExitRequested { code, .. } => {
                trace!("RunEvent::ExitRequested");
                if code != Some(-1) {
                    kill_app(app_handle);
                }
            }
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Reopen { .. } => {
                trace!("RunEvent::Reopen");
                open_main_window(app_handle);
            }
            _ => {}
        });

    info!("Application stopped");
    Ok(())
}

fn spawn_receiver_tasks(app_handle: &AppHandle) {
    let capp_handle = app_handle.clone();
    tauri::async_runtime::spawn(async move {
        let state: tauri::State<'_, AppState> = capp_handle.state();
        let mut receiver = state.message_sender.subscribe();
        let mut notified_states: std::collections::HashMap<String, State> = std::collections::HashMap::new();

        loop {
            let rinfo = receiver.recv().await;

            match rinfo {
                Ok(info) => {
                    let current_state = info.state.as_ref().unwrap_or(&State::Initial);
                    let peer_name = info
                        .meta
                        .as_ref()
                        .and_then(|meta| meta.source.as_ref())
                        .map(|source| source.name.clone())
                        .unwrap_or_else(|| "Nearby Device".to_string());
                    let file_count = info
                        .meta
                        .as_ref()
                        .and_then(|m| m.files.as_ref())
                        .map(|f| f.len())
                        .unwrap_or(1);
                    let is_inbound = info.rtype == Some(rqs_lib::channel::TransferType::Inbound);

                    let prev_notified = notified_states.get(&info.id).cloned();
                    let should_notify = prev_notified.as_ref() != Some(current_state);

                    match current_state {
                        State::WaitingForUserConsent => {
                            update_tray_tooltip(&capp_handle, &format!("Incoming request from {peer_name}"));
                            if should_notify {
                                notified_states.insert(info.id.clone(), State::WaitingForUserConsent);
                                send_request_notification(peer_name.clone(), info.id.clone(), &capp_handle);
                            }
                        }
                        State::ReceivingFiles => {
                            update_tray_tooltip(&capp_handle, &format!("Receiving from {peer_name}..."));
                        }
                        State::SendingFiles => {
                            update_tray_tooltip(&capp_handle, &format!("Sending to {peer_name}..."));
                        }
                        State::Finished => {
                            update_tray_tooltip(&capp_handle, "Ready");
                            if should_notify {
                                notified_states.insert(info.id.clone(), State::Finished);
                                let is_focused = capp_handle
                                    .get_webview_window("main")
                                    .map(|w| w.is_focused().unwrap_or(false) && w.is_visible().unwrap_or(false))
                                    .unwrap_or(false);
                                if !is_focused {
                                    let dl = get_download_path(&capp_handle)
                                        .map(|p| p.to_string_lossy().to_string());
                                    send_completed_notification(
                                        &peer_name,
                                        file_count,
                                        is_inbound,
                                        dl,
                                        &capp_handle,
                                    );
                                }
                            }
                        }
                        State::Disconnected => {
                            update_tray_tooltip(&capp_handle, "Ready");
                            let was_finished = prev_notified.as_ref() == Some(&State::Finished);
                            let was_cancelled = prev_notified.as_ref() == Some(&State::Cancelled);
                            if should_notify && !was_finished && !was_cancelled {
                                notified_states.insert(info.id.clone(), State::Disconnected);
                                let is_focused = capp_handle
                                    .get_webview_window("main")
                                    .map(|w| w.is_focused().unwrap_or(false) && w.is_visible().unwrap_or(false))
                                    .unwrap_or(false);
                                if !is_focused {
                                    send_failed_notification(
                                        &peer_name,
                                        None,
                                        &capp_handle,
                                    );
                                }
                            }
                        }
                        State::Cancelled => {
                            notified_states.insert(info.id.clone(), State::Cancelled);
                            update_tray_tooltip(&capp_handle, "Ready");
                        }
                        _ => {}
                    }

                    // Bound map size to prevent memory leaks
                    if notified_states.len() > 100 {
                        notified_states.clear();
                    }

                    rs2js_channelmessage(info, &capp_handle);
                }
                Err(tokio::sync::broadcast::error::RecvError::Closed) => {
                    debug!("message_sender channel closed, terminating receiver task");
                    break;
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(skipped)) => {
                    warn!("message_sender lagged, skipped {skipped} messages");
                }
            }
        }
    });

    let capp_handle = app_handle.clone();
    tauri::async_runtime::spawn(async move {
        let state: tauri::State<'_, AppState> = capp_handle.state();
        let mut dch_receiver = state.dch_sender.subscribe();

        loop {
            let rinfo = dch_receiver.recv().await;

            match rinfo {
                Ok(info) => rs2js_endpointinfo(info, &capp_handle),
                Err(tokio::sync::broadcast::error::RecvError::Closed) => {
                    debug!("dch_sender channel closed, terminating receiver task");
                    break;
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(skipped)) => {
                    warn!("dch_sender lagged, skipped {skipped} messages");
                }
            }
        }
    });

    let capp_handle = app_handle.clone();
    tauri::async_runtime::spawn(async move {
        let state: tauri::State<'_, AppState> = capp_handle.state();
        let mut visibility_receiver = state.visibility_sender.lock().unwrap().subscribe();

        loop {
            let rinfo = visibility_receiver.changed().await;

            match rinfo {
                Ok(_) => {
                    let v = visibility_receiver.borrow_and_update();
                    let _ = set_visibility(&capp_handle, *v);
                }
                Err(e) => {
                    debug!("visibility_receiver closed ({e}), terminating task");
                    break;
                }
            }
        }
    });

    let capp_handle = app_handle.clone();
    tauri::async_runtime::spawn(async move {
        let state: tauri::State<'_, AppState> = capp_handle.state();
        let mut ble_receiver = state.ble_receiver.resubscribe();
        let mut last_sent = std::time::Instant::now() - std::time::Duration::from_secs(120);

        loop {
            let rinfo = ble_receiver.recv().await;

            match rinfo {
                Ok(_) => {
                    let v = get_visibility(&capp_handle);
                    trace!("Tauri: ble received: {:?}", v);

                    if v == Visibility::Invisible
                        && last_sent.elapsed() >= std::time::Duration::from_secs(120)
                    {
                        send_temporarily_notification(&capp_handle);
                        last_sent = std::time::Instant::now();
                    }
                }
                Err(tokio::sync::broadcast::error::RecvError::Closed) => {
                    debug!("ble_receiver channel closed, terminating task");
                    break;
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {}
            }
        }
    });
}

fn handle_window_event(w: &Window, event: &WindowEvent) {
    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        if get_realclose(w.app_handle()) {
            trace!("handle_window_event: real close");
            return;
        }

        trace!("handle_window_event: prevent close");
        let _ = w.hide();
        api.prevent_close();
    }
}

fn rs2js_channelmessage(message: ChannelMessage, manager: &AppHandle) {
    if message.direction == ChannelDirection::FrontToLib {
        return;
    }

    info!("rs2js_channelmessage: {:?}", &message);
    if let Err(e) = manager.emit("rs2js_channelmessage", &message) {
        warn!("Failed to emit rs2js_channelmessage to webview: {e}");
    }
}

fn rs2js_endpointinfo(message: EndpointInfo, manager: &AppHandle) {
    info!("rs2js_endpointinfo: {:?}", &message);
    if let Err(e) = manager.emit("rs2js_endpointinfo", &message) {
        warn!("Failed to emit rs2js_endpointinfo to webview: {e}");
    }
}

pub fn open_main_window(app_handle: &AppHandle) {
    if let Some(webview_window) = app_handle.get_webview_window("main") {
        let _ = webview_window.show();
        let _ = webview_window.unminimize();
        let _ = webview_window.set_focus();
        return;
    }

    warn!("open_main_window: no main window found");
}

pub fn update_tray_tooltip(app_handle: &AppHandle, tooltip: &str) {
    if let Some(tray) = app_handle.tray_by_id("main-tray") {
        let text = if tooltip.starts_with("RQuickShare") {
            tooltip.to_string()
        } else {
            format!("RQuickShare: {tooltip}")
        };
        let _ = tray.set_tooltip(Some(text));
    }
}

fn kill_app(app_handle: &AppHandle) {
    let state: tauri::State<'_, AppState> = app_handle.state();

    tokio::task::block_in_place(|| {
        #[allow(clippy::await_holding_lock)]
        tauri::async_runtime::block_on(async move {
            if let Ok(mut rqs) = state.rqs.lock() {
                let _ = tokio::time::timeout(std::time::Duration::from_secs(3), rqs.stop()).await;
            }
        });
    });

    app_handle.exit(-1);
}
