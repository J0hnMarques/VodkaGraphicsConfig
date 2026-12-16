//! Atualizador do próprio VODKA Graphics Control.
//!
//! Fonte padrão: releases do GitHub em `J0hnMarques/VodkaGraphicsConfig`.
//! Repositórios privados exigem um token do GitHub (passado pelo frontend ou
//! pela variável `VODKA_GH_TOKEN`). Assets aceitos: `vodka-graphics-control.exe`
//! ou um ZIP com esse executável (`vodka-graphics-control-win64.zip`,
//! `vodka-graphics-control.zip`, `vodka-graphics-control-windows.zip`).
//! Se o release publicar `SHA256SUMS.txt`, o hash do asset é conferido.

use std::{
    fs,
    io::{Cursor, Read, Write},
    process::Command,
    time::{Duration, Instant},
};

use anyhow::{bail, ensure, Context, Result};
use reqwest::blocking::{Client, RequestBuilder};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::AppHandle;
use tempfile::NamedTempFile;
use zip::ZipArchive;

use crate::updater;

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const DEFAULT_REPO: &str = "J0hnMarques/VodkaGraphicsConfig";
pub const CHECKSUMS_NAME: &str = "SHA256SUMS.txt";

const MAX_APP_ASSET: u64 = 256 * 1024 * 1024;
const MIN_APP_EXE: usize = 64 * 1024;
const MAX_RELEASE_JSON: u64 = 8 * 1024 * 1024;
const MAX_CHECKSUMS: u64 = 64 * 1024;
const MAX_NOTES_CHARS: usize = 200_000;

const EXE_ASSETS: &[&str] = &["vodka-graphics-control.exe"];
const ZIP_ASSETS: &[&str] = &[
    "vodka-graphics-control-win64.zip",
    "vodka-graphics-control.zip",
    "vodka-graphics-control-windows.zip",
];

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppUpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_name: String,
    pub release_url: String,
    pub notes: String,
    pub asset_name: Option<String>,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub checksums_url: Option<String>,
    pub repo: String,
    pub source: String,
    #[serde(skip)]
    asset_api_url: Option<String>,
    #[serde(skip)]
    checksums_api_url: Option<String>,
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
    url: String,
    #[serde(default)]
    size: u64,
}

impl GitHubAsset {
    fn api_download_url(&self) -> Option<String> {
        (!self.url.is_empty()).then(|| self.url.clone())
    }
}

fn app_user_agent() -> String {
    format!("VODKA-Graphics-Control/{CURRENT_VERSION}")
}

fn client(timeout: Duration) -> Result<Client> {
    Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(timeout)
        .user_agent(app_user_agent())
        .build()
        .context("Erro ao criar cliente HTTP")
}

fn add_token(request: RequestBuilder, token: &Option<String>) -> RequestBuilder {
    match token {
        Some(value) => request.header("Authorization", format!("Bearer {value}")),
        None => request,
    }
}

fn resolve_token(token: Option<&str>) -> Option<String> {
    token
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
        .or_else(|| {
            std::env::var("VODKA_GH_TOKEN")
                .ok()
                .map(|value| value.trim().to_owned())
                .filter(|value| !value.is_empty())
        })
}

pub(crate) fn normalize_repo(repo: Option<&str>) -> Result<String> {
    let raw = repo
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(DEFAULT_REPO);
    let mut parts = raw.split('/');
    let owner = parts.next().unwrap_or("");
    let name = parts.next().unwrap_or("");
    ensure!(
        parts.next().is_none(),
        "Repositório inválido: use o formato owner/repo"
    );
    let valid = |part: &str| {
        !part.is_empty()
            && part.len() <= 100
            && !part.starts_with('.')
            && part
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
    };
    ensure!(
        valid(owner) && valid(name),
        "Repositório inválido: use o formato owner/repo"
    );
    Ok(format!("{owner}/{name}"))
}

