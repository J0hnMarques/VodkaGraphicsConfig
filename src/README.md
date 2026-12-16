# VODKA Graphics Control — Arquitetura (módulos)

Este app é um **Tauri 2 + React** dividido em **módulos independentes**.
Cada pasta abaixo tem uma responsabilidade única — mexa em cada uma
separadamente sem quebrar o resto.

```
src/
├── components/   → Componentes de UI (painéis React). Cada painel = 1 feature.
├── services/     → Comunicação com o backend Tauri (invoke) + serviços de dados.
├── types/        → Tipos TypeScript (config, metadata, settings).
├── hooks/        → Hooks React reutilizáveis (estado, eventos, lifecycle).
├── utils/        → Funções puras auxiliares (sem estado, sem UI).
├── constants/    → Constantes fixas (caminhos, valores, presets).
├── App.tsx       → Roteamento dos painéis (qual feature aparece).
└── main.tsx      → Bootstrap do React.
```

## Regras de importação

Use **sempre os aliases** (definidos em `tsconfig.json` e `vite.config.ts`),
nunca caminhos relativos. Assim você pode mover arquivos sem quebrar:

```ts
import { ConfigService }   from '@services/ConfigService';
import { LaunchPanel }     from '@components/LaunchPanel';
import type { VodkaConfig } from '@types/config';
import { useGameStatus }   from '@hooks/useGameStatus';
```

Aliases disponíveis:

| Alias | Pasta |
|---|---|
| `@/*` | `src/*` |
| `@components/*` | `src/components/*` |
| `@services/*` | `src/services/*` |
| `@types/*` | `src/types/*` |
| `@hooks/*` | `src/hooks/*` |
| `@utils/*` | `src/utils/*` |
| `@constants/*` | `src/constants/*` |

## Mapa de funcionalidades

| Funcionalidade | Componente | Serviço | Tipo |
|---|---|---|---|
| Visão Geral | `OverviewPanel.tsx` | `SettingsService` | `types/config.ts` |
| Iniciar Jogo | `LaunchPanel.tsx` | `LaunchService` | (types do `LaunchService`) |
| Gráficos | `GraphicsPanel.tsx` | `ConfigService` + `configUtils` | `types/config.ts`, `types/metadata.ts` |
| Desempenho | `PerformancePanel.tsx` | `SettingsService` + `HardwareMonitor` | `types/config.ts`, `types/metadata.ts`, `types/settings.ts`, `constants/analise.ts` |
| Ambiente | `EnvironmentPanel.tsx` | `EnvOverrides` | - |
| Ferramentas | `ToolsPanel.tsx` | `ConfigService` | `types/config.ts` |
| Atualizações (rail + banners/diálogos) | `UpdateCenter.tsx` + botão no `Sidebar.tsx` | `UpdateService` + `useUpdater` | `types/update.ts` |

## Backend (Rust)

`src-tauri/src/`:
- `lib.rs` — registra os comandos Tauri (`invoke_handler`).
- `launch.rs` — **engine de lançamento do jogo**: detecta o ambiente VODKA,
  monta o comando `vodka.exe run ...` com as `LARP_*`, spawna, monitora e
  envia logs/status para o frontend via eventos.
- `updater.rs` — atualiza o runtime VODKA (releases oficiais + mirror) e
  permite voltar para versões anteriores.
- `app_update.rs` — busca e instala novas versões do VODKA Graphics Control
  (releases do GitHub; repo/token configuráveis na UI).
