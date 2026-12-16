import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { VodkaConfig } from '@types/config';
import { getValue } from '@services/configUtils';
import { getMeta, displayValue } from '@types/metadata';
import { SettingsService } from '@services/SettingsService';
import { HardwareMonitor } from '@services/HardwareMonitor';
import type { HardwareInfo, UserSettings } from '@types/settings';
import {
  ANALISE_BENCHMARKS,
  ANALISE_ENDURANCE,
  ANALISE_HEADLINE,
  ANALISE_PRESETS,
  ANALISE_SETTINGS,
  ANALISE_TRAPS,
  FLAG_LABEL,
  GROUP_LABEL,
  VERDICT_LABEL,
  VERDICT_STYLE,
} from '@constants/analise';
import type { AnaliseGroup, AnaliseLevel, AnalisePreset, AnaliseSetting } from '@constants/analise';
import { THEME_PRESETS } from '@constants/themes';
import { Icon } from '@components/Icon';

interface PerformancePanelProps {
  config: VodkaConfig | null;
  onPictureChange: (key: string, value: any) => void;
  onUntestedChange: (key: string, value: any) => void;
}

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

const norm = (value: unknown) =>
  value === undefined || value === null || value === '' || value === 'default' ? 'default' : String(value);

/** Valor cru do INI (on/off, high, 1.5) — sem traduzir para "Ligado". */
const raw = (value: unknown) => (value === undefined || value === null || value === '' ? 'Padrão' : String(value));

const fmtMs = (value: number | null) => {
  if (value === null) return '—';
  if (value === 0) return '±0 ms';
  const sign = value > 0 ? '+' : '−';
  return `${sign}${Math.abs(value).toFixed(2).replace('.', ',')} ms`;
};

const fmtMb = (value: number | null) => {
  if (value === null) return '—';
  if (value === 0) return '±0 MB';
  const sign = value > 0 ? '+' : '−';
  return `${sign}${Math.abs(value)} MB`;
};

const msTone = (value: number | null) =>
  value === null || value === 0 ? 'text-vodka-muted' : value > 0 ? 'text-red-400' : 'text-green-400';

const mbTone = (value: number | null) =>
  value === null || value === 0 ? 'text-vodka-muted' : value > 0 ? 'text-amber-400' : 'text-green-400';

/** "Live 1× · Camera run 1×" → "em jogo 1× · câmera 1×". */
const fmtMeasurements = (text?: string) =>
  text
    ? text
        .replace(/Live/g, 'em jogo')
        .replace(/Camera run/g, 'câmera')
        .replace(/Restart/g, 'reinício')
    : '';

const msAvg = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toFixed(2).replace('.', ',')} ms`;

// ---------------------------------------------------------------------------
// Peças reutilizadas
// ---------------------------------------------------------------------------

const VerdictBadge: React.FC<{ verdict: AnaliseSetting['verdict'] }> = ({ verdict }) => (
  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-medium whitespace-nowrap ${VERDICT_STYLE[verdict]}`}>
    {VERDICT_LABEL[verdict]}
  </span>
);

const FlagBadge: React.FC<{ flag: AnaliseSetting['flags'][number] }> = ({ flag }) => {
  const style =
    flag === 'caro'
      ? 'bg-red-500/15 text-red-300 border-red-500/30'
      : flag === 'vram'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-green-500/15 text-green-300 border-green-500/30';
  return <span className={`px-1.5 py-0.5 rounded border text-[10px] ${style}`}>{FLAG_LABEL[flag]}</span>;
};

