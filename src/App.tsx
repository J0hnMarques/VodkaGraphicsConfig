import React, { useState, useCallback, useEffect } from 'react';
import { Sidebar } from '@components/Sidebar';
import { OverviewPanel } from '@components/OverviewPanel';
import { GraphicsPanel } from '@components/GraphicsPanel';
import { PerformancePanel } from '@components/PerformancePanel';
import { EnvironmentPanel } from '@components/EnvironmentPanel';
import { LaunchPanel } from '@components/LaunchPanel';
import { ToolsPanel } from '@components/ToolsPanel';
import { MyPCPanel } from '@components/MyPCPanel';
import { SetupScreen } from '@components/SetupScreen';
import { Icon } from '@components/Icon';
import { UpdateBanners, UpdateOverlay } from '@components/UpdateCenter';
import { ConfigService } from '@services/ConfigService';
import { SettingsService } from '@services/SettingsService';
import { useUpdater } from '@hooks/useUpdater';
import { applyTheme, watchSystemTheme } from '@utils/theme';
import type { VodkaConfig } from '@types/config';

type PanelKey = 'overview' | 'launch' | 'graphics' | 'performance' | 'environment' | 'tools' | 'mypc';

const App: React.FC = () => {
  const [activePanel, setActivePanel] = useState<PanelKey>('overview');
  const [config, setConfig] = useState<VodkaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const updater = useUpdater(showToast);

  // Tema: aplica o preset salvo e reage a mudanças feitas nas preferências/sistema.
  useEffect(() => {
    const syncTheme = () => applyTheme(SettingsService.getSettings().theme);
    syncTheme();
    const onSettingsChanged = () => syncTheme();
    window.addEventListener('vodka-settings-changed', onSettingsChanged);
    const unwatchSystem = watchSystemTheme(syncTheme);
    return () => {
      window.removeEventListener('vodka-settings-changed', onSettingsChanged);
      unwatchSystem();
    };
  }, []);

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
  }, [showToast]);

  const handlePathSelected = async (path: string) => {
    await loadConfig(path);
  };

  const reloadConfig = useCallback(() => {
    const path = SettingsService.getSettingsFilePath();
    if (path) void loadConfig(path);
  }, [loadConfig]);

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
  }, [config, showToast]);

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

  const statusDot = saving || loading ? 'live' : hasChanges ? 'warn' : config ? 'ok' : '';
  const statusText = loading
    ? 'Carregando configuração…'
    : saving
      ? 'Salvando…'
      : hasChanges
        ? 'Alterações não salvas'
        : config
          ? 'Configuração salva'
          : 'Nenhuma configuração carregada';

  return (
    <div className="app-frame">
      <div className="shell">
        <Sidebar
          activePanel={activePanel}
          onPanelChange={(panel) => setActivePanel(panel as PanelKey)}
          hasChanges={hasChanges}
          appVersion={updater.appVersion}
          updateAvailable={updater.hasUpdate}
          updateBadge={updater.updateBadge}
          updateLabel={updater.updateLabel}
          updateDisabled={updater.installing !== null}
          updateMenuOpen={updater.menuOpen}
          onToggleUpdates={updater.toggleMenu}
        />

        <div className="workspace">
          <main className="canvas" id="panel-canvas">
            <div className="canvas-inner">
              <UpdateBanners updater={updater} />
              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="spinner" role="status" aria-label="Carregando" />
                </div>
              ) : !config ? (
                <SetupScreen onPathSelected={handlePathSelected} />
              ) : error && !hasChanges ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="notice is-error max-w-md flex flex-col gap-3">
                    <div className="font-bold text-base">Erro ao carregar configuração</div>
                    <p>{error}</p>
                    <div>
                      <button onClick={reloadConfig} className="btn">
                        Tentar Novamente
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="animate-fade-in" role="tabpanel">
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
                    <PerformancePanel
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
                  {activePanel === 'mypc' && (
                    <MyPCPanel config={config} />
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Footer action bar */}
      <footer className="actionbar">
        <div className="foot-status" role="status">
          <span className={`dot ${statusDot}`} />
          <span className="rail-status-text">{statusText}</span>
        </div>
        <button
          type="button"
          onClick={reloadConfig}
          disabled={loading || saving || !config}
          className="btn ghost"
        >
          <Icon name="refresh" />
          {loading ? 'Carregando...' : 'Recarregar'}
        </button>
        <button
          type="button"
          onClick={saveConfig}
          disabled={saving || !hasChanges || !config}
          className="btn primary btn-launch"
        >
          <Icon name="save" />
          {saving ? 'Salvando...' : 'Salvar Alterações'}
        </button>
      </footer>

      {/* Update menu, dialogs and progress overlay */}
      <UpdateOverlay updater={updater} />

      {/* Toast */}
      {toast && (
        <div
          className={`toast animate-slide-up ${toast.type === 'error' ? 'is-error' : 'is-success'}`}
          role="status"
        >
          <span className="dot" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

export default App;
