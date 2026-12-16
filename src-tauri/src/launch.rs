//! Game launch engine: reproduces exactly what the official VODKA launcher
//! does when the user presses Play — detect the environment from the
//! launcher's own `launcher-config.json`, build the `vodka.exe run ...`
//! command with all LARP_* environment variables, spawn it, stream its
//! output to the frontend and monitor the process.

use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use crate::GAME_EXE;

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------

/// The spawned `vodka.exe` child, if the game is running.
pub struct GameState {
    pub child: Mutex<Option<Child>>,
    pub pid: AtomicU32,
}

impl Default for GameState {
    fn default() -> Self {
        Self {
            child: Mutex::new(None),
            pid: AtomicU32::new(0),
        }
    }
}

// ---------------------------------------------------------------------------
// Environment detection (reads the official launcher's config)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherConfig {
    paths: Option<LauncherPaths>,
    launch: Option<LauncherLaunch>,
    theme: Option<LauncherTheme>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherPaths {
    game_dir: Option<String>,
    larp_exe: Option<String>,
    data_dir: Option<String>,
    cache_dir: Option<String>,
    bindings: Option<String>,
    shader_replace: Option<String>,
    mods_dir: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherLaunch {
    console: Option<String>,
    resolution: Option<String>,
    skip_intro: Option<bool>,
    stream_budget: Option<u64>,
    card_budget: Option<u64>,
    kept_mips_mb: Option<u64>,
    ultimate_edition: Option<bool>,
    vice_city_pack: Option<bool>,
    dlss_preset: Option<String>,
    dlss_int8: Option<String>,
    rt: Option<String>,
    mip_bias: Option<f32>,
    subrender_workers: Option<u8>,
    lazy_pipelines: Option<bool>,
    prepare_mode: Option<String>,
    perf_overlay: Option<bool>,
    hide_pipeline_banner: Option<bool>,
    auto_minimize: Option<bool>,
    game_language: Option<String>,
    ultrawide: Option<bool>,
    disable_native_mods: Option<bool>,
    allow_tearing: Option<bool>,
    vsync: Option<bool>,
    async_compute: Option<bool>,
    weather_fix: Option<bool>,
    rain_fix: Option<bool>,
    gpu_crash_diagnostics: Option<bool>,
    ds_input: Option<String>,
    ds_triggers: Option<bool>,
    ds_trigger_strength: Option<String>,
    ds_lightbar: Option<String>,
    ds_haptics: Option<bool>,
    dstorage_cache_gb: Option<u64>,
    use_mfg_unlocker: Option<bool>,
    mfg_unlocker: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherTheme {
    preset: Option<String>,
}

/// Everything the frontend needs to know about the current VODKA install.
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VodkaEnvironment {
    pub found: bool,
    pub config_path: Option<String>,
    // Paths
    pub game_dir: Option<String>,
    pub game_exe: Option<String>,
    pub vodka_exe: Option<String>,
    pub cache_dir: Option<String>,
    pub data_dir: Option<String>,
    pub bindings: Option<String>,
    pub shader_replace: Option<String>,
    pub settings_ini: Option<String>,
    pub mods_dir: Option<String>,
    // Runtimes
    pub dlss_path: Option<String>,
    pub fsr_path: Option<String>,
    pub xess_path: Option<String>,
    pub streamline_dir: Option<String>,
    pub mfg_unlocker: Option<String>,
    // Launch options (with defaults matching the official launcher)
    pub console: String,
    pub resolution: Option<String>,
    pub skip_intro: bool,
    pub stream_budget: Option<u64>,
    pub card_budget: Option<u64>,
    pub ultimate_edition: bool,
    pub vice_city_pack: bool,
    pub dlss_preset: Option<String>,
    pub rt: String,
    pub subrender_workers: Option<u8>,
    pub lazy_pipelines: bool,
    pub perf_overlay: bool,
    pub hide_pipeline_banner: bool,
    pub game_language: Option<String>,
    pub ultrawide: bool,
    pub allow_tearing: bool,
    pub vsync: bool,
    pub async_compute: bool,
    pub use_mfg_unlocker: bool,
    pub overlay_theme: String,
    // Opções do launcher oficial que também viram variável de ambiente
    pub weather_fix: bool,
    pub rain_fix: bool,
    pub gpu_crash_diagnostics: bool,
    pub disable_native_mods: bool,
    pub dlss_int8: String,
    pub dlss_int8_dir: Option<String>,
    pub mip_bias: Option<f32>,
    pub kept_mips_mb: Option<u64>,
    pub dstorage_cache_gb: Option<u64>,
    pub ds_input: String,
    pub ds_triggers: bool,
    pub ds_haptics: bool,
    pub ds_trigger_strength: String,
    pub ds_lightbar: String,
}

/// Candidate locations for the launcher's own configuration file.
fn config_candidates() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(apd) = std::env::var("APPDATA") {
        out.push(Path::new(&apd).join("app.skuza.vodka").join("launcher-config.json"));
        out.push(Path::new(&apd).join("larp").join("launcher-config.json"));
    }
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        out.push(Path::new(&local).join("app.skuza.vodka").join("launcher-config.json"));
        out.push(Path::new(&local).join("larp").join("launcher-config.json"));
    }
    out
}

