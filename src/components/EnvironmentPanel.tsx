import React, { useState, useEffect, useMemo } from 'react';
import { EnvOverrides } from '@services/EnvOverrides';

interface EnvVarDef {
  name: string;
  description: string;
  type: string;
  example: string;
  requiresRestart: boolean;
}

const ENV_VARS: EnvVarDef[] = [
  { name: 'LARP_RESOLUTION', description: 'Força resolução específica (sobrescreve settings.ini).', type: 'string', example: '2560x1440', requiresRestart: true },
  { name: 'LARP_FRAME_RATE', description: 'Força limite de FPS (sobrescreve settings.ini).', type: 'integer', example: '60', requiresRestart: false },
  { name: 'LARP_UPSCALER', description: 'Força upscaler (sobrescreve settings.ini).', type: 'string', example: 'dlss', requiresRestart: false },
  { name: 'LARP_UPSCALER_SCALE', description: 'Força modo do upscaler (sobrescreve settings.ini).', type: 'string', example: 'balanced', requiresRestart: false },
  { name: 'LARP_SHARPENING', description: 'Força nitidez do upscaler (0.0 a 1.0).', type: 'float', example: '0.3', requiresRestart: false },
  { name: 'LARP_SHARPENER', description: 'Força filtro de nitidez DLSS.', type: 'string', example: 'rcas', requiresRestart: false },
  { name: 'LARP_RR', description: 'Força Ray Reconstruction DLSS.', type: 'string', example: 'on', requiresRestart: false },
  { name: 'LARP_FRAME_GENERATION', description: 'Força multiplicador de frame generation.', type: 'string', example: '2x', requiresRestart: false },
  { name: 'LARP_FRAME_GENERATOR', description: 'Força gerador de quadros.', type: 'string', example: 'dlss', requiresRestart: false },
  { name: 'LARP_REFLEX', description: 'Força modo NVIDIA Reflex.', type: 'string', example: 'boost', requiresRestart: false },
  { name: 'LARP_TEXTURE_DETAIL', description: 'Força nível de detalhe de texturas.', type: 'string', example: 'full', requiresRestart: false },
  { name: 'LARP_DRAW_SCALE', description: 'Força escala de distância de desenho.', type: 'string', example: '80%', requiresRestart: false },
  { name: 'LARP_CROWD_DENSITY', description: 'Força densidade de pedestres.', type: 'string', example: '85%', requiresRestart: false },
  { name: 'LARP_TRAFFIC_DENSITY', description: 'Força densidade de tráfego.', type: 'string', example: '75%', requiresRestart: false },
  { name: 'LARP_DISPLAY_MODE', description: 'Força modo de exibição.', type: 'string', example: 'borderless', requiresRestart: true },
  { name: 'LARP_HDR', description: 'Força HDR10.', type: 'string', example: 'on', requiresRestart: true },
  { name: 'LARP_FIRST_PERSON', description: 'Força primeira pessoa.', type: 'string', example: 'on', requiresRestart: false },
  { name: 'LARP_PANEL_SCALE', description: 'Força escala do overlay de desempenho.', type: 'string', example: '100%', requiresRestart: false },
  { name: 'LARP_HDR_PAPER_WHITE', description: 'Força o branco de referência do HDR (nits).', type: 'string', example: '250', requiresRestart: true },
  { name: 'LARP_FRAME_WARP_MAX_DEG', description: 'Limite de rotação para o frame warp (graus).', type: 'float', example: '30', requiresRestart: false },
  { name: 'LARP_VIGNETTE', description: 'Força a vinheta de tela.', type: 'string', example: 'off', requiresRestart: false },
  { name: 'LARP_AIM_VIGNETTE', description: 'Força a vinheta ao mirar.', type: 'string', example: 'off', requiresRestart: false },
  { name: 'LARP_DARK_EDGES', description: 'Força o escurecimento das bordas.', type: 'string', example: 'off', requiresRestart: false },
  { name: 'LARP_DEPTH_OF_FIELD', description: 'Força a profundidade de campo.', type: 'string', example: 'off', requiresRestart: false },
  { name: 'LARP_HEAT_HAZE', description: 'Força a distorção de calor.', type: 'string', example: 'off', requiresRestart: false },
];

