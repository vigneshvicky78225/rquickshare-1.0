use std::path::Path;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileMetadataInfo {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub mime: String,
    pub is_dir: bool,
}

#[tauri::command]
pub fn get_files_metadata(paths: Vec<String>) -> Vec<FileMetadataInfo> {
    let mut results = Vec::new();

    for p in paths {
        let path = Path::new(&p);
        if !path.exists() {
            continue;
        }

        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| p.clone());

        let is_dir = path.is_dir();
        let size = if let Ok(meta) = std::fs::metadata(path) {
            meta.len()
        } else {
            0
        };

        // Estimate MIME type by extension
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();

        let mime = match ext.as_str() {
            "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "svg" => "image",
            "mp4" | "mkv" | "webm" | "avi" | "mov" => "video",
            "mp3" | "flac" | "wav" | "ogg" | "m4a" | "aac" => "audio",
            "pdf" => "pdf",
            "zip" | "tar" | "gz" | "7z" | "bz2" | "xz" => "archive",
            "txt" | "md" | "json" | "csv" | "xml" | "yaml" | "yml" => "text",
            "doc" | "docx" | "odt" | "rtf" => "document",
            "apk" | "deb" | "rpm" => "package",
            _ => {
                if is_dir {
                    "folder"
                } else {
                    "file"
                }
            }
        }
        .to_string();

        results.push(FileMetadataInfo {
            name,
            path: p,
            size,
            mime,
            is_dir,
        });
    }

    results
}