/// Tries to read the official launcher's configuration.
fn read_launcher_config() -> Option<(PathBuf, LauncherConfig)> {
    for candidate in config_candidates() {
        if candidate.is_file() {
            if let Ok(text) = std::fs::read_to_string(&candidate) {
                if let Ok(cfg) = serde_json::from_str::<LauncherConfig>(&text) {
                    return Some((candidate, cfg));
                }
            }
        }
    }
    None
}

/// Where the runtimes live: beside vodka.exe, or in the game's bin folder.
fn resolve_runtime_dir(root: &Path, game_dir: &Path, subdir: &str, marker: &str) -> Option<PathBuf> {
    let candidates = [root.join(subdir), game_dir.join("bin").join(subdir)];
    candidates.into_iter().find(|dir| dir.join(marker).is_file())
}

fn existing_path(value: &Option<String>) -> Option<PathBuf> {
    value.as_ref().filter(|s| !s.is_empty()).map(PathBuf::from)
}

/// Builds the full environment snapshot from the launcher config (or from
/// the current process environment as a fallback).
pub fn detect_environment() -> VodkaEnvironment {
    let mut env = VodkaEnvironment {
        found: false,
        ..Default::default()
    };

    let (config_path, cfg) = match read_launcher_config() {
        Some(found) => found,
        None => {
            // Fallback: derive from environment variables, if present.
            let game_dir = std::env::var_os("LARP_GAME_DIR").map(PathBuf::from);
            let vodka_exe = std::env::var_os("LARP_EXE")
                .map(PathBuf::from)
                .or_else(|| game_dir.as_ref().map(|g| g.join(GAME_EXE)));
            if let Some(gd) = game_dir {
                env.game_dir = Some(gd.display().to_string());
                env.game_exe = Some(gd.join(GAME_EXE).display().to_string());
            }
            if let Some(ve) = vodka_exe {
                env.vodka_exe = Some(ve.display().to_string());
            }
            env.found = env.game_dir.is_some() && env.vodka_exe.is_some();
            env.console = "series-s".to_string();
            env.rt = "hardware".to_string();
            env.overlay_theme = "ember".to_string();
            return env;
        }
    };

    env.found = true;
    env.config_path = Some(config_path.display().to_string());

    let paths = cfg.paths.unwrap_or_default();
    let launch = cfg.launch.unwrap_or_default();
    let theme = cfg.theme.unwrap_or_default();

    // --- Paths ---
    if let Some(gd) = existing_path(&paths.game_dir) {
        env.game_dir = Some(gd.display().to_string());
        env.game_exe = Some(gd.join(GAME_EXE).display().to_string());
    }
    if let Some(ve) = existing_path(&paths.larp_exe) {
        env.vodka_exe = Some(ve.display().to_string());
    }
    if let Some(cd) = existing_path(&paths.cache_dir) {
        env.cache_dir = Some(cd.display().to_string());
    }
    if let Some(dd) = existing_path(&paths.data_dir) {
        env.data_dir = Some(dd.display().to_string());
        env.settings_ini = Some(dd.join("settings.ini").display().to_string());
    }
    if let Some(b) = existing_path(&paths.bindings) {
        if b.is_file() {
            env.bindings = Some(b.display().to_string());
        }
    }
    if let Some(m) = existing_path(&paths.mods_dir) {
        env.mods_dir = Some(m.display().to_string());
    }

    // --- Root (beside vodka.exe) ---
    let root = env
        .vodka_exe
        .as_ref()
        .and_then(|v| Path::new(v).parent().map(Path::to_owned));

    // --- shader-replace ---
    let shader_replace = existing_path(&paths.shader_replace)
        .filter(|p| p.is_dir())
        .or_else(|| root.as_ref().map(|r| r.join("shader-replace")).filter(|p| p.is_dir()));
    if let Some(sr) = shader_replace {
        env.shader_replace = Some(sr.display().to_string());
    }

    // --- Runtimes ---
    let game_dir = existing_path(&paths.game_dir);
    if let (Some(root), Some(gd)) = (root.as_ref(), game_dir.as_ref()) {
        if let Some(dir) = resolve_runtime_dir(root, gd, "dlss", "nvngx_dlss.dll") {
            env.dlss_path = Some(dir.display().to_string());
        }
        if let Some(dir) = resolve_runtime_dir(root, gd, "fsr", "amd_fidelityfx_loader_dx12.dll") {
            env.fsr_path = Some(dir.display().to_string());
        }
        if let Some(dir) = resolve_runtime_dir(root, gd, "xess", "libxess.dll")
            .or_else(|| resolve_runtime_dir(root, gd, "xess", "libxess_fg.dll"))
        {
            env.xess_path = Some(dir.display().to_string());
        }
        if let Some(dir) = resolve_runtime_dir(root, gd, "streamline", "sl.interposer.dll") {
            env.streamline_dir = Some(dir.display().to_string());
        }
        if let Some(dir) = resolve_runtime_dir(root, gd, "dlss-int8", "dlssg_sm86.dll") {
            env.dlss_int8_dir = Some(dir.display().to_string());
        }
        let use_mfg = launch.use_mfg_unlocker.unwrap_or(true);
        let has_streamline = env.streamline_dir.is_some();
        if use_mfg && has_streamline {
            let mfg = existing_path(&launch.mfg_unlocker)
                .filter(|p| p.is_file())
                .or_else(|| {
                    [root.join("mfg").join("MFGUnlocker.dll"), gd.join("bin").join("mfg").join("MFGUnlocker.dll")]
                        .into_iter()
                        .find(|p| p.is_file())
                });
            if let Some(m) = mfg {
                env.mfg_unlocker = Some(m.display().to_string());
            }
        }
        env.use_mfg_unlocker = use_mfg && env.mfg_unlocker.is_some();
    }

    // --- Launch options ---
    env.console = launch
        .console
        .unwrap_or_else(|| "series-s".to_string());
    env.resolution = launch.resolution.filter(|v| !v.is_empty() && v != "default");
    env.skip_intro = launch.skip_intro.unwrap_or(false);
    env.stream_budget = launch.stream_budget;
    env.card_budget = launch.card_budget;
    env.ultimate_edition = launch.ultimate_edition.unwrap_or(false);
    env.vice_city_pack = launch.vice_city_pack.unwrap_or(false);
    env.dlss_preset = launch.dlss_preset.filter(|v| !v.is_empty() && v != "default");
    env.rt = launch.rt.unwrap_or_else(|| "hardware".to_string());
    env.subrender_workers = launch.subrender_workers.filter(|v| *v > 0);
    env.lazy_pipelines = launch.lazy_pipelines.unwrap_or(false);
    env.perf_overlay = launch.perf_overlay.unwrap_or(false);
    env.hide_pipeline_banner = launch.hide_pipeline_banner.unwrap_or(false);
    env.game_language = launch.game_language.filter(|v| !v.is_empty() && v != "auto");
    env.ultrawide = launch.ultrawide.unwrap_or(false);
    env.allow_tearing = launch.allow_tearing.unwrap_or(false);
    env.vsync = launch.vsync.unwrap_or(false);
    env.async_compute = launch.async_compute.unwrap_or(true);
    env.overlay_theme = theme.preset.unwrap_or_else(|| "ember".to_string());

    // Opções que o launcher oficial aplica como LARP_* e que faltavam aqui.
    env.weather_fix = launch.weather_fix.unwrap_or(false);
    env.rain_fix = launch.rain_fix.unwrap_or(false);
    env.gpu_crash_diagnostics = launch.gpu_crash_diagnostics.unwrap_or(false);
    env.disable_native_mods = launch.disable_native_mods.unwrap_or(false);
    env.dlss_int8 = launch
        .dlss_int8
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "off".to_string());
    env.mip_bias = launch.mip_bias;
    env.kept_mips_mb = launch.kept_mips_mb;
    env.dstorage_cache_gb = launch.dstorage_cache_gb;
    env.ds_input = launch.ds_input.unwrap_or_else(|| "auto".to_string());
    env.ds_triggers = launch.ds_triggers.unwrap_or(false);
    env.ds_haptics = launch.ds_haptics.unwrap_or(false);
    env.ds_trigger_strength = launch
        .ds_trigger_strength
        .unwrap_or_else(|| "off".to_string());
    env.ds_lightbar = launch.ds_lightbar.unwrap_or_else(|| "off".to_string());

    env
}

