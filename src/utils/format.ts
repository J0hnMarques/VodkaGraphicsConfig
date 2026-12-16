/** Utilitários puros de formatação (sem estado, sem UI). */

/** Formata bytes em B/KB/MB/GB com ponto decimal/pt-BR. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  const digits = exponent === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })} ${units[exponent]}`;
}

/** Primeira linha útil das notas de release (para o banner). */
export function releaseSummary(notes: string, fallback: string): string {
  const lines = notes.split(/\r?\n/).map(line => line.trim());
  const first = lines.find(line => line && !line.startsWith('#') && !line.startsWith('<!--'));
  return (first ?? fallback)
    .replace(/^[-*+]\s+/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`]/g, '');
}

/** Extrai a mensagem legível de erros vindos do invoke/Tauri. */
export function errorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}