fn stable_version(tag: &str) -> Option<updater::SemVer> {
    let version = updater::parse_semver(tag)?;
    if !version.pre.is_empty() {
        return None;
    }
    (tag == format!("v{}.{}.{}", version.major, version.minor, version.patch))
        .then_some(version)
}

fn fetch_releases(client: &Client, repo: &str, token: &Option<String>) -> Result<Vec<GitHubRelease>> {
    let url = format!("https://api.github.com/repos/{repo}/releases?per_page=30");
    let request = client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    let response = add_token(request, token)
        .send()
        .with_context(|| format!("Conectando ao GitHub para consultar {repo}"))?;
    let status = response.status();
    let text = updater::response_text(response, MAX_RELEASE_JSON)
        .context("Lendo resposta de releases do GitHub")?;
    if !status.is_success() {
        let hint = match status.as_u16() {
            401 | 403 => {
                "Token do GitHub inválido, sem permissão ou limite de requisições atingido."
            }
            404 => {
                "Repositório não encontrado. Se ele for privado, configure um token do GitHub em \"Configurar origem do app\"."
            }
            _ => "O GitHub não retornou os releases.",
        };
        let detail = serde_json::from_str::<serde_json::Value>(&text)
            .ok()
            .and_then(|value| value.get("message")?.as_str().map(str::to_owned))
            .unwrap_or_default();
        let detail = if detail.is_empty() {
            String::new()
        } else {
            format!(" Detalhe: {detail}")
        };
        bail!(
            "Não foi possível consultar os releases de {repo} (HTTP {}).{hint}{detail}",
            status.as_u16()
        );
    }
    serde_json::from_str::<Vec<GitHubRelease>>(&text)
        .with_context(|| format!("Interpretando releases de {repo}"))
}

fn validate_asset(
    repo: &str,
    tag: &str,
    page: &str,
    asset: &GitHubAsset,
    max_size: u64,
) -> Result<()> {
    ensure!(
        !asset.name.is_empty()
            && !asset.name.contains('/')
            && !asset.name.contains('\\')
            && !asset.name.contains(".."),
        "Nome de asset inválido no release {tag}"
    );
    ensure!(
        asset.browser_download_url == format!("{page}/download/{tag}/{}", asset.name),
        "URL inesperada para {} em {tag}",
        asset.name
    );
    if !asset.url.is_empty() {
        ensure!(
            asset.url.starts_with(&format!(
                "https://api.github.com/repos/{repo}/releases/assets/"
            )),
            "URL de API inesperada para {} em {tag}",
            asset.name
        );
    }
    ensure!(
        (1..=max_size).contains(&asset.size),
        "Tamanho de {} inválido no release {tag}",
        asset.name
    );
    Ok(())
}

fn find_asset_by_names<'a>(assets: &'a [GitHubAsset], names: &[&str]) -> Option<&'a GitHubAsset> {
    names
        .iter()
        .find_map(|expected| assets.iter().find(|asset| asset.name.eq_ignore_ascii_case(expected)))
}

