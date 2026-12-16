//! Atualizador do runtime VODKA (o mesmo instalado pelo launcher oficial).
//!
//! Usa exatamente as mesmas origens de release (`skuza-oss/vodka` no GitHub,
//! com fallback para o mirror `git.gtahub.st`), a mesma verificação de SHA-256
//! e o mesmo allowlist de arquivos do launcher oficial. A diferença é que a
//! instalação acontece ao lado do `vodka.exe` detectado no ambiente VODKA,
//! sem reiniciar este aplicativo.

use std::{
    cmp::Ordering,
    collections::{BTreeSet, HashSet},
    fs::{self, File},
    io::{Read, Seek, SeekFrom, Write},
    path::{Component, Path, PathBuf},
    time::{Duration, Instant},
};

use anyhow::{anyhow, bail, ensure, Context, Result};
use reqwest::blocking::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};
use tempfile::NamedTempFile;
use zip::ZipArchive;

use crate::app_update::CURRENT_VERSION;

pub const VODKA_REPO: &str = "skuza-oss/vodka";
pub const ASSET_NAME: &str = "vodka-win64.zip";
pub const CHECKSUMS_NAME: &str = "SHA256SUMS.txt";
const FIRST_PAIRED_BUILD: &str = "0.4.15";
const SHADOW_OD: &str = "nvidia-od/191ecaed66eea3b1.compute.dxil";

const MAX_RELEASE_ZIP: u64 = 256 * 1024 * 1024;
const MAX_RELEASE_MEMBER: u64 = 128 * 1024 * 1024;

/// Builds que foram removidos dos releases (mesma lista do launcher oficial).
const RETIRED: &[&str] = &[
    "adc5c689b0552cc2.mesh",
    "89a622617919c92a.mesh",
    "a6a6702e5c2a8ba9.mesh",
    "b7a81f5b96f4ca93.mesh",
    "64ea0f3428db6a24.pixel",
    "6539386abadf88c7.pixel",
    "43e24028d4a1faef.pixel",
    "43fc2af1f70920f1.pixel",
    "456f02b52910aabc.pixel",
    "2d0cace65bc05bb2.pixel",
    "e732a8b4bea4c0dd.vertex",
    "1d7b30217b395cd8.vertex",
    "23f70fe3863757dc.vertex",
    "25ebc92075b62822.vertex",
    "72c739b61097456d.vertex",
    "f841ad74ec6e7367.mesh",
    "5bd95fdec765c0d6.mesh",
    "6697dff15287e544.compute",
];

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VodkaUpdateInfo {
    pub current_version: Option<String>,
    pub latest_version: String,
    pub update_available: bool,
    pub release_name: String,
    pub release_url: String,
    pub notes: String,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub checksums_url: Option<String>,
    pub source: String,
    pub install_dir: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    pub stage: String,
    pub message: String,
    pub bytes: u64,
    pub total: Option<u64>,
}

pub(crate) fn emit_progress(
    app: &AppHandle,
    stage: &str,
    message: impl Into<String>,
    bytes: u64,
    total: Option<u64>,
) {
    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: stage.to_owned(),
            message: message.into(),
            bytes,
            total,
        },
    );
}

// ---------------------------------------------------------------------------
// SemVer
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct SemVer {
    pub major: u64,
    pub minor: u64,
    pub patch: u64,
    pub pre: String,
}

impl Ord for SemVer {
    fn cmp(&self, other: &Self) -> Ordering {
        (self.major, self.minor, self.patch)
            .cmp(&(other.major, other.minor, other.patch))
            .then_with(|| match (self.pre.is_empty(), other.pre.is_empty()) {
                (true, true) => Ordering::Equal,
                (true, false) => Ordering::Greater,
                (false, true) => Ordering::Less,
                (false, false) => compare_prerelease(&self.pre, &other.pre),
            })
    }
}

impl PartialOrd for SemVer {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

fn compare_prerelease(a: &str, b: &str) -> Ordering {
    let mut left = a.split('.');
    let mut right = b.split('.');
    loop {
        match (left.next(), right.next()) {
            (None, None) => return Ordering::Equal,
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some(x), Some(y)) => {
                let ord = compare_identifier(x, y);
                if ord != Ordering::Equal {
                    return ord;
                }
            }
        }
    }
}

fn compare_identifier(a: &str, b: &str) -> Ordering {
    let numeric = |s: &str| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit());
    match (numeric(a), numeric(b)) {
        (true, true) => {
            let x = a.trim_start_matches('0');
            let y = b.trim_start_matches('0');
            x.len()
                .cmp(&y.len())
                .then_with(|| x.cmp(y))
                .then_with(|| a.cmp(b))
        }
        (true, false) => Ordering::Less,
        (false, true) => Ordering::Greater,
        (false, false) => a.cmp(b),
    }
}

pub(crate) fn parse_semver(raw: &str) -> Option<SemVer> {
    let trimmed = raw.trim();
    let stripped = trimmed
        .strip_prefix('v')
        .or_else(|| trimmed.strip_prefix('V'))
        .unwrap_or(trimmed);
    let stripped = stripped.split_once('+').map_or(stripped, |(v, _)| v);
    let (core, pre) = match stripped.split_once('-') {
        Some((c, p)) => (c, p.to_owned()),
        None => (stripped, String::new()),
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next().unwrap_or("0").parse().ok()?;
    let patch = parts.next().unwrap_or("0").parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    Some(SemVer {
        major,
        minor,
        patch,
        pre,
    })
}

pub(crate) fn is_newer(current: &str, latest: &str) -> bool {
    match (parse_semver(current), parse_semver(latest)) {
        (Some(cur), Some(lat)) => lat > cur,
        _ => false,
    }
}

/// Só aceita tags estáveis canônicas no formato `vX.Y.Z`.
fn stable(tag: &str) -> Option<SemVer> {
    let version = parse_semver(tag)?;
    if !version.pre.is_empty() {
        return None;
    }
    (tag == format!("v{}.{}.{}", version.major, version.minor, version.patch))
        .then_some(version)
}

// ---------------------------------------------------------------------------
// HTTP / releases
// ---------------------------------------------------------------------------

/// Onde os releases são publicados. GitHub primeiro; o mirror em
/// git.gtahub.st é usado quando o GitHub não responde ou o download falha.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Source {
    GitHub,
    Mirror,
}

