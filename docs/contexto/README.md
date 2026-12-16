# Workspace VODKA — 3 partes, 3 sessões

Raiz: **`C:\Users\jofut\Downloads\vodka-workspace`**

```
vodka-workspace\
├── vodka-main\            → clone REAL de skuza-oss/vodka (branch main)   [parte 1]
├── vodka-win64\           → junction → binários + repo local de configs    [parte 2]
├── VodkaGraphicsConfig\   → junction → seu app (repo no seu GitHub)        [parte 3]
├── update.ps1             → atualiza do git, sob demanda
├── status.ps1             → estado das 3 partes
└── AGENTS.md              → regras do workspace (lido por qualquer chat)
```

| Parte | Pasta | Repositório | Pode editar? |
|---|---|---|---|
| **1** Runtime / LARP / VODKA | `vodka-main\` | `git@github.com:skuza-oss/vodka.git` (upstream, público) | ❌ não |
| **2** Launcher / binários | `vodka-win64\` | repo **local** (só configs/scripts) | ✅ configs |
| **3** Seu app | `VodkaGraphicsConfig\` | `git@github.com:J0hnMarques/VodkaGraphicsConfig.git` | ✅ sim |

## Atualizar sob demanda

É só pedir no chat — o agente roda o script:

| Você diz | Acontece |
|---|---|
| "atualize o vodka-main" | `update.ps1 -Part vodka-main` |
| "atualize o launcher" | `update.ps1 -Part vodka-win64` |
| "atualize o app" | `update.ps1 -Part VodkaGraphicsConfig` |
| "atualize tudo" | `update.ps1` |
| "o que mudou?" | `update.ps1 -Part vodka-main -Check` |
| "como está?" | `status.ps1` |

O script: faz `fetch`, mostra os commits novos, aplica **fast-forward**
(nunca merge). Árvore suja → pula e avisa. `-Force` descarta alterações
locais.

## Por que junction e não `git worktree`?

`git worktree` só separa **pastas do mesmo repositório**. Aqui as 3 partes
vêm de origens diferentes (upstream de terceiros, binários instalados, seu
repo), então não existe um `.git` comum para compartilhar.

O que fazemos é o equivalente prático — **uma cópia de trabalho isolada por
parte, com git próprio, sob uma raiz só** — e as duas pastas que já existiam
fora do workspace entram por **junction**, para não quebrar os caminhos que o
`launcher-config.json` oficial usa.

Se você quiser experimentar no runtime **sem sujar o `vodka-main`**, crie uma
worktree de verdade dentro do clone:

```powershell
git -C C:\Users\jofut\Downloads\vodka-workspace\vodka-main worktree add ..\vodka-dev -b local/dev
```

Aí `vodka-main` continua limpo e atualizável, e você mexe em `vodka-dev`.

## Como abrir as sessões

1. **New Session** no OpenCode.
2. Abra na pasta da parte (`vodka-workspace\vodka-main`, `...\vodka-win64`,
   `...\VodkaGraphicsConfig`).
3. O `AGENTS.md` daquela pasta já carrega as regras — não precisa colar nada.

## Documentação por parte

| Arquivo | Parte |
|---|---|
| `01-runtime-larp-vodka.md` | Runtime / LARP / VODKA |
| `02-launcher-vodka-win64.md` | Launcher / binários |
| `03-vodka-graphics-control.md` | Seu app |
| `04-variaveis-larp.md` | Auditoria das variáveis `LARP_*` (runtime × launcher × app) |
