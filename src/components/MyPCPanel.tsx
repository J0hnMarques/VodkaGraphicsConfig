import React, { useState, useEffect, useMemo } from 'react';
import type { VodkaConfig } from '../types/config';
import type { HardwareInfo } from '../types/settings';
import { HardwareMonitor } from '@services/HardwareMonitor';
import { Icon, type IconName } from '@components/Icon';
import { SettingsService } from '@services/SettingsService';

interface MyPCPanelProps {
  config: VodkaConfig | null;
}

type Tier = 'low' | 'medium' | 'high';

interface RecommendationSet {
  tier: Tier;
  label: string;
  description: string;
  settings: Record<string, any>;
}

interface TierOptionProps {
  rec: RecommendationSet;
  selected: boolean;
  onClick: () => void;
}

interface SpecCardProps {
  icon: IconName;
  label: string;
  value: string;
  detail: string;
  highlight: string;
}

export const MyPCPanel: React.FC<MyPCPanelProps> = ({ config }) => {
  const [hardware, setHardware] = useState<HardwareInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTier, setSelectedTier] = useState<Tier>('medium');
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    const init = async () => {
      try {
        HardwareMonitor.startMonitoring(5000);
        unsub = HardwareMonitor.subscribe(setHardware);
        setLoading(false);
      } catch (e) {
        console.warn('Hardware monitor init failed', e);
        setLoading(false);
      }
    };
    init();
    return () => {
      unsub?.();
      HardwareMonitor.stopMonitoring();
    };
  }, []);

  const recommendations = useMemo((): RecommendationSet[] => {
    if (!hardware) return [] as RecommendationSet[];

    const { cpuCores, ramTotal, vramTotal } = hardware;
    const isHighEnd = vramTotal >= 16384 && cpuCores >= 12 && ramTotal >= 32768;
    const isMidRange = vramTotal >= 8192 && cpuCores >= 6 && ramTotal >= 16384;

    return [
      {
        tier: 'low',
        label: 'Desempenho (Baixo)',
        description: 'Prioriza FPS estável. Ideal para monitores 60-75Hz, jogos competitivos e hardware modesto.',
        settings: generateLowSettings(isHighEnd, isMidRange, vramTotal, cpuCores),
      },
      {
        tier: 'medium',
        label: 'Equilibrado (Médio)',
        description: 'Bom equilíbrio entre qualidade visual e performance. Recomendado para a maioria dos setups.',
        settings: generateMediumSettings(isHighEnd, isMidRange, vramTotal, cpuCores),
      },
      {
        tier: 'high',
        label: 'Qualidade (Alto)',
        description: 'Máxima fidelidade visual. Requer hardware potente (VRAM 16GB+, 12+ cores, 32GB+ RAM).',
        settings: generateHighSettings(isHighEnd, isMidRange, vramTotal, cpuCores),
      },
    ];
  }, [hardware]);

  const selectedRec = recommendations.find(r => r.tier === selectedTier);

  const handleApply = async () => {
    if (!config || !selectedRec) return;

    setApplying(true);
    try {
      const newConfig = JSON.parse(JSON.stringify(config)) as VodkaConfig;

      for (const [key, value] of Object.entries(selectedRec.settings)) {
        if (key in newConfig.picture) {
          (newConfig.picture as Record<string, any>)[key] = value;
        } else if (key in newConfig.untested) {
          (newConfig.untested as Record<string, any>)[key] = value;
        }
      }

      const path = SettingsService.getSettingsFilePath();
      if (path) {
        const { ConfigService } = await import('@services/ConfigService');
        await ConfigService.saveIniFile(path, newConfig);
        setApplied(true);
        setTimeout(() => setApplied(false), 3000);
      }
    } catch (e) {
      console.error('Failed to apply recommendations', e);
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 p-6 text-center">
        <div className="inline-block w-16 h-16 animate-spin border-2 border-vodka-purple border-t border-transparent rounded-full mx-auto"></div>
        <p className="text-sm text-vodka-muted mt-3">Detectando hardware do sistema...</p>
      </div>
    );
  }

  if (!hardware) {
    return (
      <div className="p-6 bg-vodka-danger/10 rounded-lg text-vodka-danger text-sm text-center">
        <Icon name="alert" className="w-6 h-6 mx-auto mb-2" />
        <p>Não foi possível obter informações do hardware.</p>
        <p className="mt-1">Verifique se o backend Tauri está rodando.</p>
      </div>
    );
  }

  const formatBytes = (mb: number) => {
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${mb} MB`;
  };

  const gpuMemoryGB = (hardware.gpuMemoryTotal / 1024).toFixed(1);
  const ramGB = (hardware.ramTotal / 1024).toFixed(1);
  const vramGB = (hardware.vramTotal / 1024).toFixed(1);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="page-head">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Icon name="cpu" className="w-6 h-6 text-vodka-purple" />
            Meu PC
          </h1>
          <p className="page-meta">Especificações do seu hardware e recomendações de configuração VODKA</p>
        </div>
      </header>

      {/* Your PC Specs */}
      <section className="bg-vodka-gray-800/30 rounded-lg p-5">
        <h2 className="section-title flex items-center gap-2 mb-4">
          <Icon name="gpu" className="w-5 h-5 text-vodka-orange" />
          Seu Hardware
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SpecCard
            icon="gpu"
            label="GPU"
            value={hardware.gpuName}
            detail={`${gpuMemoryGB} GB VRAM • ${hardware.gpuUtilization}% uso • ${hardware.gpuTemperature}°C`}
            highlight={vramGB}
          />
          <SpecCard
            icon="cpu"
            label="CPU"
            value={hardware.cpuName}
            detail={`${hardware.cpuCores}C / ${hardware.cpuThreads}T • ${hardware.cpuUtilization}% uso • ${hardware.cpuTemperature}°C`}
            highlight={`${hardware.cpuCores} núcleos`}
          />
          <SpecCard
            icon="ram"
            label="RAM"
            value={`${ramGB} GB`}
            detail={`Livre: ${formatBytes(hardware.ramFree)} • ${hardware.ramUsed} MB em uso`}
            highlight={ramGB}
          />
          <SpecCard
            icon="cpu"
            label="VRAM Dedicada"
            value={`${vramGB} GB`}
            detail={`Livre: ${formatBytes(hardware.vramFree)} • ${hardware.vramUsed} MB em uso`}
            highlight={`${((hardware.vramUsed / hardware.vramTotal) * 100).toFixed(0)}% ocupada`}
          />
        </div>
      </section>

      {/* Recommendations */}
      <section>
        <div className="section-head mb-4">
          <h2 className="section-title flex items-center gap-2">
            <Icon name="spark" className="w-5 h-5 text-vodka-purple" />
            Recomendado para seu PC
          </h2>
          <span className="section-desc">Escolha o perfil e aplique nas configurações</span>
        </div>

        {/* Tier Selector — cards clicáveis */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6" role="tablist">
          {recommendations.map((rec) => (
            <TierOption
              key={rec.tier}
              rec={rec}
              selected={selectedTier === rec.tier}
              onClick={() => setSelectedTier(rec.tier)}
            />
          ))}
        </div>

        {/* Selected Tier Details */}
        {selectedRec && (
          <div className="bg-vodka-gray-800/30 rounded-lg p-5 border border-vodka-gray-600/30">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-vodka-text">{selectedRec.label}</h3>
                <p className="text-vodka-muted mt-1">{selectedRec.description}</p>
              </div>
              <button
                type="button"
                onClick={handleApply}
                disabled={applying}
                className="btn primary btn-launch whitespace-nowrap"
              >
                <Icon name={applying ? 'refresh' : 'check'} className={applying ? 'animate-spin' : ''} />
                {applying ? 'Aplicando...' : applied ? 'Aplicado!' : 'Aplicar Configurações'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              {Object.entries(selectedRec.settings).map(([key, value]) => (
                <div key={key} className="tile flex items-center justify-between gap-2">
                  <span className="text-vodka-muted truncate">{key}</span>
                  <span className="font-mono text-vodka-text whitespace-nowrap">{String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Resumo rápido de todos os perfis */}
        <div className="mt-8 bg-vodka-gray-800/30 rounded-lg p-4 border border-vodka-gray-600/30">
          <h2 className="section-title flex items-center gap-2 mb-3">
            <Icon name="cpu" className="w-5 h-5 text-vodka-purple" />
            Comparativo de perfis
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {recommendations.map((rec) => (
              <div
                key={rec.tier}
                className={`rounded-lg border p-3 ${
                  selectedTier === rec.tier
                    ? 'border-vodka-purple/50 bg-vodka-purple/5'
                    : 'border-vodka-gray-600/30'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                    rec.tier === 'low' ? 'bg-green-500/20 text-green-400' :
                    rec.tier === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-purple-500/20 text-purple-400'
                  }`}>
                    {rec.label}
                  </span>
                  {selectedTier === rec.tier && (
                    <Icon name="check" className="w-4 h-4 text-vodka-purple ml-auto" />
                  )}
                </div>
                <p className="text-xs text-vodka-muted mb-3">{rec.description}</p>
                <div className="space-y-1 text-xs">
                  {Object.entries(rec.settings).slice(0, 6).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <span className="text-vodka-muted truncate pr-2">{key}</span>
                      <span className="font-mono text-vodka-text whitespace-nowrap">{String(value)}</span>
                    </div>
                  ))}
                  {Object.keys(rec.settings).length > 6 && (
                    <p className="text-xs text-vodka-muted text-center mt-2">
                      +{Object.keys(rec.settings).length - 6} configurações...
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Note */}
      <div className="notice flex items-start gap-2.5">
        <Icon name="info" className="w-4 h-4 mt-0.5 flex-none text-vodka-orange" />
        <div>
          <h3 className="section-title text-vodka-text mb-1">Como funcionam as recomendações</h3>
          <p className="text-sm text-vodka-muted">
            As configurações são baseadas na análise de benchmarks do VODKA (<code className="font-mono">analise.txt</code>)
            e adaptadas ao seu hardware detectado. <strong className="text-vodka-text">Baixo</strong> prioriza FPS,
            <strong className="text-vodka-text">Médio</strong> equilibra qualidade/performance,
            <strong className="text-vodka-text">Alto</strong> maximiza fidelidade visual.
            Após aplicar, vá na aba <strong>Gráficos</strong> para ajustes finos.
          </p>
        </div>
      </div>
    </div>
  );
};

const TierOption: React.FC<TierOptionProps> = ({ rec, selected, onClick }) => {
  const tierColors = {
    low: { bg: 'bg-green-500/10', border: 'border-green-500/30', text: 'text-green-400', dot: 'bg-green-500' },
    medium: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-400', dot: 'bg-yellow-500' },
    high: { bg: 'bg-purple-500/10', border: 'border-purple-500/30', text: 'text-purple-400', dot: 'bg-purple-500' },
  };

  const colors = tierColors[rec.tier];

  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`flex flex-col gap-3 rounded-lg border p-4 transition-all cursor-pointer ${
        selected
          ? `${colors.border} ${colors.bg} shadow-lg`
          : 'border-vodka-gray-600/30 hover:border-vodka-purple/50 hover:bg-vodka-purple/5'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className={`px-2 py-0.5 rounded text-xs font-bold ${colors.text}`}>{rec.label}</span>
        {selected && <span className="ml-auto w-2 h-2 rounded-full" className={colors.dot} />}
      </div>
      <p className="text-xs text-vodka-muted leading-relaxed">{rec.description}</p>
      <div className="mt-auto pt-2 border-t border-t-vodka-gray-600/20">
        <span className="text-xs font-mono text-vodka-muted">
          {Object.keys(rec.settings).length} configurações
        </span>
      </div>
    </button>
  );
};

