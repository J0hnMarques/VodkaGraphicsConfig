import React, { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { SettingsService } from '@services/SettingsService';

interface SetupScreenProps {
  onPathSelected: (path: string) => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ onPathSelected }) => {
  const [selectedPath, setSelectedPath] = useState<string>(SettingsService.getSettingsFilePath());

  const handleSelectFile = async () => {
    try {
      const selected = await open({
        file: true,
        multiple: false,
        title: 'Selecione o arquivo settings.ini',
        defaultPath: selectedPath || undefined,
      });

      if (selected && typeof selected === 'string') {
        const path = selected.trim();
        const p = path.toLowerCase();
        if (p.endsWith('.ini')) {
          setSelectedPath(path);
        } else {
          alert('Por favor, selecione um arquivo .ini');
          return;
        }
      }
    } catch (err) {
      console.error('Erro ao selecionar arquivo:', err);
    }
  };

  return (
    <div className="flex items-center justify-center h-full w-full bg-vodka-dark absolute inset-0 z-50">
      <div className="card border-vodka-orange/30 p-8 max-w-lg w-full text-center shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-2">Configuração Inicial</h2>
        <p className="text-vodka-muted mb-6 text-sm">
          Por favor, selecione ou confirme o arquivo <code className="bg-black/50 px-1.5 py-0.5 rounded text-orange-400">settings.ini</code> do VODKA.
        </p>

        <div className="mb-6 text-left">
          <label className="text-xs text-vodka-muted mb-1 block">Arquivo settings.ini:</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={selectedPath}
              onChange={(e) => setSelectedPath(e.target.value)}
              className="flex-1 bg-black/40 border border-vodka-borders rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-vodka-orange"
              placeholder="C:\Caminho\Para\settings.ini"
            />
            <button
              onClick={handleSelectFile}
              className="btn-secondary text-xs px-4"
            >
              Selecionar
            </button>
          </div>
        </div>

        <button
          onClick={() => selectedPath && onPathSelected(selectedPath)}
          disabled={!selectedPath}
          className="btn-primary w-full py-3 font-semibold"
        >
          Confirmar e Carregar
        </button>
      </div>
    </div>
  );
};