fn release_info(repo: &str, release: GitHubRelease) -> Result<AppUpdateInfo> {
    let tag = release.tag_name.as_str();
    ensure!(
        stable_version(tag).is_some(),
        "Tag de release inválida em {repo}: {tag}"
    );
    ensure!(
        !release.draft && !release.prerelease,
        "Release instável não pode ser instalada"
    );
    let page = format!("https://github.com/{repo}/releases");
    let release_url = format!("{page}/tag/{tag}");
    ensure!(
        release.html_url == release_url,
        "Página de release inesperada para {tag}"
    );

    let asset = find_asset_by_names(&release.assets, EXE_ASSETS)
        .or_else(|| find_asset_by_names(&release.assets, ZIP_ASSETS))
        .with_context(|| {
            format!(
                "O release {tag} não contém vodka-graphics-control.exe nem um ZIP aceito ({}).",
                ZIP_ASSETS.join(", ")
            )
        })?;
    validate_asset(repo, tag, &page, asset, MAX_APP_ASSET)?;
    ensure!(
        asset.size as usize >= MIN_APP_EXE,
        "O asset {} é menor que o esperado para o aplicativo",
        asset.name
    );

    let checksums = release
        .assets
        .iter()
        .find(|candidate| candidate.name.eq_ignore_ascii_case(CHECKSUMS_NAME));
    if let Some(checksums) = checksums {
        validate_asset(repo, tag, &page, checksums, MAX_CHECKSUMS)?;
    }

    let latest_version = tag[1..].to_owned();
    let notes = release.body.unwrap_or_default();
    let notes = if notes.chars().count() > MAX_NOTES_CHARS {
        notes.chars().take(MAX_NOTES_CHARS).collect()
    } else {
        notes
    };
    Ok(AppUpdateInfo {
        current_version: CURRENT_VERSION.to_owned(),
        update_available: updater::is_newer(CURRENT_VERSION, &latest_version),
        latest_version,
        release_name: release
            .name
            .filter(|name| !name.trim().is_empty())
            .unwrap_or_else(|| tag.to_owned()),
        release_url,
        notes,
        asset_name: Some(asset.name.clone()),
        asset_url: Some(asset.browser_download_url.clone()),
        asset_size: Some(asset.size),
        checksums_url: checksums.map(|item| item.browser_download_url.clone()),
        checksums_api_url: checksums.and_then(GitHubAsset::api_download_url),
        asset_api_url: asset.api_download_url(),
        repo: repo.to_owned(),
        source: "GitHub".to_owned(),
    })
}

/// Consulta a release estável mais recente do app.
pub fn check(repo: Option<String>, token: Option<String>) -> Result<AppUpdateInfo> {
    let repo = normalize_repo(repo.as_deref())?;
    let token = resolve_token(token.as_deref());
    let client = client(Duration::from_secs(20))?;
    let releases = fetch_releases(&client, &repo, &token)?;
    let mut stable: Vec<GitHubRelease> = releases
        .into_iter()
        .filter(|release| {
            !release.draft && !release.prerelease && stable_version(&release.tag_name).is_some()
        })
        .collect();
    stable.sort_by(|left, right| {
        let left = stable_version(&left.tag_name).unwrap();
        let right = stable_version(&right.tag_name).unwrap();
        right.cmp(&left)
    });
    let release = stable.into_iter().next().with_context(|| {
        format!("Nenhuma versão estável (vX.Y.Z) publicada em {repo}.")
    })?;
    release_info(&repo, release)
}

fn download_bytes(
    app: Option<&AppHandle>,
    client: &Client,
    token: &Option<String>,
    url: &str,
    api_url: Option<&str>,
    expected_size: Option<u64>,
    max_bytes: u64,
    stage: &str,
    message: &str,
) -> Result<(Vec<u8>, String)> {
    let use_api = token.is_some() && api_url.is_some();
    let target = if use_api {
        api_url.unwrap_or(url)
    } else {
        url
    };
    ensure!(
        updater::allowed_update_url(target),
        "Host de download desconhecido"
    );
    let mut request = client.get(target);
    request = add_token(request, token);
    if use_api || token.is_some() {
        request = request.header("Accept", "application/octet-stream");
    }
    let mut response = request
        .send()
        .with_context(|| format!("Baixando {message}"))?;
    let status = response.status();
    ensure!(
        status.is_success(),
        "Download de {message} retornou HTTP {status}"
    );
    ensure!(
        updater::allowed_update_url(response.url().as_str()),
        "Host de download inesperado"
    );
    let header_total = response.content_length();
    let total = header_total.or(expected_size);
    if let Some(size) = total {
        ensure!(
            size <= max_bytes,
            "Arquivo de atualização excede o limite de tamanho"
        );
    }

    let mut bytes = Vec::with_capacity(total.unwrap_or(0).min(max_bytes) as usize);
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    let mut downloaded = 0u64;
    let mut last_emit = Instant::now();
    if let Some(app) = app {
        updater::emit_progress(app, stage, message, 0, total);
    }
    loop {
        let read = response
            .read(&mut buffer)
            .with_context(|| format!("Lendo {message}"))?;
        if read == 0 {
            break;
        }
        downloaded += read as u64;
        ensure!(
            downloaded <= max_bytes,
            "Arquivo de atualização excede o limite de tamanho"
        );
        hasher.update(&buffer[..read]);
        bytes.extend_from_slice(&buffer[..read]);
        if let Some(app) = app {
            if last_emit.elapsed() >= Duration::from_millis(100) {
                updater::emit_progress(app, stage, message, downloaded, total);
                last_emit = Instant::now();
            }
        }
    }
    if let Some(expected) = header_total {
        ensure!(
            downloaded == expected,
            "Tamanho do arquivo baixado difere do informado pelo servidor"
        );
    }
    if let Some(expected) = expected_size {
        ensure!(
            downloaded == expected,
            "Tamanho do arquivo difere do publicado no release"
        );
    }
    if let Some(app) = app {
        updater::emit_progress(app, stage, message, downloaded, total);
    }
    Ok((bytes, format!("{:x}", hasher.finalize())))
}