impl Source {
    fn name(self) -> &'static str {
        match self {
            Source::GitHub => "GitHub",
            Source::Mirror => "git.gtahub.st",
        }
    }

    fn api(self) -> &'static str {
        match self {
            Source::GitHub => "https://api.github.com/repos/skuza-oss/vodka/releases",
            Source::Mirror => "https://git.gtahub.st/api/v1/repos/skuza/vodka/releases",
        }
    }

    fn page(self) -> String {
        match self {
            Source::GitHub => format!("https://github.com/{VODKA_REPO}/releases"),
            Source::Mirror => "https://git.gtahub.st/skuza/vodka/releases".to_owned(),
        }
    }
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    name: Option<String>,
    body: Option<String>,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
}

pub(crate) fn allowed_update_url(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };
    let host = rest.split('/').next().unwrap_or("");
    matches!(
        host,
        "api.github.com"
            | "github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
            | "uploads.github.com"
            | "git.gtahub.st"
    )
}

pub(crate) fn http_client(timeout: Duration, user_agent: &str) -> Result<Client> {
    Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(timeout)
        .user_agent(user_agent)
        .build()
        .context("Erro ao criar cliente HTTP")
}

fn app_user_agent() -> String {
    format!("VODKA-Graphics-Control/{CURRENT_VERSION}")
}

pub(crate) fn response_text(response: reqwest::blocking::Response, limit: u64) -> Result<String> {
    ensure!(
        allowed_update_url(response.url().as_str()),
        "Host de release inesperado"
    );
    let mut text = String::new();
    response.take(limit + 1).read_to_string(&mut text)?;
    ensure!(
        text.len() as u64 <= limit,
        "Resposta do release excede o limite de tamanho"
    );
    Ok(text)
}

pub(crate) fn parse_checksum(contents: &str, filename: &str) -> Option<String> {
    for line in contents.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let mut parts = trimmed.split_whitespace();
        let hash = parts.next()?;
        let name = parts.next().unwrap_or("").trim_start_matches('*');
        if hash.len() == 64
            && hash.bytes().all(|b| b.is_ascii_hexdigit())
            && (name.eq_ignore_ascii_case(filename)
                || Path::new(name)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .map(|n| n.eq_ignore_ascii_case(filename))
                    .unwrap_or(false))
        {
            return Some(hash.to_ascii_lowercase());
        }
    }
    None
}

fn fetch<T: serde::de::DeserializeOwned>(source: Source, suffix: &str) -> Result<T> {
    let client = http_client(Duration::from_secs(20), &app_user_agent())?;
    let mut request = client.get(format!("{}{suffix}", source.api()));
    if source == Source::GitHub {
        request = request
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28");
    } else {
        request = request.header("Accept", "application/json");
    }
    let name = source.name();
    let response = request
        .send()
        .with_context(|| format!("Verificando releases no {name}"))?;
    ensure!(
        response.status().is_success(),
        "{name} retornou HTTP {}",
        response.status()
    );
    serde_json::from_str(&response_text(response, 8 * 1024 * 1024)?)
        .with_context(|| format!("Interpretando metadados de release do {name}"))
}

fn release_info(
    source: Source,
    root: &Path,
    release: GitHubRelease,
    requested: Option<&str>,
    current: Option<&str>,
) -> Result<VodkaUpdateInfo> {
    let tag = release.tag_name.as_str();
    ensure!(
        !release.draft && !release.prerelease && stable(tag).is_some(),
        "Release estável esperada"
    );
    if let Some(expected) = requested {
        ensure!(
            tag == expected,
            "Solicitado {expected}, mas {} retornou {tag}",
            source.name()
        );
    }
    let page = source.page();
    let release_url = format!("{page}/tag/{tag}");
    ensure!(
        release.html_url == release_url,
        "Página de release inesperada"
    );
    let asset = |name: &str| -> Result<&GitHubAsset> {
        let mut matches = release
            .assets
            .iter()
            .filter(|a| a.name.eq_ignore_ascii_case(name));
        let file = matches
            .next()
            .with_context(|| format!("{tag} não contém {name}"))?;
        ensure!(
            matches.next().is_none() && file.name == name,
            "Asset de release ambíguo: {name}"
        );
        ensure!(
            file.browser_download_url == format!("{page}/download/{tag}/{name}"),
            "URL inesperada para {name} em {tag}"
        );
        Ok(file)
    };
    let zip = asset(ASSET_NAME)?;
    let sums = asset(CHECKSUMS_NAME)?;
    ensure!(
        (1..=MAX_RELEASE_ZIP).contains(&zip.size) && (1..=65536).contains(&sums.size),
        "Tamanho de asset de release inválido"
    );
    let latest_version = tag[1..].to_owned();
    let update_available = match current {
        Some(cur) => is_newer(cur, &latest_version),
        None => true,
    };
    Ok(VodkaUpdateInfo {
        current_version: current.map(str::to_owned),
        update_available,
        latest_version,
        release_name: release
            .name
            .filter(|n| !n.trim().is_empty())
            .unwrap_or_else(|| tag.to_owned()),
        release_url,
        notes: release.body.unwrap_or_default(),
        asset_url: Some(zip.browser_download_url.clone()),
        asset_size: Some(zip.size),
        checksums_url: Some(sums.browser_download_url.clone()),
        source: source.name().to_owned(),
        install_dir: root.display().to_string(),
    })
}

