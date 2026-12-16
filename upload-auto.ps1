# Script de upload automático para GitHub Release
# Executar: .\upload-auto.ps1

Write-Host "🚀 Iniciando upload automático da release v1.2.0..." -ForegroundColor Green

# Verifica se o GitHub CLI está instalado
try {
    $ghVersion = gh --version
    Write-Host "✅ GitHub CLI encontrado: $ghVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ GitHub CLI não encontrado. Instale com:" -ForegroundColor Red
    Write-Host "   winget install GitHub.cli" -ForegroundColor Yellow
    Write-Host "   ou" -ForegroundColor Yellow
    Write-Host "   choco install gh" -ForegroundColor Yellow
    exit 1
}

# Verifica se está autenticado
try {
    $authStatus = gh auth status
    Write-Host "✅ GitHub CLI autenticado" -ForegroundColor Green
} catch {
    Write-Host "❌ GitHub CLI não autenticado. Execute:" -ForegroundColor Red
    Write-Host "   gh auth login" -ForegroundColor Yellow
    Write-Host "   gh auth setup-git" -ForegroundColor Yellow
    exit 1
}

# Verifica se os arquivos existem
$exePath = "src-tauri\target\release\vodka-graphics-control.exe"
$shaPath = "src-tauri\target\release\SHA256SUMS.txt"

if (-not (Test-Path $exePath)) {
    Write-Host "❌ Executável não encontrado: $exePath" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $shaPath)) {
    Write-Host "❌ SHA256SUMS.txt não encontrado: $shaPath" -ForegroundColor Red
    exit 1
}

# Cria a release
Write-Host "📦 Criando release v1.2.0..." -ForegroundColor Green

$releaseNotes = @"
## v1.2.0

### Novidades
- **Nova aba 'Meu PC'**: Painel estilo AMD com specs reais do hardware
- **3 tiers de recomendações**: Low/Medium/High adaptados à classe do hardware
- **Botão 'Aplicar Configurações'**: Salva direto no settings.ini
- **Detecção automática**: GPU, CPU, RAM e VRAM via get_hardware_info

### Melhorias
- Paleta 'Blossom' (rosa-roxo) mantida
- Auto-update do runtime VODKA funcional

### Assets
- vodka-graphics-control.exe — Executável standalone (Windows x64)
- SHA256SUMS.txt — Verificação de integridade

---

### v1.1.0 (anterior)
- Auto-update do runtime VODKA funcional
- Paleta Blossom
"@

# Executa o comando do GitHub CLI
try {
    $releaseUrl = "https://github.com/J0hnMarques/VodkaGraphicsConfig/releases/tag/v1.2.0"
    
    Write-Host "📤 Fazendo upload dos arquivos..." -ForegroundColor Yellow
    gh release create v1.2.0 --title "VODKA Graphics Control v1.2.0" --notes $releaseNotes $exePath $shaPath
    
    Write-Host "✅ Release criada com sucesso!" -ForegroundColor Green
    Write-Host "🔗 URL: $releaseUrl" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Falha ao criar release: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}