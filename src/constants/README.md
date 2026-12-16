# Constantes

Valores fixos compartilhados entre módulos.

Use o alias `@constants/*` nos imports.

**Exemplos:**
- `LARP_ENV_KEYS` — as variáveis `LARP_*` gerenciadas pelo launcher.
- `DLC_IDS` — ids dos DLCs (`9PN4LLBR8RCH`, `9PLVSSH8849X`).
- `RESOLUTION_OPTIONS`, `CONSOLE_OPTIONS`, `DLSS_PRESETS` — opções de UI.
- `GAME_EXE_NAME` — `game_scarlett_master.exe`.

> Regra: sem imports de componentes/serviços; apenas dados.
