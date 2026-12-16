/**
 * User Settings Types
 * Configurações do usuário para o VODKA Graphics Control
 */

import type { ThemePreference } from '@constants/themes';

export interface UserSettings {
  // Caminhos
  vodkaDataPath: string;
  settingsFileName: string;
  settingsFilePath: string;
  backupDirName: string;

  // Backup
  autoBackup: boolean;
  maxBackups: number;
  backupOnSave: boolean;

  // Interface
  theme: ThemePreference;
  language: 'pt-BR' | 'en-US';
  showHardwareMonitor: boolean;
  hardwareRefreshInterval: number; // ms

  // Comportamento
  confirmBeforeSave: boolean;
  showVramWarnings: boolean;
  autoLoadOnStart: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  vodkaDataPath: 'C:\\Users\\jofut\\AppData\\Roaming\\app.skuza.vodka\\data\\7952987A\\7952987A',
  settingsFileName: 'settings.ini',
  settingsFilePath: '',
  backupDirName: 'settings_backups',
  autoBackup: true,
  maxBackups: 50,
  backupOnSave: true,
  theme: 'ember',
  language: 'pt-BR',
  showHardwareMonitor: true,
  hardwareRefreshInterval: 2000,
  confirmBeforeSave: true,
  showVramWarnings: true,
  autoLoadOnStart: true,
};

export interface HardwareInfo {
  // GPU
  gpuName: string;
  gpuMemoryTotal: number; // MB
  gpuMemoryFree: number;  // MB
  gpuMemoryUsed: number;  // MB
  gpuUtilization: number; // %
  gpuTemperature: number; // °C

  // CPU
  cpuName: string;
  cpuUtilization: number; // %
  cpuTemperature: number; // °C
  cpuCores: number;
  cpuThreads: number;

  // RAM
  ramTotal: number;       // MB
  ramFree: number;        // MB
  ramUsed: number;        // MB

  // VRAM específica (dedicada)
  vramTotal: number;      // MB
  vramFree: number;       // MB
  vramUsed: number;       // MB

  // Timestamp
  lastUpdate: Date | string;
}

export interface BackupConfig {
  enabled: boolean;
  maxBackups: number;
  backupDir: string;
  autoBackupOnSave: boolean;
  compressBackups: boolean;
}