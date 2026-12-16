import React, { useEffect, useMemo, useState } from 'react';
import type { VodkaConfig } from '@types/config';
import { SettingsService } from '@services/SettingsService';
import { LaunchService, type VodkaEnvironment } from '@services/LaunchService';
import { getValue, isChanged, getConsoleValue } from '@services/configUtils';
import { SETTINGS_META, displayValue, getMeta } from '@types/metadata';

interface OverviewPanelProps {
  config: VodkaConfig | null;
}

/** Valores de referência dos três presets (Quality/Normal/Performance). */
const PRESET_KEYS: Record<string, string | number> = {
  lod_scale: 1.5,
  directional_shadow_quality: 'ultra',
  local_shadow_quality: 'high',
  shadow_soft_shadows: 'ultra',
  global_illumination_quality: 'high',
  volumetrics_lighting_quality: 'low',
  reflection_quality: 'ultra',
  water_quality: 'ultra',
  water_reflection_res_x: 1024,
  water_reflection_res_y: 512,
  water_tessellation_quality: 'high',
  texture_streaming_quality: 'high',
  max_tex_upgrades_per_frame: 20,
  tex_lod_scale_global: 1.5,
  tex_lod_scale_buildings: 1.5,
  tex_lod_scale_hd_models: 1.5,
  decal_quality: 'ultra',
  subsurface_scatter_quality: 'ultra',
  pom_quality: 'ultra',
};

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

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Visão Geral</h2>
          <p className="text-vodka-muted mt-1">
            Estado da configuração e resumo das alterações
          </p>
        </div>

        {/* Status do arquivo */}
        <div className="flex items-center gap-3 px-4 py-2 bg-vodka-card border border-vodka-borders rounded-xl">
          <span
            className={`w-2.5 h-2.5 rounded-full ${config ? 'bg-green-500 animate-pulse-slow' : 'bg-red-500'}`}
            aria-hidden
          />
          <div className="text-sm">
            <div className="font-medium text-green-400">Configuração carregada</div>
            <div className="text-xs text-vodka-muted max-w-[260px] truncate font-mono" title={filePath}>
              {filePath || 'Nenhum arquivo selecionado'}
            </div>
          </div>
        </div>
      </div>

      {/* Status: arquivo vs jogo vs conexão */}
      <div className="card grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            icon: '📄',
            title: 'Arquivo settings.ini',
            state: config ? 'Carregado' : 'Não carregado',
            ok: !!config,
            detail: config ? `${Object.keys(config.picture).length + Object.keys(config.untested).length} parâmetros lidos` : 'Selecione o arquivo para começar',
          },
          {
            icon: '🎮',
            title: 'Jogo em execução',
            state: gameRunning ? `Executando (PID ${gamePid})` : envChecked ? 'Não está rodando' : 'Verificando…',
            ok: gameRunning,
            detail: gameRunning ? 'Processo do jogo ativo' : envChecked ? 'Nenhum processo do jogo detectado' : 'Consultando o processo…',
          },
          {
            icon: '🔌',
            title: 'Instalação VODKA',
            state: vodaEnv?.found ? 'Detectada' : envChecked ? 'Não encontrada' : 'Verificando…',
            ok: !!vodaEnv?.found,
            detail: vodaEnv?.gameDir
              ? vodaEnv.gameDir
              : envChecked
                ? 'Launcher config não localizado'
                : 'Buscando launcher-config…',
          },
        ].map(s => (
          <div key={s.title} className="p-3 bg-vodka-darker/50 rounded-lg flex items-start gap-3">
            <span className="text-xl" aria-hidden>{s.icon}</span>
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wide text-vodka-muted">{s.title}</div>
              <div className={`font-semibold text-sm ${s.ok ? 'text-green-400' : 'text-vodka-muted'}`}>{s.state}</div>
              <div className="text-xs text-vodka-muted mt-0.5 break-all">{s.detail}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Alertas relevantes */}
      {changedSettings.length > 0 && (
        <div className="card border-vodka-orange/30 bg-vodka-orange/5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold flex items-center gap-2">
              <span aria-hidden>✏️</span> Alterações em relação ao console XSX
            </h3>
            <span className="text-xs font-mono text-vodka-orange">{changedSettings.length} modificados</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {changedSettings.slice(0, 9).map(({ meta, value }) => (
              <div key={meta.key} className="p-2.5 bg-vodka-darker/60 rounded-lg">
                <div className="text-sm font-medium">{meta.label}</div>
                <div className="text-xs text-vodka-muted mt-0.5 flex items-center gap-2">
                  <span className="font-mono">{displayValue(value)}</span>
                  <span className="text-vodka-muted/60">→</span>
                  <span className="font-mono text-vodka-muted">{displayValue(getConsoleValue(meta.key))}</span>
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
      <div className="card">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <span aria-hidden>🎯</span> Perfil atual
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs uppercase tracking-wide text-vodka-muted">Perfil detectado</div>
            <div className="text-lg font-semibold">
              {config ? (
                qualityMatch >= totalPresetKeys * 0.7 ? 'Quality' : 'Customizado'
              ) : '—'}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs uppercase tracking-wide text-vodka-muted">Parâmetros</div>
            <div className="text-lg font-semibold">
              {config ? Object.keys(config.picture).length + Object.keys(config.untested).length : '—'}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs uppercase tracking-wide text-vodka-muted">Modificados</div>
            <div className="text-lg font-semibold text-vodka-orange">{changedSettings.length}</div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs uppercase tracking-wide text-vodka-muted">Qualidade aplicada</div>
            <div className="text-lg font-semibold">
              {qualityMatch}/{totalPresetKeys} <span className="text-xs text-vodka-muted font-normal">chaves do preset</span>
            </div>
          </div>
        </div>
      </div>

      {/* Aviso honesto sobre estimativas */}
      <div className="card border-vodka-borders">
        <h3 className="font-semibold mb-2 flex items-center gap-2">
          <span aria-hidden>ℹ️</span> Sobre valores de desempenho
        </h3>
        <p className="text-sm text-vodka-muted">
          As referências de VRAM e frame time apresentadas nas outras telas vêm de
          análises de benchmark publicadas (perfil RTX 3080 10GB) e são{' '}
          <strong className="text-vodka-text">estimativas</strong>, não medições do
          seu hardware. Use-as como orientação.
        </p>
      </div>
    </div>
  );
};
