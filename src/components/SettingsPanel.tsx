import React, { useState, useEffect, useRef } from 'react';
import { SettingsService } from '@services/SettingsService';
import { HardwareMonitor } from '@services/HardwareMonitor';
import type { UserSettings, HardwareInfo } from '@types/settings';

export const SettingsPanel: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings>(() => SettingsService.getSettings());
  const [hardwareInfo, setHardwareInfo] = useState<HardwareInfo | null>(null);
  const [testingPath, setTestingPath] = useState(false);
  const [pathError, setPathError] = useState<string | null>(null);
  const [pathSuccess, setPathSuccess] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsubscribe = HardwareMonitor.subscribe(setHardwareInfo);
    unsubscribeRef.current = unsubscribe;

    const interval = SettingsService.getSettings().hardwareRefreshInterval;
    HardwareMonitor.startMonitoring(interval);

    return () => {
      if (unsubscribeRef.current) unsubscribeRef.current();
      HardwareMonitor.stopMonitoring();
    };
  }, []);

  const handleSettingsChange = (key: keyof UserSettings, value: any) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    try {
      SettingsService.saveSettings(updated);
    } catch (e) {
      console.error('Erro ao salvar configuração:', e);
    }
  };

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

  const formatBytes = (mb: number) => {
    const bytes = mb * 1024 * 1024;
    if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    return (bytes / (1024 * 1024)).toFixed(0) + ' MB';
  };

  const getUsagePercent = (used: number, total: number) => {
    if (total === 0) return 0;
    return Math.round((used / total) * 100);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Hardware Monitor Section */}
      {SettingsService.getSettings().showHardwareMonitor && hardwareInfo && (
        <section className="card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gradient">Monitoramento de Hardware</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={SettingsService.getSettings().showHardwareMonitor}
                onChange={(e) => handleSettingsChange('showHardwareMonitor', e.target.checked)}
                className="w-4 h-4 accent-vodka-orange rounded"
              />
              Mostrar monitor
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* GPU Card */}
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
                    <span className="text-white font-medium">{formatBytes(hardwareInfo.vramUsed)} / {formatBytes(hardwareInfo.vramTotal)}</span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full gradient-orange rounded-full transition-all duration-300"
                      style={{ width: `${getUsagePercent(hardwareInfo.vramUsed, hardwareInfo.vramTotal)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">Memória GPU Total</span>
                    <span className="text-white font-medium">{formatBytes(hardwareInfo.gpuMemoryUsed)} / {formatBytes(hardwareInfo.gpuMemoryTotal)}</span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full gradient-orange rounded-full transition-all duration-300"
                      style={{ width: `${getUsagePercent(hardwareInfo.gpuMemoryUsed, hardwareInfo.gpuMemoryTotal)}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">GPU Utilização</span>
                  <span className="text-white font-semibold">{hardwareInfo.gpuUtilization}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-vodka-muted">Temperatura GPU</span>
                  <span className="text-white font-semibold">{hardwareInfo.gpuTemperature}°C</span>
                </div>
              </div>
            </div>

            {/* CPU Card */}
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

            {/* RAM Card */}
            <div className="card-inner p-5 bg-gradient-to-br from-green-500/10 to-green-500/5 border-green-500/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-white">Memória RAM</p>
                  <p className="text-xs text-vodka-muted">DDR5</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-vodka-muted">RAM Usada</span>
                    <span className="text-white font-medium">{formatBytes(hardwareInfo.ramUsed)} / {formatBytes(hardwareInfo.ramTotal)}</span>
                  </div>
                  <div className="w-full h-2 bg-vodka-borders rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-300"
                      style={{ width: `${getUsagePercent(hardwareInfo.ramUsed, hardwareInfo.ramTotal)}%` }}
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

      {/* Settings Configuration Section */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-gradient mb-6">Configuração de Caminhos</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-vodka-muted mb-2">Arquivo settings.ini</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={settings.settingsFilePath}
                onChange={(e) => handleSettingsChange('settingsFilePath', e.target.value)}
                className="flex-1 input-field font-mono text-sm"
                placeholder="C:\\Users\\...\\AppData\\Roaming\\app.skuza.vodka\\data\\7952987A\\7952987A\\settings.ini"
              />
              <button
                onClick={testPath}
                disabled={testingPath}
                className="btn-secondary whitespace-nowrap"
              >
                {testingPath ? 'Testando...' : 'Testar Caminho'}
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
            <p className="text-xs text-vodka-muted mt-1">Arquivo <code>settings.ini</code> do VODKA</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-vodka-muted mb-2">Nome do Arquivo de Configuração</label>
              <input
                type="text"
                value={settings.settingsFileName}
                onChange={(e) => handleSettingsChange('settingsFileName', e.target.value)}
                className="input-field font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-vodka-muted mb-2">Pasta de Backups</label>
              <input
                type="text"
                value={settings.backupDirName}
                onChange={(e) => handleSettingsChange('backupDirName', e.target.value)}
                className="input-field font-mono text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-vodka-borders">
            <h3 className="text-sm font-medium text-vodka-muted mb-4">Opções de Backup</h3>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoBackup}
                  onChange={(e) => handleSettingsChange('autoBackup', e.target.checked)}
                  className="w-4 h-4 accent-vodka-orange rounded"
                />
                <span className="text-sm">Backup automático ao salvar</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.backupOnSave}
                  onChange={(e) => handleSettingsChange('backupOnSave', e.target.checked)}
                  className="w-4 h-4 accent-vodka-orange rounded"
                />
                <span className="text-sm">Criar backup antes de sobrescrever</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.confirmBeforeSave}
                  onChange={(e) => handleSettingsChange('confirmBeforeSave', e.target.checked)}
                  className="w-4 h-4 accent-vodka-orange rounded"
                />
                <span className="text-sm">Confirmar antes de salvar alterações</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showVramWarnings}
                  onChange={(e) => handleSettingsChange('showVramWarnings', e.target.checked)}
                  className="w-4 h-4 accent-vodka-orange rounded"
                />
                <span className="text-sm">Mostrar avisos de VRAM traps</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoLoadOnStart}
                  onChange={(e) => handleSettingsChange('autoLoadOnStart', e.target.checked)}
                  className="w-4 h-4 accent-vodka-orange rounded"
                />
                <span className="text-sm">Carregar configuração automaticamente ao iniciar</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-vodka-muted mb-2">Máximo de Backups</label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={settings.maxBackups}
                  onChange={(e) => handleSettingsChange('maxBackups', parseInt(e.target.value) || 50)}
                  className="input-field w-32"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-vodka-muted mb-2">Intervalo de Atualização HW (ms)</label>
                <input
                  type="number"
                  min="500"
                  max="10000"
                  step="500"
                  value={settings.hardwareRefreshInterval}
                  onChange={(e) => handleSettingsChange('hardwareRefreshInterval', parseInt(e.target.value) || 2000)}
                  className="input-field w-40"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Appearance Section */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-gradient mb-6">Aparência</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-vodka-muted mb-2">Tema</label>
            <select
              value={settings.theme}
              onChange={(e) => handleSettingsChange('theme', e.target.value as 'dark' | 'light' | 'system')}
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
              onChange={(e) => handleSettingsChange('language', e.target.value as 'pt-BR' | 'en-US')}
              className="input-field"
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en-US">English (US)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="card p-6 border-red-500/20">
        <h2 className="text-lg font-semibold text-red-400 mb-4">Zona de Perigo</h2>
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (confirm('Tem certeza? Isso vai resetar todas as configurações do aplicativo.')) {
                SettingsService.resetSettings();
                window.location.reload();
              }
            }}
            className="btn-danger"
          >
            Resetar Configurações do App
          </button>
        </div>
      </section>
    </div>
  );
};