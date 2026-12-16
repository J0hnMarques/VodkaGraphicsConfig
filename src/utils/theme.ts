import {
  DEFAULT_THEME,
  isLauncherTheme,
  type LauncherTheme,
  type ThemePreference,
} from '@constants/themes';

const LIGHT_QUERY = '(prefers-color-scheme: light)';

/** Converte a preferência salva (incluindo valores legados) em um preset do launcher. */
export function resolveTheme(preference: ThemePreference | string | undefined): LauncherTheme {
  if (preference === 'dark') return 'ember';
  if (preference === 'light') return 'paper';
  if (preference === 'system') {
    const prefersLight =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(LIGHT_QUERY).matches;
    return prefersLight ? 'paper' : 'ember';
  }
  return isLauncherTheme(preference) ? preference : DEFAULT_THEME;
}

/** Aplica o tema no elemento raiz (data-theme controla os tokens em index.css). */
export function applyTheme(preference: ThemePreference | string | undefined): LauncherTheme {
  const resolved = resolveTheme(preference);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
  }
  return resolved;
}

/** Observa mudanças do tema do sistema quando a preferência é "system". */
export function watchSystemTheme(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia(LIGHT_QUERY);
  const listener = () => onChange();
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