fn extract_exe(asset_name: &str, bytes: Vec<u8>) -> Result<Vec<u8>> {
    if !asset_name.to_ascii_lowercase().ends_with(".zip") {
        return Ok(bytes);
    }
    let mut archive =
        ZipArchive::new(Cursor::new(bytes)).context("Abrindo ZIP da atualização")?;
    let mut found: Option<Vec<u8>> = None;
    for index in 0..archive.len() {
        let mut member = archive.by_index(index).context("Lendo entrada do ZIP")?;
        if member.is_dir() {
            continue;
        }
        let raw_name = member.name().replace('\\', "/");
        let file = raw_name.rsplit('/').next().unwrap_or("");
        if !EXE_ASSETS
            .iter()
            .any(|expected| expected.eq_ignore_ascii_case(file))
        {
            continue;
        }
        ensure!(
            found.is_none(),
            "O ZIP contém mais de um executável do VODKA Graphics Control"
        );
        ensure!(
            member.size() <= MAX_APP_ASSET,
            "Executável no ZIP excede o limite de tamanho"
        );
        let mut exe = Vec::with_capacity(member.size() as usize);
        member
            .by_ref()
            .take(MAX_APP_ASSET + 1)
            .read_to_end(&mut exe)
            .context("Extraindo o executável do ZIP")?;
        ensure!(
            exe.len() as u64 == member.size(),
            "Tamanho inesperado do executável no ZIP"
        );
        found = Some(exe);
    }
    found.context("O ZIP da atualização não contém vodka-graphics-control.exe")
}

fn validate_exe(bytes: &[u8]) -> Result<()> {
    ensure!(
        bytes.len() >= MIN_APP_EXE,
        "O executável baixado é menor que o esperado"
    );
    ensure!(
        bytes.len() as u64 <= MAX_APP_ASSET,
        "O executável baixado excede o limite de tamanho"
    );
    ensure!(
        bytes.starts_with(b"MZ"),
        "O arquivo baixado não é um executável do Windows válido"
    );
    Ok(())
}