const SpecCard: React.FC<SpecCardProps> = ({ icon, label, value, detail, highlight }) => (
  <div className="tile flex flex-col">
    <div className="flex items-center gap-2 mb-2">
      <span className="text-vodka-orange"><Icon name={icon} className="w-5 h-5" /></span>
      <span className="field-label">{label}</span>
    </div>
    <div className="text-xl font-bold text-vodka-text mb-1">{value}</div>
    <div className="text-xs text-vodka-muted mb-2">{detail}</div>
    <div className="mt-auto px-2 py-1 bg-vodka-purple/10 rounded text-xs font-medium text-vodka-purple">
      {highlight}
    </div>
  </div>
);

// Generate settings for each tier based on hardware class
function generateLowSettings(isHighEnd: boolean, isMidRange: boolean, vramMB: number, _cpuCores: number) {
  const base = {
    // Resolução e scaling
    'r.RenderTargetScale': isHighEnd ? 0.85 : isMidRange ? 0.75 : 0.65,
    'r.ScreenPercentage': isHighEnd ? 85 : isMidRange ? 75 : 65,

    // Sombras - desabilita ou baixa
    'r.ShadowQuality': 0,
    'r.Shadow.CSM.MaxCascades': 1,
    'r.Shadow.RadiusThreshold': 0.01,

    // Texturas - baixa
    'r.Streaming.MipBias': 2.0,
    'r.MaxAnisotropy': 2,
    'r.TextureStreaming': 0,

    // Efeitos - desabilita
    'r.BloomQuality': 0,
    'r.DepthOfFieldQuality': 0,
    'r.MotionBlurQuality': 0,
    'r.AmbientOcclusionLevels': 0,
    'r.LensFlareQuality': 0,
    'r.SceneColorFringeQuality': 0,

    // Folhagem
    'foliage.LODDistanceScale': 0.5,
    'grass.DensityScale': 0.3,

    // LODs agressivos
    'r.StaticMeshLODDistanceScale': 0.5,
    'r.SkeletalMeshLODBias': 2,

    // Partículas
    'r.ParticleLODBias': 2,

    // Reflexos
    'r.ReflectionQuality': 0,
    'r.RayTracing': 0,

    // Anti-aliasing
    'r.PostProcessAAQuality': 2,
  };

  if (vramMB < 8192) {
    return { ...base, 'r.Streaming.PoolSize': Math.floor(vramMB * 0.6) };
  }
  return base;
}

