# Hooks React

Hooks reutilizáveis que encapsulam lógica de estado e efeitos.

Use o alias `@hooks/*` nos imports.

**Como criar um hook aqui:**

```ts
// src/hooks/useSomething.ts
import { useCallback, useState } from 'react';

export function useSomething() {
  const [value, setValue] = useState(false);
  const toggle = useCallback(() => setValue(v => !v), []);
  return { value, toggle };
}
```

Exemplos de hooks que podem viver aqui:
- `useGameStatus` — acompanha o estado do processo do jogo (via `LaunchService`).
- `useLogStream` — assina o stream de logs do jogo (`game://log`).
- `useInterval` — executa uma função em intervalos (monitor de hardware).
- `useToast` — notificações toast.

> Regra: hooks **não importam componentes** e **não tocam em DOM**.
