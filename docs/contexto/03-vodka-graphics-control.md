# CHAT 3 — VODKA GRAPHICS CONTROL (seu app)

**Pasta de trabalho:** `C:\Users\jofut\Downloads\VodkaGraphicsConfig`
(acessível também por `C:\Users\jofut\Downloads\vodka-workspace\VodkaGraphicsConfig`)
**Repositório:** https://github.com/J0hnMarques/VodkaGraphicsConfig (privado, seu)
**Stack:** Tauri 2 + React 18 + TypeScript + Vite + Tailwind

> Este é **o seu projeto**. É o único dos 3 que você edita e publica.

## O que ele faz

GUI que substitui/complementa o `vodka-launcher.exe`:

1. **Gráficos** — edita `settings.ini` do jogo (`[picture]` / `[untested]`, 69+ settings).
2. **Iniciar Jogo** — auto-detecta o ambiente, monta `vodka.exe run ...` com
   todas as `LARP_*` e lança, com logs em tempo real e stop/status.
3. **Desempenho** — presets Quality / Normal (XSX) / Performance, análise
   completa dos 69 settings (Δ ms/VRAM/veredito), benchmarks, armadilhas,
   monitor de hardware e preferências do app (absorveu o antigo "Avançado" +
   "Configurações").
4. **Ambiente** — edita variáveis `LARP_*` (aplicadas em cada lançamento).
5. **Ferramentas** — backups, export/import, comparação, diagnóstico.

## Estrutura (modular — cada pasta é independente)

```
src/
├── components/   → UI, 1 painel = 1 feature
│   ├── LaunchPanel.tsx       🎮 Iniciar Jogo
│   ├── GraphicsPanel.tsx     🎨 Gráficos
│   ├── PerformancePanel.tsx  ⚡ Desempenho
│   ├── OverviewPanel.tsx     📊 Visão Geral
│   ├── EnvironmentPanel.tsx  🌐 Ambiente
│   ├── ToolsPanel.tsx        🛠️ Ferramentas
│   ├── Sidebar.tsx · SetupScreen.tsx
├── services/     → ponte com o backend Tauri (invoke + eventos)
│   ├── LaunchService.ts      lançamento + logs
│   ├── ConfigService.ts      settings.ini + backups
│   ├── SettingsService.ts    preferências
│   ├── EnvOverrides.ts       overrides LARP_* da aba Ambiente
│   ├── HardwareMonitor.ts    CPU/RAM
│   └── configUtils.ts
├── types/        → config.ts · metadata.ts · settings.ts
├── constants/    → analise.ts (dados gerados de analise.txt)
├── hooks/ utils/ → prontos
└── App.tsx       → roteamento de painéis

src-tauri/
├── src/lib.rs    → builder + invoke_handler + estado
├── src/launch.rs → engine de launch (detect/build/spawn/monitor/stop)
└── tauri.conf.json
```

## Regras do projeto

- **Imports sempre por alias** (`@components/`, `@services/`, `@types/`,
  `@hooks/`, `@utils/`, `@constants/`) — nunca relativo. Definidos em
  `tsconfig.json` + `vite.config.ts`.
- **UI em português (pt-BR)**.
- **Nada de lógica de UI no Rust**: cada comando Tauri é pequeno e devolve
  dados serde.
- **Novo setting gráfico** → adicionar em `src/types/metadata.ts` (o painel se
  monta a partir da tabela).

## Comandos

```powershell
npm run tauri dev     # dev (frontend + backend, hot reload)
npm run build         # build só do frontend (vite, NÃO type-checa)
cd src-tauri; cargo check   # checar backend
build-tauri.cmd       # build completo do app
```

## Comandos Tauri (backend → frontend)

`get_hardware_info`, `check_path_exists`, `validate_ini_file`, `load_ini_file`,
`save_ini_file`, `create_backup`, `restore_backup`, `list_backups`,
`detect_environment`, `launch_game`, `stop_game`, `get_game_status`.

Eventos: `game://log` `{source,text}` · `game://status` `{running,pid,exitCode}`.

## Git

```powershell
git add -A; git commit -m "..."; git push
```
Remote já configurado: `origin` → `git@github.com:J0hnMarques/VodkaGraphicsConfig.git`
(branch `master`).

---

**Prompt sugerido para abrir este chat:**
> "Trabalhe no VodkaGraphicsConfig (src/ + src-tauri/). Quero [feature/fix]."