// ---------------------------------------------------------------------------
// Launch
// ---------------------------------------------------------------------------

/// What the frontend may override before launching. Everything is optional:
/// unset fields keep the detected value.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchRequest {
    pub game_dir: Option<String>,
    pub vodka_exe: Option<String>,
    pub cache_dir: Option<String>,
    pub data_dir: Option<String>,
    pub console: Option<String>,
    pub resolution: Option<String>,
    pub skip_intro: Option<bool>,
    pub card_budget: Option<u64>,
    pub stream_budget: Option<u64>,
    pub ultimate_edition: Option<bool>,
    pub vice_city_pack: Option<bool>,
    pub dlss_preset: Option<String>,
    pub rt: Option<String>,
    pub subrender_workers: Option<u8>,
    pub use_mfg_unlocker: Option<bool>,
    pub ultrawide: Option<bool>,
    pub vsync: Option<bool>,
    pub async_compute: Option<bool>,
    pub allow_tearing: Option<bool>,
    pub lazy_pipelines: Option<bool>,
    pub perf_overlay: Option<bool>,
    pub hide_pipeline_banner: Option<bool>,
    pub game_language: Option<String>,
    pub weather_fix: Option<bool>,
    pub rain_fix: Option<bool>,
    pub gpu_crash_diagnostics: Option<bool>,
    pub disable_native_mods: Option<bool>,
    pub dlss_int8: Option<String>,
    pub mip_bias: Option<f32>,
    pub kept_mips_mb: Option<u64>,
    pub dstorage_cache_gb: Option<u64>,
    pub ds_input: Option<String>,
    pub ds_triggers: Option<bool>,
    pub ds_haptics: Option<bool>,
    pub ds_trigger_strength: Option<String>,
    pub ds_lightbar: Option<String>,
    /// Overrides LARP_* vindos da aba Ambiente (vencem o settings.ini).
    pub extra_env: Option<HashMap<String, String>>,
}

