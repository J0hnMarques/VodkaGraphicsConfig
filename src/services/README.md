# Services

Camada de comunicação com o backend Tauri (Rust) e dados do app.

Cada serviço é uma classe/coleção de funções que chama `invoke(...)`.

| Serviço | Responsabilidade | Comandos Tauri |
|---|---|---|
| `ConfigService.ts` | Ler/validar/salvar `settings.ini`, backups, restaurar, listar | `validate_ini_file`, `load_ini_file`, `save_ini_file`, `create_backup`, `restore_backup`, `list_backups` |
| `SettingsService.ts` | Configurações do próprio app (localStorage) | — (frontend) |
| `HardwareMonitor.ts` | Monitor de CPU/RAM/GPU (polling) | `get_hardware_info` |
| `configUtils.ts` | Utilitários de leitura de config (getValue, isChanged, getConsoleValue) | — (puro) |
| `LaunchService.ts` | **Lançamento do jogo**: detectar ambiente, iniciar/parar, logs/status em tempo real | `detect_environment`, `launch_game`, `stop_game`, `get_game_status` + eventos `game://log`, `game://status` |

> Regra: serviços **não renderizam UI** — retornam dados/promessas.
> Eventos Tauri (`listen`) também ficam aqui (ex.: `LaunchService.onLog`).
