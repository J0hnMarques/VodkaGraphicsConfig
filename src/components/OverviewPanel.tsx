import React, { useEffect, useMemo, useState } from 'react';
import type { VodkaConfig } from '@types/config';
import { SettingsService } from '@services/SettingsService';
import { LaunchService, type VodkaEnvironment } from '@services/LaunchService';
import { getValue, isChanged, getConsoleValue } from '@services/configUtils';
import { SETTINGS_META, displayValue, getMeta } from '@types/metadata';
import { ANALISE_PRESETS } from '@constants/analise';
import { Icon, type IconName } from '@components/Icon';

interface OverviewPanelProps {
  config: VodkaConfig | null;
}

/** Valores de referência do preset Quality (fonte única: analise.txt). */
const PRESET_KEYS: Record<string, string | number> = ANALISE_PRESETS.quality.settings;

export const OverviewPanel: React.FC<OverviewPanelProps> = ({ config }) => {
  const [gameRunning, setGameRunning] = useState(false);
  const [gamePid, setGamePid] = useState<number | null>(null);
  const [vodaEnv, setVodaEnv] = useState<VodkaEnvironment | null>(null);
  const [envChecked, setEnvChecked] = useState(false);

  // Detecta o ambiente VODKA e o status do jogo uma vez.
  useEffect(() => {
    let cancelled = false;
    let unsubStatus: (() => void) | null = null;

    (async () => {
      try {
        const e = await LaunchService.detectEnvironment();
        if (!cancelled) {
          setVodaEnv(e);
          setEnvChecked(true);
        }
      } catch {
        if (!cancelled) setEnvChecked(true);
      }

      try {
        const st = await LaunchService.getGameStatus();
        if (!cancelled) {
          setGameRunning(st.running);
          setGamePid(st.running ? st.pid : null);
        }
      } catch {
        /* backend sem suporte a status */
      }

      try {
        unsubStatus = await LaunchService.onStatus((s) => {
          if (cancelled) return;
          setGameRunning(s.running);
          setGamePid(s.running ? s.pid : null);
        });
      } catch {
        /* backend sem eventos */
      }
    })();

    return () => {
      cancelled = true;
      unsubStatus?.();
    };
  }, []);

  const changedSettings = useMemo(() => {
    if (!config) return [];
    return SETTINGS_META
      .filter(m => isChanged(config, m.section, m.key))
      .map(m => ({ meta: m, value: getValue(config, m.section, m.key) }));
  }, [config]);

  const filePath = SettingsService.getSettingsFilePath();

  // Perfil aproximado: contagem de chaves que seguem o preset Quality
  const qualityMatch = useMemo(() => {
    if (!config) return 0;
    let matched = 0;
    for (const [key, presetValue] of Object.entries(PRESET_KEYS)) {
      const meta = getMeta(key);
      if (!meta) continue;
      const value = getValue(config, meta.section, key);
      const norm = (v: unknown) => (v === undefined || v === null || v === '' || v === 'default' ? 'default' : String(v));
      if (norm(value) === norm(presetValue)) matched++;
    }
    return matched;
  }, [config]);

  const totalPresetKeys = Object.keys(PRESET_KEYS).length;

  const statusTiles: {
    icon: IconName;
    title: string;
    state: string;
    ok: boolean;
    detail: string;
  }[] = [
    {
      icon: 'folder',
      title: 'Arquivo settings.ini',
      state: config ? 'Carregado' : 'Não carregado',
      ok: !!config,
      detail: config ? `${Object.keys(config.picture).length + Object.keys(config.untested).length} parâmetros lidos` : 'Selecione o arquivo para começar',
    },
    {
      icon: 'play',
      title: 'Jogo em execução',
      state: gameRunning ? `Executando (PID ${gamePid})` : envChecked ? 'Não está rodando' : 'Verificando…',
      ok: gameRunning,
      detail: gameRunning ? 'Processo do jogo ativo' : envChecked ? 'Nenhum processo do jogo detectado' : 'Consultando o processo…',
    },
    {
      icon: 'shieldCheck',
      title: 'Instalação VODKA',
      state: vodaEnv?.found ? 'Detectada' : envChecked ? 'Não encontrada' : 'Verificando…',
      ok: !!vodaEnv?.found,
      detail: vodaEnv?.gameDir
        ? vodaEnv.gameDir
        : envChecked
          ? 'Launcher config não localizado'
          : 'Buscando launcher-config…',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <header className="page-head">
        <div>
          <h1 className="page-title">Visão Geral</h1>
          <p className="page-meta">Estado da configuração e resumo das alterações</p>
        </div>
        <div className="chip max-w-[360px]" title={filePath}>
          <span className={`dot ${config ? 'ok' : 'danger'}`} aria-hidden />
          <span className="truncate">{filePath || 'Nenhum arquivo selecionado'}</span>
        </div>
      </header>

      {/* Status: arquivo vs jogo vs instalação */}
      <section>
        <div className="section-head">
          <h2 className="section-title">Status</h2>
          <span className="section-desc">Configuração carregada</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
          {statusTiles.map((s) => (
            <div key={s.title} className="tile flex items-start gap-3">
              <span className={`mt-0.5 ${s.ok ? 'text-green-400' : 'text-vodka-muted'}`} aria-hidden>
                <Icon name={s.icon} />
              </span>
              <div className="min-w-0">
                <div className="field-label">{s.title}</div>
                <div className={`font-semibold text-sm mt-0.5 ${s.ok ? 'text-green-400' : 'text-vodka-muted'}`}>{s.state}</div>
                <div className="text-xs text-vodka-muted mt-1 break-all font-mono leading-relaxed">{s.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Alertas relevantes */}
      {changedSettings.length > 0 && (
        <div className="notice">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="section-title flex items-center gap-2 text-vodka-text">
              <Icon name="spark" className="w-4 h-4 text-vodka-orange" /> Alterações em relação ao console XSX
            </h3>
            <span className="tag accent">{changedSettings.length} modificados</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {changedSettings.slice(0, 9).map(({ meta, value }) => (
              <div key={meta.key} className="tile">
                <div className="text-sm font-medium">{meta.label}</div>
                <div className="text-xs text-vodka-muted mt-1 flex items-center gap-2 font-mono">
                  <span className="text-vodka-orange">{displayValue(value)}</span>
                  <span aria-hidden>→</span>
                  <span>{displayValue(getConsoleValue(meta.key))}</span>
                </div>
              </div>
            ))}
          </div>
          {changedSettings.length > 9 && (
            <p className="text-xs text-vodka-muted mt-3">
              + {changedSettings.length - 9} outras alterações — veja na aba Gráficos.
            </p>
          )}
        </div>
      )}

      {/* Resumo do perfil */}
      <section>
        <div className="section-head">
          <h2 className="section-title">Perfil atual</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
          <div className="tile">
            <div className="field-label">Perfil detectado</div>
            <div className="text-xl font-extrabold mt-1">
              {config ? (
                qualityMatch >= totalPresetKeys * 0.7 ? 'Quality' : 'Customizado'
              ) : '—'}
            </div>
          </div>
          <div className="tile">
            <div className="field-label">Parâmetros</div>
            <div className="text-xl font-extrabold mt-1">
              {config ? Object.keys(config.picture).length + Object.keys(config.untested).length : '—'}
            </div>
          </div>
          <div className="tile">
            <div className="field-label">Modificados</div>
            <div className="text-xl font-extrabold mt-1 text-vodka-orange">{changedSettings.length}</div>
          </div>
          <div className="tile">
            <div className="field-label">Qualidade aplicada</div>
            <div className="text-xl font-extrabold mt-1">
              {qualityMatch}/{totalPresetKeys}{' '}
              <span className="text-xs text-vodka-muted font-medium">chaves do preset</span>
            </div>
          </div>
        </div>
      </section>

      {/* Aviso honesto sobre estimativas */}
      <div className="notice flex items-start gap-2.5">
        <Icon name="info" className="w-4 h-4 mt-0.5 flex-none text-vodka-orange" />
        <div>
          <h3 className="section-title text-vodka-text mb-1">Sobre valores de desempenho</h3>
          <p className="text-sm text-vodka-muted">
            As referências de VRAM e frame time apresentadas nas outras telas vêm de
            análises de benchmark publicadas (perfil RTX 3080 10GB) e são{' '}
            <strong className="text-vodka-text">estimativas</strong>, não medições do
            seu hardware. Use-as como orientação.
          </p>
        </div>
      </div>
    </div>
  );
};
