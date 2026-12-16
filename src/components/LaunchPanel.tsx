import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LaunchService,
  type VodkaEnvironment,
  type LaunchRequest,
  type GameLogLine,
  type GameStatusEvent,
} from '@services/LaunchService';
import { EnvOverrides } from '@services/EnvOverrides';
import { Icon, type IconName } from '@components/Icon';

const CONSOLES = ['series-s', 'series-x'];
const RESOLUTIONS = [
  'default',
  '1280x720',
  '1664x936',
  '1920x1080',
  '1920x1200',
  '2560x1080',
  '2560x1440',
  '2560x1600',
  '3440x1440',
  '3840x2160',
];
const DLSS_PRESETS = [
  'default',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
];

export const LaunchPanel: React.FC = () => {
  const [env, setEnv] = useState<VodkaEnvironment | null>(null);
  const [detecting, setDetecting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [currentPid, setCurrentPid] = useState<number | null>(null);
  const [logs, setLogs] = useState<GameLogLine[]>([]);
  const [lastExit, setLastExit] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // Overrides
  const [consolePreset, setConsolePreset] = useState('series-s');
  const [resolution, setResolution] = useState('default');
  const [skipIntro, setSkipIntro] = useState(false);
  const [cardBudget, setCardBudget] = useState<number | null>(null);
  const [streamBudget, setStreamBudget] = useState<number | null>(null);
  const [ultimateEdition, setUltimateEdition] = useState(true);
  const [viceCityPack, setViceCityPack] = useState(true);
  const [dlssPreset, setDlssPreset] = useState('default');
  const [subrenderWorkers, setSubrenderWorkers] = useState<number | null>(null);
  const [useMfgUnlocker, setUseMfgUnlocker] = useState(true);
  const [ultrawide, setUltrawide] = useState(false);
  const [vsync, setVsync] = useState(false);
  const [asyncCompute, setAsyncCompute] = useState(true);
  const [allowTearing, setAllowTearing] = useState(false);
  const [lazyPipelines, setLazyPipelines] = useState(false);
  const [perfOverlay, setPerfOverlay] = useState(false);
  const [hidePipelineBanner, setHidePipelineBanner] = useState(false);

  const logRef = useRef<HTMLDivElement>(null);
  const unsubLog = useRef<(() => void) | null>(null);
  const unsubStatus = useRef<(() => void) | null>(null);

  // Load detected environment once.
  const loadEnv = useCallback(async () => {
    setDetecting(true);
    try {
      const e = await LaunchService.detectEnvironment();
      setEnv(e);
      if (e.found) {
        setConsolePreset(e.console || 'series-s');
        setResolution(e.resolution || 'default');
        setSkipIntro(e.skipIntro);
        setCardBudget(e.cardBudget);
        setStreamBudget(e.streamBudget);
        setUltimateEdition(e.ultimateEdition);
        setViceCityPack(e.viceCityPack);
        setDlssPreset(e.dlssPreset || 'default');
        setSubrenderWorkers(e.subrenderWorkers);
        setUseMfgUnlocker(e.useMfgUnlocker);
        setUltrawide(e.ultrawide);
        setVsync(e.vsync);
        setAsyncCompute(e.asyncCompute);
        setAllowTearing(e.allowTearing);
        setLazyPipelines(e.lazyPipelines);
        setPerfOverlay(e.perfOverlay);
        setHidePipelineBanner(e.hidePipelineBanner);
      }
    } catch (err) {
      console.error('Falha ao detectar ambiente VODKA:', err);
    } finally {
      setDetecting(false);
    }
  }, []);

  // Subscribe to backend events.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const unlog = await LaunchService.onLog((line) => {
        if (!cancelled) {
          setLogs((prev) => [...prev.slice(-400), line]);
        }
      });
      const unstatus = await LaunchService.onStatus((s: GameStatusEvent) => {
        if (cancelled) return;
        setRunning(s.running);
        setCurrentPid(s.running ? s.pid : null);
        if (!s.running && s.exitCode !== null) {
          setLastExit(`Código de saída: ${s.exitCode}`);
        }
      });
      unsubLog.current = unlog;
      unsubStatus.current = unstatus;

      // Initial state
      try {
        const st = await LaunchService.getGameStatus();
        if (!cancelled) {
          setRunning(st.running);
          setCurrentPid(st.running ? st.pid : null);
        }
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
      unsubLog.current?.();
      unsubStatus.current?.();
    };
  }, []);

  useEffect(() => {
    loadEnv();
  }, [loadEnv]);

  // Auto-scroll the log.
  useEffect(() => {
    if (autoScroll && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const launch = useCallback(async () => {
    setBusy(true);
    setLastExit(null);
    try {
      const req: LaunchRequest = {
        console: consolePreset,
        resolution: resolution === 'default' ? undefined : resolution,
        skipIntro,
        cardBudget,
        streamBudget,
        ultimateEdition,
        viceCityPack,
        dlssPreset: dlssPreset === 'default' ? undefined : dlssPreset,
        subrenderWorkers,
        useMfgUnlocker,
        ultrawide,
        vsync,
        asyncCompute,
        allowTearing,
        lazyPipelines,
        perfOverlay,
        hidePipelineBanner,
        extraEnv: EnvOverrides.get(),
      };
      const pid = await LaunchService.launchGame(req);
      setCurrentPid(pid);
    } catch (err) {
      setLastExit(err instanceof Error ? err.message : 'Falha ao iniciar o jogo');
    } finally {
      setBusy(false);
    }
  }, [
    consolePreset, resolution, skipIntro, cardBudget, streamBudget,
    ultimateEdition, viceCityPack, dlssPreset, subrenderWorkers,
    useMfgUnlocker, ultrawide, vsync, asyncCompute, allowTearing,
    lazyPipelines, perfOverlay, hidePipelineBanner,
  ]);

  const stop = useCallback(async () => {
    setBusy(true);
    try {
      await LaunchService.stopGame();
    } catch (err) {
      setLastExit(err instanceof Error ? err.message : 'Falha ao encerrar');
    } finally {
      setBusy(false);
    }
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const time = new Date().toLocaleTimeString('pt-BR');

  const section = (title: string, icon: IconName, hint: string) => (
    <div className="section-head mb-3">
      <div className="min-w-0">
        <h2 className="section-title flex items-center gap-2">
          <Icon name={icon} className="w-4 h-4 text-vodka-orange" /> {title}
        </h2>
        <p className="text-xs text-vodka-muted mt-0.5">{hint}</p>
      </div>
    </div>
  );

  const selectField = (
    label: string,
    value: string,
    options: string[],
    onChange: (v: string) => void,
  ) => (
    <label className="flex flex-col gap-1">
      <span className="field-label">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-field w-full text-sm"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o === 'default' ? 'Padrão (do launcher)' : o}
          </option>
        ))}
      </select>
    </label>
  );

  const numberField = (
    label: string,
    value: number | null,
    onChange: (v: number | null) => void,
    placeholder: string,
    step = 1,
  ) => (
    <label className="flex flex-col gap-1">
      <span className="field-label">{label}</span>
      <input
        type="number"
        value={value ?? ''}
        step={step}
        min={0}
        placeholder={placeholder}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === '' ? null : Number(v));
        }}
        className="input-field w-full text-sm"
      />
    </label>
  );

  const toggleField = (
    label: string,
    value: boolean,
    onChange: (v: boolean) => void,
    hint?: string,
  ) => (
    <label className="toggle-row">
      <div>
        <div className="setting-label">{label}</div>
        {hint && <div className="setting-desc">{hint}</div>}
      </div>
      <span className="switch">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="switch-track" />
      </span>
    </label>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="page-head">
        <div>
          <h1 className="page-title">Iniciar <b>Jogo</b></h1>
          <p className="page-meta">
            Lança o jogo exatamente como o launcher oficial do VODKA — sem abrir a GUI dele.
          </p>
        </div>
        <span className="chip">
          <span className={`dot ${running ? 'ok live' : ''}`} />
          {running ? `Rodando (PID ${currentPid ?? '?'})` : 'Parado'}
        </span>
      </header>

      {detecting ? (
        <div className="flex items-center justify-center py-16">
          <div className="spinner" role="status" aria-label="Detectando ambiente" />
        </div>
      ) : !env?.found ? (
        <div className="notice is-error flex flex-col items-start gap-3">
          <div className="text-red-400 text-lg font-bold">Ambiente VODKA não encontrado</div>
          <p className="text-vodka-muted text-sm">
            Não foi possível localizar o <code>launcher-config.json</code>{' '}
            do launcher oficial (em <code>%APPDATA%\app.skuza.vodka</code>).
            Verifique se o VODKA já foi configurado pelo menos uma vez.
          </p>
          <button onClick={loadEnv} className="btn-secondary text-sm">
            <Icon name="refresh" />
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* ===== Config ===== */}
          <div className="lg:col-span-1 space-y-6">
            {/* Paths */}
            <section className="card">
              {section('Caminhos detectados', 'folder', 'Lidos do launcher-config.json do VODKA')}
              <div className="space-y-1.5 text-xs font-mono break-all">
                <PathRow label="Jogo" value={env.gameDir} />
                <PathRow label="Executável" value={env.gameExe} />
                <PathRow label="vodka.exe" value={env.vodkaExe} />
                <PathRow label="Cache" value={env.cacheDir} />
                <PathRow label="Data" value={env.dataDir} />
                <PathRow label="settings.ini" value={env.settingsIni} />
                <PathRow label="shader-replace" value={env.shaderReplace} />
              </div>
            </section>

            {/* Runtimes */}
            <section className="card">
              {section('Runtimes', 'runtimes', 'Detectados automaticamente ao lado do vodka.exe')}
              <div className="space-y-1.5 text-xs font-mono break-all">
                <RuntimeRow name="DLSS" path={env.dlssPath} />
                <RuntimeRow name="FSR" path={env.fsrPath} />
                <RuntimeRow name="XeSS" path={env.xessPath} />
                <RuntimeRow name="Streamline" path={env.streamlineDir} />
                <RuntimeRow name="MFG-Unlocker" path={env.mfgUnlocker} />
              </div>
            </section>

            {/* Console & system */}
            <section className="card">
              {section('Console & Sistema', 'settings', 'Opções de inicialização do runtime')}
              <div className="space-y-3">
                {selectField('Console', consolePreset, CONSOLES, setConsolePreset)}
                {selectField('Resolução', resolution, RESOLUTIONS, setResolution)}
                {selectField('Preset DLSS', dlssPreset, DLSS_PRESETS, setDlssPreset)}
                {numberField('Card Budget (MB)', cardBudget, setCardBudget, 'Auto (ex.: 10240)', 256)}
                {numberField('Stream Budget (MB)', streamBudget, setStreamBudget, 'Padrão', 128)}
                {numberField('Subrender Workers', subrenderWorkers, setSubrenderWorkers, 'Auto', 1)}
              </div>
            </section>
          </div>

          {/* ===== Options + log ===== */}
          <div className="lg:col-span-2 space-y-6">
            {/* Switches */}
            <section className="card">
              {section('Recursos', 'spark', 'Controles avançados do launch')}
              <div className="grid sm:grid-cols-2 gap-x-6">
                {toggleField('Pular filmes de introdução', skipIntro, setSkipIntro, 'Equivale a -skipToIIS')}
                {toggleField('Ultimate Edition (DLC)', ultimateEdition, setUltimateEdition, 'LARP_OWNED=9PN4LLBR8RCH')}
                {toggleField('Vice City Pack (DLC)', viceCityPack, setViceCityPack, 'LARP_OWNED=9PLVSSH8849X')}
                {toggleField('MFG-Unlocker (FG em RTX 20/30/40)', useMfgUnlocker, setUseMfgUnlocker, 'Requer Streamline')}
                {toggleField('Ultrawide (VI-Ultrawide)', ultrawide, setUltrawide, 'LARP_ULTRAWIDE=1')}
                {toggleField('VSync', vsync, setVsync, 'LARP_VSYNC')}
                {toggleField('Compute Assíncrono', asyncCompute, setAsyncCompute, 'LARP_ASYNC_COMPUTE')}
                {toggleField('Allow Tearing', allowTearing, setAllowTearing, 'LARP_NO_TEARING=0')}
                {toggleField('Lazy Pipelines', lazyPipelines, setLazyPipelines, 'LARP_LAZY_PIPELINES')}
                {toggleField('Overlay de Performance (F9)', perfOverlay, setPerfOverlay, 'LARP_PERF_OVERLAY')}
                {toggleField('Ocultar banner de pipelines', hidePipelineBanner, setHidePipelineBanner, 'LARP_HIDE_PIPELINE_BANNER')}
              </div>
            </section>

            {/* Actions */}
            <section className="card">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={launch}
                  disabled={busy || running}
                  className="btn-primary px-6 py-2.5 font-bold"
                >
                  <Icon name="play" />
                  {busy ? 'Iniciando…' : running ? 'Em execução…' : 'Iniciar Jogo'}
                </button>
                <button
                  onClick={stop}
                  disabled={busy || !running}
                  className="btn-secondary px-5 py-2.5"
                >
                  <Icon name="stop" />
                  Parar
                </button>
                <button onClick={clearLogs} className="btn-secondary px-4 py-2.5 text-sm">
                  Limpar log
                </button>
                <label className="toggle-row border-b-0 ml-auto" style={{ minHeight: 0, padding: 0 }}>
                  <span className="text-xs text-vodka-muted">Auto-scroll</span>
                  <span className="switch" style={{ height: 24 }}>
                    <input
                      type="checkbox"
                      checked={autoScroll}
                      onChange={(e) => setAutoScroll(e.target.checked)}
                    />
                    <span className="switch-track" />
                  </span>
                </label>
              </div>
              {lastExit && (
                <p className="text-sm mt-3 text-vodka-muted">
                  <span className="text-vodka-orange font-semibold">Info:</span> {lastExit}
                </p>
              )}
            </section>

            {/* Log */}
            <section className="card">
              <div className="section-head mb-2">
                <h2 className="section-title flex items-center gap-2">
                  <Icon name="console" className="w-4 h-4 text-vodka-orange" /> Log do jogo (tempo real)
                </h2>
                <span className="text-xs text-vodka-muted font-mono">{time}</span>
              </div>
              <div
                ref={logRef}
                className="console-surface p-3 h-96 overflow-y-auto text-xs leading-relaxed"
              >
                {logs.length === 0 ? (
                  <div className="text-vodka-muted/60">
                    Aguardando saída do vodka.exe… Ao iniciar o jogo, o log aparecerá aqui em tempo real.
                  </div>
                ) : (
                  logs.map((line, i) => (
                    <div
                      key={i}
                      className={`whitespace-pre-wrap break-all ${
                        line.source === 'stderr'
                          ? 'text-yellow-400/90'
                          : line.source === 'system'
                          ? 'text-vodka-orange'
                          : 'text-green-400/80'
                      }`}
                    >
                      <span className="text-vodka-muted/50 select-none">[{line.source}] </span>
                      {line.text}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

const PathRow: React.FC<{ label: string; value: string | null }> = ({ label, value }) => (
  <div className="flex gap-1.5">
    <span className="text-vodka-muted shrink-0">{label}:</span>
    <span className={value ? 'text-vodka-text' : 'text-red-400/80'} title={value ?? ''}>
      {value || 'não detectado'}
    </span>
  </div>
);

const RuntimeRow: React.FC<{ name: string; path: string | null }> = ({ name, path }) => (
  <div className="flex gap-1.5">
    <span className="text-vodka-muted shrink-0">{name}:</span>
    <span className={path ? 'text-green-400/90' : 'text-red-400/80'} title={path ?? ''}>
      {path ? '✓ instalado' : '✗ ausente'}
    </span>
  </div>
);

export default LaunchPanel;
