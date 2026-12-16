# 04 — Variáveis `LARP_*`: runtime × launcher oficial × este app

Auditoria feita em 16/12/2026 sobre `vodka-main` (`0f331e0`) comparando:

- `crates/larp-game/src/settings.rs` → `SETTINGS` (campos `env`)
- `launcher/src-tauri/src/process/environment.rs` → `MANAGED_LARP_ENV_KEYS` + `build()`
- `src-tauri/src/launch.rs` deste app → `MANAGED_LARP_ENV_KEYS` + `build_command()`

Resumo: **o app agora reproduz o launcher oficial em 42 das 44 variáveis
`LARP_*` que o launcher pode definir.** As 2 restantes são condicionais
(`LARP_XESS_FG` e `LARP_MOUSE_RAW_THREAD`) e estão documentadas abaixo.

---

## 1. Variáveis do launcher oficial (37 "managed" + 7 extras)

O launcher limpa estas antes de cada execução para valor antigo não vazar, e
depois define conforme `launcher-config.json`:

| Variável | Origem no `launcher-config.json` | Este app |
|---|---|---|
| `LARP_LOG` | fixo `info` | ✅ já definia |
| `LARP_GAME_DIR` | `paths.gameDir` | ✅ já definia |
| `LARP_CACHE_DIR` | `paths.cacheDir` | ✅ já definia |
| `LARP_DATA_DIR` | `paths.dataDir` | ✅ já definia |
| `LARP_SHADER_REPLACE` | `paths.shaderReplace` (ou `shader-replace/` ao lado do exe) | ✅ já definia |
| `LARP_MNK_BINDINGS` | `paths.bindings` | ✅ já definia |
| `LARP_OVERLAY_THEME` | `theme.preset` + cores | ✅ já definia |
| `LARP_DLSS_PATH` | `dlss/` | ✅ já definia |
| `LARP_FSR_PATH` | `fsr/` | ✅ já definia |
| `LARP_XESS_PATH` | `xess/` | ✅ já definia |
| `LARP_STREAMLINE_DIR` | `streamline/` | ✅ já definia |
| `LARP_MFG_UNLOCKER` | `launch.mfgUnlocker` / `mfg/MFGUnlocker.dll` | ✅ já definia |
| `LARP_DLSS_PRESET` | `launch.dlssPreset` | ✅ já definia |
| `LARP_DLSS_INT8` + `LARP_DLSS_INT8_DIR` | `launch.dlssInt8` (`!= off`) + `dlss-int8/dllsg_sm86.dll` | 🆕 adicionado |
| `LARP_OWNED` | `launch.ultimateEdition` / `viceCityPack` | ✅ já definia |
| `LARP_RT` | `launch.rt` | ✅ já definia |
| `LARP_ULTRAWIDE` | `launch.ultrawide` | ✅ já definia |
| `LARP_RESOLUTION` (`SETTINGS` env) | `launch.resolution` | ✅ já definia |
| `LARP_SUBRENDER_WORKERS` | `launch.subrenderWorkers` | ✅ já definia |
| `LARP_LAZY_PIPELINES` | `launch.lazyPipelines` | ✅ já definia |
| `LARP_PERF_OVERLAY` | `launch.perfOverlay` | ✅ já definia |
| `LARP_HIDE_PIPELINE_BANNER` | `launch.hidePipelineBanner` | ✅ já definia |
| `LARP_GAME_LANGUAGE` | `launch.gameLanguage` | ✅ já definia |
| `LARP_NO_TEARING` | `launch.allowTearing` (invertido) | ✅ já definia |
| `LARP_VSYNC` | `launch.vsync` | ✅ já definia |
| `LARP_ASYNC_COMPUTE` | `launch.asyncCompute` | ✅ já definia |
| `LARP_WEATHER_FIX` | `launch.weatherFix` | 🆕 adicionado |
| `LARP_RAIN_FIX` | `launch.rainFix` | 🆕 adicionado |
| `LARP_MODS_DIR` | `paths.modsDir` | 🆕 adicionado (era detectado e nunca passado!) |
| `LARP_NO_MODS` (`NATIVE_MODS_OVERRIDE`) | `launch.disableNativeMods` | 🆕 adicionado |
| `LARP_MIP_BIAS` | `launch.mipBias` | 🆕 adicionado |
| `LARP_KEPT_MIPS_MB` | `launch.keptMipsMb` | 🆕 adicionado |
| `LARP_DSTORAGE_CACHE_GB` | `launch.dstorageCacheGb` | 🆕 adicionado |
| `LARP_DS_TRIGGERS` | `launch.dsTriggers` | 🆕 agora respeita o config (antes forçava `0`) |
| `LARP_DS_HAPTICS` | `launch.dsHaptics` | 🆕 agora respeita o config (antes forçava `0`) |
| `LARP_DS_TRIGGER_STRENGTH` | `launch.dsTriggerStrength` | 🆕 agora respeita o config (antes forçava `off`) |
| `LARP_DS_LIGHTBAR` | `launch.dsLightbar` | 🆕 agora respeita o config (antes forçava `off`) |
| `LARP_D3D12_DRED` | `launch.gpuCrashDiagnostics` | 🆕 adicionado (só quando ligado; não é "managed") |
| `LARP_DUALSENSE` + `LARP_DS_SDL` | `launch.dsInput` (`native`/`sdl`) | 🆕 adicionado |
| `LARP_XESS_FG` | derivado: `settings.ini` com `frame_generator = xess` e `frame_generation = 2x/3x/4x` | ❌ **não implementado** |
| `LARP_MOUSE_RAW_THREAD` | derivado: `truekeys.ini` + `amd_fidelityfx_loader_xbox*.dll` diferente | ❌ **não implementado** |
| `LARP_WARP` | herdado do ambiente (diagnóstico) | ➖ herdado de propósito |
| `NO_COLOR` | fixo `1` | ✅ já definia |

