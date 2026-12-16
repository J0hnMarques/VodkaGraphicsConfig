# Contextos dos 3 chats

Este projeto é a **camada 3** de um ecossistema de 3 partes. Para trabalhar em
cada parte sem misturar, abra **um chat novo no OpenCode por parte** e use o
arquivo correspondente como instrução inicial (copie/cole o conteúdo, ou apenas
diga "leia `docs/contexto/0X-...md`").

| Chat | Parte | Pasta de trabalho | Arquivo |
|---|---|---|---|
| **1** | Runtime / LARP / VODKA (fonte upstream, não seu) | `C:\Users\jofut\Downloads\vodka-main` | `01-runtime-larp-vodka.md` |
| **2** | Launcher / binários instalados | `C:\Users\jofut\Downloads\vodka-win64` | `02-launcher-vodka-win64.md` |
| **3** | **Seu app** (este repositório) | `C:\Users\jofut\Downloads\VodkaGraphicsConfig` | `03-vodka-graphics-control.md` |

## Como abrir cada chat

1. No OpenCode desktop: **New Session**.
2. Escolha a pasta de trabalho da parte (ex.: para o chat 1, abra a sessão em
   `vodka-main`).
3. Cole o "Prompt sugerido" que está no fim do arquivo de contexto da parte.
4. Se quiser, anexe/referencie o arquivo `docs/contexto/0X-...md`.

> **Regra de ouro:** um chat = uma pasta. Não peça ao chat 1 para editar o seu
> app, nem ao chat 3 para recompilar o runtime.

## Por que não worktrees?

Worktrees exigem que as 3 pastas sejam do **mesmo repositório git**. Aqui são
três origens diferentes:

- `vodka-main` — repositório **upstream de terceiros** (github.com/skuza-oss/vodka).
- `vodka-win64` — **binários** instalados (não é fonte, não deve ser versionado).
- `VodkaGraphicsConfig` — **seu** repositório (github.com/J0hnMarques/VodkaGraphicsConfig).

Então a separação correta é **uma sessão/pasta por parte**, não worktrees.
