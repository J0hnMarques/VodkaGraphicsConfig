import React, { useState, useCallback, useEffect } from 'react';
import { Sidebar } from '@components/Sidebar';
import { OverviewPanel } from '@components/OverviewPanel';
import { GraphicsPanel } from '@components/GraphicsPanel';
import { AdvancedPanel } from '@components/AdvancedPanel';
import { EnvironmentPanel } from '@components/EnvironmentPanel';
import { LaunchPanel } from '@components/LaunchPanel';
import { ToolsPanel } from '@components/ToolsPanel';
import { SettingsPanel } from '@components/SettingsPanel';
import { SetupScreen } from '@components/SetupScreen';
import { ConfigService } from '@services/ConfigService';
import { SettingsService } from '@services/SettingsService';
import type { VodkaConfig } from '@types/config';

type PanelKey = 'overview' | 'launch' | 'graphics' | 'performance' | 'advanced' | 'environment' | 'tools' | 'settings';

const App: React.FC = () => {
  const [activePanel, setActivePanel] = useState<PanelKey>('overview');
  const [config, setConfig] = useState<VodkaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const loadConfig = useCallback(async (path: string) => {
    try {
      setLoading(true);
      setError(null);

      // 1. Validate file
      const validation = await ConfigService.validateIniFile(path);
      if (!validation.valid) {
        throw new Error(validation.error || 'Arquivo inválido');
      }

      // 2. Load and parse INI via backend
      const result = await ConfigService.loadIniFile(path);

      // 3. Build VodkaConfig from parsed result
      const loadedConfig: VodkaConfig = {
        picture: result.picture as VodkaConfig['picture'],
        untested: result.untested as VodkaConfig['untested'],
      };

      // 4. Persist selected path in app settings
      SettingsService.saveSettings({ settingsFilePath: path });

      setConfig(loadedConfig);
      setHasChanges(false);
      showToast('Configuração carregada com sucesso', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao carregar configuração';
      setError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePathSelected = async (path: string) => {
    await loadConfig(path);
  };

  const saveConfig = useCallback(async () => {
    if (!config) return;

    try {
      setSaving(true);
      const currentPath = SettingsService.getSettingsFilePath();
      await ConfigService.saveIniFile(currentPath, config);
      setHasChanges(false);
      showToast('Configuração salva com sucesso', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar configuração';
      setError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  }, [config]);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const updatePictureConfig = useCallback((key: string, value: any) => {
    if (!config) return;
    setConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        picture: { ...(prev.picture as Record<string, any>), [key]: value } as typeof prev.picture,
      };
    });
    setHasChanges(true);
  }, [config]);

  const updateUntestedConfig = useCallback((key: string, value: any) => {
    if (!config) return;
    setConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        untested: { ...(prev.untested as Record<string, any>), [key]: value } as typeof prev.untested,
      };
    });
    setHasChanges(true);
  }, [config]);

  useEffect(() => {
    const storedPath = SettingsService.getSettingsFilePath();
    if (storedPath) {
      loadConfig(storedPath);
    } else {
      setLoading(false);
    }
  }, [loadConfig]);

  return (
    <div className="h-screen w-screen flex overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        activePanel={activePanel}
        onPanelChange={(panel) => setActivePanel(panel as PanelKey)}
        hasChanges={hasChanges}
      />

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="glass border-b border-vodka-borders px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-gradient">
              VODKA Graphics Control
            </h1>
            <p className="text-xs text-vodka-muted mt-0.5">
              Versão 1.0.0 • Port VODKA GTA 6
            </p>
          </div>

          <div className="flex items-center gap-3">
            {hasChanges && (
              <span className="px-2 py-1 text-xs bg-yellow-500/20 text-yellow-400 rounded-full animate-pulse-slow">
                Alterações não salvas
              </span>
            )}

            <button
              onClick={() => {
                const path = SettingsService.getSettingsFilePath();
                if (path) loadConfig(path);
              }}
              disabled={loading || saving}
              className="btn-secondary text-sm"
            >
              {loading ? 'Carregando...' : 'Recarregar'}
            </button>

            <button
              onClick={saveConfig}
              disabled={saving || !hasChanges || !config}
              className={`btn-primary text-sm ${!hasChanges || !config ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin w-8 h-8 border-2 border-vodka-orange border-t-transparent rounded-full" />
            </div>
          ) : !config ? (
            <SetupScreen onPathSelected={handlePathSelected} />
          ) : error ? (
            <div className="flex items-center justify-center h-full">
              <div className="card border-red-500/30 p-8 max-w-md text-center">
                <div className="text-red-400 text-lg font-semibold mb-2">Erro</div>
                <p className="text-vodka-muted">{error}</p>
                <button onClick={() => {
                  const path = SettingsService.getSettingsFilePath();
                  if (path) loadConfig(path);
                }} className="btn-primary mt-4">
                  Tentar Novamente
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="animate-fade-in max-w-7xl mx-auto">
                {activePanel === 'overview' && (
                  <OverviewPanel config={config} />
                )}
                {activePanel === 'launch' && (
                  <LaunchPanel />
                )}
                {activePanel === 'graphics' && (
                  <GraphicsPanel
                    config={config}
                    onPictureChange={updatePictureConfig}
                    onUntestedChange={updateUntestedConfig}
                  />
                )}
                {activePanel === 'performance' && (
                  <AdvancedPanel
                    config={config}
                    onPictureChange={updatePictureConfig}
                    onUntestedChange={updateUntestedConfig}
                  />
                )}
                {activePanel === 'advanced' && (
                  <AdvancedPanel
                    config={config}
                    onPictureChange={updatePictureConfig}
                    onUntestedChange={updateUntestedConfig}
                  />
                )}
                {activePanel === 'environment' && (
                  <EnvironmentPanel />
                )}
                {activePanel === 'tools' && (
                  <ToolsPanel
                    config={config}
                    onSave={saveConfig}
                    onReload={async () => {
                      const path = SettingsService.getSettingsFilePath();
                      if (path) await loadConfig(path);
                    }}
                  />
                )}
                {activePanel === 'settings' && (
                  <SettingsPanel />
                )}
              </div>
            </>
          )}
        </div>

        {/* Toast Notification */}
        {toast && (
          <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-lg animate-slide-up ${
            toast.type === 'success'
              ? 'bg-green-500/20 border border-green-500/30 text-green-400'
              : 'bg-red-500/20 border border-red-500/30 text-red-400'
          }`}>
            {toast.message}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
