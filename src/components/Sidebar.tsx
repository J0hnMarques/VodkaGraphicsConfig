import React from 'react';
import { Icon, type IconName } from '@components/Icon';

interface SidebarProps {
  activePanel: string;
  onPanelChange: (panel: string) => void;
  hasChanges: boolean;
}

const panels: { key: string; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'Visão Geral', icon: 'brand' },
  { key: 'launch', label: 'Iniciar Jogo', icon: 'play' },
  { key: 'graphics', label: 'Gráficos', icon: 'palette' },
  { key: 'performance', label: 'Desempenho', icon: 'settings' },
  { key: 'environment', label: 'Ambiente', icon: 'console' },
  { key: 'tools', label: 'Ferramentas', icon: 'runtimes' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePanel,
  onPanelChange,
  hasChanges
}) => {
  return (
    <aside className="rail" aria-label="Navegação do VODKA Graphics Control">
      {/* Wordmark */}
      <div className="wordmark" aria-label="VODKA Graphics Control">
        <span className="wordmark-name">VODKA</span>
        <span className="wordmark-by">Graphics Control</span>
      </div>

      {/* Navigation */}
      <nav className="rail-nav" role="tablist" aria-orientation="vertical" aria-label="Seções">
        {panels.map((panel) => {
          const selected = activePanel === panel.key;
          return (
            <button
              key={panel.key}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="panel-canvas"
              title={panel.label}
              onClick={() => onPanelChange(panel.key)}
              className="nav-item"
            >
              <Icon name={panel.icon} />
              <span className="nav-label">{panel.label}</span>
              {panel.key === 'tools' && hasChanges && (
                <span className="dot warn" aria-label="Alterações pendentes" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer cards */}
      <div className="rail-footer">
        <div className={`rail-card ${hasChanges ? 'has-update' : ''}`} role="status">
          <span className={`dot ${hasChanges ? '' : 'ok'}`} />
          <span className="rail-card-label">
            <strong>{hasChanges ? 'Alterações pendentes' : 'Tudo salvo'}</strong>
            <small>{hasChanges ? 'Salve para aplicar' : 'settings.ini em sincronia'}</small>
          </span>
        </div>
        <div className="rail-card" title="Desenvolvido para VODKA Port">
          <span className="dot" />
          <span className="rail-card-label">
            <strong>VODKA Port</strong>
            <small>v1.0.0 · Graphics Control</small>
          </span>
        </div>
      </div>
    </aside>
  );
};