const loadStored = (): Record<string, string> => EnvOverrides.get();

const writeClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const EnvironmentPanel: React.FC = () => {
  const [envVars, setEnvVars] = useState<Record<string, string>>(loadStored);
  const [appliedVars, setAppliedVars] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    EnvOverrides.save(envVars);
  }, [envVars]);

  const setEnvVar = (name: string, value: string) => {
    setEnvVars(prev => {
      const next = { ...prev };
      if (value.trim()) next[name] = value.trim();
      else delete next[name];
      return next;
    });
  };

  const detectApplied = async () => {
    const stored = loadStored();
    const detected: Record<string, string> = {};
    for (const env of ENV_VARS) {
      const val = (import.meta.env as Record<string, string>)[env.name];
      if (val) detected[env.name] = val;
    }
    // Em ambiente Tauri/desktop o import.meta.env não carrega LARP_*.
    // Detecta apenas o que já está definido no ambiente do processo.
    for (const env of ENV_VARS) {
      if (stored[env.name] && !detected[env.name]) {
        // não está aplicado no ambiente — apenas configurado no app
      }
    }
    setAppliedVars(detected);
    if (Object.keys(detected).length === 0) {
      setMessage('Nenhuma variável LARP_* detectada no ambiente atual. As definições abaixo são aplicadas automaticamente ao iniciar o jogo por este app.');
    }
  };

  useEffect(() => {
    detectApplied();
  }, []);

  const exportScripts = useMemo(() => {
    const entries = Object.entries(envVars);
    const bat = '@echo off\n' + entries.map(([k, v]) => `set ${k}=${v}`).join('\n') + '\n';
    const ps1 = entries.map(([k, v]) => `$env:${k}="${v}"`).join('\n') + '\n';
    return { bat, ps1, count: entries.length };
  }, [envVars]);

  const activeCount = Object.keys(envVars).length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Variáveis de Ambiente</h2>
          <p className="text-vodka-muted mt-1">
            Overrides LARP_* aplicados em cada lançamento feito por este app — vencem o settings.ini
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={async () => {
              const ok = await writeClipboard(exportScripts.bat);
              setMessage(ok ? 'Script .bat copiado para a área de transferência.' : 'Não foi possível copiar.');
            }}
            className="btn-secondary text-sm"
          >
            Copiar .bat
          </button>
          <button
            onClick={async () => {
              const ok = await writeClipboard(exportScripts.ps1);
              setMessage(ok ? 'Script PowerShell copiado para a área de transferência.' : 'Não foi possível copiar.');
            }}
            className="btn-secondary text-sm"
          >
            Copiar .ps1
          </button>
        </div>
      </div>

      {message && (
        <div className="card border-vodka-orange/30 bg-vodka-orange/5">
          <p className="text-sm text-vodka-text flex items-center gap-2">
            <span aria-hidden>💡</span> {message}
          </p>
        </div>
      )}

      {/* Resumo */}
      <div className="card grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 bg-vodka-darker/50 rounded-lg">
          <div className="text-xs uppercase tracking-wide text-vodka-muted">Configuradas no app</div>
          <div className="text-lg font-semibold text-vodka-orange">{activeCount} de {ENV_VARS.length}</div>
        </div>
        <div className="p-3 bg-vodka-darker/50 rounded-lg">
          <div className="text-xs uppercase tracking-wide text-vodka-muted">Detectadas no ambiente</div>
          <div className="text-lg font-semibold">{Object.keys(appliedVars).length}</div>
        </div>
        <div className="p-3 bg-vodka-darker/50 rounded-lg">
          <div className="text-xs uppercase tracking-wide text-vodka-muted">Status</div>
          <div className="text-sm font-medium text-vodka-muted">
            {activeCount > 0 ? 'Aplicadas no próximo lançamento' : 'Nenhuma variável definida'}
          </div>
        </div>
      </div>

      {/* Lista de variáveis */}
      <div className="card">
        <h3 className="font-semibold mb-1 flex items-center gap-2">
          <span aria-hidden>📋</span> Variáveis LARP_*
        </h3>
        <p className="text-xs text-vodka-muted mb-4">
          Defina um valor para cada variável. Ela é passada ao <code>vodka.exe</code> em cada
          lançamento feito por este app; o script (.bat/.ps1) serve para iniciar o jogo por fora.
        </p>

        <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
          {ENV_VARS.map(env => {
            const isActive = env.name in envVars;
            const currentValue = envVars[env.name] ?? '';
            const isApplied = appliedVars[env.name] !== undefined;
            return (
              <div
                key={env.name}
                className={`p-3 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-green-500/10 border border-green-500/30'
                    : 'bg-vodka-darker/50 hover:bg-vodka-card/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-mono text-sm text-vodka-orange">{env.name}</span>
                      {isActive && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-green-500/20 text-green-400 rounded">Ativa</span>
                      )}
                      {isApplied && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-blue-500/20 text-blue-400 rounded" title="Presente no ambiente atual">
                          No ambiente
                        </span>
                      )}
                      {env.requiresRestart && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-vodka-borders/60 text-vodka-muted rounded" title="Requer reiniciar o jogo para valer">
                          Reinício
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-vodka-muted">{env.description}</p>
                    <p className="text-[10px] font-mono text-vodka-muted/60 mt-1">Ex.: {env.example}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isActive ? (
                      <>
                        <span className="font-mono text-sm text-green-400 px-3 py-1 bg-vodka-borders rounded">
                          {currentValue}
                        </span>
                        <button
                          onClick={() => setEnvVar(env.name, '')}
                          className="text-sm px-2 py-1 rounded text-red-400 hover:bg-red-500/10"
                        >
                          Remover
                        </button>
                      </>
                    ) : (
                      <>
                        <input
                          type="text"
                          placeholder={env.example}
                          onChange={e => setEnvVar(env.name, e.target.value)}
                          className="input-field w-44 text-sm"
                          aria-label={`Valor para ${env.name}`}
                        />
                        <button
                          onClick={() => {
                            const input = document.querySelector<HTMLInputElement>(`input[aria-label="Valor para ${env.name}"]`);
                            if (input?.value.trim()) setEnvVar(env.name, input.value);
                          }}
                          className="btn-primary text-xs"
                        >
                          Definir
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Como funciona */}
      <div className="card border-vodka-orange/30 bg-vodka-orange/5">
        <h3 className="font-semibold mb-2 flex items-center gap-2 text-vodka-orange">
          <span aria-hidden>ℹ️</span> Como funcionam
        </h3>
        <ul className="space-y-1.5 text-sm text-vodka-text list-disc list-inside">
          <li>Variáveis <strong>LARP_*</strong> têm prioridade sobre o valor correspondente no settings.ini.</li>
          <li>Use para overrides temporários sem alterar o arquivo.</li>
          <li>Elas entram por último na linha de comando do jogo, em todo lançamento feito aqui.</li>
          <li>O script (.bat/.ps1) é só para quando você inicia o <code>vodka.exe</code> por fora.</li>
        </ul>
        <p className="text-xs text-vodka-muted mt-3">
          As definições são salvas neste aplicativo (localStorage) e enviadas ao backend a cada
          lançamento. Variáveis que o launcher controla (resolução, VSync, caminhos) são substituídas
          pelo seu valor, igual ao runtime oficial.
        </p>
      </div>
    </div>
  );
};