const LevelTable: React.FC<{ levels: AnaliseLevel[] }> = ({ levels }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-vodka-muted border-b border-vodka-borders">
          <th className="pb-1 font-medium">Nível</th>
          <th className="pb-1 font-medium text-right">Δ tempo de quadro</th>
          <th className="pb-1 font-medium text-right">Δ VRAM</th>
          <th className="pb-1 pl-3 font-medium">Medição</th>
        </tr>
      </thead>
      <tbody>
        {levels.map(level => (
          <tr key={level.level} className={`border-b border-vodka-borders/30 ${level.reference ? 'text-vodka-orange' : ''}`}>
            <td className="py-1 font-mono">
              {level.level}
              {level.reference && <span className="ml-1 text-[10px] uppercase">console</span>}
            </td>
            <td className={`py-1 text-right font-mono ${level.ignored ? 'text-amber-400' : msTone(level.deltaMs)}`}>
              {fmtMs(level.deltaMs)}
              {level.ignored && <span title={level.note ?? 'medição inconsistente'}> ?</span>}
            </td>
            <td className={`py-1 text-right font-mono ${mbTone(level.deltaVramMb)}`}>{fmtMb(level.deltaVramMb)}</td>
            <td className="py-1 pl-3 text-vodka-muted">{fmtMeasurements(level.measurements)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ---------------------------------------------------------------------------
// Painel
// ---------------------------------------------------------------------------

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  config,
  onPictureChange,
  onUntestedChange,
}) => {
  const [settings, setSettings] = useState<UserSettings>(() => SettingsService.getSettings());
  const [hardwareInfo, setHardwareInfo] = useState<HardwareInfo | null>(null);
  const [testingPath, setTestingPath] = useState(false);
  const [pathError, setPathError] = useState<string | null>(null);
  const [pathSuccess, setPathSuccess] = useState(false);
  const [previewKey, setPreviewKey] = useState<AnalisePreset['key'] | null>(null);
  const [applying, setApplying] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<AnaliseGroup | 'all'>('all');
  const [showPrefs, setShowPrefs] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Monitor de hardware
  useEffect(() => {
    const unsubscribe = HardwareMonitor.subscribe(setHardwareInfo);
    unsubscribeRef.current = unsubscribe;
    HardwareMonitor.startMonitoring(SettingsService.getSettings().hardwareRefreshInterval);
    return () => {
      if (unsubscribeRef.current) unsubscribeRef.current();
      HardwareMonitor.stopMonitoring();
    };
  }, []);

  const changeSetting = (key: keyof UserSettings, value: any) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    try {
      SettingsService.saveSettings(updated);
    } catch (e) {
      console.error('Erro ao salvar configuração:', e);
    }
  };

  // -------------------------------------------------------------------------
  // Presets
  // -------------------------------------------------------------------------

  const previewRows = useMemo(() => {
    if (!config || !previewKey) return [];
    const preset = ANALISE_PRESETS[previewKey];
    return Object.entries(preset.settings).flatMap(([key, value]) => {
      const meta = getMeta(key);
      if (!meta) return [];
      const current = getValue(config, meta.section, key);
      if (norm(current) === norm(value)) return [];
      return [{
        key,
        label: meta.label,
        section: meta.section,
        current: displayValue(current),
        next: displayValue(value),
      }];
    });
  }, [config, previewKey]);

  const applyPreset = () => {
    if (!previewKey) return;
    setApplying(true);
    for (const [key, value] of Object.entries(ANALISE_PRESETS[previewKey].settings)) {
      const meta = getMeta(key);
      if (!meta) continue;
      if (meta.section === 'picture') onPictureChange(key, value);
      else onUntestedChange(key, value);
    }
    setApplying(false);
    setPreviewKey(null);
  };

  const applySingle = (key: string, value: string | number) => {
    const meta = getMeta(key);
    if (!meta) return;
    if (meta.section === 'picture') onPictureChange(key, value);
    else onUntestedChange(key, value);
  };

  // -------------------------------------------------------------------------
  // Explorador da análise
  // -------------------------------------------------------------------------

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return ANALISE_SETTINGS.filter(item => {
      if (group !== 'all' && item.group !== group) return false;
      if (!term) return true;
      const meta = getMeta(item.key);
      const haystack = `${item.key} ${meta?.label ?? ''} ${meta?.description ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [search, group]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ANALISE_SETTINGS.length };
    for (const item of ANALISE_SETTINGS) counts[item.group] = (counts[item.group] ?? 0) + 1;
    return counts;
  }, []);

  if (!config) return null;

  const formatBytes = (mb: number) => {
    const bytes = mb * 1024 * 1024;
    if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    return (bytes / (1024 * 1024)).toFixed(0) + ' MB';
  };

  const usagePercent = (used: number, total: number) => (total === 0 ? 0 : Math.round((used / total) * 100));

  const testPath = async () => {
    setTestingPath(true);
    setPathError(null);
    setPathSuccess(false);
    const path = SettingsService.getSettingsFilePath();
    if (!path) {
      setPathError('Informe um caminho de arquivo settings.ini primeiro');
      setTestingPath(false);
      return;
    }
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const exists = await invoke<boolean>('check_path_exists', { path });
      if (exists) {
        setPathSuccess(true);
        setTimeout(() => setPathSuccess(false), 3000);
      } else {
        setPathError('Caminho não encontrado ou inacessível');
      }
    } catch (e) {
      setPathError('Erro ao testar caminho: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setTestingPath(false);
    }
  };

  const presentGroups: AnaliseGroup[] = ['lod', 'shadows', 'lighting', 'water', 'textures', 'characters'];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <header className="page-head">
        <div>
          <h1 className="page-title">Desempenho</h1>
          <p className="page-meta">
            Presets, medições e preferências — tudo baseado na análise das {ANALISE_HEADLINE.tested} configurações.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-vodka-muted">
          <span className="tag accent">
            {ANALISE_HEADLINE.visible} com diferença visível
          </span>
          <span className="tag">
            {ANALISE_HEADLINE.identical} idênticas
          </span>
          <span className="tag">
            {ANALISE_HEADLINE.other} sem teste conclusivo
          </span>
        </div>
      </header>

      {/* Presets */}
      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(ANALISE_PRESETS).map(preset => (
          <div key={preset.key} className="preset-card">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-bold text-lg">{preset.name}</h3>
                <p className="text-[10px] uppercase tracking-wide text-vodka-muted mt-1">{preset.subtitle}</p>
              </div>
              <div
                className={`w-3 h-3 rounded-full ${
                  preset.key === 'quality' ? 'bg-vodka-orange' : preset.key === 'normal' ? 'bg-vodka-muted' : 'bg-green-500'
                }`}
                aria-hidden
              />
            </div>

            <p className="text-xs text-vodka-muted mt-2 mb-3">{preset.description}</p>

            <div className="flex flex-wrap gap-2 text-[11px] mb-4">
              <span className={`tag ${
                preset.avgDeltaMs > 0 ? 'danger' : preset.avgDeltaMs < 0 ? 'ok' : ''
              }`}>
                {preset.avgDeltaMs === 0 ? 'referência de tempo' : `${msAvg(preset.avgDeltaMs)} de média`}
              </span>
              <span className="tag">
                {preset.vram.denseCity.toFixed(2).replace('.', ',')} GB em cidade densa
              </span>
            </div>

            <div className="space-y-1 text-xs text-vodka-muted mb-4 max-h-32 overflow-hidden">
              {Object.entries(preset.settings).slice(0, 5).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-2">
                  <span className="truncate">{getMeta(key)?.label ?? key}</span>
                  <span className="font-mono text-vodka-text shrink-0">{raw(value)}</span>
                </div>
              ))}
              <span className="text-vodka-orange block">+ {Object.keys(preset.settings).length - 5} ajustes…</span>
            </div>

            <button
              onClick={() => setPreviewKey(preset.key)}
              className="btn-secondary mt-auto w-full"
            >
              {preset.key === 'normal' ? 'Restaurar console XSX' : 'Visualizar alterações'}
            </button>
          </div>
        ))}
      </div>

      {/* Pré-visualização */}
      {previewKey && (
        <section className="notice animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold flex items-center gap-2">
                <Icon name="search" className="w-4 h-4 text-vodka-orange" /> Aplicar preset: {ANALISE_PRESETS[previewKey].name}
              </h3>
              <p className="text-xs text-vodka-muted mt-1">
                {previewRows.length === 0
                  ? 'Nada a alterar: o arquivo já está igual ao preset.'
                  : `${previewRows.length} configurações serão alteradas. Nada é gravado até você confirmar e salvar.`}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={applyPreset} disabled={applying || previewRows.length === 0} className="btn-primary text-sm">
                {applying ? 'Aplicando…' : 'Confirmar aplicação'}
              </button>
              <button onClick={() => setPreviewKey(null)} className="btn-secondary text-sm">
                Cancelar
              </button>
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                    <th className="pb-2 font-medium">Configuração</th>
                    <th className="pb-2 font-medium">Atual</th>
                    <th className="pb-2 font-medium">Novo</th>
                  </tr>
                </thead>
                <tbody className="text-vodka-text">
                  {previewRows.map(row => (
                    <tr key={row.key} className="border-b border-vodka-borders/50">
                      <td className="py-2">
                        <div className="font-medium">{row.label}</div>
                        <div className="text-[10px] font-mono text-vodka-muted">
                          [{row.section}] {row.key}
                        </div>
                      </td>
                      <td className="py-2 font-mono text-vodka-muted">{row.current}</td>
                      <td className="py-2 font-mono text-vodka-orange font-semibold">{row.next}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-xs text-vodka-muted mt-3">{ANALISE_PRESETS[previewKey].note}</p>
        </section>
      )}

      {/* Presets lado a lado */}
      <section className="card">
        <div className="section-head mb-2">
          <h2 className="section-title flex items-center gap-2">
            <Icon name="runtimes" className="w-4 h-4 text-vodka-orange" /> Presets lado a lado
          </h2>
        </div>
        <p className="text-xs text-vodka-muted mt-2 mb-4">
          As {Object.keys(ANALISE_PRESETS.quality.settings).length} chaves que mudam entre os presets. O que não está aqui fica no
          valor do console em todos eles. Compare com o que está no seu arquivo hoje.
        </p>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-vodka-dark">
              <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                <th className="pb-2 font-medium">Configuração</th>
                <th className="pb-2 font-medium text-center">No seu arquivo</th>
                <th className="pb-2 font-medium text-center text-purple-300">Quality</th>
                <th className="pb-2 font-medium text-center text-blue-300">Normal</th>
                <th className="pb-2 font-medium text-center text-green-300">Performance</th>
              </tr>
            </thead>
            <tbody className="text-vodka-text">
              {Object.keys(ANALISE_PRESETS.quality.settings).map(key => {
                const meta = getMeta(key);
                const current = meta ? getValue(config, meta.section, key) : undefined;
                const quality = ANALISE_PRESETS.quality.settings[key];
                const normal = ANALISE_PRESETS.normal.settings[key];
                const performance = ANALISE_PRESETS.performance.settings[key];
                const cell = (value: string | number, tone: string) => {
                  const isCurrent = norm(value) === norm(current);
                  return (
                    <td className={`text-center font-mono py-1.5 ${isCurrent ? 'text-vodka-orange font-semibold' : tone}`}>
                      {raw(value)}
                    </td>
                  );
                };
                return (
                  <tr key={key} className="border-b border-vodka-borders/40">
                    <td className="py-1.5">
                      <div>{meta?.label ?? key}</div>
                      <div className="text-[10px] font-mono text-vodka-muted">{key}</div>
                    </td>
                    <td className={`text-center font-mono py-1.5 ${meta && norm(current) === norm(quality) ? 'text-vodka-muted' : 'text-vodka-text'}`}>
                      {meta ? raw(current === 'default' ? undefined : current) : '—'}
                    </td>
                    {cell(quality, 'text-purple-300')}
                    {cell(normal, 'text-blue-300')}
                    {cell(performance, 'text-green-300')}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-vodka-muted mt-3">
          Laranja = valor igual ao do seu arquivo. As três últimas colunas vêm da tabela de presets do teste.
        </p>
      </section>

      {/* Benchmarks */}
      <section className="card">
        <div className="section-head mb-4">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <Icon name="gpu" className="w-4 h-4 text-vodka-orange" /> Tempo de quadro medido
            </h2>
            <p className="text-xs text-vodka-muted mt-1">
              RTX 3080 10 GB, 4K, GPU a 95–99%. Δ em relação ao Normal — não é medição do seu PC.
            </p>
          </div>
          <span className="tag warn">
            Cena a cena, com 2 execuções por preset
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                <th className="pb-2 font-medium">Cena</th>
                <th className="pb-2 font-medium text-center">Normal</th>
                <th className="pb-2 font-medium text-center text-purple-300">Quality</th>
                <th className="pb-2 font-medium text-center text-green-300">Performance</th>
              </tr>
            </thead>
            <tbody className="text-vodka-text">
              {ANALISE_BENCHMARKS.map(row => (
                <tr key={row.scene} className="border-b border-vodka-borders/40">
                  <td className="py-2">{row.scene}</td>
                  <td className="py-2 text-center font-mono">
                    {row.normal.ms.toFixed(2).replace('.', ',')} ms
                    <span className="text-vodka-muted"> · {row.normal.fps} FPS</span>
                  </td>
                  <td className="py-2 text-center font-mono text-purple-300">
                    {row.quality.ms.toFixed(2).replace('.', ',')} ms
                    <span className="text-vodka-muted"> · {row.quality.fps} FPS</span>
                    <div className={`text-[10px] ${msTone(row.quality.deltaMs)}`}>{fmtMs(row.quality.deltaMs)}</div>
                  </td>
                  <td className="py-2 text-center font-mono text-green-300">
                    {row.performance.ms.toFixed(2).replace('.', ',')} ms
                    <span className="text-vodka-muted"> · {row.performance.fps} FPS</span>
                    <div className={`text-[10px] ${msTone(row.performance.deltaMs)}`}>{fmtMs(row.performance.deltaMs)}</div>
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2 font-medium">VRAM — cidade densa / meio-dia</td>
                <td className="py-2 text-center font-mono">
                  {ANALISE_PRESETS.normal.vram.denseCity.toFixed(2).replace('.', ',')} /{' '}
                  {ANALISE_PRESETS.normal.vram.noonCity.toFixed(2).replace('.', ',')} GB
                </td>
                <td className="py-2 text-center font-mono text-purple-300">
                  {ANALISE_PRESETS.quality.vram.denseCity.toFixed(2).replace('.', ',')} /{' '}
                  {ANALISE_PRESETS.quality.vram.noonCity.toFixed(2).replace('.', ',')} GB
                </td>
                <td className="py-2 text-center font-mono text-green-300">
                  {ANALISE_PRESETS.performance.vram.denseCity.toFixed(2).replace('.', ',')} /{' '}
                  {ANALISE_PRESETS.performance.vram.noonCity.toFixed(2).replace('.', ',')} GB
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 pt-4 border-t border-vodka-borders">
          <h4 className="field-label mb-2">Teste de resistência (25 min, lod_scale 1.5)</h4>
          <ul className="space-y-1 text-xs text-vodka-muted list-disc list-inside">
            {ANALISE_ENDURANCE.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Armadilhas */}
      {settings.showVramWarnings && (
        <section className="notice is-warn">
          <div className="section-head mb-2" style={{ borderBottom: 0, paddingBottom: 0 }}>
            <div>
              <h2 className="section-title flex items-center gap-2 text-amber-400">
                <Icon name="alert" className="w-4 h-4" /> Armadilhas medidas
              </h2>
              <p className="text-xs text-vodka-muted mt-1">
                Custo alto por nada, ou configurações quebradas no port. Todas já ficam no valor do console nos presets acima.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 mt-3">
            {ANALISE_TRAPS.map(trap => (
              <div key={trap.key} className="tile">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`tag ${
                    trap.kind === 'quebrado' ? 'danger' : trap.kind === 'vram' ? 'warn' : 'accent'
                  }`}>
                    {trap.kind === 'quebrado' ? 'quebrado' : trap.kind === 'vram' ? 'VRAM' : 'tempo de quadro'}
                  </span>
                  <span className="font-mono text-xs text-amber-400">{trap.key}</span>
                </div>
                <p className="text-xs text-vodka-muted">{trap.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Explorador da análise */}
      <section className="card">
        <div className="section-head mb-3">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <Icon name="search" className="w-4 h-4 text-vodka-orange" /> Análise configuração por configuração
            </h2>
            <p className="text-xs text-vodka-muted mt-1">
              {ANALISE_HEADLINE.tested} configurações testadas: custo por nível, VRAM e recomendação de cada preset.
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar, ex.: sombra, lod, textura"
            className="input-field text-sm w-64"
          />
        </div>

        <div className="segmented flex-wrap mb-3" role="tablist" aria-label="Grupos de configuração">
          <button
            role="tab"
            aria-selected={group === 'all'}
            onClick={() => setGroup('all')}
            className="seg-btn"
          >
            Todas ({groupCounts.all})
          </button>
          {presentGroups.map(g => (
            <button
              key={g}
              role="tab"
              aria-selected={group === g}
              onClick={() => setGroup(g)}
              className="seg-btn"
            >
              {GROUP_LABEL[g].icon} {GROUP_LABEL[g].title} ({groupCounts[g] ?? 0})
            </button>
          ))}
        </div>

        <div className="max-h-[32rem] overflow-y-auto pr-1">
          {filtered.length === 0 && (
            <p className="text-sm text-vodka-muted py-6 text-center">Nenhuma configuração encontrada para “{search}”.</p>
          )}
          {filtered.map(item => {
            const meta = getMeta(item.key);
            const isOpen = expanded === item.key;
            const current = meta ? getValue(config, meta.section, item.key) : undefined;
            return (
              <div key={item.key} className="border-b border-vodka-borders/40">
                <button
                  onClick={() => setExpanded(isOpen ? null : item.key)}
                  className="w-full flex flex-wrap items-center gap-2 py-2.5 text-left hover:bg-vodka-card/40 rounded px-1 transition-colors"
                >
                  <span className={`text-[10px] ${isOpen ? 'text-vodka-orange' : 'text-vodka-muted'}`}>
                    {isOpen ? '▾' : '▸'}
                  </span>
                  <span className="font-semibold flex-1 min-w-[12rem]">{meta?.label ?? item.key}</span>
                  <span className="flex flex-wrap items-center gap-1">
                    <VerdictBadge verdict={item.verdict} />
                    {item.flags.map(flag => (
                      <FlagBadge key={flag} flag={flag} />
                    ))}
                  </span>
                  <span className="text-xs text-vodka-muted font-mono w-28 text-right">
                    console: {item.console ?? '—'}
                  </span>
                  <span className="text-xs font-mono w-16 text-right text-vodka-text">
                    {meta ? raw(current === 'default' ? undefined : current) : '—'}
                  </span>
                </button>

                {isOpen && (
                  <div className="pb-4 pl-6 space-y-3">
                    <p className="text-sm text-vodka-muted">
                      {meta?.description ?? 'Configuração sem descrição no catálogo.'}
                      {item.requiresRestart && (
                        <span className="ml-2 text-[11px] text-amber-400">exige reinício do jogo</span>
                      )}
                    </p>

                    <LevelTable levels={item.levels} />

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-vodka-muted">Aplicar recomendação:</span>
                      {(['quality', 'normal', 'performance'] as const).map(presetKey => (
                        <button
                          key={presetKey}
                          onClick={() => applySingle(item.key, item.recommended[presetKey])}
                          className="btn-secondary sm font-mono"
                          title={`Aplicar o valor do preset ${ANALISE_PRESETS[presetKey].name}`}
                        >
                          {ANALISE_PRESETS[presetKey].name.split(' ')[0]}: {item.recommended[presetKey]}
                        </button>
                      ))}
                    </div>

                    {item.recommended.note && (
                      <p className="text-xs text-vodka-muted">↳ {item.recommended.note}</p>
                    )}

                    <details className="text-xs text-vodka-muted">
                      <summary className="cursor-pointer hover:text-white">Observações da análise</summary>
                      <p className="mt-1 leading-relaxed">{item.summary}</p>
                      <p className="text-[10px] opacity-70 mt-1">Texto original do relatório (em inglês).</p>
                    </details>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-vodka-muted mt-3">
          Δ = média das medições ao vivo, reinício e corrida de câmera contra o valor do console. Números com “?” foram
          descartados na análise por serem implausíveis.
        </p>
      </section>

      {/* Monitor de hardware */}
      {settings.showHardwareMonitor && hardwareInfo && (
        <section className="card">
          <div className="section-head mb-5">
            <h2 className="section-title flex items-center gap-2">
              <Icon name="cpu" className="w-4 h-4 text-vodka-orange" /> Monitoramento de hardware
            </h2>
            <label className="flex items-center gap-2 text-sm text-vodka-muted cursor-pointer">
              <span className="switch" style={{ height: 24 }}>
                <input
                  type="checkbox"
                  checked={settings.showHardwareMonitor}
                  onChange={e => changeSetting('showHardwareMonitor', e.target.checked)}
                />
                <span className="switch-track" />
              </span>
              Mostrar monitor
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card-inner">
              <div className="flex items-center gap-3 mb-4">
                <div className="tile-icon">
                  <Icon name="gpu" />
                </div>
                <div>
                  <p className="font-bold text-vodka-text">{hardwareInfo.gpuName}</p>
                  <p className="text-xs text-vodka-muted">GPU</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">VRAM</span>
                    <span className="text-vodka-text font-semibold">
                      {formatBytes(hardwareInfo.vramUsed)} / {formatBytes(hardwareInfo.vramTotal)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${usagePercent(hardwareInfo.vramUsed, hardwareInfo.vramTotal)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">Memória GPU total</span>
                    <span className="text-vodka-text font-semibold">
                      {formatBytes(hardwareInfo.gpuMemoryUsed)} / {formatBytes(hardwareInfo.gpuMemoryTotal)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${usagePercent(hardwareInfo.gpuMemoryUsed, hardwareInfo.gpuMemoryTotal)}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Utilização</span>
                  <span className="text-vodka-text font-bold">{hardwareInfo.gpuUtilization}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Temperatura</span>
                  <span className="text-vodka-text font-bold">{hardwareInfo.gpuTemperature}°C</span>
                </div>
              </div>
            </div>

            <div className="card-inner">
              <div className="flex items-center gap-3 mb-4">
                <div className="tile-icon">
                  <Icon name="cpu" />
                </div>
                <div>
                  <p className="font-bold text-vodka-text">{hardwareInfo.cpuName}</p>
                  <p className="text-xs text-vodka-muted">{hardwareInfo.cpuCores}C / {hardwareInfo.cpuThreads}T</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">Utilização</span>
                    <span className="text-vodka-text font-semibold">{hardwareInfo.cpuUtilization}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${hardwareInfo.cpuUtilization}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Temperatura</span>
                  <span className="text-vodka-text font-bold">{hardwareInfo.cpuTemperature}°C</span>
                </div>
              </div>
            </div>

            <div className="card-inner">
              <div className="flex items-center gap-3 mb-4">
                <div className="tile-icon">
                  <Icon name="ram" />
                </div>
                <div>
                  <p className="font-bold text-vodka-text">Memória RAM</p>
                  <p className="text-xs text-vodka-muted">Sistema</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">RAM usada</span>
                    <span className="text-vodka-text font-semibold">
                      {formatBytes(hardwareInfo.ramUsed)} / {formatBytes(hardwareInfo.ramTotal)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${usagePercent(hardwareInfo.ramUsed, hardwareInfo.ramTotal)}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Disponível</span>
                  <span className="text-vodka-text font-bold">{formatBytes(hardwareInfo.ramFree)}</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-vodka-muted mt-4 text-right">
            Última atualização: {new Date(hardwareInfo.lastUpdate).toLocaleTimeString('pt-BR')}
          </p>
        </section>
      )}

      {/* Preferências do aplicativo */}
      <section className="card">
        <button
          onClick={() => setShowPrefs(v => !v)}
          className="section-head w-full text-left"
        >
          <div>
            <h2 className="section-title flex items-center gap-2">
              <Icon name="settings" className="w-4 h-4 text-vodka-orange" /> Preferências do aplicativo
            </h2>
            <p className="section-desc mt-1">
              Caminho do settings.ini, backups, aparência e reset — não alteram o jogo até você salvar.
            </p>
          </div>
          <span className={`text-vodka-muted transition-transform ${showPrefs ? 'rotate-180' : ''}`} aria-hidden>
            ▾
          </span>
        </button>

        {showPrefs && (
          <div className="mt-5 space-y-5 animate-fade-in">
            <div>
              <label className="field-label mb-2">Arquivo settings.ini</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.settingsFilePath}
                  onChange={e => changeSetting('settingsFilePath', e.target.value)}
                  className="flex-1 input-field font-mono text-sm"
                  placeholder="C:\Users\...\app.skuza.vodka\data\7952987A\7952987A\settings.ini"
                />
                <button onClick={testPath} disabled={testingPath} className="btn-secondary whitespace-nowrap">
                  {testingPath ? 'Testando...' : 'Testar caminho'}
                </button>
              </div>
              {pathError && (
                <p className="text-red-400 text-sm mt-1 flex items-center gap-1">
                  <span>⚠</span> {pathError}
                </p>
              )}
              {pathSuccess && (
                <p className="text-green-400 text-sm mt-1 flex items-center gap-1">
                  <span>✓</span> Caminho válido e acessível
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-2">Nome do arquivo de configuração</label>
                <input
                  type="text"
                  value={settings.settingsFileName}
                  onChange={e => changeSetting('settingsFileName', e.target.value)}
                  className="input-field font-mono text-sm w-full"
                />
              </div>
              <div>
                <label className="field-label mb-2">Pasta de backups</label>
                <input
                  type="text"
                  value={settings.backupDirName}
                  onChange={e => changeSetting('backupDirName', e.target.value)}
                  className="input-field font-mono text-sm w-full"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-vodka-borders">
              <h3 className="section-title mb-1">Opções de backup</h3>
              <div className="grid gap-x-6 md:grid-cols-2">
                {(
                  [
                    ['autoBackup', 'Backup automático ao salvar'],
                    ['backupOnSave', 'Criar backup antes de sobrescrever'],
                    ['confirmBeforeSave', 'Confirmar antes de salvar alterações'],
                    ['showVramWarnings', 'Mostrar avisos de VRAM'],
                    ['autoLoadOnStart', 'Carregar configuração ao iniciar'],
                  ] as [keyof UserSettings, string][]
                ).map(([key, label]) => (
                  <label key={key} className="toggle-row">
                    <span className="setting-label">{label}</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={Boolean(settings[key])}
                        onChange={e => changeSetting(key, e.target.checked)}
                      />
                      <span className="switch-track" />
                    </span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="field-label mb-2">Máximo de backups</label>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    value={settings.maxBackups}
                    onChange={e => changeSetting('maxBackups', parseInt(e.target.value) || 50)}
                    className="input-field w-32"
                  />
                </div>
                <div>
                  <label className="field-label mb-2">Intervalo do monitor (ms)</label>
                  <input
                    type="number"
                    min="500"
                    max="10000"
                    step="500"
                    value={settings.hardwareRefreshInterval}
                    onChange={e => changeSetting('hardwareRefreshInterval', parseInt(e.target.value) || 2000)}
                    className="input-field w-40"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-vodka-borders">
              <label className="field-label mb-2">Tema</label>
              <div className="theme-presets" role="group" aria-label="Tema da interface">
                {THEME_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => changeSetting('theme', preset.id)}
                    aria-pressed={settings.theme === preset.id}
                    className="theme-chip"
                  >
                    <span className="theme-chip-dots" aria-hidden>
                      {preset.swatch.map((color, index) => (
                        <span key={index} style={{ background: color }} />
                      ))}
                    </span>
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => changeSetting('theme', 'system')}
                  aria-pressed={settings.theme === 'system'}
                  className="theme-chip"
                >
                  <Icon name="settings" className="w-4 h-4" />
                  Sistema
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-vodka-borders grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-2">Idioma</label>
                <select
                  value={settings.language}
                  onChange={e => changeSetting('language', e.target.value as UserSettings['language'])}
                  className="input-field"
                >
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-red-500/20 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-red-400">Resetar preferências do aplicativo</p>
                <p className="text-xs text-vodka-muted">
                  Volta tema, caminhos e backups ao padrão. Não toca no settings.ini do jogo.
                </p>
              </div>
              <button
                onClick={() => {
                  if (confirm('Tem certeza? Isso vai resetar todas as preferências do aplicativo.')) {
                    SettingsService.resetSettings();
                    window.location.reload();
                  }
                }}
                className="btn-danger text-sm"
              >
                Resetar aplicativo
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
