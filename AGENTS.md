# AGENTS.md — VodkaGraphicsConfig (SEU APP)

Parte **3** do ecossistema VODKA. É o único repositório do usuário aqui
(`git@github.com:J0hnMarques/VodkaGraphicsConfig.git`, branch `master`, privado).

Tauri 2 + React 18 + TypeScript + Vite + Tailwind. UI em **português (pt-BR)**.

## Antes de mexer, saiba

- Este app **não roda o launcher oficial**: ele monta o mesmo comando
  `vodka.exe run ...` com as `LARP_*`, lendo o mesmo
  `%APPDATA%\app.skuza.vodka\launcher-config.json`.
- Layout modular por pasta — ver `src/README.md` e `docs/contexto/README.md`.
- **Imports sempre por alias** (`@components/`, `@services/`, `@types/`,
  `@hooks/`, `@utils/`, `@constants/`) — nunca caminhos relativos.
- Um painel = uma feature (`src/components/*Panel.tsx`).

## Comandos

```powershell
npm run tauri dev            # dev (frontend + backend)
npm run build                # build só do frontend (vite, NÃO type-checa)
cd src-tauri; cargo check    # checa o backend Rust
build-tauri.cmd              # build completo
```

## Git (faça commit + push após mudanças significativas)

```powershell
git add -A
git commit -m "tipo: resumo curto"
git push
```

## Dependência externa: o runtime

O runtime (`vodka.exe`) vem da parte 1 (`..\vodka-main` no workspace) e dos
binários da parte 2 (`..\vodka-win64`).

Quando o usuário pedir **"atualize o vodka-main"**:

```powershell
C:\Users\jofut\Downloads\vodka-workspace\update.ps1 -Part vodka-main
```

Depois de atualizar o runtime, **confira** se `src-tauri/src/launch.rs` ainda
está coerente com o upstream (variáveis `LARP_*`, argumentos da CLI, nomes de
runtimes) e avise o usuário se algo mudou.