/// The LARP_* environment keys the launcher manages: cleared before each
/// launch so stale values from the environment cannot leak into the game.
const MANAGED_LARP_ENV_KEYS: &[&str] = &[
    "LARP_LOG",
    "LARP_GAME_DIR",
    "LARP_CACHE_DIR",
    "LARP_SHADER_REPLACE",
    "LARP_DATA_DIR",
    "LARP_DLSS_PATH",
    "LARP_FSR_PATH",
    "LARP_XESS_PATH",
    "LARP_STREAMLINE_DIR",
    "LARP_MNK_BINDINGS",
    "LARP_OVERLAY_THEME",
    "LARP_MFG_UNLOCKER",
    "LARP_DLSS_PRESET",
    "LARP_OWNED",
    "LARP_RT",
    "LARP_SUBRENDER_WORKERS",
    "LARP_LAZY_PIPELINES",
    "LARP_PERF_OVERLAY",
    "LARP_HIDE_PIPELINE_BANNER",
    "LARP_GAME_LANGUAGE",
    "LARP_ULTRAWIDE",
    "LARP_NO_TEARING",
    "LARP_VSYNC",
    "LARP_ASYNC_COMPUTE",
    "LARP_DS_TRIGGERS",
    "LARP_DS_HAPTICS",
    "LARP_DS_TRIGGER_STRENGTH",
    "LARP_DS_LIGHTBAR",
    "LARP_MIP_BIAS",
    "LARP_KEPT_MIPS_MB",
    "LARP_DSTORAGE_CACHE_GB",
    "LARP_MODS_DIR",
    "LARP_NO_MODS",
    "LARP_WEATHER_FIX",
    "LARP_RAIN_FIX",
    "LARP_DLSS_INT8",
    "LARP_DLSS_INT8_DIR",
    "LARP_DUALSENSE",
    "LARP_DS_SDL",
];

fn clear_managed_larp_env(child: &mut Command) {
    for key in MANAGED_LARP_ENV_KEYS {
        child.env_remove(key);
    }
}

