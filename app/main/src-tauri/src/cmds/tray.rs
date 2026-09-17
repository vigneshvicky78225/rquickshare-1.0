use tauri::AppHandle;

#[tauri::command]
pub fn update_tray_status(status: String, app_handle: AppHandle) {
    crate::update_tray_tooltip(&app_handle, &status);
}
