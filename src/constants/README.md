# Constantes

Valores fixos compartilhados entre módulos.

Use o alias `@constants/*` nos imports.

**Conteúdo:**
- `analise.ts` — dados extraídos de `analise.txt`: 69 configurações (Δ tempo
  de quadro, Δ VRAM, veredito, recomendação por preset), os três presets
  completos, benchmarks por cena, armadilhas e teste de resistência.
  **Gerado** — se o `analise.txt` mudar, regenere em vez de editar à mão.

**Exemplos de futuras constantes:**
- `LARP_ENV_KEYS` - as variáveis `LARP_*` gerenciadas pelo launcher.
- `DLC_IDS` - ids dos DLCs (`9PN4LLBR8RCH`, `9PLVSSH8849X`).
- `RESOLUTION_OPTIONS`, `CONSOLE_OPTIONS`, `DLSS_PRESETS` - opções de UI.
- `GAME_EXE_NAME` - `game_scarlett_master.exe`.

> Regra: sem imports de componentes/serviços; apenas dados.
