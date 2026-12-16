# Backend Rust (Tauri 2)

O backend é um binário Tauri em `src-tauri/`. Ele registra comandos que o
frontend chama via `invoke(...)` e emite eventos que o frontend ouve.

## Estrutura

```
src-tauri/
├── src/
│   ├── main.rs      → Entry point (chama `run()`)
│   ├── lib.rs       → Builder Tauri: plugins, estado, invoke_handler
│   └── launch.rs    → Engine de lançamento do jogo (módulo principal)
├── capabilities/    → Permissões Tauri (fs, dialog, shell)
├── icons/           → Ícones do app
├── tauri.conf.json  → Configuração do Tauri
└── Cargo.toml       → Dependências Rust
```

## Comandos Tauri (invoke_handler em lib.rs)

| Comando | Função |
|---|---|
| `get_hardware_info` | CPU/RAM do sistema (sysinfo) |
| `check_path_exists` | Verifica se um caminho existe |
| `validate_ini_file` | Valida o `settings.ini` |
| `load_ini_file` | Lê e parseia `[picture]`/`[untested]` |
| `save_ini_file` | Grava com backup automático |
| `create_backup` / `restore_backup` / `list_backups` | Backups |
| `detect_environment` | Auto-detecta o ambiente VODKA (lê `launcher-config.json`) |
| `launch_game` | Monta e spawna `vodka.exe run ...` (com LARP_* vars) |
| `stop_game` | Encerra o processo do jogo |
| `get_game_status` | Estado atual (rodando? PID) |

## Eventos emitidos (frontend ouve via `listen`)

| Evento | Payload | Uso |
|---|---|---|
| `game://log` | `{ source, text }` | Log do jogo em tempo real |
| `game://status` | `{ running, pid, exitCode }` | Status do processo |

## launch.rs — como funciona

1. **`detect_environment()`** — procura o `launcher-config.json` oficial
   (`%APPDATA%\app.skuza.vodka\`) e extrai caminhos, runtimes e opções.
2. **`build_command()`** — monta `Command` com `CREATE_NO_WINDOW`, limpa as
   `LARP_*` antigas do ambiente, seta as novas (~30 variáveis) e os args:
   `run <game_exe> --execute --console <s/x> [--card-budget N] [-- -skipToIIS]`.
3. **`launch()`** — spawna, guarda o `Child`, streama stdout/stderr por
   threads e monitora a saída, emitindo eventos.
4. **`stop()`** — mata o processo; **`status()`** — checa se ainda roda.

## Regra

Não coloque lógica de UI no backend. Cada comando deve ser pequeno, testável
e retornar dados (serde) que o frontend consome.