fn release(source: Source, root: &Path, tag: Option<&str>, current: Option<&str>) -> Result<VodkaUpdateInfo> {
    let suffix = match tag {
        Some(tag) => {
            ensure!(stable(tag).is_some(), "Tag de release inválida");
            format!("/tags/{tag}")
        }
        None => "/latest".to_owned(),
    };
    let raw: GitHubRelease = fetch(source, &suffix)?;
    release_info(source, root, raw, tag, current)
}

fn check_with_fallback(root: &Path, current: Option<&str>) -> Result<VodkaUpdateInfo> {
    match release(Source::GitHub, root, None, current) {
        Ok(info) => Ok(info),
        Err(github) => release(Source::Mirror, root, None, current).map_err(|mirror| {
            anyhow!(
                "Não foi possível verificar atualizações do VODKA. GitHub: {github:#}. git.gtahub.st: {mirror:#}"
            )
        }),
    }
}

fn rollback_version(tag: &str, current: Option<&SemVer>) -> Result<SemVer> {
    let version = stable(tag).context("Escolha uma versão estável como v0.7.6")?;
    let first = parse_semver(FIRST_PAIRED_BUILD).unwrap();
    ensure!(
        version >= first,
        "Escolha uma versão do VODKA a partir da v{FIRST_PAIRED_BUILD}"
    );
    if let Some(current) = current {
        ensure!(
            version < *current,
            "Escolha uma versão anterior à instalada (v{}.{}.{})",
            current.major,
            current.minor,
            current.patch
        );
    }
    Ok(version)
}

fn rollback_release(root: &Path, tag: &str, current: Option<&str>) -> Result<VodkaUpdateInfo> {
    let current_ver = current.and_then(parse_semver);
    rollback_version(tag, current_ver.as_ref())?;
    release(Source::GitHub, root, Some(tag), current).or_else(|github| {
        release(Source::Mirror, root, Some(tag), current).map_err(|mirror| {
            anyhow!("Não foi possível verificar {tag}. GitHub: {github:#}. Mirror: {mirror:#}")
        })
    })
}

fn eligible(
    source: Source,
    root: &Path,
    releases: Vec<GitHubRelease>,
    current: Option<&SemVer>,
) -> Vec<VodkaUpdateInfo> {
    let mut versions = std::collections::BTreeMap::new();
    for release in releases {
        if rollback_version(&release.tag_name, current).is_err() {
            continue;
        }
        if let Ok(info) = release_info(source, root, release, None, current.map(|_| "")) {
            let version = parse_semver(&info.latest_version).unwrap();
            versions.entry(version).or_insert(info);
        }
    }
    versions.into_values().rev().collect()
}

fn list_releases(source: Source, root: &Path, current: Option<&SemVer>) -> Result<Vec<VodkaUpdateInfo>> {
    let suffix = match source {
        Source::GitHub => "?per_page=100",
        Source::Mirror => "?limit=100",
    };
    let raw: Vec<GitHubRelease> = fetch(source, suffix)?;
    let mut list = eligible(source, root, raw, current);
    if current.is_none() {
        // Sem versão instalada conhecida: não ofereça o release mais recente
        // como "versão anterior".
        if !list.is_empty() {
            list.remove(0);
        }
    }
    Ok(list)
}

pub(crate) fn append_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut os = path.as_os_str().to_os_string();
    os.push(suffix);
    PathBuf::from(os)
}

// ---------------------------------------------------------------------------
// Versão instalada / pasta do VODKA
// ---------------------------------------------------------------------------

#[cfg(windows)]
fn exe_product_version(path: &Path) -> Option<String> {
    use std::ffi::c_void;
    use windows::core::HSTRING;
    use windows::Win32::Storage::FileSystem::{
        GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW, VS_FIXEDFILEINFO,
    };

    let wide = HSTRING::from(path.as_os_str());
    let mut handle = 0u32;
    let size = unsafe { GetFileVersionInfoSizeW(&wide, Some(&mut handle)) };
    if size == 0 {
        return None;
    }
    let mut buffer = vec![0u8; size as usize];
    unsafe {
        GetFileVersionInfoW(
            &wide,
            Some(0),
            size,
            buffer.as_mut_ptr() as *mut c_void,
        )
        .ok()?;
    }
    let root = HSTRING::from("\\");
    let mut ptr: *mut c_void = std::ptr::null_mut();
    let mut len = 0u32;
    let ok = unsafe {
        VerQueryValueW(
            buffer.as_ptr() as *const c_void,
            &root,
            &mut ptr,
            &mut len,
        )
    };
    if !ok.as_bool()
        || ptr.is_null()
        || (len as usize) < std::mem::size_of::<VS_FIXEDFILEINFO>()
    {
        return None;
    }
    let info = unsafe { &*(ptr as *const VS_FIXEDFILEINFO) };
    if info.dwSignature != 0xFEEF04BD {
        return None;
    }
    let major = (info.dwProductVersionMS >> 16) & 0xFFFF;
    let minor = info.dwProductVersionMS & 0xFFFF;
    let build = (info.dwProductVersionLS >> 16) & 0xFFFF;
    Some(format!("{major}.{minor}.{build}"))
}

#[cfg(not(windows))]
fn exe_product_version(_path: &Path) -> Option<String> {
    None
}

fn installed_version(root: &Path) -> Option<String> {
    for name in ["vodka-launcher.exe", "vodka.exe", "larp.exe"] {
        if let Some(version) = exe_product_version(&root.join(name)) {
            return Some(version);
        }
    }
    None
}

