import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

/**
 * Snapshot of the detected VODKA install, returned by `detect_environment`.
 * Mirrors the Rust `VodkaEnvironment` struct.
 */
export interface VodkaEnvironment {
  found: boolean;
  configPath: string | null;
  // Paths
  gameDir: string | null;
  gameExe: string | null;
  vodkaExe: string | null;
  cacheDir: string | null;
  dataDir: string | null;
  bindings: string | null;
  shaderReplace: string | null;
  settingsIni: string | null;
  modsDir: string | null;
  // Runtimes
  dlssPath: string | null;
  fsrPath: string | null;
  xessPath: string | null;
  streamlineDir: string | null;
  mfgUnlocker: string | null;
  // Launch options
  console: string;
  resolution: string | null;
  skipIntro: boolean;
  streamBudget: number | null;
  cardBudget: number | null;
  ultimateEdition: boolean;
  viceCityPack: boolean;
  dlssPreset: string | null;
  rt: string;
  subrenderWorkers: number | null;
  lazyPipelines: boolean;
  perfOverlay: boolean;
  hidePipelineBanner: boolean;
  gameLanguage: string | null;
  ultrawide: boolean;
  allowTearing: boolean;
  vsync: boolean;
  asyncCompute: boolean;
  useMfgUnlocker: boolean;
  overlayTheme: string;
}

/** Fields the user may override before launching (all optional). */
export interface LaunchRequest {
  gameDir?: string;
  vodkaExe?: string;
  cacheDir?: string;
  dataDir?: string;
  console?: string;
  resolution?: string;
  skipIntro?: boolean;
  cardBudget?: number | null;
  streamBudget?: number | null;
  ultimateEdition?: boolean;
  viceCityPack?: boolean;
  dlssPreset?: string;
  rt?: string;
  subrenderWorkers?: number | null;
  useMfgUnlocker?: boolean;
  ultrawide?: boolean;
  vsync?: boolean;
  asyncCompute?: boolean;
  allowTearing?: boolean;
  lazyPipelines?: boolean;
  perfOverlay?: boolean;
  hidePipelineBanner?: boolean;
  gameLanguage?: string;
  /** Overrides LARP_* da aba Ambiente (vencem o settings.ini). */
  extraEnv?: Record<string, string>;
}

export interface GameStatus {
  running: boolean;
  pid: number;
}

export interface GameLogLine {
  source: 'stdout' | 'stderr' | 'system';
  text: string;
}

/** Game process status events pushed by the backend. */
export interface GameStatusEvent {
  running: boolean;
  pid: number;
  exitCode: number | null;
}

export class LaunchService {
  static async detectEnvironment(): Promise<VodkaEnvironment> {
    return invoke<VodkaEnvironment>('detect_environment');
  }

  static async launchGame(request: LaunchRequest): Promise<number> {
    return invoke<number>('launch_game', { request });
  }

  static async stopGame(): Promise<void> {
    return invoke<void>('stop_game');
  }

  static async getGameStatus(): Promise<GameStatus> {
    return invoke<GameStatus>('get_game_status');
  }

  /** Subscribes to live log lines. Returns an unsubscribe function. */
  static async onLog(cb: (line: GameLogLine) => void): Promise<UnlistenFn> {
    return listen<GameLogLine>('game://log', (event) => cb(event.payload));
  }

  /** Subscribes to process status changes. Returns an unsubscribe function. */
  static async onStatus(cb: (status: GameStatusEvent) => void): Promise<UnlistenFn> {
    return listen<GameStatusEvent>('game://status', (event) => cb(event.payload));
  }
}
