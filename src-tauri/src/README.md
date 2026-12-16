# Backend Rust (Tauri 2)

O backend é um binário Tauri em `src-tauri/`. Ele registra comandos que o
frontend chama via `invoke(...)` e emite eventos que o frontend ouve.

## Estrutura

```
src-tauri/
├── src/
│   ├── main.rs      → Entry point (chama `run()`)
│   ├── lib.rs       → Builder Tauri: plugins, estado, invoke_handler
│   ├── launch.rs    → Engine de lançamento do jogo (módulo principal)
│   ├── updater.rs   → Atualizador do runtime VODKA (GitHub + mirror)
│   └── app_update.rs → Auto-atualização do VODKA Graphics Control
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
| `get_app_version` | Versão do VODKA Graphics Control (`Cargo.toml`) |
| `check_vodka_update` | Consulta a release estável mais recente do runtime VODKA |
| `previous_vodka_releases` | Lista versões estáveis anteriores (rollback) |
| `install_vodka_update` | Baixa, verifica SHA-256 e instala o runtime na pasta do `vodka.exe` |
| `check_app_update` | Consulta releases do próprio app no GitHub (repo/token opcionais) |
| `install_app_update` | Baixa, verifica e troca o executável do app, reiniciando-o |

## Eventos emitidos (frontend ouve via `listen`)

| Evento | Payload | Uso |
|---|---|---|
| `game://log` | `{ source, text }` | Log do jogo em tempo real |
| `game://status` | `{ running, pid, exitCode }` | Status do processo |
| `update-progress` | `{ stage, message, bytes, total }` | Progresso das atualizações (runtime e app) |

## Atualizações (`updater.rs` / `app_update.rs`)

- **Runtime VODKA:** lê os releases `skuza-oss/vodka` (GitHub com fallback para
  o mirror `git.gtahub.st`), usa `vodka-win64.zip` + `SHA256SUMS.txt`, aplica
  allowlist de arquivos com journal/rollback e limpa shaders obsoletos da lista
  `RETIRED`. Instala na pasta derivada do `vodka.exe` detectado, preservando
  `launcher-config.json`, `settings.ini`, `data/`, `cache/`, `mods/` e saves.
  Aceita rollback para versões estáveis `v0.4.15`…`vX.Y.Z` anteriores.
- **Próprio app:** consulta releases estáveis `vX.Y.Z` no repositório
  configurável (padrão `J0hnMarques/VodkaGraphicsConfig`; token do GitHub
  opcional para repositório privado, salvo no frontend ou via `VODKA_GH_TOKEN`).
  Aceita `vodka-graphics-control.exe` ou ZIP com esse executável, confere
  `SHA256SUMS.txt` quando publicado e valida o PE antes de substituir o exe
  atual (renomeia para `.old`, inicia a nova versão e encerra a antiga; o
  `.old` é removido no próximo início). Em falha de spawn, restaura o backup.
- **Regras comuns:** só uma atualização por vez (`UpdateBusy`); instalações são
  recusadas enquanto o jogo estiver rodando.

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
