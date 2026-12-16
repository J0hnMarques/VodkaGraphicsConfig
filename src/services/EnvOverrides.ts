/**
 * Overrides LARP_* definidos na aba Ambiente.
 *
 * Ficam no localStorage do app e são enviados em cada `launch_game`, onde o
 * backend os aplica por último na linha de comando — por isso vencem o
 * settings.ini e os valores herdados do launcher oficial, igual ao runtime.
 */

const STORAGE_KEY = 'vodka-larp-env-vars';

/** Só LARP_* (e NO_COLOR) fazem sentido como override do runtime. */
const isValidKey = (name: string) => {
  const upper = name.trim().toUpperCase();
  return upper.startsWith('LARP_') || upper === 'NO_COLOR';
};

export class EnvOverrides {
  static get(): Record<string, string> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (!isValidKey(key)) continue;
        const text = String(value ?? '').trim();
        if (text) out[key] = text;
      }
      return out;
    } catch {
      return {};
    }
  }

  static save(vars: Record<string, string>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vars));
    } catch {
      /* localStorage indisponível: o override vale só para esta sessão da UI */
    }
  }

  static count(): number {
    return Object.keys(this.get()).length;
  }
}