fn download_update(
    app: &AppHandle,
    info: &AppUpdateInfo,
    token: &Option<String>,
) -> Result<Vec<u8>> {
    let client = client(Duration::from_secs(300))?;
    let asset_url = info.asset_url.as_deref().context("Release sem asset do app")?;
    let asset_name = info
        .asset_name
        .as_deref()
        .context("Release sem nome de asset do app")?;

    let expected_hash = if let Some(checksums_url) = info.checksums_url.as_deref() {
        updater::emit_progress(
            app,
            "checking",
            format!("Buscando checksum de v{}…", info.latest_version),
            0,
            None,
        );
        let (checksums, _) = download_bytes(
            None,
            &client,
            token,
            checksums_url,
            info.checksums_api_url.as_deref(),
            None,
            MAX_CHECKSUMS,
            "checking",
            CHECKSUMS_NAME,
        )
        .context("Baixando SHA256SUMS.txt")?;
        let text = String::from_utf8(checksums).context("SHA256SUMS.txt não é texto UTF-8")?;
        Some(updater::parse_checksum(&text, asset_name).with_context(|| {
            format!("SHA256SUMS.txt não contém um SHA-256 para {asset_name}")
        })?)
    } else {
        None
    };

    let message = format!("Baixando VODKA Graphics Control v{}…", info.latest_version);
    let (bytes, actual_hash) = download_bytes(
        Some(app),
        &client,
        token,
        asset_url,
        info.asset_api_url.as_deref(),
        info.asset_size,
        MAX_APP_ASSET,
        "downloading",
        &message,
    )
    .with_context(|| format!("Baixando VODKA Graphics Control v{}", info.latest_version))?;

    updater::emit_progress(
        app,
        "verifying",
        "Verificando arquivo da atualização…",
        bytes.len() as u64,
        Some(bytes.len() as u64),
    );
    if let Some(expected) = expected_hash {
        ensure!(
            actual_hash.eq_ignore_ascii_case(&expected),
            "SHA-256 não confere para {asset_name}: esperado {expected}, obtido {actual_hash}"
        );
    }
    let exe = extract_exe(asset_name, bytes)?;
    validate_exe(&exe)?;
    Ok(exe)
}

fn replace_running_exe(app: &AppHandle, info: &mut AppUpdateInfo, exe: &[u8]) -> Result<()> {
    let current_exe = std::env::current_exe()
        .context("Não foi possível localizar o executável do VODKA Graphics Control")?;
    let current_exe = current_exe.canonicalize().unwrap_or(current_exe);
    let parent = current_exe
        .parent()
        .context("Pasta do executável do app não encontrada")?;

    let old = updater::append_suffix(&current_exe, ".old");
    if old.exists() {
        let _ = fs::remove_file(&old);
    }

    let mut staged = NamedTempFile::new_in(parent)
        .with_context(|| format!("Criando arquivo temporário em {}", parent.display()))?;
    staged
        .write_all(exe)
        .and_then(|()| staged.flush())
        .and_then(|()| staged.as_file().sync_all())
        .context("Preparando o novo executável")?;

    updater::emit_progress(
        app,
        "installing",
        format!("Instalando VODKA Graphics Control v{}…", info.latest_version),
        0,
        None,
    );
    updater::move_to_vacant(&current_exe, &old).with_context(|| {
        format!(
            "Não foi possível preparar a substituição de {} (feche outras instâncias e tente novamente)",
            current_exe.display()
        )
    })?;
    if let Err(error) = staged.persist_noclobber(&current_exe) {
        let _ = updater::move_to_vacant(&old, &current_exe);
        bail!(
            "Não foi possível gravar o novo executável em {}: {}",
            current_exe.display(),
            error.error
        );
    }

    updater::emit_progress(
        app,
        "restarting",
        "Reiniciando VODKA Graphics Control…",
        0,
        None,
    );
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    match Command::new(&current_exe).args(&args).spawn() {
        Ok(_child) => {
            info.current_version = info.latest_version.clone();
            info.update_available = false;
            std::thread::sleep(Duration::from_millis(450));
            app.exit(0);
            Ok(())
        }
        Err(error) => {
            let holding = tempfile::Builder::new()
                .prefix(".gfx-rollback-")
                .tempdir_in(parent);
            let mut moved_new = false;
            if let Ok(dir) = &holding {
                if updater::move_to_vacant(&current_exe, &dir.path().join("new.exe")).is_ok() {
                    moved_new = true;
                }
            }
            if !moved_new && current_exe.exists() {
                let _ = fs::remove_file(&current_exe);
            }
            match updater::move_to_vacant(&old, &current_exe) {
                Ok(()) => bail!(
                    "Não foi possível iniciar a nova versão ({error}). A versão anterior foi restaurada."
                ),
                Err(restore) => {
                    if let Ok(dir) = holding {
                        let _ = dir.keep();
                    }
                    bail!(
                        "Não foi possível iniciar a nova versão ({error}) nem restaurar a anterior ({restore:#}). O backup está em {}",
                        old.display()
                    )
                }
            }
        }
    }
}

