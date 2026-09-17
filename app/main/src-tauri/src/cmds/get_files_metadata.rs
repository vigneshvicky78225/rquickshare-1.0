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

        if path.is_dir() {
            let start_count = results.len();
            collect_files_from_dir(path, path, &mut results, 1000, 0);
            if results.len() == start_count {
                // Empty folder
                let name = path
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_else(|| p.clone());
                results.push(FileMetadataInfo {
                    name,
                    path: p,
                    size: 0,
                    mime: "folder".to_string(),
                    is_dir: true,
                });
            }
        } else {
            let name = path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| p.clone());

            let size = if let Ok(meta) = std::fs::metadata(path) {
                meta.len()
            } else {
                0
            };

            let mime = estimate_mime(path, false);

            results.push(FileMetadataInfo {
                name,
                path: p,
                size,
                mime,
                is_dir: false,
            });
        }
    }

    results
}

fn collect_files_from_dir(
    dir: &Path,
    base_dir: &Path,
    results: &mut Vec<FileMetadataInfo>,
    max_files: usize,
    depth: usize,
) {
    if depth > 10 || results.len() >= max_files {
        return;
    }

    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            if results.len() >= max_files {
                break;
            }
            if let Ok(ft) = entry.file_type() {
                if ft.is_symlink() {
                    continue;
                }
                let p = entry.path();
                if ft.is_dir() {
                    collect_files_from_dir(&p, base_dir, results, max_files, depth + 1);
                } else if ft.is_file() {
                    if let Ok(meta) = entry.metadata() {
                        let name = p
                            .strip_prefix(base_dir)
                            .map(|r| r.to_string_lossy().to_string())
                            .unwrap_or_else(|_| {
                                p.file_name()
                                    .map(|n| n.to_string_lossy().to_string())
                                    .unwrap_or_default()
                            });

                        let mime = estimate_mime(&p, false);

                        results.push(FileMetadataInfo {
                            name,
                            path: p.to_string_lossy().to_string(),
                            size: meta.len(),
                            mime,
                            is_dir: false,
                        });
                    }
                }
            }
        }
    }
}

fn estimate_mime(path: &Path, is_dir: bool) -> String {
    if is_dir {
        return "folder".to_string();
    }

    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "svg" => "image",
        "mp4" | "mkv" | "webm" | "avi" | "mov" => "video",
        "mp3" | "flac" | "wav" | "ogg" | "m4a" | "aac" => "audio",
        "pdf" => "pdf",
        "zip" | "tar" | "gz" | "7z" | "bz2" | "xz" => "archive",
        "txt" | "md" | "json" | "csv" | "xml" | "yaml" | "yml" => "text",
        "doc" | "docx" | "odt" | "rtf" => "document",
        "apk" | "deb" | "rpm" => "package",
        _ => "file",
    }
    .to_string()
}