pub fn resolve_root(vodka_exe: Option<&str>) -> Result<PathBuf> {
    let exe = match vodka_exe.map(str::trim).filter(|p| !p.is_empty()) {
        Some(path) => PathBuf::from(path),
        None => crate::launch::detect_environment()
            .vodka_exe
            .map(PathBuf::from)
            .context("vodka.exe não encontrado (larpExe). Configure o ambiente VODKA primeiro.")?,
    };
    ensure!(exe.is_absolute(), "O caminho do vodka.exe precisa ser absoluto");
    ensure!(
        exe.file_name()
            .and_then(|n| n.to_str())
            .map(|n| n.eq_ignore_ascii_case("vodka.exe") || n.eq_ignore_ascii_case("larp.exe"))
            .unwrap_or(false),
        "Selecione o executável do VODKA (vodka.exe)"
    );
    let parent = exe
        .parent()
        .filter(|dir| dir.is_dir())
        .with_context(|| format!("Pasta do VODKA não encontrada: {}", exe.display()))?;
    parent
        .canonicalize()
        .with_context(|| format!("Não foi possível acessar {}", parent.display()))
}

/// Verifica se há uma versão mais nova do runtime VODKA.
pub fn check(vodka_exe: Option<String>) -> Result<VodkaUpdateInfo> {
    let root = resolve_root(vodka_exe.as_deref())?;
    let current = installed_version(&root);
    check_with_fallback(&root, current.as_deref())
}

/// Lista versões estáveis anteriores à instalada (para rollback).
pub fn previous_releases(vodka_exe: Option<String>) -> Result<Vec<VodkaUpdateInfo>> {
    let root = resolve_root(vodka_exe.as_deref())?;
    let current = installed_version(&root);
    let current_ver = current.as_deref().and_then(parse_semver);
    list_releases(Source::GitHub, &root, current_ver.as_ref()).or_else(|github| {
        list_releases(Source::Mirror, &root, current_ver.as_ref()).map_err(|mirror| {
            anyhow!("Não foi possível listar as versões do VODKA. GitHub: {github:#}. Mirror: {mirror:#}")
        })
    })
}

// ---------------------------------------------------------------------------
// Download verificado
// ---------------------------------------------------------------------------

fn download_verified_zip(
    app: &AppHandle,
    client: &Client,
    info: &VodkaUpdateInfo,
    dir: &Path,
) -> Result<NamedTempFile> {
    let asset_url = info
        .asset_url
        .as_deref()
        .context("Release sem vodka-win64.zip")?;
    ensure!(
        allowed_update_url(asset_url),
        "Host de download desconhecido"
    );
    let checksums_url = info
        .checksums_url
        .as_deref()
        .context("Release sem SHA256SUMS.txt — não é possível verificar a integridade")?;
    ensure!(
        allowed_update_url(checksums_url),
        "Host de checksums desconhecido"
    );

    emit_progress(
        app,
        "checking",
        format!("Buscando checksums de v{}…", info.latest_version),
        0,
        info.asset_size,
    );
    let sums_resp = client
        .get(checksums_url)
        .send()
        .context("Baixando SHA256SUMS.txt")?;
    ensure!(
        sums_resp.status().is_success(),
        "Download do SHA256SUMS.txt retornou HTTP {}",
        sums_resp.status()
    );
    let sums_text = response_text(sums_resp, 64 * 1024).context("Lendo SHA256SUMS.txt")?;
    let expected_hash = parse_checksum(&sums_text, ASSET_NAME).with_context(|| {
        format!("SHA256SUMS.txt não contém um SHA-256 para {ASSET_NAME}")
    })?;

    emit_progress(
        app,
        "downloading",
        format!("Baixando VODKA v{}…", info.latest_version),
        0,
        info.asset_size,
    );
    let mut response = client
        .get(asset_url)
        .send()
        .context("Baixando vodka-win64.zip")?;
    ensure!(
        response.status().is_success(),
        "Download da atualização retornou HTTP {}",
        response.status()
    );
    ensure!(
        allowed_update_url(response.url().as_str()),
        "Host de download inesperado"
    );
    let total = response.content_length().or(info.asset_size);
    if let Some(len) = total {
        ensure!(len <= MAX_RELEASE_ZIP, "Arquivo de atualização excede o limite");
    }

    let mut temp = NamedTempFile::new_in(dir)
        .or_else(|_| NamedTempFile::new())
        .context("Criando arquivo temporário de download")?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    let mut downloaded = 0u64;
    let mut last_emit = Instant::now();
    loop {
        let n = response
            .read(&mut buffer)
            .context("Lendo arquivo de atualização")?;
        if n == 0 {
            break;
        }
        downloaded += n as u64;
        ensure!(
            downloaded <= MAX_RELEASE_ZIP,
            "Arquivo de atualização excedeu o limite"
        );
        hasher.update(&buffer[..n]);
        temp.write_all(&buffer[..n])
            .context("Gravando arquivo de atualização")?;
        if last_emit.elapsed() >= Duration::from_millis(100) {
            emit_progress(
                app,
                "downloading",
                format!("Baixando VODKA v{}…", info.latest_version),
                downloaded,
                total,
            );
            last_emit = Instant::now();
        }
    }
    if let Some(expected) = info.asset_size {
        ensure!(
            downloaded == expected,
            "Tamanho do arquivo difere do publicado no release"
        );
    }
    temp.flush().context("Finalizando download da atualização")?;
    temp.as_file_mut().seek(SeekFrom::Start(0))?;

    emit_progress(
        app,
        "verifying",
        "Verificando checksum SHA-256…",
        downloaded,
        total,
    );
    let actual_hash = format!("{:x}", hasher.finalize());
    ensure!(
        actual_hash.eq_ignore_ascii_case(&expected_hash),
        "SHA-256 não confere para {ASSET_NAME}: esperado {expected_hash}, obtido {actual_hash}"
    );

    Ok(temp)
}

// ---------------------------------------------------------------------------
// Pacote do release
// ---------------------------------------------------------------------------

