import React from 'react';

interface SidebarProps {
  activePanel: string;
  onPanelChange: (panel: string) => void;
  hasChanges: boolean;
}

const panels = [
  { key: 'overview', label: 'Visão Geral', icon: '📊' },
  { key: 'launch', label: 'Iniciar Jogo', icon: '🎮' },
  { key: 'graphics', label: 'Gráficos', icon: '🎨' },
  { key: 'performance', label: 'Desempenho', icon: '⚡' },
  { key: 'advanced', label: 'Avançado', icon: '🔧' },
  { key: 'environment', label: 'Ambiente', icon: '🌐' },
  { key: 'tools', label: 'Ferramentas', icon: '🛠️' },
  { key: 'settings', label: 'Configurações', icon: '⚙️' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePanel,
  onPanelChange,
  hasChanges
}) => {
  return (
    <aside className="w-64 h-full glass border-r border-vodka-borders flex flex-col">
      {/* Logo */}
      <div className="p-4 border-b border-vodka-borders">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl gradient-orange flex items-center justify-center font-bold text-white">
            V
          </div>
          <div>
            <h2 className="font-semibold text-lg text-gradient">VODKA</h2>
            <p className="text-xs text-vodka-muted">Graphics Control</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 overflow-y-auto">
        <ul className="space-y-1">
          {panels.map((panel) => (
            <li key={panel.key}>
              <button
                onClick={() => onPanelChange(panel.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                  activePanel === panel.key
                    ? 'bg-vodka-orange/10 border border-vodka-orange/30 text-vodka-orange'
                    : 'text-vodka-muted hover:bg-vodka-card hover:text-white hover:border-vodka-borders'
                }`}
              >
                <span className="text-lg">{panel.icon}</span>
                <span className="font-medium">{panel.label}</span>
              </button>
            </li>
          ))}
        </ul>

        {/* Status */}
        <div className="mt-8 pt-4 border-t border-vodka-borders">
          <div className="text-xs text-vodka-muted uppercase tracking-wider mb-2">
            Status
          </div>
          <div className="flex items-center gap-2 text-sm text-vodka-muted">
            <div className="w-2 h-2 rounded-full bg-vodka-borders" />
            <span>Jogo: não detectado</span>
          </div>
        </div>

        {hasChanges && (
          <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <div className="flex items-center gap-2 text-xs text-yellow-400">
              <span>⚠</span>
              <span>Alterações pendentes</span>
            </div>
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-vodka-borders">
        <p className="text-xs text-vodka-muted text-center">
          Desenvolvido para VODKA Port
        </p>
      </div>
    </aside>
  );
};
