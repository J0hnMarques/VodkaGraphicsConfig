import React, { useState } from 'react';
import type { VodkaConfig } from '@types/config';
import { getValue } from '@services/configUtils';
import { getMeta, displayValue } from '@types/metadata';

interface AdvancedPanelProps {
  config: VodkaConfig | null;
  onPictureChange: (key: string, value: any) => void;
  onUntestedChange: (key: string, value: any) => void;
}

/**
 * Presets baseados nos dados documentados da análise (analise.txt).
 * Quality = preset pessoal, Normal = console XSX, Performance = economia.
 */
const PRESETS: Record<'quality' | 'normal' | 'performance', {
  name: string;
  description: string;
  basis: 'preset-analise' | 'console-xsx' | 'economia';
  settings: Record<string, string | number>;
}> = {
  quality: {
    name: 'Quality',
    description: 'Máxima qualidade visual com os ajustes que realmente fazem diferença (documentados na análise).',
    basis: 'preset-analise',
    settings: {
      lod_scale: 1.5,
      imposter_quality: 'high',
      tree_tessellation_enabled: 'on',
      pom_quality: 'ultra',
      vehicle_lod_bias: 0.5,
      directional_shadow_quality: 'ultra',
      shadow_soft_shadows: 'ultra',
      rt_lod_light_shadows: 'on',
      shadow_long_shadows: 'on',
      global_illumination_quality: 'high',
      timecycle_quality: 'high',
      volumetrics_lighting_quality: 'low',
      subsurface_scatter_quality: 'ultra',
      water_quality: 'ultra',
      water_reflection_res_x: 1024,
      water_reflection_res_y: 512,
      water_tessellation_quality: 'high',
      texture_streaming_quality: 'high',
      max_tex_upgrades_per_frame: 20,
      tex_lod_scale_global: 1.5,
      tex_lod_scale_buildings: 1.5,
      tex_lod_scale_hd: 1.5,
      tex_lod_scale_mat_high: 0.375,
      decal_quality: 'ultra',
      fur_display_quality: 'high',
      weapon_max_texture_quality: 'high',
      desired_fps: 60,
      map_msaa: 'on',
    },
  },
  normal: {
    name: 'Normal (Console XSX)',
    description: 'Valores de referência do Xbox Series X. Equilíbrio qualidade/desempenho.',
    basis: 'console-xsx',
    settings: {
      lod_scale: 1,
      imposter_quality: 'medium',
      small_cull_threshold: 1,
      tree_tessellation_enabled: 'off',
      pom_quality: 'medium',
      vehicle_lod_bias: 0,
      directional_shadow_quality: 'high',
      shadow_soft_shadows: 'high',
      rt_lod_light_shadows: 'off',
      shadow_long_shadows: 'off',
      global_illumination_quality: 'medium',
      timecycle_quality: 'medium',
      volumetrics_lighting_quality: 'medium',
      subsurface_scatter_quality: 'medium',
      water_quality: 'high',
      water_reflection_res_x: 512,
      water_reflection_res_y: 256,
      water_tessellation_quality: 'low',
      texture_streaming_quality: 'medium',
      max_tex_upgrades_per_frame: 5,
      tex_lod_scale_global: 1,
      tex_lod_scale_buildings: 1,
      tex_lod_scale_hd: 1,
      tex_lod_scale_mat_high: 0.25,
      decal_quality: 'high',
      fur_display_quality: 'medium',
      weapon_max_texture_quality: 'medium',
      desired_fps: 30,
      map_msaa: 'off',
    },
  },
  performance: {
    name: 'Performance',
    description: 'Focado em ganho de quadros e economia de VRAM (economia pequena, documentada).',
    basis: 'economia',
    settings: {
      lod_scale: 0.75,
      imposter_quality: 'medium',
      small_cull_threshold: 4,
      tree_tessellation_enabled: 'off',
      pom_quality: 'medium',
      vehicle_lod_bias: 0,
      directional_shadow_quality: 'low',
      shadow_soft_shadows: 'high',
      shadow_grass_shadows: 'low',
      rt_lod_light_shadows: 'off',
      shadow_long_shadows: 'off',
      global_illumination_quality: 'medium',
      timecycle_quality: 'medium',
      volumetrics_lighting_quality: 'medium',
      subsurface_scatter_quality: 'medium',
      water_quality: 'high',
      water_reflection_res_x: 512,
      water_reflection_res_y: 256,
      water_tessellation_quality: 'low',
      texture_streaming_quality: 'medium',
      max_tex_upgrades_per_frame: 20,
      tex_lod_scale_global: 1,
      tex_lod_scale_buildings: 1,
      tex_lod_scale_hd: 1,
      tex_lod_scale_mat_high: 0.25,
      decal_quality: 'high',
      fur_display_quality: 'medium',
      weapon_max_texture_quality: 'medium',
      desired_fps: 30,
      map_msaa: 'off',
    },
  },
};

