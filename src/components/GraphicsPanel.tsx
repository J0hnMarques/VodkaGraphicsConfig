import React, { useState, useMemo } from 'react';
import type { VodkaConfig } from '@types/config';
import {
  CATEGORIES,
  SETTINGS_META,
  getMeta,
  displayValue,
} from '@types/metadata';
import { getValue, isChanged } from '@services/configUtils';

interface GraphicsPanelProps {
  config: VodkaConfig | null;
  onPictureChange: (key: string, value: any) => void;
  onUntestedChange: (key: string, value: any) => void;
}

type FilterMode = 'all' | 'changed' | 'advanced';

const QUALITY_OPTIONS = ['default', 'ultra', 'high', 'medium', 'low'];
const BOOLEAN_OPTIONS = ['default', 'on', 'off'];

/** Renderiza o controle adequado para uma configuração. */
const renderControl = (
  meta: ReturnType<typeof getMeta>,
  value: unknown,
  section: 'picture' | 'untested',
  onChange: (key: string, value: any, section: 'picture' | 'untested') => void
) => {
  if (!meta) return null;
  const isDefault = value === 'default' || value === undefined || value === null || value === '';

  switch (meta.control) {
    case 'boolean':
      return (
        <select
          value={isDefault ? 'default' : String(value)}
          onChange={e => onChange(meta.key, e.target.value, section)}
          className="input-field w-full sm:w-40"
          aria-label={`${meta.label} (${meta.key})`}
        >
          {BOOLEAN_OPTIONS.map(o => (
            <option key={o} value={o}>
              {o === 'default' ? 'Padrão' : o === 'on' ? 'Ligado' : 'Desligado'}
            </option>
          ))}
        </select>
      );

    case 'select':
      return (
        <select
          value={isDefault ? 'default' : String(value)}
          onChange={e => onChange(meta.key, e.target.value, section)}
          className="input-field w-full sm:w-48"
          aria-label={`${meta.label} (${meta.key})`}
        >
          <option value="default">Padrão</option>
          {meta.options
            ? meta.options.filter(o => o !== 'default').map(o => (
                <option key={o} value={o}>{o}</option>
              ))
            : QUALITY_OPTIONS.filter(o => o !== 'default').map(o => (
                <option key={o} value={o}>{o.charAt(0).toUpperCase() + o.slice(1)}</option>
              ))}
        </select>
      );

    case 'number':
      return (
        <input
          type="number"
          value={isDefault ? '' : String(value)}
          onChange={e => onChange(meta.key, e.target.value === '' ? 'default' : parseInt(e.target.value, 10), section)}
          className="input-field w-28 font-mono"
          aria-label={`${meta.label} (${meta.key})`}
          placeholder="Padrão"
        />
      );

    case 'float':
      return (
        <input
          type="number"
          step="0.01"
          value={isDefault ? '' : String(value)}
          onChange={e => onChange(meta.key, e.target.value === '' ? 'default' : parseFloat(e.target.value), section)}
          className="input-field w-28 font-mono"
          aria-label={`${meta.label} (${meta.key})`}
          placeholder="Padrão"
        />
      );

    case 'range':
      return (
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={meta.key === 'gamma' ? '0' : '0'}
            max={meta.key === 'gamma' ? '30' : '1'}
            step="0.1"
            value={isDefault ? (meta.key === 'gamma' ? 15 : 0) : Number(value) || 0}
            onChange={e => onChange(meta.key, e.target.value === '' ? 'default' : parseFloat(e.target.value), section)}
            className="flex-1"
            aria-label={`${meta.label} (${meta.key})`}
          />
          <span className="w-12 text-right font-mono text-sm text-vodka-text">
            {isDefault ? 'Padrão' : displayValue(value)}
          </span>
        </div>
      );

    case 'text':
    default:
      return (
        <input
          type="text"
          value={isDefault ? '' : String(value)}
          onChange={e => onChange(meta.key, e.target.value === '' ? 'default' : e.target.value, section)}
          className="input-field w-full"
          aria-label={`${meta.label} (${meta.key})`}
          placeholder="Padrão"
        />
      );
  }
};

/** Valor padrão exibido: referência XSX se documentada, senão "Padrão". */
const defaultLabel = (meta: ReturnType<typeof getMeta>): string => {
  if (!meta) return 'Padrão';
  if (meta.consoleValue !== undefined) return displayValue(meta.consoleValue);
  return 'Padrão';
};