struct Package {
    entries: Vec<(PathBuf, Vec<u8>)>,
    launcher: Option<Vec<u8>>,
}

fn update_shader_extension(name: &str) -> Option<&str> {
    let mut parts = name.split('.');
    let hash = parts.next()?;
    if hash.len() != 16
        || !hash.bytes().all(|b| b.is_ascii_hexdigit())
        || !matches!(parts.next()?, "compute" | "pixel" | "vertex" | "mesh")
    {
        return None;
    }
    let ext = parts.next()?;
    parts.next().is_none().then_some(ext)
}

fn update_shader_name(name: &str) -> bool {
    let Some(ext) = update_shader_extension(name) else {
        return false;
    };
    !name.bytes().any(|b| b.is_ascii_uppercase())
        && matches!(
            ext,
            "dxil"
                | "views"
                | "interface"
                | "cbvs"
                | "srvs"
                | "tsrvs"
                | "tuavs"
                | "uavs"
                | "samplers"
                | "roots"
                | "bindings"
                | "meta"
                | "manifest"
                | "json"
                | "toml"
                | "txt"
                | "cfg"
        )
}

/// Caminhos relativos permitidos no ZIP de release do VODKA. Nunca toca em
/// `data/`, `cache/`, runtimes, `launcher-config.json` ou arquivos do jogo.
fn allowed_release_entry(raw: &str) -> Option<PathBuf> {
    let normalized = raw.replace('\\', "/");
    let trimmed = normalized.trim_start_matches("./");
    if trimmed.is_empty() || trimmed.ends_with('/') {
        return None;
    }
    let path = Path::new(trimmed);
    let mut clean = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            _ => return None,
        }
    }
    let mut iter = clean.components();
    let first = iter.next()?.as_os_str().to_str()?;
    let second = iter.next();
    match (first, second) {
        (
            "vodka.exe" | "larp.exe" | "vodka-launcher.exe" | "LICENSE" | "README.md"
            | "CHANGELOG.md",
            None,
        ) => Some(clean),
        ("linux", Some(file))
            if iter.next().is_none()
                && matches!(
                    file.as_os_str().to_str()?,
                    "setup.sh" | "run.sh" | "common.sh" | "README.md"
                ) =>
        {
            Some(clean)
        }
        ("scripts", Some(file))
            if file.as_os_str() == "get-runtimes.ps1" && iter.next().is_none() =>
        {
            Some(clean)
        }
        ("licenses", Some(file))
            if iter.next().is_none()
                && matches!(
                    file.as_os_str().to_str()?,
                    "D3D12MA-LICENSE.txt" | "D3D12MA-NOTICES.txt" | "VI-Ultrawide-CREDITS.txt"
                ) =>
        {
            Some(clean)
        }
        ("shader-replace", Some(file)) => {
            let name = file.as_os_str().to_str()?;
            if name == "nvidia-od" {
                let nested = iter.next()?.as_os_str().to_str()?;
                if Path::new(SHADOW_OD).file_name()? != nested {
                    return None;
                }
            } else if !update_shader_name(name) {
                return None;
            }
            iter.next().is_none().then_some(clean)
        }
        _ => None,
    }
}

fn shader_inventory(mut file: File) -> Result<BTreeSet<PathBuf>> {
    let mut archive = ZipArchive::new(&mut file)?;
    let mut names = BTreeSet::new();
    for i in 0..archive.len() {
        let member = archive.by_index_raw(i)?;
        let name = member.name().replace('\\', "/");
        let name = name.trim_start_matches("./");
        if member.is_dir() || !name.starts_with("shader-replace/") {
            continue;
        }
        let path = allowed_release_entry(name)
            .with_context(|| format!("Arquivo de shader não suportado: {name}"))?;
        let rel = path.strip_prefix("shader-replace")?;
        ensure!(
            member.size() != 0 && name == name.to_ascii_lowercase(),
            "Arquivo de shader inválido: {name}"
        );
        names.insert(rel.to_owned());
    }
    ensure!(!names.is_empty(), "Release sem a pasta shader-replace");
    for name in &names {
        let dxil = Path::new(name.file_name().context("Shader sem nome")?)
            .with_extension("dxil");
        ensure!(names.contains(&dxil), "Shader órfão: {}", name.display());
    }
    Ok(names)
}

fn unpack(archive_file: File, rollback: Option<&str>) -> Result<Package> {
    let mut archive = ZipArchive::new(archive_file).context("Abrindo ZIP de atualização")?;
    let mut entries: Vec<(PathBuf, Vec<u8>)> = Vec::new();
    let mut launcher_bytes: Option<Vec<u8>> = None;
    let mut installed_vodka_exe = false;

    let mut paths = HashSet::new();
    let mut remaining = MAX_RELEASE_ZIP;
    for i in 0..archive.len() {
        let mut member = archive.by_index(i).context("Lendo entrada do ZIP")?;
        if member.is_dir() {
            continue;
        }
        let Some(rel) = allowed_release_entry(member.name()) else {
            continue;
        };
        ensure!(
            paths.insert(rel.to_string_lossy().to_ascii_lowercase()),
            "Entrada duplicada no release: {}",
            rel.display()
        );
        ensure!(
            member.size() <= MAX_RELEASE_MEMBER.min(remaining),
            "Arquivo {} excede o limite de tamanho",
            rel.display()
        );
        let mut bytes = Vec::with_capacity(member.size().min(MAX_RELEASE_MEMBER) as usize);
        member
            .by_ref()
            .take(MAX_RELEASE_MEMBER.min(remaining) + 1)
            .read_to_end(&mut bytes)
            .with_context(|| format!("Extraindo {}", rel.display()))?;
        ensure!(
            bytes.len() as u64 == member.size(),
            "Arquivo {} excedeu o limite de tamanho",
            rel.display()
        );
        remaining -= bytes.len() as u64;
        if rel == Path::new("vodka.exe")
            || rel == Path::new("larp.exe")
            || rel == Path::new("vodka-launcher.exe")
        {
            ensure!(
                !bytes.is_empty(),
                "Executável vazio na atualização: {}",
                rel.display()
            );
        }
        if rel == Path::new("vodka-launcher.exe") {
            launcher_bytes = Some(bytes);
        } else {
            if rel == Path::new("vodka.exe") {
                installed_vodka_exe = true;
            }
            entries.push((rel, bytes));
        }
    }

    ensure!(
        installed_vodka_exe
            || entries
                .iter()
                .any(|(path, _)| path == Path::new("larp.exe")),
        "O arquivo de release não contém o executável principal do VODKA"
    );
    ensure!(
        !installed_vodka_exe || launcher_bytes.is_some(),
        "O release do VODKA não contém vodka-launcher.exe"
    );

    let core = if installed_vodka_exe {
        "vodka.exe"
    } else {
        "larp.exe"
    };
    entries.sort_by_key(|(rel, _)| rel != Path::new(core));

    if let Some(tag) = rollback {
        ensure!(
            installed_vodka_exe && !paths.contains("larp.exe"),
            "Este release é anterior aos builds emparelhados do VODKA"
        );
        let launcher = launcher_bytes
            .as_deref()
            .context("Rollback exige o launcher do release")?;
        verify_pair(tag, &entries[0].1, launcher)?;
    }
    Ok(Package {
        entries,
        launcher: launcher_bytes,
    })
}

