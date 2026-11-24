use serde::{Deserialize, Serialize};
use std::io::Write;
use std::path::PathBuf;
use std::process::Command;

#[derive(Serialize, Deserialize, Clone)]
pub struct Game {
    pub id: String,
    pub title: String,
    pub cover_url: String,
    pub exe_relative_path: String,
    pub version: String,
    pub install_path: String,
    pub size_mb: u64,
}

#[tauri::command]
fn launch_game(install_path: String, exe_relative: String) -> Result<(), String> {
    let exe = PathBuf::from(&install_path).join(&exe_relative);
    let exe_str = exe.to_str().ok_or("Invalid path")?;

    Command::new(exe_str)
        .spawn()
        .map_err(|e| format!("Failed to launch {}: {}", exe_str, e))?;

    Ok(())
}

#[tauri::command]
async fn download_game(game: Game) -> Result<f64, String> {
    let dest = PathBuf::from(&game.install_path);
    std::fs::create_dir_all(&dest).map_err(|e| e.to_string())?;

    let url = format!(
        "https://cdn.bizfactory.com/games/{}/v{}.zip",
        game.id, game.version
    );

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(3600))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    let total = resp.content_length().unwrap_or(0) as f64;

    let zip_path = dest.join("game.zip");
    let mut file = std::fs::File::create(&zip_path).map_err(|e| e.to_string())?;

    let mut stream = resp.bytes_stream();
    use futures_util::StreamExt;
    let mut downloaded: f64 = 0.0;

    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| e.to_string())?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        downloaded += chunk.len() as f64;
    }

    file.flush().map_err(|e| e.to_string())?;
    drop(file);

    let file = std::fs::File::open(&zip_path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
    archive
        .extract(&dest)
        .map_err(|e| format!("Extraction failed: {}", e))?;

    let _ = std::fs::remove_file(&zip_path);

    Ok(downloaded)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![launch_game, download_game])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
