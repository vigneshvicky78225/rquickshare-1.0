use rqs_lib::Visibility;

use crate::AppState;

#[tauri::command]
pub fn change_visibility(message: Visibility, state: tauri::State<'_, AppState>) {
    info!("change_visibility: {message:?}");

    if let Ok(mut rqs) = state.rqs.lock() {
        rqs.change_visibility(message);
    }
}