function generateMediumSettings(isHighEnd: boolean, _isMidRange: boolean, vramMB: number, _cpuCores: number) {
  const base = {
    // Resolução e scaling
    'r.RenderTargetScale': isHighEnd ? 1.0 : 0.9,
    'r.ScreenPercentage': isHighEnd ? 100 : 90,

    // Sombras - médio
    'r.ShadowQuality': 3,
    'r.Shadow.CSM.MaxCascades': 4,
    'r.Shadow.RadiusThreshold': 0.05,
    'r.Shadow.DistanceScale': 1.0,

    // Texturas - médio/alto
    'r.Streaming.MipBias': 0.5,
    'r.MaxAnisotropy': 8,
    'r.TextureStreaming': 1,

    // Efeitos - habilitados
    'r.BloomQuality': 4,
    'r.DepthOfFieldQuality': 2,
    'r.MotionBlurQuality': 2,
    'r.AmbientOcclusionLevels': 2,
    'r.LensFlareQuality': 2,
    'r.SceneColorFringeQuality': 1,

    // Folhagem
    'foliage.LODDistanceScale': 1.0,
    'grass.DensityScale': 0.8,

    // LODs equilibrados
    'r.StaticMeshLODDistanceScale': 1.0,
    'r.SkeletalMeshLODBias': 0,

    // Partículas
    'r.ParticleLODBias': 0,

    // Reflexos
    'r.ReflectionQuality': 3,
    'r.RayTracing': isHighEnd ? 1 : 0,
    'r.RayTracing.GlobalIllumination': isHighEnd ? 1 : 0,
    'r.RayTracing.Reflections': isHighEnd ? 1 : 0,
    'r.RayTracing.Shadows': isHighEnd ? 1 : 0,

    // Anti-aliasing
    'r.PostProcessAAQuality': 4,
    'r.TemporalAA.Upsampling': 1,
    'r.TemporalAA.Algorithm': 1,

    // Water
    'r.Water.SingleLayer.ReflectionQuality': 2,
    'r.Water.SingleLayer.RefractionQuality': 2,
  };

  if (vramMB >= 12288) {
    return { ...base, 'r.Streaming.PoolSize': Math.floor(vramMB * 0.8) };
  }
  if (vramMB >= 8192) {
    return { ...base, 'r.Streaming.PoolSize': Math.floor(vramMB * 0.7) };
  }
  return { ...base, 'r.Streaming.PoolSize': Math.floor(vramMB * 0.6) };
}

