import React, { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { SettingsService } from '@services/SettingsService';
import { Icon } from '@components/Icon';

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
    <div className="flex-1 flex items-center justify-center animate-fade-in">
      <div className="max-w-xl w-full">
        <header className="page-head">
          <h1 className="page-title">Configuração <b>inicial</b></h1>
          <p className="page-meta">
            Selecione ou confirme o arquivo <code>settings.ini</code> do VODKA para começar.
          </p>
        </header>

        <div className="section-head">
          <h2 className="section-title">Arquivo settings.ini</h2>
        </div>

        <div className="py-4 flex flex-col gap-4">
          <div>
            <label className="field-label mb-2">Caminho do arquivo</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={selectedPath}
                onChange={(e) => setSelectedPath(e.target.value)}
                className="flex-1 input-field font-mono text-sm"
                placeholder="C:\Caminho\Para\settings.ini"
              />
              <button
                type="button"
                onClick={handleSelectFile}
                className="btn-secondary whitespace-nowrap"
              >
                <Icon name="folder" />
                Selecionar
              </button>
            </div>
          </div>

          <div className="notice flex items-start gap-2.5">
            <Icon name="info" className="w-4 h-4 mt-0.5 flex-none text-vodka-orange" />
            <span>
              O arquivo fica normalmente em{' '}
              <code>%APPDATA%\app.skuza.vodka\data\…\settings.ini</code>.
              Nada é alterado até você salvar as configurações.
            </span>
          </div>

          <button
            type="button"
            onClick={() => selectedPath && onPathSelected(selectedPath)}
            disabled={!selectedPath}
            className="btn primary btn-launch w-full"
          >
            <Icon name="play" />
            Confirmar e Carregar
          </button>
        </div>
      </div>
    </div>
  );
};