/// Merges detected environment with user overrides.
fn merge(env: &VodkaEnvironment, req: &LaunchRequest) -> VodkaEnvironment {
    let mut merged = env.clone();
    if req.game_dir.is_some() {
        merged.game_dir = req.game_dir.clone();
        merged.game_exe = req.game_dir.as_ref().map(|g| Path::new(g).join(GAME_EXE).display().to_string());
    }
    if req.vodka_exe.is_some() {
        merged.vodka_exe = req.vodka_exe.clone();
    }
    if req.cache_dir.is_some() {
        merged.cache_dir = req.cache_dir.clone();
    }
    if req.data_dir.is_some() {
        merged.data_dir = req.data_dir.clone();
        merged.settings_ini = req.data_dir.as_ref().map(|d| Path::new(d).join("settings.ini").display().to_string());
    }
    if req.console.is_some() {
        merged.console = req.console.clone().unwrap();
    }
    if req.resolution.is_some() {
        merged.resolution = req.resolution.clone();
    }
    if req.skip_intro.is_some() {
        merged.skip_intro = req.skip_intro.unwrap();
    }
    if req.card_budget.is_some() {
        merged.card_budget = req.card_budget;
    }
    if req.stream_budget.is_some() {
        merged.stream_budget = req.stream_budget;
    }
    if req.ultimate_edition.is_some() {
        merged.ultimate_edition = req.ultimate_edition.unwrap();
    }
    if req.vice_city_pack.is_some() {
        merged.vice_city_pack = req.vice_city_pack.unwrap();
    }
    if req.dlss_preset.is_some() {
        merged.dlss_preset = req.dlss_preset.clone();
    }
    if req.rt.is_some() {
        merged.rt = req.rt.clone().unwrap();
    }
    if req.subrender_workers.is_some() {
        merged.subrender_workers = req.subrender_workers;
    }
    if req.use_mfg_unlocker.is_some() {
        merged.use_mfg_unlocker = req.use_mfg_unlocker.unwrap();
    }
    if req.ultrawide.is_some() {
        merged.ultrawide = req.ultrawide.unwrap();
    }
    if req.vsync.is_some() {
        merged.vsync = req.vsync.unwrap();
    }
    if req.async_compute.is_some() {
        merged.async_compute = req.async_compute.unwrap();
    }
    if req.allow_tearing.is_some() {
        merged.allow_tearing = req.allow_tearing.unwrap();
    }
    if req.lazy_pipelines.is_some() {
        merged.lazy_pipelines = req.lazy_pipelines.unwrap();
    }
    if req.perf_overlay.is_some() {
        merged.perf_overlay = req.perf_overlay.unwrap();
    }
    if req.hide_pipeline_banner.is_some() {
        merged.hide_pipeline_banner = req.hide_pipeline_banner.unwrap();
    }
    if req.game_language.is_some() {
        merged.game_language = req.game_language.clone();
    }
    if let Some(v) = req.weather_fix {
        merged.weather_fix = v;
    }
    if let Some(v) = req.rain_fix {
        merged.rain_fix = v;
    }
    if let Some(v) = req.gpu_crash_diagnostics {
        merged.gpu_crash_diagnostics = v;
    }
    if let Some(v) = req.disable_native_mods {
        merged.disable_native_mods = v;
    }
    if let Some(v) = req.dlss_int8.clone() {
        merged.dlss_int8 = v;
    }
    if let Some(v) = req.mip_bias {
        merged.mip_bias = Some(v);
    }
    if let Some(v) = req.kept_mips_mb {
        merged.kept_mips_mb = Some(v);
    }
    if let Some(v) = req.dstorage_cache_gb {
        merged.dstorage_cache_gb = Some(v);
    }
    if let Some(v) = req.ds_input.clone() {
        merged.ds_input = v;
    }
    if let Some(v) = req.ds_triggers {
        merged.ds_triggers = v;
    }
    if let Some(v) = req.ds_haptics {
        merged.ds_haptics = v;
    }
    if let Some(v) = req.ds_trigger_strength.clone() {
        merged.ds_trigger_strength = v;
    }
    if let Some(v) = req.ds_lightbar.clone() {
        merged.ds_lightbar = v;
    }
    merged
}

fn set_env(child: &mut Command, key: &str, value: &str) {
    child.env(key, value);
}

fn set_env_opt(child: &mut Command, key: &str, value: Option<String>) {
    if let Some(v) = value {
        set_env(child, key, &v);
    } else {
        child.env_remove(key);
    }
}

/// Emits a log line to the frontend.
fn emit_log(app: &AppHandle, source: &str, text: &str) {
    let _ = app.emit(
        "game://log",
        serde_json::json!({ "source": source, "text": text }),
    );
}