export const GraphicsPanel: React.FC<GraphicsPanelProps> = ({
  config,
  onPictureChange,
  onUntestedChange
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  if (!config) return null;

  const handleChange = (key: string, value: any, section: 'picture' | 'untested') => {
    if (section === 'picture') {
      onPictureChange(key, value);
    } else {
      onUntestedChange(key, value);
    }
  };

  // Agrupa metadados por categoria na ordem do metadata
  const grouped = useMemo(() => {
    const map = new Map<string, typeof SETTINGS_META>();
    for (const meta of SETTINGS_META) {
      const list = map.get(meta.category) ?? [];
      list.push(meta);
      map.set(meta.category, list);
    }
    return map;
  }, []);

  const visibleCategories = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const cats = Array.from(grouped.keys());

    return cats
      .map(cat => {
        let items = grouped.get(cat) ?? [];
        if (term) {
          items = items.filter(m =>
            m.label.toLowerCase().includes(term) ||
            m.key.toLowerCase().includes(term) ||
            m.description.toLowerCase().includes(term)
          );
        }
        if (filter === 'changed') {
          items = items.filter(m => isChanged(config, m.section, m.key));
        }
        if (filter === 'advanced') {
          items = items.filter(m => m.section === 'untested');
        }
        return { cat, items };
      })
      .filter(c => c.items.length > 0);
  }, [grouped, searchTerm, filter, config]);

  const changedCount = useMemo(
    () => SETTINGS_META.filter(m => isChanged(config, m.section, m.key)).length,
    [config]
  );

  const toggleSection = (cat: string) => {
    setExpanded(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Configurações Gráficas</h2>
          <p className="text-vodka-muted mt-1">
            Ajuste cada parâmetro individualmente. Alterações em{' '}
            <span className="text-vodka-orange">[picture]</span> aplicam na hora;
            as demais exigem reinício.
          </p>
        </div>
      </div>

      {/* Barra de pesquisa e filtros */}
      <div className="card flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Buscar por nome, descrição ou identificador…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="input-field w-full pl-9"
            aria-label="Buscar configuração"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-vodka-muted text-sm" aria-hidden>🔍</span>
        </div>
        <div className="flex items-center gap-2" role="tablist" aria-label="Filtro de configurações">
          {([
            { key: 'all', label: 'Todas' },
            { key: 'changed', label: `Modificadas (${changedCount})` },
            { key: 'advanced', label: 'Avançadas' },
          ] as { key: FilterMode; label: string }[]).map(f => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                filter === f.key
                  ? 'bg-vodka-orange text-white font-medium'
                  : 'bg-vodka-darker text-vodka-muted hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categorias */}
      {visibleCategories.length === 0 ? (
        <div className="card text-center py-10 text-vodka-muted">
          Nenhuma configuração encontrada para a busca atual.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleCategories.map(({ cat, items }) => {
            const catMeta = CATEGORIES[cat];
            if (!catMeta) return null;
            const isExpanded = expanded[cat] !== false;
            return (
              <section key={cat} className="card overflow-hidden">
                <button
                  className="w-full flex items-center justify-between gap-3 text-left"
                  onClick={() => toggleSection(cat)}
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl" aria-hidden>{catMeta.icon}</span>
                    <div className="min-w-0">
                      <h3 className="font-semibold truncate">{catMeta.title}</h3>
                      <p className="text-xs text-vodka-muted truncate">{catMeta.hint}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-2 text-xs text-vodka-muted shrink-0">
                    <span className="font-mono">{items.length} itens</span>
                    <span className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden>▼</span>
                  </span>
                </button>

                {isExpanded && (
                  <div className="mt-3 divide-y divide-vodka-borders/60">
                    {items.map(meta => {
                      const value = getValue(config, meta.section, meta.key);
                      const changed = isChanged(config, meta.section, meta.key);
                      const defaultText = defaultLabel(meta);
                      return (
                        <div
                          key={meta.key}
                          className={`py-3 px-1 transition-colors ${
                            changed ? 'bg-vodka-orange/5' : ''
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4">
                            {/* Nome + descrição */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-sm">{meta.label}</span>
                                {changed && (
                                  <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-vodka-orange/15 text-vodka-orange border border-vodka-orange/30">
                                    Modificado
                                  </span>
                                )}
                                {!meta.applyOnChange && (
                                  <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-vodka-borders/40 text-vodka-muted" title="Requer reinício do jogo">
                                    Reinício
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-vodka-muted mt-0.5">{meta.description}</p>
                              <button
                                className="text-[10px] font-mono text-vodka-muted/70 hover:text-vodka-orange mt-1 underline decoration-dotted underline-offset-2"
                                onClick={() => toggleSection(meta.key)}
                                title="Clique para ver o identificador técnico"
                              >
                                {meta.key} {expanded[meta.key] ? '▾' : '▸'}
                              </button>
                              {expanded[meta.key] && (
                                <p className="text-[10px] font-mono text-vodka-muted mt-1">
                                  Seção: {meta.section} • Identificador: {meta.key}
                                </p>
                              )}
                            </div>

                            {/* Valores */}
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right">
                                <div className="text-[10px] uppercase tracking-wide text-vodka-muted">Valor</div>
                                <div className={`font-mono text-sm ${changed ? 'text-vodka-orange font-semibold' : 'text-vodka-text'}`}>
                                  {displayValue(value)}
                                </div>
                              </div>
                              <div className="text-right hidden sm:block">
                                <div className="text-[10px] uppercase tracking-wide text-vodka-muted">Padrão</div>
                                <div className="font-mono text-sm text-vodka-muted">{defaultText}</div>
                              </div>
                              <div className="w-40">
                                {renderControl(meta, value, meta.section, handleChange)}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