fn build_stamp(exe: &[u8]) -> Result<&[u8]> {
    ensure!(exe.starts_with(b"MZ"), "Executável do VODKA inválido");
    let mut stamp = None;
    for (offset, _) in exe.iter().enumerate().filter(|(_, b)| **b == b'V') {
        let Some(id) = exe[offset..]
            .strip_prefix(b"VODKA-BUILD-ID:")
            .and_then(|tail| tail.get(..28))
        else {
            continue;
        };
        if id[..12].iter().all(u8::is_ascii_hexdigit)
            && id[12] == b'-'
            && id[13..27].iter().all(u8::is_ascii_digit)
            && id[27] == b';'
        {
            ensure!(
                stamp.map(|prev| prev == id).unwrap_or(true),
                "Build IDs do VODKA conflitantes"
            );
            stamp = Some(id);
        }
    }
    stamp.context("Build ID do VODKA ausente")
}

fn verify_pair(tag: &str, core: &[u8], launcher: &[u8]) -> Result<()> {
    let version = stable(tag).context("Tag de rollback inválida")?;
    ensure!(
        build_stamp(core)? == build_stamp(launcher)?,
        "Builds do launcher e do runtime não correspondem"
    );
    let ms =
        u32::from(u16::try_from(version.major)?) << 16 | u32::from(u16::try_from(version.minor)?);
    let ls = u32::from(u16::try_from(version.patch)?) << 16;
    let fixed: Vec<u8> = [0xfeef04bd, 0x10000, ms, ls, ms, ls]
        .into_iter()
        .flat_map(u32::to_le_bytes)
        .collect();
    let key = b"V\0S\0_\0V\0E\0R\0S\0I\0O\0N\0_\0I\0N\0F\0O\0\0\0\0\0";
    ensure!(
        launcher.iter().enumerate().any(|(i, byte)| *byte == 0xbd
            && launcher[..i].ends_with(key)
            && launcher[i..].starts_with(&fixed)),
        "O launcher baixado não informa a versão {tag}"
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Aplicação transacional dos arquivos
// ---------------------------------------------------------------------------

fn linked(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    meta.is_symlink()
}

fn metadata(path: &Path) -> Result<Option<fs::Metadata>> {
    match fs::symlink_metadata(path) {
        Ok(m) => {
            ensure!(
                !linked(&m),
                "Recusando substituir caminho vinculado: {}",
                path.display()
            );
            Ok(Some(m))
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.into()),
    }
}

#[cfg(windows)]
pub(crate) fn move_to_vacant(from: &Path, to: &Path) -> Result<()> {
    use windows::{core::HSTRING, Win32::Storage::FileSystem::MoveFileW};
    unsafe {
        MoveFileW(
            &HSTRING::from(from.as_os_str()),
            &HSTRING::from(to.as_os_str()),
        )
    }?;
    Ok(())
}

#[cfg(not(windows))]
pub(crate) fn move_to_vacant(from: &Path, to: &Path) -> Result<()> {
    fs::hard_link(from, to)?;
    fs::remove_file(from)?;
    Ok(())
}

struct Change<'a> {
    dest: PathBuf,
    original: Option<PathBuf>,
    published: Option<&'a [u8]>,
}

impl Change<'_> {
    fn undo(&self) -> Result<()> {
        let restore = || -> Result<()> {
            if let Some(original) = &self.original {
                move_to_vacant(original, &self.dest)?;
            }
            Ok(())
        };
        let Some(expected) = self.published else {
            return restore();
        };
        let Some(meta) = metadata(&self.dest)? else {
            return restore();
        };
        ensure!(
            meta.is_file(),
            "O arquivo instalado foi substituído por um diretório"
        );
        let parent = self.dest.parent().context("Pasta de atualização ausente")?;
        let holding = tempfile::Builder::new()
            .prefix(".vodka-undo-")
            .tempdir_in(parent)?;
        let path = holding.path().join("installed");
        move_to_vacant(&self.dest, &path)?;
        let result = (|| -> Result<()> {
            ensure!(
                metadata(&path)?
                    .map(|m| m.is_file() && m.len() == expected.len() as u64)
                    .unwrap_or(false),
                "O arquivo instalado mudou durante a atualização"
            );
            let mut file = File::open(&path)?;
            let mut buf = [0; 16384];
            for part in expected.chunks(buf.len()) {
                file.read_exact(&mut buf[..part.len()])?;
                ensure!(
                    &buf[..part.len()] == part,
                    "O arquivo instalado mudou durante a atualização"
                );
            }
            ensure!(
                file.read(&mut buf)? == 0,
                "O arquivo instalado cresceu durante a atualização"
            );
            restore()
        })();
        if let Err(error) = result {
            if let Err(back) = move_to_vacant(&path, &self.dest) {
                let _ = holding.keep();
                bail!(
                    "{error:#}. Não foi possível restaurar {} ({back:#})",
                    path.display()
                );
            }
            return Err(error);
        }
        Ok(())
    }
}