const presetBasisLabel: Record<typeof PRESETS.quality.basis, string> = {
  'preset-analise': 'Preset pessoal documentado',
  'console-xsx': 'Referência Xbox Series X',
  'economia': 'Foco em FPS/VRAM',
};

interface PreviewRow {
  key: string;
  label: string;
  current: string;
  next: string;
}

export const AdvancedPanel: React.FC<AdvancedPanelProps> = ({
  config,
  onPictureChange,
  onUntestedChange,
}) => {
  const [preview, setPreview] = useState<{ presetKey: keyof typeof PRESETS; rows: PreviewRow[] } | null>(null);
  const [applying, setApplying] = useState(false);

  if (!config) return null;

  const buildPreview = (presetKey: keyof typeof PRESETS) => {
    const preset = PRESETS[presetKey];
    const rows: PreviewRow[] = [];
    for (const [key, value] of Object.entries(preset.settings)) {
      const meta = getMeta(key);
      if (!meta) continue;
      const current = getValue(config, meta.section, key);
      const norm = (v: unknown) => (v === undefined || v === null || v === '' || v === 'default' ? 'default' : String(v));
      if (norm(current) !== norm(value)) {
        rows.push({
          key,
          label: meta.label,
          current: displayValue(current),
          next: displayValue(value),
        });
      }
    }
    setPreview({ presetKey, rows });
  };

  const applyPreset = () => {
    if (!preview) return;
    setApplying(true);
    const preset = PRESETS[preview.presetKey];
    for (const [key, value] of Object.entries(preset.settings)) {
      const meta = getMeta(key);
      if (!meta) continue;
      if (meta.section === 'picture') {
        onPictureChange(key, value);
      } else {
        onUntestedChange(key, value);
      }
    }
    setApplying(false);
    setPreview(null);
  };

  const resetAll = () => {
    buildPreview('normal');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Configurações Avançadas</h2>
          <p className="text-vodka-muted mt-1">
            Presets, comparações e ferramentas de diagnóstico
          </p>
        </div>
      </div>

      {/* Presets */}
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map(key => {
          const preset = PRESETS[key];
          return (
            <div key={key} className="card hover:border-vodka-orange/50 transition-colors">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-lg">{preset.name}</h3>
                  <p className="text-xs text-vodka-muted mt-1">{preset.description}</p>
                </div>
                <div className={`w-3 h-3 rounded-full ${
                  key === 'quality' ? 'bg-purple-500' :
                  key === 'normal' ? 'bg-blue-500' : 'bg-green-500'
                }`} aria-hidden />
              </div>

              <div className="text-[10px] uppercase tracking-wide text-vodka-muted mb-3">
                {presetBasisLabel[preset.basis]}
              </div>

              <div className="space-y-1.5 text-sm text-vodka-muted mb-4 max-h-40 overflow-hidden">
                {Object.entries(preset.settings).slice(0, 6).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="truncate">{getMeta(k)?.label ?? k}</span>
                    <span className="font-mono text-vodka-text shrink-0">{displayValue(v)}</span>
                  </div>
                ))}
                <span className="text-vodka-orange text-xs block">
                  + {Object.keys(preset.settings).length - 6} mais…
                </span>
              </div>

              <button
                onClick={() => buildPreview(key)}
                className="w-full py-2 rounded-lg font-medium transition-all bg-vodka-borders hover:bg-gray-600 text-white"
              >
                Visualizar alterações
              </button>
            </div>
          );
        })}
      </div>

      {/* Pré-visualização de aplicação */}
      {preview && (
        <div className="card border-vodka-orange/40 bg-vodka-orange/5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <span aria-hidden>🔍</span> Aplicar preset: {PRESETS[preview.presetKey].name}
              </h3>
              <p className="text-xs text-vodka-muted mt-1">
                {preview.rows.length} configurações serão alteradas. Nada é aplicado até você confirmar.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={applyPreset}
                disabled={applying}
                className="btn-primary text-sm"
              >
                {applying ? 'Aplicando…' : 'Confirmar aplicação'}
              </button>
              <button
                onClick={() => setPreview(null)}
                className="btn-secondary text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                  <th className="pb-2 font-medium">Configuração</th>
                  <th className="pb-2 font-medium">Valor atual</th>
                  <th className="pb-2 font-medium">Novo valor</th>
                </tr>
              </thead>
              <tbody className="text-vodka-text">
                {preview.rows.map(r => (
                  <tr key={r.key} className="border-b border-vodka-borders/50">
                    <td className="py-2">
                      <div className="font-medium">{r.label}</div>
                      <div className="text-[10px] font-mono text-vodka-muted">{r.key}</div>
                    </td>
                    <td className="py-2 font-mono text-vodka-muted">{r.current}</td>
                    <td className="py-2 font-mono text-vodka-orange font-semibold">{r.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.rows.some(r => r.key === 'lod_scale') && (
            <p className="text-xs text-amber-400 mt-3">
              ⚠ lod_scale em 1.5 é o ajuste com maior ganho visual, mas aumenta o tempo de quadro em ~2–4 ms.
            </p>
          )}
        </div>
      )}

      {/* Comparativo de desempenho (estimativas) */}
      <div className="card">
        <h3 className="font-semibold mb-1 flex items-center gap-2">
          <span aria-hidden>📊</span> Comparativo de Desempenho
        </h3>
        <p className="text-xs text-vodka-muted mb-4">
          <strong className="text-vodka-text">Estimativas</strong> baseadas em benchmarks documentados
          (RTX 3080 10GB, 4K). Não são medições do seu hardware.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                <th className="pb-2 font-medium">Cena</th>
                <th className="pb-2 font-medium text-center">Normal</th>
                <th className="pb-2 font-medium text-center">Quality</th>
                <th className="pb-2 font-medium text-center">Performance</th>
              </tr>
            </thead>
            <tbody className="text-vodka-text">
              {[
                ['Dense City', '39 FPS', '34 FPS', '40 FPS'],
                ['City at Noon', '45 FPS', '41 FPS', '47 FPS'],
                ['Skyline', '43 FPS', '39 FPS', '45 FPS'],
                ['Shadow Edges', '42 FPS', '38 FPS', '45 FPS'],
              ].map(([scene, normal, quality, perf]) => (
                <tr key={scene} className="border-b border-vodka-borders/50">
                  <td className="py-2">{scene}</td>
                  <td className="text-center font-mono">{normal}</td>
                  <td className="text-center font-mono text-purple-400">{quality}</td>
                  <td className="text-center font-mono text-green-400">{perf}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2 font-medium">VRAM (Dense City)</td>
                <td className="text-center font-mono">10.70 GB</td>
                <td className="text-center font-mono text-purple-400">11.46 GB</td>
                <td className="text-center font-mono text-green-400">10.70 GB</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* VRAM Traps */}
      <div className="card border-amber-500/30 bg-amber-500/5">
        <h3 className="font-semibold mb-3 flex items-center gap-2 text-amber-400">
          <span aria-hidden>⚠️</span> Armadilhas de VRAM — evite
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { key: 'local_shadow_quality = ultra', cost: '+2,2 GB VRAM', effect: 'Visualmente idêntico ao High' },
            { key: 'lod_scale = 2.0 ou 4.0', cost: '+222 a +668 MB VRAM', effect: '+4,7 a +14,5 ms de quadro' },
            { key: 'global_illumination_quality = ultra', cost: '+156 MB VRAM', effect: '+5,1 ms (externo, idêntico)' },
            { key: 'water_simulation_quality = ultra', cost: '+400 MB VRAM', effect: 'Visualmente idêntico ao High' },
            { key: 'deepsurface_quality = ultra', cost: '+370 MB VRAM', effect: 'Só visível deformando areia/terra' },
            { key: 'volumetrics_raymarch_resolution_unclamped = on', cost: '+270 MB VRAM', effect: '+0,6 ms, névoa pior' },
          ].map((trap, i) => (
            <div key={i} className="p-3 bg-vodka-darker/50 rounded-lg">
              <div className="font-mono text-sm text-amber-400 mb-1">{trap.key}</div>
              <div className="text-xs text-vodka-muted flex flex-wrap gap-x-4 gap-y-1">
                <span>Custo: {trap.cost}</span>
                <span>Efeito: {trap.effect}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reset */}
      <div className="card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center" aria-hidden>
            <span className="text-red-400">↩️</span>
          </div>
          <div>
            <p className="font-medium">Restaurar padrões console XSX</p>
            <p className="text-xs text-vodka-muted">
              Aplica o preset Normal (valores de referência XSX)
            </p>
          </div>
        </div>
        <button onClick={resetAll} className="btn-secondary text-sm">
          Visualizar restauração
        </button>
      </div>
    </div>
  );
};
