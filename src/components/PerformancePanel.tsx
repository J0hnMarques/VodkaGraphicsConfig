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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Desempenho</h2>
          <p className="text-vodka-muted mt-1">
            Presets, medições e preferências — tudo baseado na análise das {ANALISE_HEADLINE.tested} configurações.
          </p>
        </div>
        <div className="flex gap-2 text-xs text-vodka-muted">
          <span className="px-2 py-1 rounded-lg bg-vodka-card border border-vodka-borders">
            {ANALISE_HEADLINE.visible} com diferença visível
          </span>
          <span className="px-2 py-1 rounded-lg bg-vodka-card border border-vodka-borders">
            {ANALISE_HEADLINE.identical} idênticas
          </span>
          <span className="px-2 py-1 rounded-lg bg-vodka-card border border-vodka-borders">
            {ANALISE_HEADLINE.other} sem teste conclusivo
          </span>
        </div>
      </div>

      {/* Presets */}
      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(ANALISE_PRESETS).map(preset => (
          <div key={preset.key} className="card hover:border-vodka-orange/50 transition-colors flex flex-col">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-semibold text-lg">{preset.name}</h3>
                <p className="text-[10px] uppercase tracking-wide text-vodka-muted mt-1">{preset.subtitle}</p>
              </div>
              <div
                className={`w-3 h-3 rounded-full ${
                  preset.key === 'quality' ? 'bg-purple-500' : preset.key === 'normal' ? 'bg-blue-500' : 'bg-green-500'
                }`}
                aria-hidden
              />
            </div>

            <p className="text-xs text-vodka-muted mt-2 mb-3">{preset.description}</p>

            <div className="flex flex-wrap gap-2 text-[11px] mb-4">
              <span className={`px-2 py-0.5 rounded-full border ${
                preset.avgDeltaMs > 0
                  ? 'bg-red-500/10 text-red-300 border-red-500/30'
                  : preset.avgDeltaMs < 0
                    ? 'bg-green-500/10 text-green-300 border-green-500/30'
                    : 'bg-vodka-borders/40 text-vodka-muted border-vodka-borders'
              }`}>
                {preset.avgDeltaMs === 0 ? 'referência de tempo' : `${msAvg(preset.avgDeltaMs)} de média`}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-vodka-borders/40 text-vodka-muted border border-vodka-borders">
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
              className="mt-auto w-full py-2 rounded-lg font-medium transition-all bg-vodka-borders hover:bg-gray-600 text-white"
            >
              {preset.key === 'normal' ? 'Restaurar console XSX' : 'Visualizar alterações'}
            </button>
          </div>
        ))}
      </div>

      {/* Pré-visualização */}
      {previewKey && (
        <div className="card border-vodka-orange/40 bg-vodka-orange/5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <span aria-hidden>🔍</span> Aplicar preset: {ANALISE_PRESETS[previewKey].name}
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
        </div>
      )}

      {/* Presets lado a lado */}
      <div className="card">
        <h3 className="font-semibold mb-1 flex items-center gap-2">
          <span aria-hidden>📋</span> Presets lado a lado
        </h3>
        <p className="text-xs text-vodka-muted mb-4">
          As {Object.keys(ANALISE_PRESETS.quality.settings).length} chaves que mudam entre os presets. O que não está aqui fica no
          valor do console em todos eles. Compare com o que está no seu arquivo hoje.
        </p>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-vodka-card">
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
      </div>

      {/* Benchmarks */}
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold flex items-center gap-2">
              <span aria-hidden>📊</span> Tempo de quadro medido
            </h3>
            <p className="text-xs text-vodka-muted mt-1">
              RTX 3080 10 GB, 4K, GPU a 95–99%. Δ em relação ao Normal — não é medição do seu PC.
            </p>
          </div>
          <span className="text-[11px] px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30">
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
          <h4 className="text-sm font-medium mb-2">Teste de resistência (25 min, lod_scale 1.5)</h4>
          <ul className="space-y-1 text-xs text-vodka-muted list-disc list-inside">
            {ANALISE_ENDURANCE.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Armadilhas */}
      {settings.showVramWarnings && (
        <div className="card border-amber-500/30 bg-amber-500/5">
          <h3 className="font-semibold mb-1 flex items-center gap-2 text-amber-400">
            <span aria-hidden>⚠️</span> Armadilhas medidas
          </h3>
          <p className="text-xs text-vodka-muted mb-4">
            Custo alto por nada, ou configurações quebradas no port. Todas já ficam no valor do console nos presets acima.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {ANALISE_TRAPS.map(trap => (
              <div key={trap.key} className="p-3 bg-vodka-darker/50 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] ${
                    trap.kind === 'quebrado'
                      ? 'bg-red-500/15 text-red-300 border-red-500/30'
                      : trap.kind === 'vram'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                  }`}>
                    {trap.kind === 'quebrado' ? 'quebrado' : trap.kind === 'vram' ? 'VRAM' : 'tempo de quadro'}
                  </span>
                  <span className="font-mono text-xs text-amber-400">{trap.key}</span>
                </div>
                <p className="text-xs text-vodka-muted">{trap.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explorador da análise */}
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <h3 className="font-semibold flex items-center gap-2">
              <span aria-hidden>🔬</span> Análise configuração por configuração
            </h3>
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

        <div className="flex flex-wrap gap-2 mb-3">
          <button
            onClick={() => setGroup('all')}
            className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
              group === 'all'
                ? 'bg-vodka-orange/10 border-vodka-orange/40 text-vodka-orange'
                : 'border-vodka-borders text-vodka-muted hover:text-white'
            }`}
          >
            Todas ({groupCounts.all})
          </button>
          {presentGroups.map(g => (
            <button
              key={g}
              onClick={() => setGroup(g)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                group === g
                  ? 'bg-vodka-orange/10 border-vodka-orange/40 text-vodka-orange'
                  : 'border-vodka-borders text-vodka-muted hover:text-white'
              }`}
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
                  className="w-full flex flex-wrap items-center gap-2 py-2.5 text-left hover:bg-vodka-card/40 rounded px-1"
                >
                  <span className={`text-[10px] ${isOpen ? 'text-vodka-orange' : 'text-vodka-muted'}`}>
                    {isOpen ? '▾' : '▸'}
                  </span>
                  <span className="font-medium flex-1 min-w-[12rem]">{meta?.label ?? item.key}</span>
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
                          className="px-2 py-1 rounded-lg border border-vodka-borders hover:border-vodka-orange/50 hover:text-white text-vodka-muted font-mono transition-colors"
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
      </div>

      {/* Monitor de hardware */}
      {settings.showHardwareMonitor && hardwareInfo && (
        <section className="card">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-gradient">Monitoramento de hardware</h3>
            <label className="flex items-center gap-2 text-sm text-vodka-muted">
              <input
                type="checkbox"
                checked={settings.showHardwareMonitor}
                onChange={e => changeSetting('showHardwareMonitor', e.target.checked)}
                className="w-4 h-4 accent-vodka-orange rounded"
              />
              Mostrar monitor
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card-inner p-5 bg-gradient-to-br from-vodka-orange/10 to-vodka-orange/5 border-vodka-orange/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg gradient-orange flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-white">{hardwareInfo.gpuName}</p>
                  <p className="text-xs text-vodka-muted">GPU</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">VRAM</span>
                    <span className="text-white font-medium">
                      {formatBytes(hardwareInfo.vramUsed)} / {formatBytes(hardwareInfo.vramTotal)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full gradient-orange rounded-full transition-all duration-300"
                      style={{ width: `${usagePercent(hardwareInfo.vramUsed, hardwareInfo.vramTotal)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">Memória GPU total</span>
                    <span className="text-white font-medium">
                      {formatBytes(hardwareInfo.gpuMemoryUsed)} / {formatBytes(hardwareInfo.gpuMemoryTotal)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full gradient-orange rounded-full transition-all duration-300"
                      style={{ width: `${usagePercent(hardwareInfo.gpuMemoryUsed, hardwareInfo.gpuMemoryTotal)}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Utilização</span>
                  <span className="text-white font-semibold">{hardwareInfo.gpuUtilization}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Temperatura</span>
                  <span className="text-white font-semibold">{hardwareInfo.gpuTemperature}°C</span>
                </div>
              </div>
            </div>

            <div className="card-inner p-5 bg-gradient-to-br from-blue-500/10 to-blue-500/5 border-blue-500/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-white">{hardwareInfo.cpuName}</p>
                  <p className="text-xs text-vodka-muted">{hardwareInfo.cpuCores}C / {hardwareInfo.cpuThreads}T</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">Utilização</span>
                    <span className="text-white font-medium">{hardwareInfo.cpuUtilization}%</span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-300"
                      style={{ width: `${hardwareInfo.cpuUtilization}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Temperatura</span>
                  <span className="text-white font-semibold">{hardwareInfo.cpuTemperature}°C</span>
                </div>
              </div>
            </div>

            <div className="card-inner p-5 bg-gradient-to-br from-green-500/10 to-green-500/5 border-green-500/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-white">Memória RAM</p>
                  <p className="text-xs text-vodka-muted">Sistema</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">RAM usada</span>
                    <span className="text-white font-medium">
                      {formatBytes(hardwareInfo.ramUsed)} / {formatBytes(hardwareInfo.ramTotal)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-300"
                      style={{ width: `${usagePercent(hardwareInfo.ramUsed, hardwareInfo.ramTotal)}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Disponível</span>
                  <span className="text-white font-semibold">{formatBytes(hardwareInfo.ramFree)}</span>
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
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div>
            <h3 className="font-semibold flex items-center gap-2">
              <span aria-hidden>⚙️</span> Preferências do aplicativo
            </h3>
            <p className="text-xs text-vodka-muted mt-1">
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
              <label className="block text-sm font-medium text-vodka-muted mb-2">Arquivo settings.ini</label>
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
                <label className="block text-sm font-medium text-vodka-muted mb-2">Nome do arquivo de configuração</label>
                <input
                  type="text"
                  value={settings.settingsFileName}
                  onChange={e => changeSetting('settingsFileName', e.target.value)}
                  className="input-field font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-vodka-muted mb-2">Pasta de backups</label>
                <input
                  type="text"
                  value={settings.backupDirName}
                  onChange={e => changeSetting('backupDirName', e.target.value)}
                  className="input-field font-mono text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-vodka-borders">
              <h4 className="text-sm font-medium text-vodka-muted mb-3">Opções de backup</h4>
              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    ['autoBackup', 'Backup automático ao salvar'],
                    ['backupOnSave', 'Criar backup antes de sobrescrever'],
                    ['confirmBeforeSave', 'Confirmar antes de salvar alterações'],
                    ['showVramWarnings', 'Mostrar avisos de VRAM'],
                    ['autoLoadOnStart', 'Carregar configuração ao iniciar'],
                  ] as [keyof UserSettings, string][]
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings[key])}
                      onChange={e => changeSetting(key, e.target.checked)}
                      className="w-4 h-4 accent-vodka-orange rounded"
                    />
                    <span className="text-sm">{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-medium text-vodka-muted mb-2">Máximo de backups</label>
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
                  <label className="block text-sm font-medium text-vodka-muted mb-2">Intervalo do monitor (ms)</label>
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

            <div className="pt-4 border-t border-vodka-borders grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-vodka-muted mb-2">Tema</label>
                <select
                  value={settings.theme}
                  onChange={e => changeSetting('theme', e.target.value as UserSettings['theme'])}
                  className="input-field"
                >
                  <option value="dark">Escuro</option>
                  <option value="light">Claro</option>
                  <option value="system">Sistema</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-vodka-muted mb-2">Idioma</label>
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
                <p className="font-medium text-red-400">Resetar preferências do aplicativo</p>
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
