#!/bin/bash

# Script de upload automático para GitHub Release
# Executar: ./upload-auto.sh

echo "🚀 Iniciando upload automático da release v1.2.0..."

# Verifica se o GitHub CLI está instalado
if ! command -v gh &> /dev/null; then
    echo "❌ GitHub CLI não encontrado. Instale com:"
    echo "   brew install gh  # macOS"
    echo "   sudo apt install gh  # Ubuntu/Debian"
    echo "   choco install gh  # Windows (Chocolatey)"
    exit 1
fi

# Verifica se está autenticado
if ! gh auth status &> /dev/null; then
    echo "❌ GitHub CLI não autenticado. Execute:"
    echo "   gh auth login"
    echo "   gh auth setup-git"
    exit 1
fi

# Verifica se os arquivos existem
if [ ! -f "src-tauri/target/release/vodka-graphics-control.exe" ]; then
    echo "❌ Executável não encontrado: src-tauri/target/release/vodka-graphics-control.exe"
    exit 1
fi

if [ ! -f "src-tauri/target/release/SHA256SUMS.txt" ]; then
    echo "❌ SHA256SUMS.txt não encontrado: src-tauri/target/release/SHA256SUMS.txt"
    exit 1
fi

# Cria a release
echo "📦 Criando release v1.2.0..."
gh release create v1.2.0 \
    --title "VODKA Graphics Control v1.2.0" \
    --notes "## v1.2.0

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
- Paleta Blossom" \
    src-tauri/target/release/vodka-graphics-control.exe \
    src-tauri/target/release/SHA256SUMS.txt

if [ $? -eq 0 ]; then
    echo "✅ Release criada com sucesso!"
    echo "🔗 URL: https://github.com/J0hnMarques/VodkaGraphicsConfig/releases/tag/v1.2.0"
else
    echo "❌ Falha ao criar release"
    exit 1
fi