struct Journal<'a> {
    backups: tempfile::TempDir,
    changed: Vec<Change<'a>>,
    created: Vec<PathBuf>,
}

fn stage(dest: &Path, bytes: &[u8]) -> Result<NamedTempFile> {
    let mut file = NamedTempFile::new_in(dest.parent().context("Pasta de atualização ausente")?)
        .with_context(|| format!("Preparando {}", dest.display()))?;
    file.write_all(bytes)
        .and_then(|()| file.flush())
        .and_then(|()| file.as_file().sync_all())
        .with_context(|| format!("Gravando {}", dest.display()))?;
    Ok(file)
}

impl<'a> Journal<'a> {
    fn ensure_parent(&mut self, root: &Path, rel: &Path) -> Result<()> {
        let mut dir = root.to_owned();
        for part in rel.parent().context("Caminho de atualização inválido")?.components() {
            dir.push(part);
            if let Some(meta) = metadata(&dir)? {
                ensure!(meta.is_dir(), "Não é um diretório: {}", dir.display());
            } else {
                fs::create_dir(&dir)?;
                self.created.push(dir.clone());
            }
        }
        Ok(())
    }

    fn save(&mut self, dest: &Path) -> Result<Option<PathBuf>> {
        let Some(meta) = metadata(dest)? else {
            return Ok(None);
        };
        ensure!(meta.is_file(), "Não é um arquivo comum: {}", dest.display());
        let backup = self.backups.path().join(self.changed.len().to_string());
        move_to_vacant(dest, &backup).with_context(|| format!("Fazendo backup de {}", dest.display()))?;
        Ok(Some(backup))
    }

    fn replace(&mut self, dest: &Path, staging: NamedTempFile, bytes: &'a [u8]) -> Result<()> {
        let original = self.save(dest)?;
        let installed = staging.persist_noclobber(dest);
        self.changed.push(Change {
            dest: dest.to_owned(),
            original,
            published: installed.is_ok().then_some(bytes),
        });
        installed.map_err(|e| anyhow!("Instalando {}: {}", dest.display(), e.error))?;
        Ok(())
    }

    fn retire(&mut self, dest: &Path) -> Result<()> {
        if let Some(original) = self.save(dest)? {
            self.changed.push(Change {
                dest: dest.to_owned(),
                original: Some(original),
                published: None,
            });
        }
        Ok(())
    }

    fn restore(self, cause: anyhow::Error) -> anyhow::Error {
        let mut failures = Vec::new();
        for change in self.changed.into_iter().rev() {
            if let Err(error) = change.undo() {
                let original = match &change.original {
                    Some(path) => path.display().to_string(),
                    None => "arquivo novo".to_owned(),
                };
                failures.push(format!("{original} -> {}: {error:#}", change.dest.display()));
            }
        }
        for dir in self.created.into_iter().rev() {
            let _ = fs::remove_dir(dir);
        }
        if failures.is_empty() {
            return cause;
        }
        anyhow!(
            "{cause:#}. Não foi possível restaurar todos os arquivos: {}. Backups mantidos em {}",
            failures.join(", "),
            self.backups.keep().display()
        )
    }

    fn retire_shaders(&mut self, root: &Path, package: &Package) -> Result<()> {
        let existing = root.join("shader-replace");
        let incoming: HashSet<String> = package
            .entries
            .iter()
            .filter(|(path, _)| path.parent() == Some(Path::new("shader-replace")))
            .filter_map(|(path, _)| path.file_name()?.to_str().map(str::to_ascii_lowercase))
            .collect();
        if incoming.is_empty() || metadata(&existing)?.is_none() {
            return Ok(());
        }
        let mut obsolete = Vec::new();
        for file in fs::read_dir(&existing)? {
            let file = file?;
            let name = file.file_name().to_string_lossy().to_ascii_lowercase();
            let Some(ext) = update_shader_extension(&name) else {
                continue;
            };
            if !matches!(ext, "dxil" | "views" | "interface" | "cbvs" | "srvs" | "tsrvs" | "tuavs")
            {
                continue;
            }
            let Some((stem, _)) = name.rsplit_once('.') else {
                continue;
            };
            if !incoming.contains(&name) && RETIRED.contains(&stem) {
                obsolete.push(file.path());
            }
        }
        for path in obsolete {
            self.retire(&path)?;
        }
        Ok(())
    }
}

fn apply_package(package: Package, root: &Path) -> Result<()> {
    let mut journal = Journal {
        backups: tempfile::Builder::new()
            .prefix(".vodka-restore-")
            .tempdir_in(root)?,
        changed: Vec::new(),
        created: Vec::new(),
    };
    let result = (|| -> Result<()> {
        let mut staged = Vec::with_capacity(package.entries.len());
        for (rel, bytes) in &package.entries {
            journal.ensure_parent(root, rel)?;
            let dest = root.join(rel);
            staged.push((stage(&dest, bytes)?, dest, bytes));
        }
        let mut launcher_staged = None;
        if let Some(bytes) = &package.launcher {
            let dest = root.join("vodka-launcher.exe");
            launcher_staged = Some((stage(&dest, bytes)?, dest, bytes));
        }
        for (file, dest, bytes) in staged {
            journal.replace(&dest, file, bytes)?;
        }
        journal.retire_shaders(root, &package)?;
        if let Some((file, dest, bytes)) = launcher_staged {
            journal.replace(&dest, file, bytes)?;
        }
        Ok(())
    })();
    if let Err(error) = result {
        return Err(journal.restore(error));
    }
    Ok(())
}

