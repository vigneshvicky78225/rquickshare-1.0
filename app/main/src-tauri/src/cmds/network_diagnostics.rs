use std::path::PathBuf;
use rqs_lib::{
    get_detailed_network_interfaces, probe_ble_subsystem, BleProbeResult, NetworkInterfaceInfo,
};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::store::{get_device_name, get_download_path, get_port};
use crate::AppState;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortDiagnosticsInfo {
    pub port: u16,
    pub is_listening: bool,
    pub probe_latency_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StorageDiagnosticsInfo {
    pub download_path: String,
    pub exists: bool,
    pub is_writable: bool,
    pub available_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkDiagnosticsInfo {
    // Backwards-compatible legacy fields
    pub local_ips: Vec<String>,
    pub port: u16,
    pub is_port_bound: bool,
    pub discovery_active: bool,
    pub ble_supported: bool,

    // Rich verified diagnostic details
    pub interfaces: Vec<NetworkInterfaceInfo>,
    pub primary_ip: Option<String>,
    pub port_status: PortDiagnosticsInfo,
    pub ble_status: BleProbeResult,
    pub storage_status: StorageDiagnosticsInfo,
    pub device_name: String,
    pub mdns_service_type: String,
    pub timestamp: u64,
}

#[tauri::command]
pub async fn get_network_diagnostics(
    app_handle: AppHandle,
    state: State<'_, AppState>,
) -> Result<NetworkDiagnosticsInfo, String> {
    let interfaces = get_detailed_network_interfaces();
    let local_ips: Vec<String> = interfaces
        .iter()
        .filter(|i| !i.is_loopback)
        .map(|i| i.ip.clone())
        .collect();

    let primary_ip = interfaces
        .iter()
        .find(|i| !i.is_loopback && i.ip.contains('.'))
        .map(|i| i.ip.clone());

    let port = if state.bound_port > 0 {
        state.bound_port
    } else {
        get_port(&app_handle).map(|p| p as u16).unwrap_or(52345)
    };

    // Verifiable TCP loopback probe
    let (is_listening, latency_ms) = probe_tcp_listener(port);

    // Verifiable BLE probe
    let ble_status = probe_ble_subsystem().await;

    // Verifiable storage & permissions probe
    let download_dir_buf = get_download_path(&app_handle).unwrap_or_else(|| {
        std::env::var_os("HOME")
            .map(|h| PathBuf::from(h).join("Downloads"))
            .unwrap_or_else(|| PathBuf::from("/tmp"))
    });
    let storage_status = probe_storage(&download_dir_buf);

    let device_name = get_device_name(&app_handle);

    Ok(NetworkDiagnosticsInfo {
        local_ips,
        port,
        is_port_bound: is_listening,
        discovery_active: true,
        ble_supported: ble_status.available,

        interfaces,
        primary_ip,
        port_status: PortDiagnosticsInfo {
            port,
            is_listening,
            probe_latency_ms: latency_ms,
        },
        ble_status,
        storage_status,
        device_name,
        mdns_service_type: "_FC9F5ED42C8A._tcp.local".to_string(),
        timestamp: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0),
    })
}

fn probe_tcp_listener(port: u16) -> (bool, Option<u64>) {
    let start = std::time::Instant::now();
    let addr_str = format!("127.0.0.1:{}", port);
    if let Ok(addr) = addr_str.parse::<std::net::SocketAddr>() {
        match std::net::TcpStream::connect_timeout(&addr, std::time::Duration::from_millis(150)) {
            Ok(_) => (true, Some(start.elapsed().as_millis() as u64)),
            Err(_) => {
                // If loopback connection failed, check if bind fails (meaning port is in use by listener)
                let in_use = std::net::TcpListener::bind(format!("0.0.0.0:{}", port)).is_err();
                (in_use, None)
            }
        }
    } else {
        (false, None)
    }
}

fn probe_storage(path: &std::path::Path) -> StorageDiagnosticsInfo {
    let download_path = path.to_string_lossy().to_string();
    let exists = path.is_dir();

    let is_writable = if exists {
        let probe = path.join(".rqs_write_probe");
        if std::fs::write(&probe, b"rqs").is_ok() {
            let _ = std::fs::remove_file(&probe);
            true
        } else {
            false
        }
    } else {
        false
    };

    #[cfg(target_os = "linux")]
    let available_bytes = if exists {
        nix::sys::statvfs::statvfs(path)
            .ok()
            .map(|s| (s.blocks_available() as u64) * (s.block_size() as u64))
    } else {
        None
    };
    #[cfg(not(target_os = "linux"))]
    let available_bytes = None;

    StorageDiagnosticsInfo {
        download_path,
        exists,
        is_writable,
        available_bytes,
    }
}
