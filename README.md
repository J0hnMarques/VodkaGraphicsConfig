# VODKA Graphics Control

GUI alternativa de **gerenciamento gráfico + lançamento do jogo** para o
**VODKA** (camada de compatibilidade Xbox Series → PC, fork de **LARP**).

Este app **não roda o launcher oficial** — ele faz o *mesmo trabalho* que o
`vodka-launcher.exe` (monta o comando `vodka.exe run ...` com as variáveis
`LARP_*`), lendo o mesmo `launcher-config.json`. Você pode usar os dois lado
a lado.

## Ecossistema

```
LARP (código-fonte upstream)  →  VODKA runtime (vodka.exe)  →  VODKA Launcher (GUI oficial)
                                        ↑                                    ↑
                              (lança com LARP_* vars)              (mesma coisa que este app)
                                                                          ↑
                                              VODKA GRAPHICS CONTROL (este app)
```

| Camada | Papel | Onde |
|---|---|---|
| **LARP** | Compat layer Xbox Series → PC ("emulador" que não emula — roda x86-64 nativo) | `crates/larp-*` no fonte |
| **VODKA runtime** | `vodka.exe` — fork do LARP compilado | pasta `vodka-win64` |
| **VODKA Launcher** | GUI oficial — prepara PC, runtimes, updates, lança o runtime | `vodka-launcher.exe` |
| **VODKA Graphics Control** | **Este app** — gráficos (`settings.ini`) + launch alternativo | esta pasta |

## Workspace (3 partes, 3 sessões)

Este app é a **parte 3** de um workspace com as 3 camadas em pastas isoladas:

```
C:\Users\jofut\Downloads\vodka-workspace\
├── vodka-main\            → clone do upstream skuza-oss/vodka   (parte 1)
├── vodka-win64\           → launcher/binários + configs          (parte 2)
├── VodkaGraphicsConfig\   → este app                             (parte 3)
├── update.ps1             → atualiza do git sob demanda
└── status.ps1             → estado das 3 partes
```

Atualizar o runtime quando quiser: `update.ps1 -Part vodka-main`
(`-Check` só relata, `status.ps1` mostra o estado). Detalhes em
[`docs/contexto/README.md`](docs/contexto/README.md).

## Estrutura

```
VodkaGraphicsConfig/
├── src/                 → Frontend React (modular)
│   ├── components/      → Painéis de UI (1 painel = 1 feature)
│   ├── services/        → Comunicação com o backend Tauri (invoke + eventos)
│   ├── types/           → Tipos TypeScript (config, metadata, settings)
│   ├── hooks/           → Hooks React reutilizáveis
│   ├── utils/           → Funções puras
│   ├── constants/       → Valores fixos
│   └── README.md        → Guia de módulos e aliases de import
├── src-tauri/           → Backend Rust (Tauri 2)
│   ├── src/lib.rs       → Registro dos comandos Tauri
│   ├── src/launch.rs    → Engine de lançamento do jogo
│   ├── src/updater.rs   → Atualizador do runtime VODKA
│   ├── src/app_update.rs → Atualizador do próprio app
│   └── src-tauri/src/README.md
├── analise.txt          → Análise dos 69 settings (benchmark XSX)
├── package.json         → Frontend (React + Vite)
└── build-tauri.cmd      → Script de build Windows
```

## Comandos

```powershell
npm run tauri dev        # Desenvolver (frontend + backend com hot-reload)
npm run build            # Build do frontend (dist/)
build-tauri.cmd          # Build completo do app (Tauri)
```

## Aliases de import (frontend)

Sempre use aliases (definidos em `tsconfig.json` + `vite.config.ts`), nunca
caminhos relativos — assim cada módulo é independente e móvel:

```
@components/*   @services/*   @types/*   @hooks/*   @utils/*   @constants/*
```

## Funcionalidades

- **Visão Geral** — estado da config, alterações vs console XSX, perfil.
- **Iniciar Jogo** — auto-detecta o ambiente VODKA, monta o comando
  `vodka.exe run`, lança, mostra logs em tempo real e status do processo.
- **Gráficos** — edita `settings.ini` (`[picture]` / `[untested]`, 69+ settings).
- **Desempenho** — presets Quality/Normal/Performance, tabela completa da
  análise (69 settings com Δ ms/VRAM e veredito), benchmarks, armadilhas,
  monitor de hardware e preferências do app.
- **Ambiente** — variáveis `LARP_*` enviadas em cada lançamento (vencem o `settings.ini`).
- **Ferramentas** — backups, export/import, comparação, diagnóstico.
