import { useCallback, useEffect, useRef, useState } from 'react';
import type { UnlistenFn } from '@tauri-apps/api/event';
import { UpdateService } from '@services/UpdateService';
import { errorMessage } from '@utils/format';
import type {
  AppUpdateInfo,
  UpdateProgress,
  UpdateSourceSettings,
  UpdateTarget,
  VodkaUpdateInfo,
} from '@types/update';

const LATER_VODKA = 'vodka.updateLater';
const LATER_APP = 'vodka.gfx.updateLater';

function readDismissed(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeDismissed(key: string, version: string): void {
  try {
    localStorage.setItem(key, version);
  } catch {
    /* localStorage indisponível: dispensa vale só para esta sessão */
  }
}

export interface UpdateStatus {
  text: string;
  error: boolean;
}

export type UpdateDialog =
  | { kind: 'vodka-update'; info: VodkaUpdateInfo }
  | { kind: 'app-update'; info: AppUpdateInfo }
  | { kind: 'vodka-versions' }
  | { kind: 'app-source' }
  | null;

export interface UpdaterApi {
  appVersion: string;
  menuOpen: boolean;
  toggleMenu: () => void;
  closeMenu: () => void;
  dialog: UpdateDialog;
  closeDialog: () => void;
  vodkaInfo: VodkaUpdateInfo | null;
  appInfo: AppUpdateInfo | null;
  vodkaChecking: boolean;
  appChecking: boolean;
  vodkaStatus: UpdateStatus | null;
  appStatus: UpdateStatus | null;
  installing: UpdateTarget | null;
  progress: UpdateProgress | null;
  source: UpdateSourceSettings;
  // Estado derivado para o rail e os banners
  hasUpdate: boolean;
  updateCount: number;
  updateBadge: string | null;
  updateLabel: string;
  bannerVodka: VodkaUpdateInfo | null;
  bannerApp: AppUpdateInfo | null;
  // Ações
  checkVodka: (manual?: boolean) => Promise<void>;
  checkApp: (manual?: boolean, override?: UpdateSourceSettings) => Promise<void>;
  installVodka: (version?: string) => Promise<void>;
  installApp: () => Promise<void>;
  dismissVodka: () => void;
  dismissApp: () => void;
  openVodkaDialog: () => void;
  openAppDialog: () => void;
  openVersionsDialog: () => void;
  openSourceDialog: () => void;
  saveSource: (source: UpdateSourceSettings) => UpdateSourceSettings;
}

export function useUpdater(
  showToast: (message: string, type: 'success' | 'error') => void,
): UpdaterApi {
  const [appVersion, setAppVersion] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<UpdateDialog>(null);
  const [source, setSource] = useState<UpdateSourceSettings>(() => UpdateService.getSource());
  const sourceRef = useRef(source);

  const [vodkaInfo, setVodkaInfo] = useState<VodkaUpdateInfo | null>(null);
  const [appInfo, setAppInfo] = useState<AppUpdateInfo | null>(null);
  const [vodkaChecking, setVodkaChecking] = useState(false);
  const [appChecking, setAppChecking] = useState(false);
  const [vodkaStatus, setVodkaStatus] = useState<UpdateStatus | null>(null);
  const [appStatus, setAppStatus] = useState<UpdateStatus | null>(null);
  const [installing, setInstalling] = useState<UpdateTarget | null>(null);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [vodkaDismissed, setVodkaDismissed] = useState(() => readDismissed(LATER_VODKA));
  const [appDismissed, setAppDismissed] = useState(() => readDismissed(LATER_APP));

  const vodkaCheckingRef = useRef(false);
  const appCheckingRef = useRef(false);
  const installingRef = useRef<UpdateTarget | null>(null);

  const checkVodka = useCallback(
    async (manual = false) => {
      if (vodkaCheckingRef.current || installingRef.current) return;
      vodkaCheckingRef.current = true;
      setVodkaChecking(true);
      if (manual) setVodkaStatus({ text: 'Verificando atualizações do VODKA…', error: false });
      try {
        const info = await UpdateService.checkVodka();
        setVodkaInfo(info);
        const installed = info.currentVersion ? `v${info.currentVersion}` : 'desconhecida';
        const text = info.updateAvailable
          ? `VODKA v${info.latestVersion} disponível (instalado: ${installed}).`
          : `O runtime VODKA já está atualizado (v${info.latestVersion}).`;
        setVodkaStatus({ text, error: false });
        if (manual) {
          showToast(
            info.updateAvailable ? `VODKA v${info.latestVersion} disponível` : 'O VODKA já está atualizado',
            'success',
          );
        }
      } catch (error) {
        const message = errorMessage(error);
        setVodkaStatus({ text: message, error: true });
        if (manual) showToast(message, 'error');
      } finally {
        vodkaCheckingRef.current = false;
        setVodkaChecking(false);
      }
    },
    [showToast],
  );

  const checkApp = useCallback(
    async (manual = false, override?: UpdateSourceSettings) => {
      if (appCheckingRef.current || installingRef.current) return;
      appCheckingRef.current = true;
      setAppChecking(true);
      if (manual) {
        setAppStatus({
          text: 'Verificando atualização do VODKA Graphics Control…',
          error: false,
        });
      }
      try {
        const info = await UpdateService.checkApp(override ?? sourceRef.current);
        setAppInfo(info);
        const text = info.updateAvailable
          ? `VODKA Graphics Control v${info.latestVersion} disponível (instalado: v${info.currentVersion}).`
          : `O VODKA Graphics Control já está atualizado (v${info.currentVersion}).`;
        setAppStatus({ text, error: false });
        if (manual) {
          showToast(
            info.updateAvailable
              ? `App v${info.latestVersion} disponível`
              : 'O VODKA Graphics Control já está atualizado',
            'success',
          );
        }
      } catch (error) {
        const message = errorMessage(error);
        setAppStatus({ text: message, error: true });
        if (manual) showToast(message, 'error');
      } finally {
        appCheckingRef.current = false;
        setAppChecking(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    let active = true;
    let unlisten: UnlistenFn | undefined;

    UpdateService.getAppVersion()
      .then((version) => {
        if (active) setAppVersion(version);
      })
      .catch(() => {
        if (active) setAppVersion('1.0.0');
      });

    UpdateService.onProgress((next) => {
      if (active) setProgress(next);
    })
      .then((stop) => {
        if (active) unlisten = stop;
        else stop();
      })
      .catch(() => {
        /* sem backend de eventos (ex.: preview no navegador) */
      });

    void checkVodka(false);
    void checkApp(false);

    return () => {
      active = false;
      unlisten?.();
    };
  }, [checkVodka, checkApp]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const beginInstall = useCallback((target: UpdateTarget, message: string): boolean => {
    if (installingRef.current) return false;
    installingRef.current = target;
    setInstalling(target);
    setMenuOpen(false);
    setDialog(null);
    setProgress({ stage: 'checking', message, bytes: 0, total: null });
    return true;
  }, []);

  const endInstall = useCallback(() => {
    installingRef.current = null;
    setInstalling(null);
    setProgress(null);
  }, []);

  const installVodka = useCallback(
    async (version?: string) => {
      const target = version ? `VODKA v${version}` : 'atualização do VODKA';
      if (!beginInstall('vodka', `Preparando ${target}…`)) return;
      setVodkaStatus({ text: `Instalando ${target}…`, error: false });
      let installed = false;
      try {
        const info = await UpdateService.installVodka(null, version ?? null);
        setVodkaInfo(info);
        setVodkaStatus({ text: `VODKA v${info.latestVersion} instalado.`, error: false });
        showToast(`VODKA v${info.latestVersion} instalado`, 'success');
        installed = true;
      } catch (error) {
        const message = errorMessage(error);
        setVodkaStatus({ text: message, error: true });
        showToast(message, 'error');
      } finally {
        endInstall();
      }
      // Depois de um rollback, atualiza o estado para oferecer de novo a versão mais nova.
      if (installed && version) void checkVodka(false);
    },
    [beginInstall, endInstall, checkVodka, showToast],
  );

  const installApp = useCallback(async () => {
    if (!beginInstall('app', 'Baixando VODKA Graphics Control…')) return;
    setAppStatus({ text: 'Instalando atualização do VODKA Graphics Control…', error: false });
    try {
      const info = await UpdateService.installApp(sourceRef.current);
      setAppInfo(info);
      setAppStatus({ text: `VODKA Graphics Control v${info.latestVersion} instalado.`, error: false });
      setProgress({
        stage: 'restarting',
        message: 'Reiniciando VODKA Graphics Control…',
        bytes: 0,
        total: null,
      });
      // O processo do app será encerrado pelo backend; mantém o overlay até lá.
    } catch (error) {
      const message = errorMessage(error);
      setAppStatus({ text: message, error: true });
      showToast(message, 'error');
      endInstall();
    }
  }, [beginInstall, endInstall, showToast]);

  const dismissVodka = useCallback(() => {
    const version = vodkaInfo?.latestVersion;
    if (!version) return;
    writeDismissed(LATER_VODKA, version);
    setVodkaDismissed(version);
  }, [vodkaInfo]);

  const dismissApp = useCallback(() => {
    const version = appInfo?.latestVersion;
    if (!version) return;
    writeDismissed(LATER_APP, version);
    setAppDismissed(version);
  }, [appInfo]);

  const openVodkaDialog = useCallback(() => {
    setMenuOpen(false);
    if (vodkaInfo) setDialog({ kind: 'vodka-update', info: vodkaInfo });
  }, [vodkaInfo]);

  const openAppDialog = useCallback(() => {
    setMenuOpen(false);
    if (appInfo) setDialog({ kind: 'app-update', info: appInfo });
  }, [appInfo]);

  const openVersionsDialog = useCallback(() => {
    setMenuOpen(false);
    setDialog({ kind: 'vodka-versions' });
  }, []);

  const openSourceDialog = useCallback(() => {
    setMenuOpen(false);
    setDialog({ kind: 'app-source' });
  }, []);

  const saveSource = useCallback((next: UpdateSourceSettings) => {
    const normalized = UpdateService.saveSource(next);
    sourceRef.current = normalized;
    setSource(normalized);
    return normalized;
  }, []);

  const hasVodkaUpdate = !!vodkaInfo?.updateAvailable;
  const hasAppUpdate = !!appInfo?.updateAvailable;
  const hasUpdate = hasVodkaUpdate || hasAppUpdate;
  const updateCount = Number(hasVodkaUpdate) + Number(hasAppUpdate);
  const updateLatest = hasVodkaUpdate
    ? vodkaInfo?.latestVersion ?? null
    : hasAppUpdate
      ? appInfo?.latestVersion ?? null
      : null;
  const checking = vodkaChecking || appChecking;
  const updateLabel = installing
    ? 'Atualizando…'
    : checking
      ? 'Verificando…'
      : hasUpdate
        ? updateCount > 1
          ? 'Atualizações (2)'
          : `Atualizar v${updateLatest}`
        : 'Atualizações';
  const updateBadge = hasUpdate
    ? updateCount > 1
      ? '2'
      : updateLatest
        ? `v${updateLatest}`
        : null
    : null;

  const bannerVodka =
    !installing && vodkaInfo?.updateAvailable && vodkaInfo.latestVersion !== vodkaDismissed
      ? vodkaInfo
      : null;
  const bannerApp =
    !installing && appInfo?.updateAvailable && appInfo.latestVersion !== appDismissed
      ? appInfo
      : null;

  return {
    appVersion,
    menuOpen,
    toggleMenu,
    closeMenu,
    dialog,
    closeDialog,
    vodkaInfo,
    appInfo,
    vodkaChecking,
    appChecking,
    vodkaStatus,
    appStatus,
    installing,
    progress,
    source,
    hasUpdate,
    updateCount,
    updateBadge,
    updateLabel,
    bannerVodka,
    bannerApp,
    checkVodka,
    checkApp,
    installVodka,
    installApp,
    dismissVodka,
    dismissApp,
    openVodkaDialog,
    openAppDialog,
    openVersionsDialog,
    openSourceDialog,
    saveSource,
  };
}
