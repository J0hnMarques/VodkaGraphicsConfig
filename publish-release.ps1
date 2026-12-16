<# 
Publica release no GitHub via API REST
Uso: .\publish-release.ps1
#>

$ErrorActionPreference = "Stop"

$owner = "J0hnMarques"
$repo  = "VodkaGraphicsConfig"
$tag   = "v1.2.1"
$name  = "VODKA Graphics Control v1.2.1"
$exePath = "src-tauri\target\release\vodka-graphics-control.exe"
$shaPath = "src-tauri\target\release\SHA256SUMS.txt"

Write-Host "📦 Publicando release $tag em $owner/$repo" -ForegroundColor Cyan

# Lê token do ambiente ou pergunta (input oculto)
if ($env:VODKA_GH_TOKEN) {
    $pat = $env:VODKA_GH_TOKEN
    Write-Host "✅ Token lido da variável de ambiente VODKA_GH_TOKEN" -ForegroundColor Green
} else {
    Write-Host "🔐 GitHub PAT necessário (scopes: repo). O input é oculto." -ForegroundColor Yellow
    $secure = Read-Host -AsSecureString "Cole o PAT:"
    $pat = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    )
}

if (-not $pat -or $pat.Trim() -eq "") {
    Write-Error "Token vazio"
    exit 1
}

$headers = @{
    Authorization = "Bearer $pat"
    Accept        = "application/vnd.github+json"
    "X-GitHub-Api-Version" = "2022-11-28"
}

# 1. Cria a release (ou obtém se já existe)
$releaseUrl = "https://api.github.com/repos/$owner/$repo/releases"

$releaseBody = @"
## v1.2.1 (Hotfix)

### Correções
- **Executável corrigido**: O `.exe` de release agora empacota o frontend corretamente (via `custom-protocol` do Tauri 2).
- Antes: o executável abria `http://localhost:1420` (modo debug) e falhava sem o Vite rodando.
- Agora: o executável é standalone e funciona offline.

### Técnico
- `src-tauri/build.rs` adiciona guarda: aborta build de release sem `custom-protocol`.
- `build-tauri.cmd` regenera `SHA256SUMS.txt` automaticamente após o build.
- Hash SHA256 atualizado para o binário correto.

---
**Assets:**
- `vodka-graphics-control.exe` (17.9 MB)
- `SHA256SUMS.txt"
"@

$body = @{
    tag_name         = $tag
    name             = $name
    body             = $releaseBody
    draft            = $false
    prerelease       = $false
    generate_release_notes = $false
} | ConvertTo-Json -Depth 5

Write-Host "🚀 Criando release..." -ForegroundColor Yellow
try {
    $resp = Invoke-RestMethod -Method POST -Uri $releaseUrl -Headers $headers -Body $body -ContentType "application/json"
    $releaseId = $resp.id
    $uploadUrl = $resp.upload_url -replace '\{.*}', ''
    Write-Host "✅ Release criada (ID: $releaseId)" -ForegroundColor Green
}
catch {
    if ($_.Exception.Response.StatusCode -eq 422) {
        # Release já existe, obtém a existente
        Write-Host "⚠️ Release $tag já existe, obtendo..." -ForegroundColor Yellow
        $existing = Invoke-RestMethod -Method GET -Uri "$releaseUrl/tags/$tag" -Headers $headers
        $releaseId = $existing.id
        $uploadUrl = $existing.upload_url -replace '\{.*}', ''
        Write-Host "✅ Release existente (ID: $releaseId)" -ForegroundColor Green
    }
    else {
        throw
    }
}

# 2. Upload dos assets
foreach ($assetPath in @($exePath, $shaPath)) {
    $fileName = Split-Path $assetPath -Leaf
    Write-Host "📤 Enviando $fileName..." -ForegroundColor Yellow
    
    $fileBytes = [IO.File]::ReadAllBytes($assetPath)
    $contentType = if ($fileName -like "*.exe") { "application/octet-stream" } else { "text/plain" }
    
    $uploadResp = Invoke-RestMethod `
        -Method POST `
        -Uri "$uploadUrl?name=$fileName" `
        -Headers @{ Authorization = "Bearer $pat"; Accept = "application/vnd.github+json"; "Content-Type" = $contentType } `
        -Body $fileBytes `
        -ContentType $contentType
    
    Write-Host "✅ $fileName enviado (ID: $($uploadResp.id))" -ForegroundColor Green
}

$releaseUrlFinal = "https://github.com/$owner/$repo/releases/tag/$tag"
Write-Host "`n🎉 Release $tag publicada com sucesso!" -ForegroundColor Cyan
Write-Host "🔗 $releaseUrlFinal" -ForegroundColor Cyan