### As 2 que ficaram de fora (e por quê)

- **`LARP_XESS_FG`** — só importa com gerador XeSS. Exige ler o
  `settings.ini` antes do launch e converter `2x/3x/4x` → `2/3/4`. Fácil de
  adicionar depois; hoje o XeSS FG cai no caminho padrão do runtime.
- **`LARP_MOUSE_RAW_THREAD`** — heurística para loaders antigos
  (`truekeys.ini` + comparação byte a byte de dois DLLs). Não é um ajuste de
  desempenho; só afeta quem instalou o loader antigo.

---

## 2. Overrides de `settings.ini` (25 variáveis)

Estas não são definidas pelo launcher: existem para o usuário forçar um valor
que **vence** o `settings.ini`. O app não as define sozinho — quem define é a
aba **Ambiente** — mas agora elas são **realmente passadas ao `vodka.exe`** em
todo lançamento (antes só geravam `.bat`/`.ps1` para rodar por fora).

| Variável | Chave do `settings.ini` | Observação |
|---|---|---|
| `LARP_RESOLUTION` | `resolution` | também vem de `launch.resolution` |
| `LARP_DISPLAY_MODE` | `display_mode` | reinício |
| `LARP_HDR` | `hdr` | reinício |
| `LARP_HDR_PAPER_WHITE` | `hdr_paper_white` | 🆕 listada na aba Ambiente |
| `LARP_FRAME_RATE` | `frame_rate` | |
| `LARP_UPSCALER` | `upscaler` | |
| `LARP_UPSCALER_SCALE` | `upscaler_mode` | |
| `LARP_SHARPENING` | `upscaler_sharpening` | |
| `LARP_SHARPENER` | `upscaler_sharpener` | |
| `LARP_RR` | `ray_reconstruction` | |
| `LARP_FRAME_GENERATION` | `frame_generation` | |
| `LARP_FRAME_GENERATOR` | `frame_generator` | |
| `LARP_FRAME_WARP_MAX_DEG` | `frame_warp` (limite) | 🆕 listada na aba Ambiente |
| `LARP_REFLEX` | `reflex` | |
| `LARP_TEXTURE_DETAIL` | `texture_detail` | |
| `LARP_DRAW_SCALE` | `draw_scale` | |
| `LARP_CROWD_DENSITY` | `crowd_density` | |
| `LARP_TRAFFIC_DENSITY` | `traffic_density` | |
| `LARP_FIRST_PERSON` | `first_person` | |
| `LARP_PANEL_SCALE` | `panel_scale` | |
| `LARP_VIGNETTE` | `vignette` | 🆕 listada na aba Ambiente |
| `LARP_AIM_VIGNETTE` | `aim_vignette` | 🆕 listada na aba Ambiente |
| `LARP_DARK_EDGES` | `dark_edges` | 🆕 listada na aba Ambiente |
| `LARP_DEPTH_OF_FIELD` | `depth_of_field` | 🆕 listada na aba Ambiente |
| `LARP_HEAT_HAZE` | `heat_haze` | 🆕 listada na aba Ambiente |

A aba Ambiente tinha 18 das 25; as 7 restantes foram adicionadas.

---

## 3. Variáveis só de diagnóstico / tuning interno

`vodka-main` lê centenas de outras `LARP_*` espalhadas em `crates/larp-*`
(`LARP_ASK_WHY`, `LARP_CAPTURE*`, `LARP_CARD_TIMES`, `LARP_BARRIER_MERGE`,
`LARP_BG_ECORES`, …). Nenhuma delas vem do launcher oficial — são chaves de
desenvolvimento/depuração. Como o app não limpa essas chaves, quem precisar
pode passá-las pela aba **Ambiente** e elas chegam ao processo.

---

## 4. O que mudou no app nesta rodada

1. `src-tauri/src/launch.rs`: `LauncherLaunch` já lia todos os campos, mas
   `detect_environment`/`build_command` ignoravam 17 variáveis (tabela acima).
   Todas as opções úteis agora são repassadas, e as 4 do DualSense deixaram de
   ser forçadas para desligado.
2. `LaunchRequest.extraEnv`: overrides da aba Ambiente aplicados por último na
   linha de comando (vencem o `settings.ini` e os valores do launcher).
3. `src/services/EnvOverrides.ts`: leitura/gravação dos overrides usada pela
   aba Ambiente e pelo `LaunchPanel`.
4. `EnvironmentPanel`: lista completa (25), textos corrigidos (não é mais
   "só script").
