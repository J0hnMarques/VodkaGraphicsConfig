import type { VodkaConfig } from '@types/config';
import { invoke } from '@tauri-apps/api/core';

export interface LoadIniResult {
  picture: Record<string, any>;
  untested: Record<string, any>;
}

export interface ValidationResult {
  valid: boolean;
  path: string;
  error: string | null;
}

export interface BackupInfo {
  name: string;
  path: string;
  timestamp: string;
  size: number;
}

interface SaveIniRequest {
  path: string;
  picture: Record<string, any>;
  untested: Record<string, any>;
  [key: string]: unknown;
}

interface BackupRequest {
  config_path: string;
  backup_name?: string;
  [key: string]: unknown;
}

interface BackupResult {
  backup_path: string;
}

interface RestoreRequest {
  config_path: string;
  backup_path: string;
  [key: string]: unknown;
}

interface ListBackupsRequest {
  config_path: string;
  [key: string]: unknown;
}

export class ConfigService {
  static async validateIniFile(path: string): Promise<ValidationResult> {
    return invoke<ValidationResult>('validate_ini_file', { path });
  }

  static async loadIniFile(path: string): Promise<LoadIniResult> {
    return invoke<LoadIniResult>('load_ini_file', { path });
  }

  static async saveIniFile(path: string, config: VodkaConfig): Promise<string> {
    const request: SaveIniRequest = {
      path,
      picture: config.picture,
      untested: config.untested,
    };
    return invoke<string>('save_ini_file', request);
  }

  static async createBackup(config_path: string, backup_name?: string): Promise<BackupResult> {
    const request: BackupRequest = { config_path, backup_name };
    return invoke<BackupResult>('create_backup', request);
  }

  static async restoreBackup(config_path: string, backup_path: string): Promise<string> {
    const request: RestoreRequest = { config_path, backup_path };
    return invoke<string>('restore_backup', request);
  }

  static async listBackups(config_path: string): Promise<BackupInfo[]> {
    const request: ListBackupsRequest = { config_path };
    return invoke<BackupInfo[]>('list_backups', request);
  }
}
