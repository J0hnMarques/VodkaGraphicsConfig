# AGENTS.md — VodkaGraphicsConfig (SEU APP)

Parte **3** do ecossistema VODKA. É o único repositório do usuário aqui
(`git@github.com:J0hnMarques/VodkaGraphicsConfig.git`, branch `master`, privado).

Tauri 2 + React 18 + TypeScript + Vite + Tailwind. UI em **português (pt-BR)**.

## Antes de mexer, saiba

- Este app **não roda o launcher oficial**: ele monta o mesmo comando
  `vodka.exe run ...` com as `LARP_*`, lendo o mesmo
  `%APPDATA%\app.skuza.vodka\launcher-config.json`.
- Layout modular por pasta — ver `src/README.md` e `docs/contexto/README.md`.
- **Imports sempre por alias** (`@components/`, `@services/`, `@types/`,
  `@hooks/`, `@utils/`, `@constants/`) — nunca caminhos relativos.
- Um painel = uma feature (`src/components/*Panel.tsx`).

## Comandos

```powershell
npm run tauri dev            # dev (frontend + backend)
npm run build                # build só do frontend (vite, NÃO type-checa)
cd src-tauri; cargo check    # checa o backend Rust
build-tauri.cmd              # build completo (gera exe + SHA256SUMS.txt)
```

> **Nunca gere o .exe distribuído com `cargo build --release`.** O Tauri 2 só
> empacota o frontend (`dist/`) quando o recurso `custom-protocol` está ativo,
> e apenas o CLI (`npx tauri build`, usado pelo `build-tauri.cmd`) o ativa.
> Um exe gerado direto pelo cargo abre `http://localhost:1420` e só funciona
> com o Vite rodando. O `src-tauri/build.rs` aborta o build nesse caso.

## Git (faça commit + push após mudanças significativas)

```powershell
git add -A
git commit -m "tipo: resumo curto"
git push
```

## Dependência externa: o runtime

O runtime (`vodka.exe`) vem da parte 1 (`..\vodka-main` no workspace) e dos
binários da parte 2 (`..\vodka-win64`).

Quando o usuário pedir **"atualize o vodka-main"**:

```powershell
C:\Users\jofut\Downloads\vodka-workspace\update.ps1 -Part vodka-main
```

Depois de atualizar o runtime, **confira** se `src-tauri/src/launch.rs` ainda
está coerente com o upstream (variáveis `LARP_*`, argumentos da CLI, nomes de
runtimes) e avise o usuário se algo mudou.


Today's date: Wed Dec 16 2026

# Codebase State (Updated)

## Objective
- Adicionar uma nova aba (feature) de dicas/recomendações estilo IA ("My PC") no VODKA Graphics Control, baseada no painel do AMD Port PC Edition (especs do PC + recomendações de baixo/médio/alto para o hardware do usuário).

## Requirements
- UI em pt-BR; uma aba = uma feature; imports por alias (`@components/`, `@services/`, `@types/`, `@constants/`, `@utils/`), nunca relativos.
- Tailwind v3 (não usar sufixo `!`); usar CSS próprio/`style` inline.
- Validação TS via cópia temporária `src-check` + `tsconfig.check.json` (script `make-check.cjs`).
- Fazer commit + push após mudanças significativas (branch `master`).

## Decisions
- Paleta alterada para "Blossom": gradiente rosa → roxo (`--accent: #d946ef`, `--vk-orange: 217 70 239`), aplicado em wordmark, botões primários, navegação selecionada, barra de atualização, cartão de atualização do rail (`src/index.css`, `src/constants/themes.ts`).
- Versão do app: `1.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- Release v1.0.0 publicada no GitHub privado `J0hnMarques/VodkaGraphicsConfig` (commit `2bfe869`) com `vodka-graphics-control.exe` + `SHA256SUMS.txt`.
- Release v1.1.0 publicada no mesmo repo (RELEASE_ID=484264729) com `vodka-graphics-control.exe` + `SHA256SUMS.txt`.
- Auto-update real testado e funcionando (v1.0.0 → v1.1.0, usuário confirmou "deu certo").

## Work State
### Completed
- Updater runtime VODKA + auto-update do app (commit `2bfe869`, push feito).
- Paleta Blossom rosa-roxo + versão 1.1.0 (commit `4c5889c`, push feito).
- Releases v1.0.0 e v1.1.0 publicadas no `J0hnMarques/VodkaGraphicsConfig`.
- `cargo check`, `cargo test` (15 testes), `npm run build`, type-check OK.
- Auto-update do runtime VODKA (skuza-oss/vodka) funcional com rollback.
- **Nova aba "Meu PC" (My PC)** implementada (commit `07f98cd`):
  - Painel `MyPCPanel.tsx` com specs reais via `HardwareMonitor` (`get_hardware_info`)
  - Cards de GPU, CPU, RAM, VRAM com valores em tempo real
  - 3 tiers de recomendações: **Desempenho (Baixo)**, **Equilibrado (Médio)**, **Qualidade (Alto)**
  - Configurações geradas dinamicamente baseadas na classe do hardware (high-end, mid-range, low-end)
  - Botão "Aplicar Configurações" que salva direto no `settings.ini`
  - Entrada no `Sidebar.tsx` com ícone `cpu` e no `PanelKey` do `App.tsx`

### Active
- (none)

### Blocked
- (none)

## Next Move
1. Testar a nova aba em dev (`npm run tauri dev`) para confirmar UI e integração com hardware real.
2. (Opcional) Criar release v1.2.0 se usuário quiser publicar a nova feature.

## Relevant Files
- `src/App.tsx`: `PanelKey` type inclui `'mypc'`, renderiza `MyPCPanel`.
- `src/components/Sidebar.tsx`: array `panels` inclui `{ key: 'mypc', label: 'Meu PC', icon: 'cpu' }`.
- `src/components/MyPCPanel.tsx`: **Novo** — painel principal com specs + recomendações Low/Medium/High.
- `src/services/HardwareMonitor.ts`: leitura de hardware (`get_hardware_info`, polling 5s).
- `src/types/settings.ts`: tipo `HardwareInfo` (GPU, VRAM, CPU, RAM).
- `src/types/config.ts`: `VodkaConfig`, `PictureConfig`, `UntestedConfig`.
- `src/components/OverviewPanel.tsx`: exemplo de estrutura de painel existente.
- `src/index.css`: tokens CSS e paleta atual (Blossom, gradiente rosa-roxo).
- `src/constants/themes.ts`: `THEME_PRESETS` (label "Blossom", swatch rosa-roxo).
- `src/components/AIRecommendationsPanel.tsx`: painel legado (mantido para referência).

## Important Context
- Repositório GitHub privado: `J0hnMarques/VodkaGraphicsConfig` (releases v1.0.0 e v1.1.0 já publicadas com exe + `SHA256SUMS.txt`).
- Token GitHub necessário para consultar releases do repo privado (localStorage `vodka-graphics-control-update-source` ou env `VODKA_GH_TOKEN`).
- `CURRENT_VERSION = 1.1.0`.
- `build-tauri.cmd` requer `vcvars64.bat` do Visual Studio 2022.
- Servidor Vite roda na porta 1420; matar antes de novo `npm run tauri dev` se ainda estiver ativo.
- Teste temporário `net_probe_release_assets` pode ainda estar em `src-tauri/src/app_update.rs` (não commitado após a edição).
- Modelo visual: painel "My PC" do AMD Port PC Edition (coluna "YOUR PC" com specs + coluna "RECOMMENDED FOR YOUR PC" com tiers Low/Medium/High).