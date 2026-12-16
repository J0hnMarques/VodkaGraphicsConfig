# CHAT 2 — VODKA LAUNCHER (binários instalados)

**Pasta de trabalho:** `C:\Users\jofut\Downloads\vodka-workspace\vodka-win64`
(caminho real: `C:\Users\jofut\Downloads\vodka-win64`)
**Git:** repositório **local** que versiona apenas configs/scripts
(`*.ini`, `*.json`, `*.ps1`, `*.bat`, `*.md`, `*.txt`); binários ignorados.
**Atualizar:** `C:\Users\jofut\Downloads\vodka-workspace\update.ps1 -Part vodka-win64`
**Config oficial lida por ele:** `C:\Users\jofut\AppData\Roaming\app.skuza.vodka\launcher-config.json`

> ⚠️ Esta pasta contém **binários** (`vodka-launcher.exe`, `vodka.exe`, DLLs
> de runtime). Não é código-fonte — o fonte do launcher vive em
> `vodka-main/launcher/` (upstream, ver CHAT 1). Aqui você **configura,
> diagnostica e testa**, não recompila.

## O que tem aqui

```
vodka-win64/
├── vodka-launcher.exe     → GUI oficial (prepara PC, runtimes, updates, lança)
├── vodka.exe              → runtime (fork compilado do LARP)
├── dxgi.dll               → camada de injeção D3D12/ReShade
├── version.dll            → hook de versão (usado pela injeção)
├── dxcompiler.dll / dxil.dll → compilador de shader (DXC)
├── SDL3.dll               → input/áudio
├── dlss/ dlss-int8/ dlss-nr-compat/   → variantes de DLSS
├── fsr/ xess/ streamline/            → upscalers alternativos
├── mfg/                   → MFGUnlocker (Frame Generation)
├── RTXMFG-XeSS/ RTXMFG-*.ini/.json   → config do frame gen RTX
├── shader-replace/ reshade-shaders/  → shaders e presets ReShade
├── ultrawide/ GITC-Uplift/ linux/    → extras (aspect ratio, linux, uplift)
├── D3D12/ scripts/ licenses/         → suporte
├── *.log                  → logs de execução (úteis para diagnóstico)
└── launch_direct_test.ps1 → script de teste de lançamento direto (sem launcher)
```

## Como o launcher inicia o jogo

O `vodka-launcher.exe` faz exatamente isto:

1. Lê `%APPDATA%\app.skuza.vodka\launcher-config.json`.
2. Valida caminhos (game dir, exe, runtimes, pasta do vodka).
3. Define as variáveis de ambiente `LARP_*` (~30) — GPU, upscaler, budget,
   shader cache, hooks, paths de runtime.
4. Executa:
   ```
   vodka.exe run "<game_exe>" --execute --console <series-s|series-x> [--card-budget N] [-- ...args do jogo]
   ```

## Variáveis `LARP_*` principais

| Variável | Efeito |
|---|---|
| `LARP_GPU` / `LARP_GPU_NAME` | seleção/nome da GPU reportada |
| `LARP_CONSOLE` | `series-s` ou `series-x` (perfil de hardware do console) |
| `LARP_UPSCALER` / `LARP_UPSCALER_MODE` | `dlss`, `fsr`, `xess`, `none` + modo |
| `LARP_SHADER_CACHE` | caminho do cache de shaders |
| `LARP_HOOK_*` | hooks por build (BLAKE3) |
| `LARP_RUNTIME_PATH` | pasta com DLLs de runtime |
| `LARP_LOG` / `LARP_LOG_LEVEL` | logging do runtime |

> A lista exata está no `launcher-config.json` (campo de ambiente/opções) e no
> `src-tauri/src/launch.rs` do VodkaGraphicsConfig, que reproduz o mesmo conjunto.

## Tarefas típicas neste chat

- Ajustar `launcher-config.json` (paths, opções, GPU, upscaler).
- Diagnosticar falha de launch (ler `*.log`, `ReShade.log`, `RTXMFG-*.log`).
- Trocar runtimes (DLSS/FSR/XeSS/streamline) e testar.
- Rodar `launch_direct_test.ps1` para isolar problema do launcher.
- Atualizar/validar os binários do `vodka.exe`.

## Relação com os outros chats

- **Runtime (CHAT 1)** gera o `vodka.exe` que está aqui.
- **Seu app (CHAT 3)** lê o mesmo `launcher-config.json` e monta o mesmo
  comando — ou seja, é um **launcher alternativo**. Se mudar algo aqui,
  o seu app precisa acompanhar.

---

**Prompt sugerido para abrir este chat:**
> "Trabalhe no launcher/binários em vodka-win64. Preciso de [ajuste/diagnóstico]."
