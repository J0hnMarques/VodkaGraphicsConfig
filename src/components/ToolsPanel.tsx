import React, { useState, useCallback } from 'react';
import type { VodkaConfig } from '@types/config';
import { ConfigService, BackupInfo } from '@services/ConfigService';
import { SettingsService } from '@services/SettingsService';

interface ToolsPanelProps {
  config: VodkaConfig | null;
  onSave: () => Promise<void>;
  onReload: () => Promise<void>;
}

export const ToolsPanel: React.FC<ToolsPanelProps> = ({
  config,
  onSave,
  onReload
}) => {
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<'ini' | 'json'>('ini');
  const [compareConfig, setCompareConfig] = useState<VodkaConfig | null>(null);
  const [showCompare, setShowCompare] = useState(false);

  const loadBackups = useCallback(async () => {
    setLoadingBackups(true);
    try {
      const path = SettingsService.getSettingsFilePath();
      const list = await ConfigService.listBackups(path);
      setBackups(list);
    } catch (error) {
      console.error('Erro ao carregar backups:', error);
    } finally {
      setLoadingBackups(false);
    }
  }, []);

  const createBackup = useCallback(async (name?: string) => {
    setCreatingBackup(true);
    try {
      const path = SettingsService.getSettingsFilePath();
      await ConfigService.createBackup(path, name);
      await loadBackups();
      alert('Backup criado com sucesso!');
    } catch (error) {
      alert('Erro ao criar backup: ' + (error instanceof Error ? error.message : 'Erro desconhecido'));
    } finally {
      setCreatingBackup(false);
    }
  }, [loadBackups]);

  const restoreBackup = useCallback(async (backupPath: string) => {
    if (!confirm('Tem certeza que deseja restaurar este backup? As alterações atuais serão perdidas.')) return;

    setRestoringBackup(backupPath);
    try {
      const path = SettingsService.getSettingsFilePath();
      await ConfigService.restoreBackup(path, backupPath);
      await onReload();
      alert('Backup restaurado com sucesso!');
    } catch (error) {
      alert('Erro ao restaurar backup: ' + (error instanceof Error ? error.message : 'Erro desconhecido'));
    } finally {
      setRestoringBackup(null);
    }
  }, [onReload]);

  const deleteBackup = useCallback(async (backupPath: string) => {
    if (!confirm('Tem certeza que deseja excluir este backup?')) return;

    try {
      const fs = await import('@tauri-apps/plugin-fs');
      await fs.remove(backupPath);
      await loadBackups();
    } catch (error) {
      alert('Erro ao excluir backup: ' + (error instanceof Error ? error.message : 'Erro desconhecido'));
    }
  }, [loadBackups]);

  const exportConfig = useCallback(async () => {
    if (!config) return;

    let content: string;
    let filename: string;

    if (exportFormat === 'json') {
      content = JSON.stringify(config, null, 2);
      filename = `vodka-config-${new Date().toISOString().slice(0, 10)}.json`;
    } else {
      // Generate INI format
      let ini = '; VODKA Config Export\n';
      ini += `; Generated: ${new Date().toISOString()}\n\n`;

      ini += '[picture]\n';
      for (const [key, value] of Object.entries(config.picture)) {
        ini += `${key} = ${value}\n`;
      }

      ini += '\n[untested]\n';
      for (const [key, value] of Object.entries(config.untested)) {
        ini += `${key} = ${value}\n`;
      }

      content = ini;
      filename = `vodka-config-${new Date().toISOString().slice(0, 10)}.ini`;
    }

    try {
      const dialog = await import('@tauri-apps/plugin-dialog');
      const selectedPath = await dialog.save({
        defaultPath: filename,
        filters: [{ name: exportFormat === 'json' ? 'JSON' : 'INI', extensions: [exportFormat] }]
      });

      if (selectedPath) {
        const fs = await import('@tauri-apps/plugin-fs');
        await fs.writeTextFile(selectedPath, content);
      }
    } catch (error) {
      console.error('Erro ao exportar:', error);
    }
  }, [config, exportFormat]);

  const importConfig = useCallback(async () => {
    try {
      const dialog = await import('@tauri-apps/plugin-dialog');
      const path = await dialog.open({
        filters: [{ name: 'Config Files', extensions: ['ini', 'json'] }],
        multiple: false
      });

      if (path) {
        const fs = await import('@tauri-apps/plugin-fs');
        const content = await fs.readTextFile(path as string);

        if (path.endsWith('.json')) {
          const parsed = JSON.parse(content);
          setCompareConfig(parsed);
          setShowCompare(true);
        } else {
          // Parse INI - basic implementation
          alert('Importação de INI será implementada. Use a comparação para ver diferenças.');
        }
      }
    } catch (error) {
      alert('Erro ao importar: ' + (error instanceof Error ? error.message : 'Erro desconhecido'));
    }
  }, []);

  const formatDate = (date: Date | string) => {
    if (typeof date === 'string') {
      // Backend retorna "YYYYMMDD HH:MM". Converte para formato legível pt-BR.
      const m = date.match(/^(\d{4})(\d{2})(\d{2}) (\d{2}):(\d{2})$/);
      if (m) {
        const [, y, mo, d, h, mi] = m;
        return `${d}/${mo}/${y} ${h}:${mi}`;
      }
      return date;
    }
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Ferramentas</h2>
          <p className="text-vodka-muted mt-1">
            Backup, restauração, exportação e diagnóstico
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="card">
          <div className="w-10 h-10 rounded-xl bg-vodka-orange/20 flex items-center justify-center mb-3">
            <span className="text-vodka-orange text-xl">💾</span>
          </div>
          <h3 className="font-semibold mb-1">Salvar Alterações</h3>
          <p className="text-xs text-vodka-muted mb-3">Aplica configuração ao settings.ini</p>
          <button onClick={onSave} className="btn-primary w-full text-sm">
            Salvar Agora
          </button>
        </div>

        <div className="card">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center mb-3">
            <span className="text-blue-400 text-xl">🔄</span>
          </div>
          <h3 className="font-semibold mb-1">Recarregar</h3>
          <p className="text-xs text-vodka-muted mb-3">Recarrega do arquivo original</p>
          <button onClick={onReload} className="btn-secondary w-full text-sm">
            Recarregar
          </button>
        </div>

        <div className="card">
          <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center mb-3">
            <span className="text-green-400 text-xl">📤</span>
          </div>
          <h3 className="font-semibold mb-1">Exportar Config</h3>
          <p className="text-xs text-vodka-muted mb-3">Salva configuração atual como arquivo</p>
          <div className="space-y-2">
            <select
              value={exportFormat}
              onChange={e => setExportFormat(e.target.value as 'ini' | 'json')}
              className="input-field text-sm"
            >
              <option value="ini">INI (formato nativo)</option>
              <option value="json">JSON (para backup/versionamento)</option>
            </select>
            <button onClick={exportConfig} className="btn-primary w-full text-sm">
              Exportar
            </button>
          </div>
        </div>

        <div className="card">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center mb-3">
            <span className="text-purple-400 text-xl">📥</span>
          </div>
          <h3 className="font-semibold mb-1">Importar / Comparar</h3>
          <p className="text-xs text-vodka-muted mb-3">Carrega arquivo e compara diferenças</p>
          <button onClick={importConfig} className="btn-secondary w-full text-sm">
            Importar e Comparar
          </button>
        </div>
      </div>

      {/* Backup Management */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2">
            <span>🗄️</span> Gerenciamento de Backups
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Nome opcional..."
              className="input-field text-sm w-40"
              id="backup-name"
            />
            <button
              onClick={() => {
                const input = document.getElementById('backup-name') as HTMLInputElement;
                createBackup(input.value || undefined);
                input.value = '';
              }}
              disabled={creatingBackup}
              className="btn-primary text-sm"
            >
              {creatingBackup ? 'Criando...' : 'Criar Backup'}
            </button>
            <button
              onClick={loadBackups}
              disabled={loadingBackups}
              className="btn-secondary text-sm"
            >
              {loadingBackups ? 'Carregando...' : 'Atualizar'}
            </button>
          </div>
        </div>

        {backups.length === 0 ? (
          <div className="text-center py-8 text-vodka-muted">
            <p className="mb-2">Nenhum backup encontrado</p>
            <p className="text-xs">Backups são criados automaticamente ao salvar</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {backups.map(backup => (
              <div
                key={backup.name}
                className="flex items-center justify-between gap-3 p-3 bg-vodka-darker/50 rounded-lg"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-green-400 shrink-0" aria-hidden>✓</span>
                  <div className="min-w-0">
                    <div className="font-mono text-sm truncate" title={backup.name}>{backup.name}</div>
                    <div className="text-xs text-vodka-muted">
                      {formatDate(backup.timestamp)} • {formatSize(backup.size)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => restoreBackup(backup.path)}
                    disabled={restoringBackup === backup.path}
                    className="btn-secondary text-xs"
                  >
                    {restoringBackup === backup.path ? 'Restaurando...' : 'Restaurar'}
                  </button>
                  <button
                    onClick={() => deleteBackup(backup.path)}
                    className="text-red-400 hover:text-red-300 text-xs px-2 py-1"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Config Comparison */}
      {showCompare && compareConfig && (
        <div className="card border-vodka-orange/30">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2 text-vodka-orange">
              <span>🔍</span> Comparação de Configuração
            </h3>
            <button onClick={() => setShowCompare(false)} className="text-vodka-muted hover:text-white">
              ✕ Fechar
            </button>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-vodka-muted border-b border-vodka-borders">
                  <th className="pb-2 font-medium w-1/3">Configuração</th>
                  <th className="pb-2 font-medium text-center w-1/3">Atual</th>
                  <th className="pb-2 font-medium text-center w-1/3">Importada</th>
                </tr>
              </thead>
              <tbody className="text-vodka-text">
                {(() => {
                  const rows: React.ReactNode[] = [];
                  const allKeys = new Set([
                    ...Object.keys(config?.picture || {}),
                    ...Object.keys(config?.untested || {}),
                    ...Object.keys(compareConfig.picture || {}),
                    ...Object.keys(compareConfig.untested || {})
                  ]);

                  for (const key of allKeys) {
                    const current = (config?.picture as Record<string, any>)?.[key] ?? (config?.untested as Record<string, any>)?.[key];
                    const imported = (compareConfig.picture as Record<string, any>)?.[key] ?? (compareConfig.untested as Record<string, any>)?.[key];

                    if (current !== imported) {
                      rows.push(
                        <tr key={key} className="border-b border-vodka-borders/50">
                          <td className="py-2 font-mono text-xs">{key}</td>
                          <td className="py-2 text-center font-mono text-red-400">
                            {current ?? '—'}
                          </td>
                          <td className="py-2 text-center font-mono text-green-400">
                            {imported ?? '—'}
                          </td>
                        </tr>
                      );
                    }
                  }
                  return rows;
                })()}
              </tbody>
            </table>
          </div>

          {(() => {
            const allKeys = new Set([
              ...Object.keys(config?.picture || {}),
              ...Object.keys(config?.untested || {}),
              ...Object.keys(compareConfig.picture || {}),
              ...Object.keys(compareConfig.untested || {})
            ]);
            let diffs = 0;
            for (const key of allKeys) {
              const current = (config?.picture as Record<string, any>)?.[key] ?? (config?.untested as Record<string, any>)?.[key];
              const imported = (compareConfig.picture as Record<string, any>)?.[key] ?? (compareConfig.untested as Record<string, any>)?.[key];
              if (current !== imported) diffs++;
            }
            return diffs > 0 ? (
              <p className="text-xs text-vodka-muted mt-3 text-center">
                {diffs} diferenças encontradas. Valores em <span className="text-red-400">vermelho</span> (atual) vs <span className="text-green-400">verde</span> (importado).
              </p>
            ) : (
              <p className="text-xs text-green-400 mt-3 text-center">Configurações idênticas!</p>
            );
          })()}
        </div>
      )}

      {/* Diagnostics */}
      <div className="card">
        <h3 className="font-semibold mb-3 flex items-center gap-2">
          <span>🔬</span> Diagnóstico do Sistema
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Settings.ini</div>
            <div className="font-mono text-sm">
              {config ? '✓ Carregado' : '✗ Não encontrado'}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Seções</div>
            <div className="font-mono text-sm">
              [picture] + [untested] + preservadas
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Configurações Picture</div>
            <div className="font-mono text-sm">
              {config ? Object.keys(config.picture).length : 0}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Configurações Untested</div>
            <div className="font-mono text-sm">
              {config ? Object.keys(config.untested).length : 0}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Backups Disponíveis</div>
            <div className="font-mono text-sm">
              {backups.length}
            </div>
          </div>
          <div className="p-3 bg-vodka-darker/50 rounded-lg">
            <div className="text-xs text-vodka-muted uppercase tracking-wider">Último Backup</div>
            <div className="font-mono text-sm">
              {backups[0] ? formatDate(backups[0].timestamp) : 'Nenhum'}
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="card border-red-500/30 bg-red-500/5">
        <h3 className="font-semibold mb-3 flex items-center gap-2 text-red-400">
          <span>⚠️</span> Zona de Perigo
        </h3>
        <div className="space-y-3 text-sm text-vodka-text">
          <p>As ações abaixo são irreversíveis. Use com cuidado.</p>
          <div className="flex gap-2">
            <button className="btn-secondary text-sm">
              Resetar para Padrões (Normal Preset)
            </button>
            <button className="btn-secondary text-sm border-red-500/30 text-red-400 hover:bg-red-500/10">
              Limpar Todos os Backups
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
