import React, { useState, useEffect, useMemo } from 'react';
import type { VodkaConfig } from '@types/config';
import { Icon, type IconName } from '@components/Icon';
import { SettingsService } from '@services/SettingsService';
import { getValue } from '@services/configUtils';
import { ANALISE_PRESETS } from '@constants/analise';

interface AIRecommendationsPanelProps {
  config: VodkaConfig | null;
}

export const AIRecommendationsPanel: React.FC<AIRecommendationsPanelProps> = ({
  config,
}) => {
  const [aiMode, setAiMode] = useState<'low' | 'medium' | 'high'>('medium');
  const [recommendations, setRecommendations] = useState<{
    cpu: string;
    gpu: string;
    ram: string;
    storage: string;
  }[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Detecta se o usuário tem hardware potente
  const getHardwareProfile = () => {
    if (!config) return null;
    
    const cpuCores = getValue(config.picture, 'untested', 'cpu_cores') || 8;
    const cpuThreads = getValue(config.picture, 'untested', 'cpu_threads') || 16;
    const gpuName = getValue(config.picture, 'untested', 'gpu_name') || 'NVIDIA GeForce RTX 4070';
    const gpuMemory = getValue(config.picture, 'untested', 'vram_total') || 12096;
    const ram = getValue(config.picture, 'untested', 'ram_total') || 32768;
    const storage = getValue(config.picture, 'untested', 'storage_free') || 512000;
    
    return {
      cpuCores,
      cpuThreads,
      gpuName,
      gpuMemory,
      ram,
      storage
    };
  };
  
  // Gera recomendações com base no perfil
  useEffect(() => {
    if (!config) {
      setRecommendations([]);
      setLoading(false);
      return;
    }
    
    const profile = getHardwareProfile();
    if (!profile) {
      setRecommendations([]);
      setLoading(false);
      return;
    }
    
    // Simula análise de hardware (em produção usaria dados reais)
    const generateRecommendations = () => {
      const recommendations: any[] = [];
      
      // CPU
      if (profile.cpuCores >= 12) {
        recommendations.push({
          cpu: aiMode === 'high' ? 'AMD Ryzen 9 7950X3D' : 
               aiMode === 'medium' ? 'AMD Ryzen 7 7700X' : 
               'AMD Ryzen 5 5600X',
          reason: aiMode === 'high' ? 'Alto desempenho para multitarefa e jogos exigentes' :
                   aiMode === 'medium' ? 'Equilíbrio entre custo e desempenho' :
                                    'Básico para jogos casuais'
        });
      } else if (profile.cpuCores >= 8) {
        recommendations.push({
          cpu: aiMode === 'high' ? 'AMD Ryzen 7 7700X' : 
               aiMode === 'medium' ? 'AMD Ryzen 5 5600' : 
               'AMD Ryzen 3 3300X',
          reason: aiMode === 'high' ? 'Excelente para jogos modernos e streaming' :
                   aiMode === 'medium' ? 'Bom para jogos leves e produtividade' :
                                    'Limitado para jogos pesados'
        });
      } else {
        recommendations.push({
          cpu: 'AMD Ryzen 3 3200G',
          reason: 'Básico para uso leve e jogos antigos'
        });
      }
      
      // GPU
      if (profile.gpuMemory >= 24576) {
        recommendations.push({
          gpu: aiMode === 'high' ? 'NVIDIA RTX 4090' : 
               aiMode === 'medium' ? 'NVIDIA RTX 4080' : 
               'NVIDIA RTX 4070',
          reason: aiMode === 'high' ? 'Máxima performance para 4K e RT' :
                   aiMode === 'medium' ? 'Excelente para 1440p e RT' :
                                    'Boa para 1080p e RT leve'
        });
      } else if (profile.gpuMemory >= 12288) {
        recommendations.push({
          gpu: aiMode === 'high' ? 'NVIDIA RTX 4080' : 
               aiMode === 'medium' ? 'NVIDIA RTX 4070 Ti' : 
               'NVIDIA RTX 4060',
          reason: aiMode === 'high' ? 'Alta performance para 1440p e RT' :
                   aiMode === 'medium' ? 'Boa para 1080p e RT' :
                                    'Limitada para 1080p sem RT'
        });
      } else if (profile.gpuMemory >= 8192) {
        recommendations.push({
          gpu: aiMode === 'high' ? 'AMD RX 7900 XT' : 
               aiMode === 'medium' ? 'AMD RX 6800' : 
               'AMD RX 6600',
          reason: aiMode === 'high' ? 'Desempenho excelente para 1440p' :
                   aiMode === 'medium' ? 'Bom para 1080p' : 
                                    'Limitada para 720p'
        });
      } else {
        recommendations.push({
          gpu: 'Integrada Intel UHD',
          reason: 'Limitada para jogos leves e uso geral'
        });
      }
      
      // RAM
      if (profile.ram >= 65536) {
        recommendations.push({
          ram: aiMode === 'high' ? '128 GB' : 
               aiMode === 'medium' ? '64 GB' : 
               '32 GB',
          reason: aiMode === 'high' ? 'Para cargas de trabalho pesadas e multitarefa' :
                   aiMode === 'medium' ? 'Equilíbrio para jogos e produtividade' : 
                                    'Básico para uso leve'
        });
      } else if (profile.ram >= 32768) {
        recommendations.push({
          ram: aiMode === 'high' ? '64 GB' : 
               aiMode === 'medium' ? '32 GB' : 
               '16 GB',
          reason: aiMode === 'high' ? 'Para simulações e edição de vídeo' :
                   aiMode === 'medium' ? 'Para jogos e produtividade' : 
                                    'Limitado para uso leve'
        });
      } else {
        recommendations.push({
          ram: '16 GB',
          reason: 'Limitado para multitarefa e jogos modernos'
        });
      }
      
      // Storage
      if (profile.storage >= 1048576) { // 1TB
        recommendations.push({
          storage: aiMode === 'high' ? '2 TB NVMe' : 
                   aiMode === 'medium' ? '1 TB NVMe' : 
                   '512 GB SSD',
          reason: aiMode === 'high' ? 'Armazenamento rápido para jogos e cargas pesadas' :
                   aiMode === 'medium' ? 'Equilíbrio entre capacidade e velocidade' : 
                                    'Limitado para jogos modernos'
        });
      } else if (profile.storage >= 524288) { // 512GB
        recommendations.push({
          storage: aiMode === 'high' ? '1 TB NVMe' : 
                   aiMode === 'medium' ? '512 GB NVMe' : 
                   '256 GB SSD',
          reason: aiMode === 'high' ? 'Rápido e suficiente para jogos e produtividade' :
                   aiMode === 'medium' ? 'Bom para uso geral' : 
                                    'Limitado para jogos recentes'
        });
      } else {
        recommendations.push({
          storage: '512 GB SATA',
          reason: 'Limitado para jogos modernos e cargas pesadas'
        });
      }
      
      setRecommendations(recommendations);
    };
    
    generateRecommendations();
    setLoading(false);
  }, [config, aiMode]);
  
  if (loading) {
    return (
      <div className="space-y-5 p-6 text-center">
        <div className="inline-block w-16 h-16 animate-spin border-2 border-vodka-purple border-t border-transparent rounded-full"></div>
        <p className="text-sm text-vodka-muted mt-3">Analisando seu hardware...</p>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="p-6 bg-vodka-danger/10 rounded-lg text-vodka-danger text-sm">
        <Icon name="alert-triangle" className="w-6 h-6 mb-2" />
        <p className="text-sm">Erro ao analisar o hardware: {error}</p>
      </div>
    );
  }
  
  if (recommendations.length === 0) {
    return (
      <div className="p-6 text-center text-vodka-muted">
        <div className="inline-block w-16 h-16 animate-spin border-2 border-vodka-purple border-t border-transparent rounded-full"></div>
        <p className="text-sm mt-3">Não foi possível gerar recomendações com os dados atuais.</p>
        <p className="mt-1">Verifique se seu arquivo settings.ini está carregado e preencha os parâmetros.</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-5 p-6 bg-vodka-gray-800/30 rounded-lg">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-vodka-text">
          Recomendações de Hardware
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-vodka-muted">Modo: </span>
          <select 
            value={aiMode} 
            onChange={e => setAiMode(e.target.value as any)}
            className="rounded-md border border-vodka-gray-600/50 bg-vodka-gray-700/30 px-2 py-1 text-sm"
          >
            <option value="low">Baixo</option>
            <option value="medium" selected>Médio (padrão)</option>
            <option value="high">Alto</option>
          </select>
        </div>
      </div>
      
      {/* CPU */}
      {recommendations.some(r => r.cpu && r.gpu === undefined) && (
        <div className="border-t border-vodka-gray-600/30 py-6">
          <div className="flex justify-between items-start mb-4">
            <div className="text-lg font-bold text-vodka-text">
              Processador (CPU)
            </div>
            <div className="text-sm text-vodka-muted">
              {aiMode === 'high' ? 'Alto desempenho' : 
               aiMode === 'medium' ? 'Desempenho equilibrado' : 
               'Básico'}
            </div>
          </div>
          <ul className="list-disc list-inside space-y-2 mt-3 text-sm text-vodka-muted">
            {recommendations.filter(r => r.cpu).map((r, i) => (
              <li key={i}>
                <strong>{r.cpu}</strong> - {r.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* GPU */}
      {recommendations.some(r => r.gpu && r.cpu === undefined) && (
        <div className="border-t border-vodka-gray-600/30 py-6">
          <div className="flex justify-between items-start mb-4">
            <div className="text-lg font-bold text-vodka-text">
              Placa de Vídeo (GPU)
            </div>
            <div className="text-sm text-vodka-muted">
              {aiMode === 'high' ? 'Máxima performance' : 
               aiMode === 'medium' ? 'Desempenho equilibrado' : 
               'Básico'}
            </div>
          </div>
          <ul className="list-disc list-inside space-y-2 mt-3 text-sm text-vodka-muted">
            {recommendations.filter(r => r.gpu).map((r, i) => (
              <li key={i}>
                <strong>{r.gpu}</strong> - {r.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* RAM */}
      {recommendations.some(r => r.ram && r.gpu === undefined && r.cpu === undefined) && (
        <div className="border-t border-vodka-gray-600/30 py-6">
          <div className="flex justify-between items-start mb-4">
            <div className="text-lg font-bold text-vodka-text">
              Memória RAM
            </div>
            <div className="text-sm text-vodka-muted">
              {aiMode === 'high' ? 'Alta capacidade' : 
               aiMode === 'medium' ? 'Capacidade equilibrada' : 
               'Limitada'}
            </div>
          </div>
          <ul className="list-disc list-inside space-y-2 mt-3 text-sm text-vodka-muted">
            {recommendations.filter(r => r.ram).map((r, i) => (
              <li key={i}>
                <strong>{r.ram}</strong> - {r.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Storage */}
      {recommendations.some(r => r.storage && r.ram === undefined && r.gpu === undefined && r.cpu === undefined) && (
        <div className="border-t border-vodka-gray-600/30 py-6">
          <div className="flex justify-between items-start mb-4">
            <div className="text-lg font-bold text-vodka-text">
              Armazenamento
            </div>
            <div className="text-sm text-vodka-muted">
              {aiMode === 'high' ? 'Rápido e suficiente' : 
               aiMode === 'medium' ? 'Equilíbrio' : 
               'Limitado'}
            </div>
          </div>
          <ul className="list-disc list-inside space-y-2 mt-3 text-sm text-vodka-muted">
            {recommendations.filter(r => r.storage).map((r, i) => (
              <li key={i}>
                <strong>{r.storage}</strong> - {r.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      <div className="pt-8 text-center">
        <p className="text-sm text-vodka-muted">
          <strong>Nota:</strong> As recomendações são baseadas em perfis comuns de hardware. 
          A análise real considera mais fatores como VRAM dedicada, taxa de atualização do monitor 
          e tipo de jogo (casual, competitivo, AAA).
        </p>
      </div>
    </div>
  );
};