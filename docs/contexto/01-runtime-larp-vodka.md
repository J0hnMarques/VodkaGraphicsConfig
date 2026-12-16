# CHAT 1 — RUNTIME / LARP / VODKA (código-fonte upstream)

**Pasta de trabalho:** `C:\Users\jofut\Downloads\vodka-workspace\vodka-main`
**Clone real de:** `git@github.com:skuza-oss/vodka.git` — branch `main`
**Atualizar:** `C:\Users\jofut\Downloads\vodka-workspace\update.ps1 -Part vodka-main`

> ⚠️ Este projeto NÃO é seu — é o fork do LARP mantido pelo skuza (GPL-3.0).
> Você lê/analisa/compila, mas não publica mudanças aqui (a menos que queira
> contribuir via pull request no GitHub upstream).

## O que é

Camada de compatibilidade Xbox Series X|S → Windows x64. Roda o executável
do jogo nativamente (x86-64, não emula). É a **camada mais baixa** do
ecossistema.

## Estrutura relevante

```
vodka-main/
├── apps/larp/          → binário "vodka" (CLI: run, prepare-shaders, inspect...)
├── crates/
│   ├── larp-core       → config (LARP_* env vars), logging, política
│   ├── larp-pe         → parser PE32+ (headers, imports, TLS)
│   ├── larp-loader     → mapeia o exe do jogo, liga IAT, inicia o título
│   ├── larp-hle        → implementação das APIs do Xbox (xgameruntime, d3d12_xs...)
│   ├── larp-gpu        → device D3D12 real, tradução de comandos, DLSS/FSR/XeSS, RT
│   ├── larp-shader     → tradutor de shaders (formato Xbox → DXIL)
│   └── ...
├── launcher/           → o VODKA Launcher oficial (Tauri) — MAS é parte deste repo
└── shaders/replace/    → HLSL de substituição (compilados no build)
```

## Como o jogo roda (fluxo)

1. `vodka.exe run <game_exe> --execute` prepara uma cópia do exe (zera entry
   point/imports), mapeia via LoadLibraryExW, liga a IAT (HLE/host/title),
   instala hooks por build (BLAKE3), e spawna o entry point do jogo.
2. APIs do console → implementações do larp-hle + larp-gpu (D3D12 real).
3. Shaders → traduzidos para DXIL; DLSS/FSR/XeSS substituem o upscaler do jogo.

## Tarefas típicas neste chat

- Entender o runtime / como funciona.
- Compilar o runtime (cargo build) — exige Rust + DXC + Windows SDK.
- Contribuir upstream (PR para skuza-oss/vodka).
- Comparar versões do runtime com o que seu app lança.

## Como o seu app se conecta

Seu app (VodkaGraphicsConfig) **não mexe aqui** — ele apenas LANÇA o binário
`vodka.exe` (que vive em `vodka-win64`). Este código-fonte é a origem desse
binário.

---

**Prompt sugerido para abrir este chat:**
> "Analise o runtime do VODKA (vodka-main) e me explique/ajude com [sua dúvida]."
