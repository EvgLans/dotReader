import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
} from 'electron';
import path from 'node:path';
import type { AppSettings } from '../src/types/models';
import { lookupWordDefinitionOnline } from './dictionaryLookup';
import {
  parseFileFromPath,
  parsePastedText,
  parseUrlInput,
  SUPPORTED_FILE_EXTENSIONS,
} from './parsers';
import { LibraryStore } from './storage/libraryStore';
import { AppUpdaterController } from './updater';

let mainWindow: BrowserWindow | null = null;
let store: LibraryStore;
let updater: AppUpdaterController;

const THEME_BG: Record<string, string> = {
  paper: '#F2F1E8',
  night: '#131315',
  snow: '#FAFAFA',
};

function getIconPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar', 'build', 'icon.png');
  }
  return path.join(app.getAppPath(), 'build', 'icon.png');
}

async function createWindow(): Promise<void> {
  const settings = await store.getSettings();
  const bg = THEME_BG[settings.theme] ?? THEME_BG.paper;

  const envX = process.env.DOTREADER_WIN_X ? Number(process.env.DOTREADER_WIN_X) : undefined;
  const envY = process.env.DOTREADER_WIN_Y ? Number(process.env.DOTREADER_WIN_Y) : undefined;

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 820,
    minHeight: 560,
    ...(Number.isFinite(envX) && Number.isFinite(envY) ? { x: envX, y: envY } : {}),
    frame: false,
    backgroundColor: bg,
    icon: getIconPath(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  const emitWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('window:state', {
      maximized: mainWindow.isMaximized(),
      fullscreen: mainWindow.isFullScreen(),
    });
  };

  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);
  mainWindow.on('enter-full-screen', emitWindowState);
  mainWindow.on('leave-full-screen', emitWindowState);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  // Library & Documents
  ipcMain.handle('library:list', () => store.listDocuments());
  ipcMain.handle('library:get', (_e, id: string) => store.getDocument(id));
  ipcMain.handle('library:delete', (_e, id: string) => store.deleteDocument(id));
  ipcMain.handle('library:progress', (_e, id: string, wordIndex: number) =>
    store.updateProgress(id, wordIndex),
  );
  ipcMain.handle(
    'library:bookmark:toggle',
    (_e, id: string, wordIndex: number, excerpt: string, label?: string) =>
      store.toggleBookmark(id, wordIndex, excerpt, label),
  );
  ipcMain.handle('library:bookmark:delete', (_e, id: string, bookmarkId: string) =>
    store.deleteBookmark(id, bookmarkId),
  );

  // Dictionary
  ipcMain.handle('dict:get', () => store.getDictionary());
  ipcMain.handle(
    'dict:entry:add',
    (
      _e,
      input: {
        word: string;
        context?: string;
        sourceTitle?: string;
        folderId?: string | null;
        definition?: string;
      },
    ) => store.addDictionaryEntry(input),
  );
  ipcMain.handle(
    'dict:entry:update',
    (
      _e,
      id: string,
      patch: { word?: string; definition?: string; folderId?: string | null },
    ) => store.updateDictionaryEntry(id, patch),
  );
  ipcMain.handle('dict:entry:delete', (_e, id: string) =>
    store.deleteDictionaryEntry(id),
  );
  ipcMain.handle('dict:folder:create', (_e, name: string) =>
    store.createDictionaryFolder(name),
  );
  ipcMain.handle('dict:folder:rename', (_e, id: string, name: string) =>
    store.renameDictionaryFolder(id, name),
  );
  ipcMain.handle('dict:folder:delete', (_e, id: string) =>
    store.deleteDictionaryFolder(id),
  );
  ipcMain.handle('dict:lookup', (_e, word: string) =>
    lookupWordDefinitionOnline(word),
  );
  ipcMain.handle('shell:open-external', (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      return shell.openExternal(url);
    }
    return undefined;
  });
  ipcMain.handle('clipboard:write', (_e, text: string) => {
    clipboard.writeText(text);
  });

  // Importers
  ipcMain.handle('import:dialog', async () => {
    const win = mainWindow ?? undefined;
    const result = await dialog.showOpenDialog(win!, {
      title: 'Открыть книгу или текст в dotReader',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Книги и тексты',
          extensions: SUPPORTED_FILE_EXTENSIONS,
        },
        { name: 'Все файлы', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return [];

    const imported = [];
    for (const fp of result.filePaths) {
      const parsed = await parseFileFromPath(fp);
      imported.push(await store.addDocument(parsed));
    }
    return imported;
  });

  ipcMain.handle('import:paths', async (_e, filePaths: string[]) => {
    const imported = [];
    for (const fp of filePaths) {
      if (!fp) continue;
      const parsed = await parseFileFromPath(fp);
      imported.push(await store.addDocument(parsed));
    }
    return imported;
  });

  ipcMain.handle('import:url', async (_e, url: string) => {
    const parsed = await parseUrlInput(url);
    return store.addDocument(parsed);
  });

  ipcMain.handle('import:text', async (_e, text: string, title?: string) => {
    const parsed = parsePastedText(text, title);
    return store.addDocument(parsed);
  });

  ipcMain.handle('clipboard:read', () => clipboard.readText());

  // Settings
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:save', async (_e, patch: Partial<AppSettings>) => {
    const updated = await store.saveSettings(patch);
    if (patch.theme && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setBackgroundColor(THEME_BG[patch.theme] ?? THEME_BG.paper);
    }
    return updated;
  });

  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    return mainWindow.isMaximized();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
  ipcMain.handle('window:toggle-fullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });

  // Auto-updater
  ipcMain.handle('updater:state', () => updater.getState());
  ipcMain.handle('updater:check', () => updater.checkForUpdates(false));
  ipcMain.handle('updater:install', () => updater.installNow());
}

// Один экземпляр приложения
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    store = new LibraryStore(app.getPath('userData'));
    await store.init();

    updater = new AppUpdaterController(() => mainWindow);
    registerIpcHandlers();
    await createWindow();

    // Автоматическая проверка обновлений при запуске (с небольшой задержкой, чтобы не тормозить старт)
    const settings = await store.getSettings();
    if (settings.autoCheckUpdates && app.isPackaged) {
      setTimeout(() => {
        void updater.checkForUpdates(true);
      }, 3500);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