fn emit_status(app: &AppHandle, running: bool, pid: u32, exit_code: Option<i32>) {
    let _ = app.emit(
        "game://status",
        serde_json::json!({
            "running": running,
            "pid": pid,
            "exitCode": exit_code,
        }),
    );
}

/// Reads a piped stream line by line and forwards each line as a log event.
fn forward_lines(stream: impl BufRead + Send + 'static, source: &'static str, app: AppHandle) {
    thread::spawn(move || {
        for line in stream.lines() {
            match line {
                Ok(text) => emit_log(&app, source, &text),
                Err(_) => break,
            }
        }
    });
}

/// Builds the final command from a detected environment.
fn build_command(env: &VodkaEnvironment, extra_env: Option<&HashMap<String, String>>) -> Result<Command, String> {
    let game_dir = env.game_dir.as_ref().ok_or("Pasta do jogo não definida (gameDir)")?;
    let vodka_exe = env.vodka_exe.as_ref().ok_or("vodka.exe não encontrado (larpExe)")?;
    let game_exe = Path::new(game_dir).join(GAME_EXE);
    if !game_exe.is_file() {
        return Err(format!("Executável do jogo não encontrado: {}", game_exe.display()));
    }
    if !Path::new(vodka_exe).is_file() {
        return Err(format!("vodka.exe não encontrado: {vodka_exe}"));
    }
    let root = Path::new(vodka_exe)
        .parent()
        .ok_or("Não foi possível obter a pasta do vodka.exe")?;

    let mut child = Command::new(vodka_exe);
    child.current_dir(root);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        child.creation_flags(0x0800_0000); // CREATE_NO_WINDOW, como o launcher oficial
    }
    child
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    clear_managed_larp_env(&mut child);

    // Logging / color
    set_env(&mut child, "LARP_LOG", "info");
    set_env(&mut child, "NO_COLOR", "1");

    // Paths
    set_env(&mut child, "LARP_GAME_DIR", game_dir);
    if let Some(cache) = &env.cache_dir {
        set_env(&mut child, "LARP_CACHE_DIR", cache);
    }
    if let Some(data) = &env.data_dir {
        set_env(&mut child, "LARP_DATA_DIR", data);
    }
    set_env_opt(&mut child, "LARP_SHADER_REPLACE", env.shader_replace.clone());
    set_env_opt(&mut child, "LARP_MNK_BINDINGS", env.bindings.clone());
    set_env(&mut child, "LARP_OVERLAY_THEME", &env.overlay_theme);

    // Mods: pasta extra de mods ou desligamento do mod loader nativo.
    if env.disable_native_mods {
        set_env(&mut child, "LARP_NO_MODS", "1");
    } else {
        set_env_opt(&mut child, "LARP_MODS_DIR", env.mods_dir.clone());
    }

    // Runtimes
    set_env_opt(&mut child, "LARP_DLSS_PATH", env.dlss_path.clone());
    set_env_opt(&mut child, "LARP_FSR_PATH", env.fsr_path.clone());
    set_env_opt(&mut child, "LARP_XESS_PATH", env.xess_path.clone());
    set_env_opt(&mut child, "LARP_STREAMLINE_DIR", env.streamline_dir.clone());
    if env.use_mfg_unlocker {
        set_env_opt(&mut child, "LARP_MFG_UNLOCKER", env.mfg_unlocker.clone());
    } else {
        child.env_remove("LARP_MFG_UNLOCKER");
    }
    if env.dlss_int8 != "off" && !env.dlss_int8.is_empty() {
        set_env(&mut child, "LARP_DLSS_INT8", &env.dlss_int8);
        set_env_opt(&mut child, "LARP_DLSS_INT8_DIR", env.dlss_int8_dir.clone());
    }

    // Launch options
    set_env(&mut child, "LARP_RT", &env.rt);
    set_env(&mut child, "LARP_ULTRAWIDE", if env.ultrawide { "1" } else { "0" });
    set_env_opt(&mut child, "LARP_RESOLUTION", env.resolution.clone());
    if let Some(workers) = env.subrender_workers {
        set_env(&mut child, "LARP_SUBRENDER_WORKERS", &workers.to_string());
    }
    set_env(&mut child, "LARP_LAZY_PIPELINES", if env.lazy_pipelines { "1" } else { "0" });
    set_env(&mut child, "LARP_PERF_OVERLAY", if env.perf_overlay { "1" } else { "0" });
    set_env_opt(&mut child, "LARP_DLSS_PRESET", env.dlss_preset.clone());
    if let Some(bias) = env.mip_bias {
        set_env(&mut child, "LARP_MIP_BIAS", &bias.to_string());
    }
    if let Some(mb) = env.kept_mips_mb {
        set_env(&mut child, "LARP_KEPT_MIPS_MB", &mb.to_string());
    }
    if let Some(gb) = env.dstorage_cache_gb {
        set_env(&mut child, "LARP_DSTORAGE_CACHE_GB", &gb.to_string());
    }

    // Owned DLCs
    let mut owned: Vec<String> = Vec::new();
    if env.ultimate_edition {
        owned.push("9PN4LLBR8RCH".to_string());
    }
    if env.vice_city_pack {
        owned.push("9PLVSSH8849X".to_string());
    }
    set_env_opt(&mut child, "LARP_OWNED", if owned.is_empty() { None } else { Some(owned.join(",")) });

    // Display
    set_env(&mut child, "LARP_VSYNC", if env.vsync { "1" } else { "0" });
    set_env(&mut child, "LARP_ASYNC_COMPUTE", if env.async_compute { "1" } else { "0" });
    set_env(&mut child, "LARP_NO_TEARING", if env.allow_tearing { "0" } else { "1" });
    if env.hide_pipeline_banner {
        set_env(&mut child, "LARP_HIDE_PIPELINE_BANNER", "1");
    }
    set_env_opt(&mut child, "LARP_GAME_LANGUAGE", env.game_language.clone());
    if env.weather_fix {
        set_env(&mut child, "LARP_WEATHER_FIX", "1");
    }
    if env.rain_fix {
        set_env(&mut child, "LARP_RAIN_FIX", "1");
    }
    if env.gpu_crash_diagnostics {
        set_env(&mut child, "LARP_D3D12_DRED", "1");
    }

    // DualSense: o runtime trata a ausência das variáveis como "automático".
    match env.ds_input.as_str() {
        "native" => {
            set_env(&mut child, "LARP_DUALSENSE", "native");
            set_env(&mut child, "LARP_DS_SDL", "0");
        }
        "sdl" => {
            set_env(&mut child, "LARP_DUALSENSE", "auto");
            set_env(&mut child, "LARP_DS_SDL", "1");
        }
        _ => {}
    }
    if !env.ds_triggers {
        set_env(&mut child, "LARP_DS_TRIGGERS", "0");
    }
    if !env.ds_haptics {
        set_env(&mut child, "LARP_DS_HAPTICS", "0");
    }
    if matches!(env.ds_trigger_strength.as_str(), "strong" | "medium" | "weak" | "off") {
        set_env(&mut child, "LARP_DS_TRIGGER_STRENGTH", &env.ds_trigger_strength);
    }
    if env.ds_lightbar != "dynamic" && !env.ds_lightbar.is_empty() {
        set_env(&mut child, "LARP_DS_LIGHTBAR", &env.ds_lightbar);
    }

    // Overrides do usuário (aba Ambiente): entram por último, então vencem o
    // settings.ini e os valores herdados do launcher, igual ao runtime oficial.
    if let Some(overrides) = extra_env {
        for (key, value) in overrides {
            let key = key.trim();
            if !key.to_ascii_uppercase().starts_with("LARP_") && !key.eq_ignore_ascii_case("NO_COLOR") {
                continue;
            }
            if value.trim().is_empty() {
                child.env_remove(key);
            } else {
                child.env(key, value.trim());
            }
        }
    }

    // Arguments
    child.arg("run");    child.arg(&game_exe);
    child.arg("--execute");
    child.arg("--console").arg(&env.console);
    if let Some(budget) = env.card_budget {
        child.arg("--card-budget").arg(budget.to_string());
    }
    if let Some(budget) = env.stream_budget {
        child.arg("--stream-budget").arg(budget.to_string());
    }
    child.arg("--");
    if env.skip_intro {
        child.arg("-skipToIIS");
    }

    Ok(child)
}

