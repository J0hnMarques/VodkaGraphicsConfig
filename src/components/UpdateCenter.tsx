import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@components/Icon';
import { UpdateService } from '@services/UpdateService';
import { errorMessage, formatBytes, releaseSummary } from '@utils/format';
import type { UpdaterApi } from '@hooks/useUpdater';
import type {
  AppUpdateInfo,
  UpdateProgress,
  UpdateSourceSettings,
  UpdateTarget,
  VodkaUpdateInfo,
} from '@types/update';
import { DEFAULT_UPDATE_SOURCE } from '@types/update';

// ---------------------------------------------------------------------------
// Banners no topo do canvas
// ---------------------------------------------------------------------------

export const UpdateBanners: React.FC<{ updater: UpdaterApi }> = ({ updater }) => {
  const { bannerVodka, bannerApp, installing } = updater;
  if (installing || (!bannerVodka && !bannerApp)) return null;

  return (
    <>
      {bannerVodka && (
        <div className="update-banner" role="status">
          <div className="update-banner-head">
            <Icon name="download" />
            <div className="update-banner-copy">
              <strong>VODKA {bannerVodka.latestVersion} disponível</strong>
              <small>{releaseSummary(bannerVodka.notes, bannerVodka.releaseName)}</small>
            </div>
            <div className="update-banner-actions">
              <button type="button" className="btn sm ghost" onClick={updater.dismissVodka}>
                Depois
              </button>
              <button
                type="button"
                className="btn sm primary"
                onClick={updater.openVodkaDialog}
                disabled={updater.vodkaChecking || updater.installing !== null}
              >
                Atualizar
              </button>
            </div>
          </div>
        </div>
      )}
      {bannerApp && (
        <div className="update-banner" role="status">
          <div className="update-banner-head">
            <Icon name="download" />
            <div className="update-banner-copy">
              <strong>VODKA Graphics Control {bannerApp.latestVersion} disponível</strong>
              <small>{releaseSummary(bannerApp.notes, bannerApp.releaseName)}</small>
            </div>
            <div className="update-banner-actions">
              <button type="button" className="btn sm ghost" onClick={updater.dismissApp}>
                Depois
              </button>
              <button
                type="button"
                className="btn sm primary"
                onClick={updater.openAppDialog}
                disabled={updater.appChecking || updater.installing !== null}
              >
                Atualizar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// ---------------------------------------------------------------------------
// Menu estilo launcher oficial
// ---------------------------------------------------------------------------

const UpdateMenu: React.FC<{ updater: UpdaterApi }> = ({ updater }) => {
  const {
    appVersion,
    vodkaInfo,
    appInfo,
    vodkaChecking,
    appChecking,
    vodkaStatus,
    appStatus,
    installing,
    checkVodka,
    checkApp,
    openVodkaDialog,
    openAppDialog,
    openVersionsDialog,
    openSourceDialog,
  } = updater;
  const menuRef = useRef<HTMLDivElement>(null);
  const busy = installing !== null;

  useEffect(() => {
    menuRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={menuRef}
      className="action-menu"
      id="update-menu"
      role="group"
      aria-label="Atualizações"
      tabIndex={-1}
    >
      <p className="update-menu-meta">
        Instalado: VODKA Graphics Control v{appVersion || '…'}
        {vodkaInfo?.currentVersion ? ` · VODKA v${vodkaInfo.currentVersion}` : ''}
      </p>

      <p className="action-menu-heading">Runtime VODKA</p>
      {vodkaInfo?.updateAvailable && (
        <button
          type="button"
          className="menu-update"
          onClick={openVodkaDialog}
          disabled={busy || vodkaChecking}
        >
          <Icon name="download" />
          Atualizar VODKA v{vodkaInfo.latestVersion}
        </button>
      )}
      <button
        type="button"
        onClick={() => void checkVodka(true)}
        disabled={busy || vodkaChecking}
      >
        <Icon name="refresh" />
        {vodkaChecking ? 'Verificando VODKA…' : 'Verificar atualizações do VODKA'}
      </button>
      <button
        type="button"
        onClick={openVersionsDialog}
        disabled={busy || vodkaChecking || appChecking}
      >
        <Icon name="revert" />
        Outras versões do VODKA
      </button>
      {vodkaStatus && (
        <p role="status" className={vodkaStatus.error ? 'error' : ''}>
          {vodkaStatus.text}
        </p>
      )}

      <p className="action-menu-heading">VODKA Graphics Control</p>
      {appInfo?.updateAvailable && (
        <button
          type="button"
          className="menu-update"
          onClick={openAppDialog}
          disabled={busy || appChecking}
        >
          <Icon name="download" />
          Atualizar app v{appInfo.latestVersion}
        </button>
      )}
      <button
        type="button"
        onClick={() => void checkApp(true)}
        disabled={busy || appChecking}
      >
        <Icon name="refresh" />
        {appChecking ? 'Verificando app…' : 'Verificar atualização do app'}
      </button>
      <button type="button" onClick={openSourceDialog} disabled={busy}>
        <Icon name="settings" />
        Configurar origem do app
      </button>
      {appStatus && (
        <p role="status" className={appStatus.error ? 'error' : ''}>
          {appStatus.text}
        </p>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Modal base (<dialog> nativo, como o version-picker do launcher)
// ---------------------------------------------------------------------------

const Modal: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({
  onClose,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute('open', '');
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="version-picker"
      aria-labelledby="version-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
};

// ---------------------------------------------------------------------------
// Diálogos
// ---------------------------------------------------------------------------

const VodkaUpdateDialog: React.FC<{
  info: VodkaUpdateInfo;
  onClose: () => void;
  onInstall: () => void;
}> = ({ info, onClose, onInstall }) => {
  const size = info.assetSize ? ` — ${formatBytes(info.assetSize)}` : '';
  return (
    <Modal onClose={onClose}>
      <h2 id="version-title">
        VODKA {info.latestVersion} disponível{size}
      </h2>
      <p>
        {info.currentVersion
          ? `Instalado v${info.currentVersion}`
          : 'Versão instalada desconhecida'}
      </p>
      <p>
        O VODKA verificará o download com o checksum SHA-256 publicado em{' '}
        {info.source || 'GitHub'}.
      </p>
      <div className="release-notes" tabIndex={0} dir="auto">
        {info.notes.trim() || info.releaseName}
      </div>
      <p>
        Suas configurações, saves e cache de shaders são mantidos. O jogo e o
        launcher oficial não são reiniciados.
      </p>
      <div className="version-actions">
        <button type="button" className="btn" onClick={onClose} autoFocus>
          Cancelar
        </button>
        <button type="button" className="btn primary" onClick={onInstall}>
          Atualizar VODKA
        </button>
      </div>
    </Modal>
  );
};

const AppUpdateDialog: React.FC<{
  info: AppUpdateInfo;
  onClose: () => void;
  onInstall: () => void;
}> = ({ info, onClose, onInstall }) => {
  const size = info.assetSize ? ` — ${formatBytes(info.assetSize)}` : '';
  return (
    <Modal onClose={onClose}>
      <h2 id="version-title">
        VODKA Graphics Control {info.latestVersion} disponível{size}
      </h2>
      <p>Instalado v{info.currentVersion}</p>
      <p>
        {info.checksumsUrl
          ? `O download será verificado com o SHA-256 publicado em ${info.source || 'GitHub'}.`
          : 'O release não publica SHA256SUMS.txt; o executável será validado antes de substituir o app.'}
      </p>
      <div className="release-notes" tabIndex={0} dir="auto">
        {info.notes.trim() || info.releaseName}
      </div>
      <p>
        O aplicativo será reiniciado automaticamente. Suas configurações e o
        ambiente VODKA não são alterados.
      </p>
      <div className="version-actions">
        <button type="button" className="btn" onClick={onClose} autoFocus>
          Cancelar
        </button>
        <button type="button" className="btn primary" onClick={onInstall}>
          Atualizar e reiniciar
        </button>
      </div>
    </Modal>
  );
};

const VersionsDialog: React.FC<{
  onClose: () => void;
  onInstall: (version: string) => void;
}> = ({ onClose, onInstall }) => {
  const [versions, setVersions] = useState<VodkaUpdateInfo[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let active = true;
    UpdateService.previousVodka(null)
      .then((list) => {
        if (active) setVersions(list);
      })
      .catch((error) => {
        if (active) setLoadError(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);

  const current = versions?.find((item) => item.latestVersion === selected) ?? null;
  const title =
    confirming && selected ? `Instalar VODKA v${selected}?` : 'Versões anteriores do VODKA';

  return (
    <Modal onClose={onClose}>
      <h2 id="version-title">{title}</h2>
      {versions === null && !loadError && <p role="status">Carregando versões…</p>}
      {loadError && (
        <p role="status" className="error">
          Não foi possível carregar as versões anteriores. {loadError}
        </p>
      )}
      {versions && versions.length === 0 && (
        <p role="status">Nenhuma versão anterior disponível.</p>
      )}
      {versions && versions.length > 0 && !confirming && (
        <>
          <p>Escolha uma versão estável anterior à instalada.</p>
          <div className="select-wrap">
            <select
              className="select-native"
              aria-label="Escolher versão"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              <option value="">Escolha uma versão</option>
              {versions.map((version) => (
                <option key={version.latestVersion} value={version.latestVersion}>
                  v{version.latestVersion}
                  {version.assetSize ? ` — ${formatBytes(version.assetSize)}` : ''}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {confirming && current && (
        <>
          <p>
            Isso substitui o VODKA e o launcher oficial. O jogo e os saves
            permanecem no lugar. Versões antigas podem ignorar configurações
            mais novas.
          </p>
          {current.notes.trim() && (
            <div className="release-notes" tabIndex={0} dir="auto">
              {current.notes.trim()}
            </div>
          )}
        </>
      )}
      <div className="version-actions">
        <button type="button" className="btn" onClick={onClose} autoFocus>
          Cancelar
        </button>
        {versions && versions.length > 0 && !confirming && (
          <button
            type="button"
            className="btn primary"
            disabled={!selected}
            onClick={() => setConfirming(true)}
          >
            Instalar versão
          </button>
        )}
        {confirming && current && (
          <button type="button" className="btn primary" onClick={() => onInstall(selected)}>
            Instalar versão
          </button>
        )}
      </div>
    </Modal>
  );
};

const SourceDialog: React.FC<{
  source: UpdateSourceSettings;
  onClose: () => void;
  onSave: (source: UpdateSourceSettings) => void;
}> = ({ source, onClose, onSave }) => {
  const [repo, setRepo] = useState(source.repo || DEFAULT_UPDATE_SOURCE.repo);
  const [token, setToken] = useState(source.token);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave({ repo, token });
  };

  return (
    <Modal onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <h2 id="version-title">Origem das atualizações do app</h2>
        <p>
          O VODKA Graphics Control busca versões novas nos releases do GitHub.
          Para repositório privado, informe um token com permissão de leitura (repo).
        </p>
        <div className="form-field">
          <label className="field-label" htmlFor="update-source-repo">
            Repositório (owner/repo)
          </label>
          <input
            id="update-source-repo"
            className="input-field font-mono"
            type="text"
            value={repo}
            onChange={(event) => setRepo(event.target.value)}
            placeholder={DEFAULT_UPDATE_SOURCE.repo}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className="form-field">
          <label className="field-label" htmlFor="update-source-token">
            Token do GitHub (opcional)
          </label>
          <input
            id="update-source-token"
            className="input-field font-mono"
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="ghp_… ou github_pat_…"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p className="hint">
          O token fica salvo apenas neste computador (localStorage). Assets
          aceitos no release: <code>vodka-graphics-control.exe</code> ou um ZIP
          com esse executável; <code>SHA256SUMS.txt</code> é conferido quando
          presente. Tag no formato <code>vX.Y.Z</code>.
        </p>
        <div className="version-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Overlay de progresso
// ---------------------------------------------------------------------------

const UpdateProgressOverlay: React.FC<{
  progress: UpdateProgress | null;
  installing: UpdateTarget;
}> = ({ progress, installing }) => {
  const fallback =
    installing === 'app'
      ? 'Preparando VODKA Graphics Control…'
      : 'Preparando atualização do VODKA…';
  const message = progress?.message || fallback;
  const totalBytes = progress?.total ?? 0;
  const hasTotal = totalBytes > 0;
  const pct =
    hasTotal && progress ? Math.min(100, Math.round((progress.bytes / totalBytes) * 100)) : null;
  const detail =
    progress?.stage === 'downloading' && hasTotal && progress
      ? `${formatBytes(progress.bytes)} / ${formatBytes(totalBytes)} (${pct}%)`
      : progress?.stage === 'downloading' && progress.bytes > 0
        ? formatBytes(progress.bytes)
        : '';

  return (
    <>
      <div className="update-lock" aria-hidden="true" />
      <div className="update-banner" id="update-progress" role="status" aria-live="polite">
        <div className="update-banner-head">
          <div className="update-banner-copy">
            <strong>{message}</strong>
            {detail && <small>{detail}</small>}
          </div>
        </div>
        <div className={`update-banner-track${pct == null ? ' indeterminate' : ''}`}>
          <div className="update-banner-fill" style={{ width: `${pct ?? 35}%` }} />
        </div>
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// Camada raiz: menu + diálogos + progresso
// ---------------------------------------------------------------------------

export const UpdateOverlay: React.FC<{ updater: UpdaterApi }> = ({ updater }) => {
  const { menuOpen, closeMenu, dialog } = updater;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || target.closest('#update-menu, #rail-update-btn')) return;
      closeMenu();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeMenu();
      document.getElementById('rail-update-btn')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, closeMenu]);

  return (
    <>
      {menuOpen && <UpdateMenu updater={updater} />}

      {dialog?.kind === 'vodka-update' && (
        <VodkaUpdateDialog
          info={dialog.info}
          onClose={updater.closeDialog}
          onInstall={() => {
            updater.closeDialog();
            void updater.installVodka();
          }}
        />
      )}
      {dialog?.kind === 'app-update' && (
        <AppUpdateDialog
          info={dialog.info}
          onClose={updater.closeDialog}
          onInstall={() => {
            updater.closeDialog();
            void updater.installApp();
          }}
        />
      )}
      {dialog?.kind === 'vodka-versions' && (
        <VersionsDialog
          onClose={updater.closeDialog}
          onInstall={(version) => {
            updater.closeDialog();
            void updater.installVodka(version);
          }}
        />
      )}
      {dialog?.kind === 'app-source' && (
        <SourceDialog
          source={updater.source}
          onClose={updater.closeDialog}
          onSave={(next) => {
            const normalized = updater.saveSource(next);
            updater.closeDialog();
            void updater.checkApp(true, normalized);
          }}
        />
      )}

      {updater.installing && (
        <UpdateProgressOverlay progress={updater.progress} installing={updater.installing} />
      )}
    </>
  );
};
