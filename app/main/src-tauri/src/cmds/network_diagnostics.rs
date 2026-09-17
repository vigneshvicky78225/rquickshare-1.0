use rqs_lib::get_local_ip_addresses;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::store::get_port;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkDiagnosticsInfo {
    pub local_ips: Vec<String>,
    pub port: u16,
    pub is_port_bound: bool,
    pub discovery_active: bool,
    pub ble_supported: bool,
}

#[tauri::command]
pub fn get_network_diagnostics(app_handle: AppHandle) -> NetworkDiagnosticsInfo {
    let local_ips = get_local_ip_addresses();
    let port = get_port(&app_handle).map(|p| p as u16).unwrap_or(52345);

    // Test whether the TCP port is bound (bound by RQuickShare's active receiver)
    let is_port_bound = std::net::TcpListener::bind(format!("0.0.0.0:{}", port)).is_err();

    NetworkDiagnosticsInfo {
        local_ips,
        port,
        is_port_bound,
        discovery_active: true,
        ble_supported: cfg!(target_os = "linux"),
    }
}