/// Baixa, verifica e instala a release mais recente do app, reiniciando-o.
pub fn install(
    app: &AppHandle,
    repo: Option<String>,
    token: Option<String>,
) -> Result<AppUpdateInfo> {
    let mut info = check(repo, token.clone())?;
    ensure!(
        info.update_available,
        "O VODKA Graphics Control v{CURRENT_VERSION} já está na versão mais recente (v{}).",
        info.latest_version
    );
    let token = resolve_token(token.as_deref());
    let exe = download_update(app, &info, &token)?;
    replace_running_exe(app, &mut info, &exe)?;
    Ok(info)
}

/// Remove o backup `.old` deixado pelo auto-update, depois que o processo
/// antigo terminar de sair.
pub fn schedule_old_exe_cleanup() {
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(2));
        if let Ok(exe) = std::env::current_exe() {
            let old = updater::append_suffix(&exe, ".old");
            if old.exists() {
                let _ = fs::remove_file(old);
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_default_and_custom_repositories() {
        assert_eq!(normalize_repo(None).unwrap(), DEFAULT_REPO);
        assert_eq!(normalize_repo(Some(" ")).unwrap(), DEFAULT_REPO);
        assert_eq!(
            normalize_repo(Some("Owner-1/repo.name_2")).unwrap(),
            "Owner-1/repo.name_2"
        );
        for bad in ["owner", "owner/repo/extra", "owner/", "/repo", "own er/repo", "../repo", "owner/.."] {
            assert!(normalize_repo(Some(bad)).is_err(), "{bad}");
        }
    }

    #[test]
    fn accepts_only_canonical_stable_tags() {
        assert!(stable_version("v0.1.0").is_some());
        assert!(stable_version("v1.2.10").is_some());
        assert!(stable_version("v1.2").is_none());
        assert!(stable_version("1.2.3").is_none());
        assert!(stable_version("v1.2.3-beta").is_none());
        assert!(stable_version("v1.2.3/../x").is_none());
    }

    #[test]
    fn extracts_the_app_executable_from_a_zip() {
        let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
        writer
            .start_file("vodka-graphics-control.exe", zip::write::SimpleFileOptions::default())
            .unwrap();
        writer.write_all(b"MZ fake exe").unwrap();
        writer
            .start_file("README.txt", zip::write::SimpleFileOptions::default())
            .unwrap();
        writer.write_all(b"readme").unwrap();
        let bytes = writer.finish().unwrap().into_inner();
        let exe = extract_exe("vodka-graphics-control-win64.zip", bytes).unwrap();
        assert_eq!(exe, b"MZ fake exe");
    }

    #[test]
    fn net_probe_release_assets() {
        match check(Some(DEFAULT_REPO.to_string()), None) {
            Ok(info) => println!(
                "APP CHECK OK: current={} latest={} available={} asset={:?} size={:?}",
                info.current_version, info.latest_version, info.update_available, info.asset_name, info.asset_size
            ),
            Err(error) => println!("APP CHECK ERR: {error:#}"),
        }
    }

    #[test]
    fn rejects_invalid_executables() {
        assert!(validate_exe(b"MZshort").is_err());
        assert!(validate_exe(&vec![0u8; MIN_APP_EXE]).is_err());
        let mut valid = vec![0u8; MIN_APP_EXE];
        valid[..2].copy_from_slice(b"MZ");
        assert!(validate_exe(&valid).is_ok());
    }
}