function generateHighSettings(isHighEnd: boolean, _isMidRange: boolean, vramMB: number, _cpuCores: number) {
  const base = {
    // Resolução nativa
    'r.RenderTargetScale': 1.0,
    'r.ScreenPercentage': 100,

    // Sombras - máximo
    'r.ShadowQuality': 5,
    'r.Shadow.CSM.MaxCascades': 6,
    'r.Shadow.RadiusThreshold': 0.01,
    'r.Shadow.DistanceScale': 1.5,
    'r.Shadow.MaxResolution': 4096,
    'r.Shadow.CSM.TransitionScale': 1.0,

    // Texturas - máximo
    'r.Streaming.MipBias': 0,
    'r.MaxAnisotropy': 16,
    'r.TextureStreaming': 1,
    'r.Streaming.PoolSize': Math.floor(vramMB * 0.9),
    'r.Streaming.MaxTempMemoryAllowed': 128,
    'r.Streaming.MaxEffectiveScreenSize': 0,

    // Efeitos - máximo
    'r.BloomQuality': 5,
    'r.DepthOfFieldQuality': 4,
    'r.MotionBlurQuality': 4,
    'r.AmbientOcclusionLevels': 3,
    'r.LensFlareQuality': 3,
    'r.SceneColorFringeQuality': 2,
    'r.EyeAdaptationQuality': 2,

    // Folhagem - máximo
    'foliage.LODDistanceScale': 2.0,
    'grass.DensityScale': 1.5,
    'grass.MaxDensityScale': 2.0,

    // LODs - mínimo
    'r.StaticMeshLODDistanceScale': 2.0,
    'r.SkeletalMeshLODBias': -1,

    // Partículas - máximo
    'r.ParticleLODBias': -1,

    // Reflexos - RT completo
    'r.ReflectionQuality': 4,
    'r.RayTracing': 1,
    'r.RayTracing.GlobalIllumination': 1,
    'r.RayTracing.Reflections': 1,
    'r.RayTracing.Shadows': 1,
    'r.RayTracing.AmbientOcclusion': 1,
    'r.RayTracing.Denoiser': 1,

    // Anti-aliasing - TAAU alto
    'r.PostProcessAAQuality': 6,
    'r.TemporalAA.Upsampling': 1,
    'r.TemporalAA.Algorithm': 1,
    'r.TemporalAA.HistorySize': 64,

    // Water - máximo
    'r.Water.SingleLayer.ReflectionQuality': 3,
    'r.Water.SingleLayer.RefractionQuality': 3,
    'r.Water.Tessellation': 1,

    // Character quality
    'r.CharacterQuality': 3,
    'r.HairStrandsQuality': isHighEnd ? 2 : 1,

    // Volumetric
    'r.VolumetricFog': 1,
    'r.VolumetricFog.GridSize': 128,

    // Lumen (GI)
    'r.Lumen.DiffuseIndirect': isHighEnd ? 1 : 0,
    'r.Lumen.Reflections': isHighEnd ? 1 : 0,

    // Virtual Shadow Maps
    'r.Shadow.Virtual.Enable': isHighEnd ? 1 : 0,
    'r.Shadow.Virtual.MaxResolution': 4096,
  };

  // Adjust for non-high-end hardware
  if (!isHighEnd) {
    return {
      ...base,
      'r.RayTracing': 0,
      'r.RayTracing.GlobalIllumination': 0,
      'r.RayTracing.Reflections': 0,
      'r.RayTracing.Shadows': 0,
      'r.Lumen.DiffuseIndirect': 0,
      'r.Lumen.Reflections': 0,
      'r.Shadow.Virtual.Enable': 0,
      'r.HairStrandsQuality': 0,
      'r.VolumetricFog': 0,
    };
  }
  return base;
}

export default MyPCPanel;