/// Spawns the game process and starts streaming/monitoring.
pub fn launch(state: &std::sync::Arc<GameState>, app: &AppHandle, req: &LaunchRequest) -> Result<u32, String> {
    // Refuse to start twice.
    {
        let mut guard = state.child.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(child) = guard.as_mut() {
            if child.try_wait().ok().flatten().is_none() {
                return Err("O jogo já está em execução".to_string());
            }
        }
    }

    let detected = detect_environment();
    let env = merge(&detected, req);
    let mut child = build_command(&env, req.extra_env.as_ref())?;

    // Print the command to the log for transparency.
    let cmd_preview = format!(
        "vodka.exe run {:?} --execute --console {} {} -- {}",
        env.game_exe.as_ref().map(Path::new).unwrap(),
        env.console,
        env.card_budget.map(|b| format!("--card-budget {b}")).unwrap_or_default(),
        if env.skip_intro { "-skipToIIS" } else { "" }
    );
    emit_log(app, "system", &format!(">>> {cmd_preview}"));

    let mut spawned = child.spawn().map_err(|e| format!("Falha ao iniciar o vodka.exe: {e}"))?;
    let pid = spawned.id();
    emit_log(app, "system", &format!("vodka.exe iniciado (PID {pid})"));
    emit_status(app, true, pid, None);

    let stdout = spawned.stdout.take();
    let stderr = spawned.stderr.take();

    {
        let mut guard = state.child.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(spawned);
    }
    state.pid.store(pid, Ordering::SeqCst);

    // Stream output
    let app_out = app.clone();
    if let Some(out) = stdout {
        forward_lines(BufReader::new(out), "stdout", app_out);
    }
    let app_err = app.clone();
    if let Some(err) = stderr {
        forward_lines(BufReader::new(err), "stderr", app_err);
    }

    // Monitor the process until it exits, then emit status and free the slot.
    let app_mon = app.clone();
    let state_arc = state.clone();
    thread::spawn(move || {
        let mut exit_code: Option<i32> = None;
        loop {
            let mut guard = state_arc.child.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(ch) = guard.as_mut() {
                match ch.try_wait() {
                    Ok(Some(status)) => {
                        exit_code = status.code();
                        *guard = None;
                        break;
                    }
                    Ok(None) => {
                        drop(guard);
                        thread::sleep(Duration::from_millis(250));
                    }
                    Err(_) => {
                        *guard = None;
                        break;
                    }
                }
            } else {
                break;
            }
        }
        emit_log(&app_mon, "system", &format!(
            "vodka.exe encerrado (PID {pid}, código {})",
            exit_code.map(|c| c.to_string()).unwrap_or_else(|| "?".to_string())
        ));
        emit_status(&app_mon, false, pid, exit_code);
    });

    Ok(pid)
}

