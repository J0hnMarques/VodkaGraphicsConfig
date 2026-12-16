# Utils

Funções puras e auxiliares sem estado e sem UI.

Use o alias `@utils/*` nos imports.

**Exemplos de utilitários que podem viver aqui:**
- `formatBytes(bytes)` — formata tamanho (KB/MB/GB).
- `formatDate(date)` — formata datas pt-BR.
- `normalizePath(path)` — normaliza separadores de caminho Windows.
- `parseIniValue(value)` — converte valores do INI (on/off/number).
- `semverCompare(a, b)` — comparação de versões.

> Regra: funções puras — **mesma entrada, mesma saída**, sem efeitos colaterais.
