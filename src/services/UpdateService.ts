import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AppUpdateInfo,
  UpdateProgress,
  UpdateSourceSettings,
  VodkaUpdateInfo,
} from '@types/update';
import { DEFAULT_UPDATE_SOURCE } from '@types/update';

const SOURCE_KEY = 'vodka-graphics-control-update-source';

export class UpdateService {
  static async getAppVersion(): Promise<string> {
    return invoke<string>('get_app_version');
  }

  static async checkVodka(vodkaExe?: string | null): Promise<VodkaUpdateInfo> {
    return invoke<VodkaUpdateInfo>('check_vodka_update', { vodkaExe: vodkaExe ?? null });
  }

  static async previousVodka(vodkaExe?: string | null): Promise<VodkaUpdateInfo[]> {
    return invoke<VodkaUpdateInfo[]>('previous_vodka_releases', { vodkaExe: vodkaExe ?? null });
  }

  static async installVodka(
    vodkaExe?: string | null,
    version?: string | null,
  ): Promise<VodkaUpdateInfo> {
    return invoke<VodkaUpdateInfo>('install_vodka_update', {
      vodkaExe: vodkaExe ?? null,
      version: version ?? null,
    });
  }

  static async checkApp(source: UpdateSourceSettings): Promise<AppUpdateInfo> {
    return invoke<AppUpdateInfo>('check_app_update', {
      repo: source.repo.trim() || null,
      token: source.token.trim() || null,
    });
  }

  static async installApp(source: UpdateSourceSettings): Promise<AppUpdateInfo> {
    return invoke<AppUpdateInfo>('install_app_update', {
      repo: source.repo.trim() || null,
      token: source.token.trim() || null,
    });
  }

  /** Progresso das atualizações emitido pelo backend (`update-progress`). */
  static async onProgress(cb: (progress: UpdateProgress) => void): Promise<UnlistenFn> {
    return listen<UpdateProgress>('update-progress', (event) => cb(event.payload));
  }

  static getSource(): UpdateSourceSettings {
    try {
      const raw = localStorage.getItem(SOURCE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UpdateSourceSettings>;
        return {
          repo: typeof parsed.repo === 'string' && parsed.repo.trim()
            ? parsed.repo.trim()
            : DEFAULT_UPDATE_SOURCE.repo,
          token: typeof parsed.token === 'string' ? parsed.token : '',
        };
      }
    } catch {
      /* localStorage indisponível: usa a origem padrão */
    }
    return { ...DEFAULT_UPDATE_SOURCE };
  }

  static saveSource(source: UpdateSourceSettings): UpdateSourceSettings {
    const normalized: UpdateSourceSettings = {
      repo: source.repo.trim() || DEFAULT_UPDATE_SOURCE.repo,
      token: source.token.trim(),
    };
    try {
      localStorage.setItem(SOURCE_KEY, JSON.stringify(normalized));
    } catch {
      /* localStorage indisponível: vale só para esta sessão */
    }
    return normalized;
  }
}
