import { app, BrowserWindow } from 'electron';
import { autoUpdater, type ProgressInfo, type UpdateInfo } from 'electron-updater';
import type { UpdaterState } from '../src/types/models';

export class AppUpdaterController {
  private state: UpdaterState;
  private getWindow: () => BrowserWindow | null;

  constructor(getWindow: () => BrowserWindow | null) {
    this.getWindow = getWindow;
    this.state = {
      status: app.isPackaged ? 'idle' : 'dev',
      currentVersion: app.getVersion(),
    };

    if (!app.isPackaged) {
      return;
    }

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;

    autoUpdater.on('checking-for-update', () => {
      this.updateState({
        status: 'checking',
        error: undefined,
      });
    });

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.updateState({
        status: 'available',
        availableVersion: info.version,
        releaseNotes: this.normalizeNotes(info.releaseNotes),
        progress: 0,
        checkedAt: Date.now(),
        error: undefined,
      });
    });

    autoUpdater.on('update-not-available', () => {
      this.updateState({
        status: 'not-available',
        availableVersion: undefined,
        progress: undefined,
        checkedAt: Date.now(),
        error: undefined,
      });
    });

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      this.updateState({
        status: 'downloading',
        progress: Math.round(progress.percent),
      });
    });

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.updateState({
        status: 'downloaded',
        availableVersion: info.version,
        releaseNotes: this.normalizeNotes(info.releaseNotes),
        progress: 100,
        checkedAt: Date.now(),
      });
    });

    autoUpdater.on('error', (err: Error) => {
      this.updateState({
        status: 'error',
        error: err?.message || 'Не удалось проверить обновления',
        checkedAt: Date.now(),
      });
    });
  }

  private normalizeNotes(
    notes: UpdateInfo['releaseNotes'],
  ): string | undefined {
    if (!notes) return undefined;
    if (typeof notes === 'string') {
      return notes.replace(/<[^>]+>/g, '').trim();
    }
    if (Array.isArray(notes)) {
      return notes
        .map((n) => (typeof n === 'string' ? n : n.note ?? ''))
        .join('\n')
        .replace(/<[^>]+>/g, '')
        .trim();
    }
    return undefined;
  }

  private updateState(patch: Partial<UpdaterState>): void {
    this.state = { ...this.state, ...patch };
    const win = this.getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('updater:state', this.state);
    }
  }

  getState(): UpdaterState {
    return { ...this.state };
  }

  async checkForUpdates(silent = false): Promise<UpdaterState> {
    if (!app.isPackaged) {
      this.updateState({
        status: 'dev',
        checkedAt: Date.now(),
      });
      return this.getState();
    }

    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      if (!silent) {
        this.updateState({
          status: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'Ошибка проверки обновлений',
          checkedAt: Date.now(),
        });
      }
    }
    return this.getState();
  }

  installNow(): void {
    if (!app.isPackaged) return;
    if (this.state.status === 'downloaded') {
      autoUpdater.quitAndInstall(false, true);
    }
  }
}
