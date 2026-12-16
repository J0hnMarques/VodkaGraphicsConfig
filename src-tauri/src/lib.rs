use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use chrono::Local;
use serde::{Deserialize, Serialize};
use sysinfo::{System, CpuRefreshKind, MemoryRefreshKind, RefreshKind};
use tauri::State;

mod app_update;
mod launch;
mod updater;

/// Trava global: só uma atualização (runtime VODKA ou app) roda por vez.
#[derive(Default)]
struct UpdateBusy(AtomicBool);

struct UpdateGuard(Arc<UpdateBusy>);

impl Drop for UpdateGuard {
  fn drop(&mut self) {
    self.0 .0.store(false, Ordering::SeqCst);
  }
}

impl UpdateBusy {
  fn try_acquire(self: &Arc<Self>) -> Result<UpdateGuard, String> {
    self
      .0
      .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
      .map(|_| UpdateGuard(self.clone()))
      .map_err(|_| "Já existe uma atualização em andamento. Aguarde terminar.".to_string())
  }
}

/// The game's executable file name (the Xbox Series title). The official
/// launcher names it this way too.
const GAME_EXE: &str = "game_scarlett_master.exe";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .manage(std::sync::Arc::new(launch::GameState::default()))
    .manage(std::sync::Arc::new(UpdateBusy::default()))
    .invoke_handler(tauri::generate_handler![
      get_hardware_info,
      check_path_exists,
      select_settings_file,
      validate_ini_file,
      load_ini_file,
      save_ini_file,
      create_backup,
      restore_backup,
      list_backups,
      detect_environment,
      launch_game,
      stop_game,
      get_game_status,
      get_app_version,
      check_vodka_update,
      previous_vodka_releases,
      install_vodka_update,
      check_app_update,
      install_app_update,
    ])
    .setup(|_app| {
      app_update::schedule_old_exe_cleanup();
      #[cfg(debug_assertions)]
      {
        use tauri::Manager;
        let window = _app.get_webview_window("main").unwrap();
        window.open_devtools();
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

// ========== Game launch commands ==========

/// Auto-detects the VODKA install: paths, runtimes and launch options,
/// reading the official launcher's `launcher-config.json`.
#[tauri::command]
fn detect_environment() -> Result<launch::VodkaEnvironment, String> {
  Ok(launch::detect_environment())
}

/// Launches the game exactly like the official launcher's Play button.
#[tauri::command]
async fn launch_game(
  state: State<'_, std::sync::Arc<launch::GameState>>,
  app: tauri::AppHandle,
  request: launch::LaunchRequest,
) -> Result<u32, String> {
  let state = state.inner().clone();
  tauri::async_runtime::spawn_blocking(move || launch::launch(&state, &app, &request))
    .await
    .map_err(|e| format!("Erro interno ao lançar o jogo: {e}"))?
}

/// Stops the running game.
#[tauri::command]
async fn stop_game(
  state: State<'_, std::sync::Arc<launch::GameState>>,
  app: tauri::AppHandle,
) -> Result<(), String> {
  let state = state.inner().clone();
  tauri::async_runtime::spawn_blocking(move || launch::stop(&state, &app))
    .await
    .map_err(|e| format!("Erro interno ao encerrar o jogo: {e}"))?
}

/// Current game process status (running? pid).
#[tauri::command]
fn get_game_status(
  state: State<'_, std::sync::Arc<launch::GameState>>,
) -> Result<launch::GameStatus, String> {
  Ok(launch::status(&state))
}

// ========== Update commands ==========

/// Versão atual do VODKA Graphics Control (Cargo.toml / tauri.conf.json).
#[tauri::command]
fn get_app_version() -> String {
  app_update::CURRENT_VERSION.to_string()
}

/// Consulta a release mais recente do runtime VODKA (GitHub + mirror).
#[tauri::command]
async fn check_vodka_update(vodka_exe: Option<String>) -> Result<updater::VodkaUpdateInfo, String> {
  tauri::async_runtime::spawn_blocking(move || updater::check(vodka_exe))
    .await
    .map_err(|error| format!("Erro interno ao verificar atualização do VODKA: {error}"))?
    .map_err(|error| format!("{error:#}"))
}

/// Lista versões estáveis anteriores do runtime VODKA (rollback).
#[tauri::command]
async fn previous_vodka_releases(
  vodka_exe: Option<String>,
) -> Result<Vec<updater::VodkaUpdateInfo>, String> {
  tauri::async_runtime::spawn_blocking(move || updater::previous_releases(vodka_exe))
    .await
    .map_err(|error| format!("Erro interno ao listar versões do VODKA: {error}"))?
    .map_err(|error| format!("{error:#}"))
}

/// Baixa, verifica e instala o runtime VODKA na pasta detectada.
#[tauri::command]
async fn install_vodka_update(
  app: tauri::AppHandle,
  busy: State<'_, Arc<UpdateBusy>>,
  game: State<'_, Arc<launch::GameState>>,
  vodka_exe: Option<String>,
  version: Option<String>,
) -> Result<updater::VodkaUpdateInfo, String> {
  let guard = busy.inner().try_acquire()?;
  if launch::status(&game).running {
    return Err("Pare o jogo antes de instalar uma atualização do VODKA.".to_string());
  }
  tauri::async_runtime::spawn_blocking(move || {
    let _guard = guard;
    updater::install(&app, vodka_exe, version.as_deref())
  })
  .await
  .map_err(|error| format!("Erro interno ao instalar atualização do VODKA: {error}"))?
  .map_err(|error| format!("{error:#}"))
}

/// Consulta releases do próprio VODKA Graphics Control no GitHub.
#[tauri::command]
async fn check_app_update(
  repo: Option<String>,
  token: Option<String>,
) -> Result<app_update::AppUpdateInfo, String> {
  tauri::async_runtime::spawn_blocking(move || app_update::check(repo, token))
    .await
    .map_err(|error| format!("Erro interno ao verificar atualização do app: {error}"))?
    .map_err(|error| format!("{error:#}"))
}

/// Baixa, verifica e instala uma nova versão do app, reiniciando-o.
#[tauri::command]
async fn install_app_update(
  app: tauri::AppHandle,
  busy: State<'_, Arc<UpdateBusy>>,
  game: State<'_, Arc<launch::GameState>>,
  repo: Option<String>,
  token: Option<String>,
) -> Result<app_update::AppUpdateInfo, String> {
  let guard = busy.inner().try_acquire()?;
  if launch::status(&game).running {
    return Err("Pare o jogo antes de atualizar o VODKA Graphics Control.".to_string());
  }
  tauri::async_runtime::spawn_blocking(move || {
    let _guard = guard;
    app_update::install(&app, repo, token)
  })
  .await
  .map_err(|error| format!("Erro interno ao instalar atualização do app: {error}"))?
  .map_err(|error| format!("{error:#}"))
}

// ========== Existing hardware monitoring ==========

use wmi::{COMLibrary, WMIConnection};

#[derive(Deserialize, Debug)]
struct Win32_VideoController {
    #[serde(rename = "Name")]
    name: Option<String>,
    #[serde(rename = "AdapterRAM")]
    adapter_ram: Option<u64>,
}

#[tauri::command]
async fn get_hardware_info() -> Result<HardwareInfo, String> {
  let mut sys = System::new_with_specifics(
    RefreshKind::nothing()
      .with_cpu(CpuRefreshKind::everything())
      .with_memory(MemoryRefreshKind::everything()),
  );
  sys.refresh_all();

  let cpu_name = sys.cpus().first()
    .map(|c| c.brand().to_string())
    .unwrap_or_else(|| "Unknown CPU".to_string());

  let cpu_cores = System::physical_core_count().unwrap_or(sys.cpus().len()) as u32;
  let cpu_threads = sys.cpus().len() as u32;
  let cpu_usage = sys.global_cpu_usage();

  let ram_total = sys.total_memory() / 1024 / 1024; // MB
  let ram_used = sys.used_memory() / 1024 / 1024;
  let ram_free = ram_total.saturating_sub(ram_used);

  // Get GPU info via WMI
  let mut gpu_name = "Unknown GPU".to_string();
  let mut vram_total = 0u64;

  if let Ok(com_lib) = COMLibrary::new() {
      if let Ok(wmi_con) = WMIConnection::new(com_lib.into()) {
          let results: Vec<Win32_VideoController> = wmi_con.query().unwrap_or_default();
          if let Some(gpu) = results.first() {
              gpu_name = gpu.name.clone().unwrap_or_else(|| "Unknown GPU".to_string());
              vram_total = gpu.adapter_ram.unwrap_or(0) / 1024 / 1024; // MB
          }
      }
  }

  Ok(HardwareInfo {
    gpu_name,
    gpu_memory_total: vram_total,
    gpu_memory_free: 0,
    gpu_memory_used: 0,
    gpu_utilization: 0.0f32,
    gpu_temperature: 0,
    cpu_name,
    cpu_utilization: cpu_usage as f32,
    cpu_temperature: 0,
    cpu_cores,
    cpu_threads,
    ram_total: ram_total as u64,
    ram_free: ram_free as u64,
    ram_used: ram_used as u64,
    vram_total,
    vram_free: 0,
    vram_used: 0,
    last_update: Local::now().into(),
  })
}

#[tauri::command]
async fn check_path_exists(path: String) -> Result<bool, String> {
  Ok(Path::new(&path).exists())
}

// ========== Settings file selection ==========

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SelectedFileResult {
  path: String,
  directory: String,
  exists: bool,
}

#[tauri::command]
async fn select_settings_file() -> Result<SelectedFileResult, String> {
  // File selection is handled in the frontend via the dialog plugin.
  // After selection, call validate_ini_file with the chosen path.
  Err("Use frontend dialog to select file, then call validate_ini_file with the path".to_string())
}

// ========== INI validation ==========

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ValidationResult {
  valid: bool,
  path: String,
  error: Option<String>,
}

#[tauri::command]
async fn validate_ini_file(path: String) -> Result<ValidationResult, String> {
  let p = Path::new(&path);
  if !p.exists() {
    return Ok(ValidationResult {
      valid: false,
      path,
      error: Some("Arquivo não encontrado".to_string()),
    });
  }
  if !p.is_file() {
    return Ok(ValidationResult {
      valid: false,
      path,
      error: Some("O caminho não é um arquivo".to_string()),
    });
  }
  // Check extension
  if p.extension().and_then(|e| e.to_str()) != Some("ini") {
    return Ok(ValidationResult {
      valid: false,
      path,
      error: Some("O arquivo não é um arquivo .ini".to_string()),
    });
  }
  // Check readability by attempting metadata
  match std::fs::metadata(p) {
    Ok(_) => Ok(ValidationResult {
      valid: true,
      path,
      error: None,
    }),
    Err(e) => Ok(ValidationResult {
      valid: false,
      path,
      error: Some(format!("Não é possível ler o arquivo: {}", e)),
    }),
  }
}

// ========== INI parsing ==========

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LoadIniResult {
  picture: HashMap<String, serde_json::Value>,
  untested: HashMap<String, serde_json::Value>,
}

#[tauri::command]
async fn load_ini_file(path: String) -> Result<LoadIniResult, String> {
  let content = std::fs::read_to_string(&path)
    .map_err(|e| format!("Erro ao ler arquivo: {}", e))?;

  let mut picture: HashMap<String, serde_json::Value> = HashMap::new();
  let mut untested: HashMap<String, serde_json::Value> = HashMap::new();
  let mut current_section: Option<String> = None;

  for line in content.lines() {
    let trimmed = line.trim();

    // Skip empty lines and comments
    if trimmed.is_empty() || trimmed.starts_with(';') {
      continue;
    }

    // Section header
    if trimmed.starts_with('[') && trimmed.ends_with(']') {
      let section = trimmed[1..trimmed.len() - 1].trim().to_string();
      current_section = Some(section);
      continue;
    }

    // Key = value
    if let Some(eq_idx) = trimmed.find('=') {
      let key = trimmed[..eq_idx].trim();

      if key.is_empty() {
        continue;
      }

      // Split the value from any inline comment ("value ; comment").
      // Comments start with ';'. This keeps the displayed value clean.
      let raw_value = trimmed[eq_idx + 1..].trim();
      let value = match raw_value.find(';') {
        Some(idx) => raw_value[..idx].trim(),
        None => raw_value,
      };

      if value.is_empty() {
        continue;
      }

      let parsed = parse_ini_value(value);

      match current_section.as_deref() {
        Some("picture") => {
          picture.insert(key.to_string(), parsed);
        }
        Some("untested") => {
          untested.insert(key.to_string(), parsed);
        }
        _ => {}
      }
    }
  }

  Ok(LoadIniResult { picture, untested })
}

fn parse_ini_value(value: &str) -> serde_json::Value {
  let lower = value.to_lowercase();
  if lower == "on" {
    return serde_json::Value::String("on".to_string());
  }
  if lower == "off" {
    return serde_json::Value::String("off".to_string());
  }
  if lower == "true" {
    return serde_json::Value::Bool(true);
  }
  if lower == "false" {
    return serde_json::Value::Bool(false);
  }
  // "default" keeps its own value (the frontend uses it as-is)
  if lower == "default" {
    return serde_json::Value::String("default".to_string());
  }
  // Try number
  if let Ok(num) = value.parse::<i64>() {
    return serde_json::Value::Number(num.into());
  }
  if let Ok(num) = value.parse::<f64>() {
    return serde_json::json!(num);
  }
  serde_json::Value::String(value.to_string())
}

// ========== INI saving ==========

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveIniRequest {
  path: String,
  picture: HashMap<String, serde_json::Value>,
  untested: HashMap<String, serde_json::Value>,
}

#[tauri::command]
async fn save_ini_file(request: SaveIniRequest) -> Result<String, String> {
  let path = Path::new(&request.path);

  // Backup existing file before saving
  if path.exists() {
    let timestamp = Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_dir = path.parent()
      .unwrap_or(Path::new("."))
      .join("settings_backups");
    let _ = std::fs::create_dir_all(&backup_dir);
    let backup_name = format!("backup_{}.ini", timestamp);
    let backup_path = backup_dir.join(&backup_name);
    let _ = std::fs::copy(path, &backup_path);
  }

  // Preserve sections that are not [picture]/[untested] from the original file
  let original_content = std::fs::read_to_string(path).unwrap_or_default();
  let preserved_sections = extract_other_sections(&original_content);

  // Generate INI content
  let mut content = String::new();
  content.push_str("; ============================================================\n");
  content.push_str("; VODKA Settings - Managed by VODKA Graphics Control\n");
  content.push_str(&format!("; Generated: {}\n", Local::now().to_rfc3339()));
  content.push_str("; ============================================================\n\n");

  content.push_str("; Section: picture\n[picture]\n");
  for (key, value) in &request.picture {
    let val_str = value_to_ini_string(value);
    content.push_str(&format!("{} = {}\n", key, val_str));
  }

  content.push_str("\n[untested]\n");
  for (key, value) in &request.untested {
    let val_str = value_to_ini_string(value);
    content.push_str(&format!("{} = {}\n", key, val_str));
  }

  // Append preserved sections (comments and unknown sections)
  if !preserved_sections.is_empty() {
    content.push('\n');
    for section in &preserved_sections {
      content.push_str(section);
      content.push('\n');
    }
  }

  std::fs::write(path, &content)
    .map_err(|e| format!("Erro ao salvar arquivo: {}", e))?;

  Ok(format!("Configuração salva com sucesso em {}", path.display()))
}

/// Returns the raw text blocks of every section that is not [picture] or [untested],
/// preserving comments and unknown sections from the original file.
fn extract_other_sections(content: &str) -> Vec<String> {
  let mut result = Vec::new();
  let mut current: Option<String> = None;

  for line in content.lines() {
    let trimmed = line.trim();
    if trimmed.starts_with('[') && trimmed.ends_with(']') {
      // Flush the previous section
      if let Some(section) = current.take() {
        result.push(section);
      }
      let section_name = trimmed[1..trimmed.len() - 1].trim().to_lowercase();
      if section_name == "picture" || section_name == "untested" {
        current = None;
      } else {
        current = Some(line.to_string());
      }
    } else if let Some(section) = current.as_mut() {
      section.push('\n');
      section.push_str(line);
    }
    // Header comments / lines before the first section are not preserved
  }

  if let Some(section) = current.take() {
    result.push(section);
  }

  result
}

fn value_to_ini_string(value: &serde_json::Value) -> String {
  match value {
    serde_json::Value::String(s) => s.clone(),
    serde_json::Value::Bool(b) => if *b { "on".to_string() } else { "off".to_string() },
    serde_json::Value::Number(n) => n.to_string(),
    _ => value.to_string(),
  }
}

// ========== Backup operations ==========

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackupRequest {
  config_path: String,
  backup_name: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupResult {
  backup_path: String,
}

#[tauri::command]
async fn create_backup(request: BackupRequest) -> Result<BackupResult, String> {
  let config_path = Path::new(&request.config_path);
  if !config_path.exists() {
    return Err("Arquivo de configuração não encontrado para backup".to_string());
  }

  let backup_dir = config_path.parent()
    .unwrap_or(Path::new("."))
    .join("settings_backups");
  std::fs::create_dir_all(&backup_dir)
    .map_err(|e| format!("Erro ao criar diretório de backup: {}", e))?;

  let timestamp = Local::now().format("%Y%m%d_%H%M%S").to_string();
  let name = request.backup_name
    .map(|n| format!("{}_{}", n, timestamp))
    .unwrap_or_else(|| format!("backup_{}", timestamp));
  let backup_name = format!("{}.ini", name);
  let backup_path = backup_dir.join(&backup_name);

  std::fs::copy(config_path, &backup_path)
    .map_err(|e| format!("Erro ao criar backup: {}", e))?;

  Ok(BackupResult {
    backup_path: backup_path.to_string_lossy().to_string(),
  })
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RestoreRequest {
  config_path: String,
  backup_path: String,
}

#[tauri::command]
async fn restore_backup(request: RestoreRequest) -> Result<String, String> {
  let config_path = Path::new(&request.config_path);
  let backup_path = Path::new(&request.backup_path);

  if !backup_path.exists() {
    return Err(format!("Backup não encontrado: {}", backup_path.display()));
  }

  // Backup current config before restore
  if config_path.exists() {
    let timestamp = Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_dir = config_path.parent()
      .unwrap_or(Path::new("."))
      .join("settings_backups");
    let _ = std::fs::create_dir_all(&backup_dir);
    let before_restore = backup_dir.join(format!("before_restore_{}.ini", timestamp));
    let _ = std::fs::copy(config_path, &before_restore);
  }

  std::fs::copy(backup_path, config_path)
    .map_err(|e| format!("Erro ao restaurar backup: {}", e))?;

  Ok(format!("Backup restaurado com sucesso em {}", config_path.display()))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupInfo {
  name: String,
  path: String,
  timestamp: String,
  size: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ListBackupsRequest {
  config_path: String,
}

#[tauri::command]
async fn list_backups(request: ListBackupsRequest) -> Result<Vec<BackupInfo>, String> {
  let config_path = Path::new(&request.config_path);
  let backup_dir = config_path.parent()
    .unwrap_or(Path::new("."))
    .join("settings_backups");

  if !backup_dir.exists() {
    return Ok(Vec::new());
  }

  let mut backups = Vec::new();
  let entries = std::fs::read_dir(&backup_dir)
    .map_err(|e| format!("Erro ao ler diretório de backup: {}", e))?;

  for entry in entries.flatten() {
    let file_name = entry.file_name().to_string_lossy().to_string();
    if file_name.starts_with("backup_") && file_name.ends_with(".ini") {
      let metadata = entry.metadata()
        .map_err(|e| format!("Erro ao ler metadados: {}", e))?;
      let size = metadata.len();

      // Extract timestamp from backup_YYYYMMDD_HHMMSS.ini
      let timestamp_str = file_name
        .strip_prefix("backup_")
        .and_then(|s| s.strip_suffix(".ini"))
        .unwrap_or(&file_name);

      let display_timestamp = if timestamp_str.len() >= 15 {
        // Format: YYYYMMDD_HHMMSS
        let d = &timestamp_str[0..8];
        let t = &timestamp_str[9..15];
        format!("{} {}:{}", d, &t[0..2], &t[2..4])
      } else {
        timestamp_str.to_string()
      };

      backups.push(BackupInfo {
        name: file_name.replace(".ini", ""),
        path: entry.path().to_string_lossy().to_string(),
        timestamp: display_timestamp,
        size,
      });
    }
  }

  backups.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
  Ok(backups)
}

// ========== Types ==========

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct HardwareInfo {
  gpu_name: String,
  gpu_memory_total: u64,
  gpu_memory_free: u64,
  gpu_memory_used: u64,
  gpu_utilization: f32,
  gpu_temperature: u32,
  cpu_name: String,
  cpu_utilization: f32,
  cpu_temperature: u32,
  cpu_cores: u32,
  cpu_threads: u32,
  ram_total: u64,
  ram_free: u64,
  ram_used: u64,
  vram_total: u64,
  vram_free: u64,
  vram_used: u64,
  last_update: chrono::DateTime<chrono::Local>,
}

// ========== Tests ==========

#[cfg(test)]
mod tests {
  use super::*;

  fn strip_comment(raw: &str) -> &str {
    // Espelha a lógica de extração do valor sem comentário inline
    let value = raw.trim();
    match value.find(';') {
      Some(idx) => value[..idx].trim(),
      None => value,
    }
  }

  #[test]
  fn inline_comment_is_removed_from_value() {
    assert_eq!(strip_comment("ultra          ; +10 MB only"), "ultra");
    assert_eq!(strip_comment("high            ; console"), "high");
    assert_eq!(strip_comment("1024   ; Quality preset"), "1024");
  }

  #[test]
  fn value_without_comment_is_kept() {
    assert_eq!(strip_comment("dlss"), "dlss");
    assert_eq!(strip_comment("1.5"), "1.5");
  }

  #[test]
  fn default_value_is_kept_as_default() {
    // "default" não deve virar "on"
    let val = parse_ini_value("default");
    assert_eq!(val, serde_json::Value::String("default".to_string()));
  }

  #[test]
  fn on_off_parse_correctly() {
    assert_eq!(parse_ini_value("on"), serde_json::Value::String("on".to_string()));
    assert_eq!(parse_ini_value("off"), serde_json::Value::String("off".to_string()));
    assert_eq!(parse_ini_value("true"), serde_json::Value::Bool(true));
    assert_eq!(parse_ini_value("false"), serde_json::Value::Bool(false));
  }

  #[test]
  fn numbers_parse_as_numbers() {
    assert_eq!(parse_ini_value("60"), serde_json::json!(60));
    assert_eq!(parse_ini_value("1.5"), serde_json::json!(1.5));
    assert_eq!(parse_ini_value("0.25"), serde_json::json!(0.25));
  }

  #[test]
  fn other_sections_are_preserved() {
    let content = "\
; header
[picture]
a = 1

[untested]
b = 2

[graphics]
quality = high
; comment inside section

[network]
port = 8080
";
    let preserved = extract_other_sections(content);
    assert_eq!(preserved.len(), 2, "deve preservar [graphics] e [network]");
    assert!(preserved[0].contains("quality = high"));
    assert!(preserved[0].contains("; comment inside section"));
    assert!(preserved[1].contains("port = 8080"));
  }
}