/// Baixa, verifica e instala o runtime VODKA na pasta do `vodka.exe`.
pub fn install(
    app: &AppHandle,
    vodka_exe: Option<String>,
    version: Option<&str>,
) -> Result<VodkaUpdateInfo> {
    let root = resolve_root(vodka_exe.as_deref())?;
    let current = installed_version(&root);
    let mut info = match version {
        Some(tag) => rollback_release(&root, tag, current.as_deref())?,
        None => check_with_fallback(&root, current.as_deref())?,
    };
    if version.is_none() && !info.update_available {
        bail!(
            "O VODKA v{} já está na versão mais recente",
            info.current_version.as_deref().unwrap_or("?")
        );
    }

    let client = http_client(Duration::from_secs(300), &app_user_agent())?;
    let download = |info: &VodkaUpdateInfo| -> Result<(Package, BTreeSet<PathBuf>)> {
        let temp = download_verified_zip(app, &client, info, &root)?;
        let shaders = shader_inventory(temp.reopen()?)?;
        let archive = temp.reopen().context("Reabrindo arquivo de atualização")?;
        Ok((unpack(archive, version)?, shaders))
    };
    let (package, _shaders) = match download(&info) {
        Ok(package) => package,
        Err(github) if info.source == Source::GitHub.name() => {
            let mirror = release(Source::Mirror, &root, Some(&format!("v{}", info.latest_version)), current.as_deref())
                .map_err(|e| {
                    anyhow!(
                        "Download do GitHub falhou ({github:#}); o mirror também não pôde ser acessado ({e:#})"
                    )
                })?;
            ensure!(
                mirror.latest_version == info.latest_version,
                "Download do GitHub falhou ({github:#}); o mirror ainda não tem a v{}",
                info.latest_version
            );
            let package = download(&mirror).with_context(|| {
                format!("Download do GitHub falhou ({github:#}), depois o mirror também falhou")
            })?;
            info = mirror;
            package
        }
        Err(error) => return Err(error),
    };

    emit_progress(
        app,
        "installing",
        format!("Instalando VODKA v{}…", info.latest_version),
        0,
        None,
    );
    apply_package(package, &root)?;
    emit_progress(
        app,
        "done",
        format!("VODKA v{} instalado", info.latest_version),
        0,
        None,
    );
    info.current_version = Some(info.latest_version.clone());
    info.update_available = false;
    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_ordering_handles_v_prefix_and_prereleases() {
        assert!(is_newer("0.1.1", "0.2.0"));
        assert!(is_newer("0.1.1", "v0.2.0"));
        assert!(is_newer("0.2.9", "0.2.10"));
        assert!(is_newer("0.2.0-beta.1", "0.2.0"));
        assert!(!is_newer("0.2.0", "0.2.0"));
        assert!(!is_newer("0.2.0", "0.1.9"));
        assert!(!is_newer("0.2.0", "0.2.0-rc.1"));
        assert!(!is_newer("0.2.0", "not-a-version"));
        assert!(is_newer("0.6.0-beta.2", "0.6.0-beta.10"));
    }

    #[test]
    fn parses_sha256sums_lines() {
        let hash = "6d8e088e9e26c112fccf49f4655b974637f537947412da59fe8942ec71a720ae";
        let text = format!("# release sums\n{hash}  vodka-win64.zip\n");
        assert_eq!(parse_checksum(&text, ASSET_NAME).as_deref(), Some(hash));
        let star = format!("{} *dist/vodka-win64.zip\n", hash.to_uppercase());
        assert_eq!(parse_checksum(&star, ASSET_NAME).as_deref(), Some(hash));
        assert_eq!(parse_checksum("badhash  vodka-win64.zip", ASSET_NAME), None);
    }

    #[test]
    fn release_allowlist_excludes_unsafe_paths() {
        for path in [
            "vodka.exe.",
            "vodka-launcher.exe ",
            "scripts/get-runtimes.ps1:stream",
            "scripts/NUL",
            "shader-replace/0123456789abcdef.pixel.dxil ",
            "shader-replace/LPT9.dxil",
            "shader-replace/0123456789abcdef.pixel.dxil::$DATA",
            "data/settings.ini",
            "cache/file",
            "launcher-config.json",
            "platforms/plugins/x.dll",
        ] {
            assert!(allowed_release_entry(path).is_none(), "{path}");
        }
        for path in [
            "vodka.exe",
            "vodka-launcher.exe",
            "README.md",
            "scripts/get-runtimes.ps1",
            "shader-replace/0123456789abcdef.pixel.dxil",
            "shader-replace/nvidia-od/191ecaed66eea3b1.compute.dxil",
        ] {
            assert!(allowed_release_entry(path).is_some(), "{path}");
        }
    }

    #[test]
    fn update_urls_are_restricted_to_release_hosts() {
        assert!(allowed_update_url(
            "https://github.com/skuza-oss/vodka/releases/download/v0.7.6/vodka-win64.zip"
        ));
        assert!(allowed_update_url("https://api.github.com/repos/skuza-oss/vodka/releases/latest"));
        assert!(!allowed_update_url("http://github.com/skuza-oss/vodka"));
        assert!(!allowed_update_url("https://evil.example/vodka-win64.zip"));
    }

    #[test]
    fn stable_tags_are_canonical_only() {
        assert!(stable("v0.7.6").is_some());
        assert!(stable("v0.7").is_none());
        assert!(stable("0.7.6").is_none());
        assert!(stable("v0.7.6-beta").is_none());
        assert!(stable("v0.7.6/../").is_none());
    }
}
