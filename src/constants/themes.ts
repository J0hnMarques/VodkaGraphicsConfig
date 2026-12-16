/**
 * Temas do launcher oficial VODKA (theme.css) disponíveis no app.
 * Cada preset define as 14 variáveis CSS usadas por todo o visual.
 */

export type LauncherTheme = 'ember' | 'obsidian' | 'paper' | 'zinc' | 'chalk' | 'ink';

export type ThemePreference = LauncherTheme | 'system' | 'dark' | 'light';

export interface ThemePreset {
  id: LauncherTheme;
  label: string;
  scheme: 'dark' | 'light';
  /** Amostras para o chip seletor: [fundo, superfície, accent] */
  swatch: [string, string, string];
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'ember', label: 'Blossom', scheme: 'dark', swatch: ['#0b0712', '#1a1226', '#d946ef'] },
  { id: 'obsidian', label: 'Obsidian', scheme: 'dark', swatch: ['#0c0c0c', '#181818', '#f5f5f5'] },
  { id: 'paper', label: 'Paper', scheme: 'light', swatch: ['#f7f6f3', '#efede8', '#141413'] },
  { id: 'zinc', label: 'Zinc', scheme: 'dark', swatch: ['#18181b', '#27272c', '#f4f4f6'] },
  { id: 'chalk', label: 'Chalk', scheme: 'light', swatch: ['#e6e6e4', '#dcdcd9', '#1a1a1a'] },
  { id: 'ink', label: 'Ink', scheme: 'dark', swatch: ['#000000', '#111111', '#ffffff'] },
];

export const LAUNCHER_THEME_IDS = THEME_PRESETS.map((t) => t.id);

export const isLauncherTheme = (value: unknown): value is LauncherTheme =>
  typeof value === 'string' && (LAUNCHER_THEME_IDS as string[]).includes(value);

export const DEFAULT_THEME: LauncherTheme = 'ember';
