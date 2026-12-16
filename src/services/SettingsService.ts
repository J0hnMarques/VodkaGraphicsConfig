import type { UserSettings } from '@types/settings';
import { DEFAULT_USER_SETTINGS } from '@types/settings';

const SETTINGS_KEY = 'vodka-graphics-control-settings';

export class SettingsService {
  static getSettings(): UserSettings {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...DEFAULT_USER_SETTINGS, ...parsed };
      }
    } catch (e) {
      console.error('Erro ao carregar configurações:', e);
    }
    return { ...DEFAULT_USER_SETTINGS };
  }

  static saveSettings(settings: Partial<UserSettings>): UserSettings {
    try {
      const current = this.getSettings();
      const updated = { ...current, ...settings };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('vodka-settings-changed', { detail: updated }));
      return updated;
    } catch (e) {
      console.error('Erro ao salvar configurações:', e);
      throw e;
    }
  }

  static resetSettings(): UserSettings {
    localStorage.removeItem(SETTINGS_KEY);
    return { ...DEFAULT_USER_SETTINGS };
  }

  static getVodkaDataPath(): string {
    return this.getSettings().vodkaDataPath;
  }

  static getSettingsFilePath(): string {
    return this.getSettings().settingsFilePath;
  }
}