use crate::{store::set_device_name, AppState};
use tauri::{AppHandle, State};

#[tauri::command]
pub async fn change_device_name(
    device_name: String,
    state: State<'_, AppState>,
    app_handle: AppHandle,
) -> Result<(), String> {
    info!("change_device_name: {device_name}");

    if let Err(e) = set_device_name(&app_handle, device_name.clone()) {
        return Err(e.to_string());
    }

    let mut rqs = state.rqs.lock().unwrap();
    rqs.device_name = device_name;
    
    rqs.stop_discovery();

    Ok(())
}