/// Stops the running game process.
pub fn stop(state: &std::sync::Arc<GameState>, app: &AppHandle) -> Result<(), String> {
    let pid = state.pid.load(Ordering::SeqCst);
    let mut guard = state.child.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(child) = guard.as_mut() {
        let _ = child.kill();
        let _ = child.wait();
        *guard = None;
    }
    if pid != 0 {
        emit_log(app, "system", &format!("Encerrando o jogo (PID {pid})…"));
        emit_status(app, false, pid, None);
    }
    Ok(())
}

/// Current process status.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameStatus {
    pub running: bool,
    pub pid: u32,
}

pub fn status(state: &std::sync::Arc<GameState>) -> GameStatus {
    let pid = state.pid.load(Ordering::SeqCst);
    let running = {
        let mut guard = state.child.lock().unwrap_or_else(|e| e.into_inner());
        match guard.as_mut() {
            Some(c) => c.try_wait().ok().flatten().is_none(),
            None => false,
        }
    };
    GameStatus { running, pid }
}

// ---------------------------------------------------------------------------
// Helper: read the current settings.ini (the VODKA layer reads it too)
// ---------------------------------------------------------------------------

/// Returns the parsed [picture]/[untested] maps, matching the app's own
/// load_ini_file, so the launch panel can preview what the layer will apply.
#[allow(dead_code)]
pub fn current_settings(env: &VodkaEnvironment) -> HashMap<String, serde_json::Value> {
    let mut out = HashMap::new();
    let Some(ini) = env.settings_ini.as_ref().filter(|p| Path::new(p).is_file()) else {
        return out;
    };
    let Ok(content) = std::fs::read_to_string(ini) else {
        return out;
    };
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with(';') {
            continue;
        }
        if let Some(eq) = trimmed.find('=') {
            let key = trimmed[..eq].trim();
            if key.is_empty() {
                continue;
            }
            let raw = trimmed[eq + 1..].trim();
            let value = match raw.find(';') {
                Some(i) => raw[..i].trim(),
                None => raw,
            };
            if value.is_empty() {
                continue;
            }
            out.insert(key.to_string(), serde_json::Value::String(value.to_string()));
        }
    }
    out
}
