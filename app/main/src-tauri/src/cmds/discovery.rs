use crate::AppState;

#[tauri::command]
pub async fn start_discovery(state: tauri::State<'_, AppState>) -> Result<(), String> {
    info!("start_discovery");

    let mut rqs = state
        .rqs
        .lock()
        .map_err(|e| format!("unable to lock rqs: {e}"))?;
    rqs.discovery(state.dch_sender.clone())
        .map_err(|e| format!("unable to start discovery: {}", e))
}

#[tauri::command]
pub fn stop_discovery(state: tauri::State<'_, AppState>) {
    info!("stop_discovery");

    if let Ok(mut rqs) = state.rqs.lock() {
        rqs.stop_discovery();
    }
}
