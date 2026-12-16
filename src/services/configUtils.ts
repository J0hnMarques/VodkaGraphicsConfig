/**
 * Utilitários de leitura/escrita de configuração.
 *
 * O settings.ini nem sempre contém todas as chaves que a interface conhece
 * (ex.: resolution é controlado por LARP_RESOLUTION e não gera linha no INI).
 * Estas funções tratam essa ausência como "Padrão" na interface, sem nunca
 * gravar valores fictícios no arquivo.
 */
import type { VodkaConfig } from '@types/config';
import { SETTINGS_META_MAP } from '@types/metadata';

/** Valor exibido/tratado para uma chave ausente (nunca é gravado no INI). */
export const MISSING_VALUE = 'default';

/**
 * Lê o valor de uma chave, retornando "default" quando ausente.
 * Usado apenas para exibição/edição — o save continua usando o que está no INI.
 */
export function getValue(config: VodkaConfig | null, section: 'picture' | 'untested', key: string): unknown {
  if (!config) return MISSING_VALUE;
  const record = config[section] as unknown as Record<string, unknown> | undefined;
  const value = record?.[key];
  return value === undefined || value === null ? MISSING_VALUE : value;
}

/**
 * Valor de referência "console XSX" para uma chave, quando documentado.
 * Não é um valor fictício: vem dos presets XSX analisados.
 */
export function getConsoleValue(key: string): string | number | undefined {
  return SETTINGS_META_MAP[key]?.consoleValue;
}

/**
 * Indica se um valor difere do valor de referência XSX.
 * Quando não há referência documentada, compara com "default".
 */
export function isChanged(config: VodkaConfig | null, section: 'picture' | 'untested', key: string): boolean {
  const value = getValue(config, section, key);
  const consoleValue = getConsoleValue(key);
  const norm = (v: unknown) => (v === undefined || v === null || v === '' || v === 'default' ? 'default' : String(v));
  return norm(value) !== norm(consoleValue ?? 'default');
}
