import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LaunchService,
  type VodkaEnvironment,
  type LaunchRequest,
  type GameLogLine,
  type GameStatusEvent,
} from '@services/LaunchService';
import { EnvOverrides } from '@services/EnvOverrides';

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

  const section = (title: string, icon: string, hint: string) => (
    <div className="mb-1">
      <h3 className="font-semibold flex items-center gap-2 text-sm">
        <span aria-hidden>{icon}</span> {title}
      </h3>
      <p className="text-xs text-vodka-muted mb-2">{hint}</p>
    </div>
  );

  const selectField = (
    label: string,
    value: string,
    options: string[],
    onChange: (v: string) => void,
  ) => (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-vodka-muted uppercase tracking-wide">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-field text-sm"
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
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-vodka-muted uppercase tracking-wide">{label}</span>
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
        className="input-field text-sm"
      />
    </label>
  );

  const toggleField = (
    label: string,
    value: boolean,
    onChange: (v: boolean) => void,
    hint?: string,
  ) => (
    <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-vodka-darker/50 hover:bg-vodka-darker/70 transition-colors cursor-pointer">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-vodka-muted">{hint}</div>}
      </div>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-vodka-orange"
      />
    </label>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Iniciar Jogo</h2>
          <p className="text-vodka-muted mt-1">
            Lança o jogo exatamente como o launcher oficial do VODKA — sem abrir a GUI dele.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
              running
                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                : 'bg-vodka-card text-vodka-muted border border-vodka-borders'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${running ? 'bg-green-400 animate-pulse-slow' : 'bg-vodka-borders'}`} />
            {running ? `Rodando (PID ${currentPid ?? '?'})` : 'Parado'}
          </span>
        </div>
      </div>

      {detecting ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin w-8 h-8 border-2 border-vodka-orange border-t-transparent rounded-full" />
        </div>
      ) : !env?.found ? (
        <div className="card border-red-500/30 p-6 text-center">
          <div className="text-red-400 text-lg font-semibold mb-2">Ambiente VODKA não encontrado</div>
          <p className="text-vodka-muted text-sm">
            Não foi possível localizar o <code className="bg-black/50 px-1.5 py-0.5 rounded">launcher-config.json</code>{' '}
            do launcher oficial (em <code className="bg-black/50 px-1.5 py-0.5 rounded">%APPDATA%\app.skuza.vodka</code>).
            Verifique se o VODKA já foi configurado pelo menos uma vez.
          </p>
          <button onClick={loadEnv} className="btn-secondary mt-4 text-sm">
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* ===== Config ===== */}
          <div className="lg:col-span-1 space-y-4">
            {/* Paths */}
            <div className="card">
              {section('Caminhos detectados', '📂', 'Lidos do launcher-config.json do VODKA')}
              <div className="space-y-1.5 text-xs font-mono break-all">
                <PathRow label="Jogo" value={env.gameDir} />
                <PathRow label="Executável" value={env.gameExe} />
                <PathRow label="vodka.exe" value={env.vodkaExe} />
                <PathRow label="Cache" value={env.cacheDir} />
                <PathRow label="Data" value={env.dataDir} />
                <PathRow label="settings.ini" value={env.settingsIni} />
                <PathRow label="shader-replace" value={env.shaderReplace} />
              </div>
            </div>

            {/* Runtimes */}
            <div className="card">
              {section('Runtimes', '🧩', 'Detectados automaticamente ao lado do vodka.exe')}
              <div className="space-y-1.5 text-xs font-mono break-all">
                <RuntimeRow name="DLSS" path={env.dlssPath} />
                <RuntimeRow name="FSR" path={env.fsrPath} />
                <RuntimeRow name="XeSS" path={env.xessPath} />
                <RuntimeRow name="Streamline" path={env.streamlineDir} />
                <RuntimeRow name="MFG-Unlocker" path={env.mfgUnlocker} />
              </div>
            </div>

            {/* Console & system */}
            <div className="card">
              {section('Console & Sistema', '🎛️', 'Opções de inicialização do runtime')}
              <div className="space-y-3">
                {selectField('Console', consolePreset, CONSOLES, setConsolePreset)}
                {selectField('Resolução', resolution, RESOLUTIONS, setResolution)}
                {selectField('Preset DLSS', dlssPreset, DLSS_PRESETS, setDlssPreset)}
                {numberField('Card Budget (MB)', cardBudget, setCardBudget, 'Auto (ex.: 10240)', 256)}
                {numberField('Stream Budget (MB)', streamBudget, setStreamBudget, 'Padrão', 128)}
                {numberField('Subrender Workers', subrenderWorkers, setSubrenderWorkers, 'Auto', 1)}
              </div>
            </div>
          </div>

          {/* ===== Options + log ===== */}
          <div className="lg:col-span-2 space-y-4">
            {/* Switches */}
            <div className="card">
              {section('Recursos', '⚡', 'Controles avançados do launch')}
              <div className="grid sm:grid-cols-2 gap-2">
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
            </div>

            {/* Actions */}
            <div className="card">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={launch}
                  disabled={busy || running}
                  className={`btn-primary px-6 py-2.5 font-semibold ${
                    busy || running ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {busy ? 'Iniciando…' : running ? 'Em execução…' : '🎮 Iniciar Jogo'}
                </button>
                <button
                  onClick={stop}
                  disabled={busy || !running}
                  className={`btn-secondary px-5 py-2.5 ${
                    busy || !running ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  ⏹ Parar
                </button>
                <button onClick={clearLogs} className="btn-secondary px-4 py-2.5 text-sm">
                  Limpar log
                </button>
                <label className="flex items-center gap-2 text-xs text-vodka-muted ml-auto">
                  <input
                    type="checkbox"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.target.checked)}
                    className="w-3.5 h-3.5 accent-vodka-orange"
                  />
                  Auto-scroll
                </label>
              </div>
              {lastExit && (
                <p className="text-sm mt-3 text-vodka-muted">
                  <span className="text-vodka-orange font-medium">Info:</span> {lastExit}
                </p>
              )}
            </div>

            {/* Log */}
            <div className="card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold flex items-center gap-2">
                  <span aria-hidden>📜</span> Log do jogo (tempo real)
                </h3>
                <span className="text-xs text-vodka-muted font-mono">{time}</span>
              </div>
              <div
                ref={logRef}
                className="bg-black/60 border border-vodka-borders rounded-lg p-3 h-96 overflow-y-auto font-mono text-xs leading-relaxed"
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
            </div>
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
