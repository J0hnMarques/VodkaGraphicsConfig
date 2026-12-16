/** Tipos do atualizador (runtime VODKA + próprio VODKA Graphics Control). */

export interface VodkaUpdateInfo {
  currentVersion: string | null;
  latestVersion: string;
  updateAvailable: boolean;
  releaseName: string;
  releaseUrl: string;
  notes: string;
  assetUrl: string | null;
  assetSize: number | null;
  checksumsUrl: string | null;
  source: string;
  installDir: string;
}

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseName: string;
  releaseUrl: string;
  notes: string;
  assetName: string | null;
  assetUrl: string | null;
  assetSize: number | null;
  checksumsUrl: string | null;
  repo: string;
  source: string;
}

export interface UpdateProgress {
  stage: string;
  message: string;
  bytes: number;
  total: number | null;
}

export interface UpdateSourceSettings {
  repo: string;
  token: string;
}

export const DEFAULT_UPDATE_SOURCE: UpdateSourceSettings = {
  repo: 'J0hnMarques/VodkaGraphicsConfig',
  token: '',
};

export type UpdateTarget = 'vodka' | 'app';
