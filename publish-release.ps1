<# 
Publica release v1.3.0 no GitHub via API REST
Uso: .\publish-release.ps1
#>

$ErrorActionPreference = "Stop"

$owner = "J0hnMarques"
$repo  = "VodkaGraphicsConfig"
$tag   = "v1.3.0"
$name  = "VODKA Graphics Control v1.3.0"
$exePath = "src-tauri\target\release\vodka-graphics-control.exe"
$shaPath = "src-tauri\target\release\SHA256SUMS.txt"

Write-Host "Publicando release $tag em $owner/$repo" -ForegroundColor Cyan

# Le token do ambiente ou pergunta (input oculto)
if ($env:VODKA_GH_TOKEN) {
    $pat = $env:VODKA_GH_TOKEN
    Write-Host "Token lido da variavel de ambiente VODKA_GH_TOKEN" -ForegroundColor Green
} else {
    Write-Host "GitHub PAT necessario (scopes: repo). O input e oculto." -ForegroundColor Yellow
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

# 1. Cria a release (ou obtem se ja existe)
$releaseUrl = "https://api.github.com/repos/$owner/$repo/releases"

$releaseBody = @"
## v1.3.0

### Novidades
- Nova aba "Meu PC": Painel estilo AMD Port PC Edition com specs reais do hardware (GPU, CPU, RAM, VRAM) via WMI.
- 3 tiers de recomendacoes baseados na classe do hardware:
  - Desempenho (Baixo) - Maximo FPS, qualidade reduzida
  - Equilibrado (Medio) - Balanceado entre performance e visual
  - Qualidade (Alto) - Maximo visual, aceita menor FPS
- Botao "Aplicar Configuracoes": Salva direto no settings.ini do VODKA.

### Correcoes
- Executavel de release corrigido: Agora empacota o frontend corretamente via custom-protocol do Tauri 2.
- Antes: o .exe abria http://localhost:1420 (modo debug) e falhava sem o Vite rodando.
- Agora: o executavel e standalone e funciona 100% offline.

### Tecnico
- src-tauri/build.rs: Guarda de seguranca - aborta build de release sem custom-protocol.
- build-tauri.cmd: Regenera SHA256SUMS.txt automaticamente apos o build.
- Hash SHA256 atualizado para o binario correto.

---
Assets:
- vodka-graphics-control.exe (~17.9 MB)
- SHA256SUMS.txt
"@

$body = @{
    tag_name         = $tag
    name             = $name
    body             = $releaseBody
    draft            = $false
    prerelease       = $false
    generate_release_notes = $false
} | ConvertTo-Json -Depth 5

Write-Host "Criando release..." -ForegroundColor Yellow
try {
    $resp = Invoke-RestMethod -Method POST -Uri $releaseUrl -Headers $headers -Body $body -ContentType "application/json"
    $releaseId = $resp.id
    $uploadUrl = $resp.upload_url -replace '\{.*$', ''
    Write-Host "DEBUG uploadUrl: $uploadUrl" -ForegroundColor Gray
    Write-Host "Release criada (ID: $releaseId)" -ForegroundColor Green
}
catch {
    if ($_.Exception.Response.StatusCode -eq 422) {
        Write-Host "Release $tag ja existe, obtendo..." -ForegroundColor Yellow
        $existing = Invoke-RestMethod -Method GET -Uri "$releaseUrl/tags/$tag" -Headers $headers
        $releaseId = $existing.id
        $uploadUrl = $existing.upload_url -replace '\{.*$', ''
        Write-Host "DEBUG uploadUrl (existing): $uploadUrl" -ForegroundColor Gray
        Write-Host "Release existente (ID: $releaseId)" -ForegroundColor Green
    }
    else {
        throw
    }
}

# 2. Upload dos assets
foreach ($assetPath in @($exePath, $shaPath)) {
    $fileName = Split-Path $assetPath -Leaf
    Write-Host "Enviando $fileName..." -ForegroundColor Yellow
    
    $fileBytes = [IO.File]::ReadAllBytes($assetPath)
    $contentType = if ($fileName -like "*.exe") { "application/octet-stream" } else { "text/plain" }
    
    $uri = $uploadUrl + "?name=" + $fileName
    Write-Host "DEBUG uri: $uri" -ForegroundColor Gray
    
    $uploadHeaders = @{
        Authorization = "Bearer $pat"
        Accept        = "application/vnd.github+json"
        "Content-Type" = $contentType
    }
    
    $uploadResp = Invoke-RestMethod -Method POST -Uri $uri -Headers $uploadHeaders -Body $fileBytes -ContentType $contentType
    
    Write-Host "$fileName enviado (ID: $($uploadResp.id))" -ForegroundColor Green
}

$releaseUrlFinal = "https://github.com/$owner/$repo/releases/tag/$tag"
Write-Host "`nRelease $tag publicada com sucesso!" -ForegroundColor Cyan
Write-Host $releaseUrlFinal -ForegroundColor Cyan