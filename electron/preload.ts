import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { AppSettings, DotReaderApi, UpdaterState } from '../src/types/models';

const api: DotReaderApi = {
  // Library & Documents
  listDocuments: () => ipcRenderer.invoke('library:list'),
  getDocument: (id: string) => ipcRenderer.invoke('library:get', id),
  deleteDocument: (id: string) => ipcRenderer.invoke('library:delete', id),
  updateProgress: (id: string, wordIndex: number) =>
    ipcRenderer.invoke('library:progress', id, wordIndex),
  toggleBookmark: (id: string, wordIndex: number, excerpt: string, label?: string) =>
    ipcRenderer.invoke('library:bookmark:toggle', id, wordIndex, excerpt, label),
  deleteBookmark: (id: string, bookmarkId: string) =>
    ipcRenderer.invoke('library:bookmark:delete', id, bookmarkId),

  // Dictionary
  getDictionary: () => ipcRenderer.invoke('dict:get'),
  addDictionaryEntry: (input) => ipcRenderer.invoke('dict:entry:add', input),
  updateDictionaryEntry: (id, patch) => ipcRenderer.invoke('dict:entry:update', id, patch),
  deleteDictionaryEntry: (id) => ipcRenderer.invoke('dict:entry:delete', id),
  createDictionaryFolder: (name) => ipcRenderer.invoke('dict:folder:create', name),
  renameDictionaryFolder: (id, name) => ipcRenderer.invoke('dict:folder:rename', id, name),
  deleteDictionaryFolder: (id) => ipcRenderer.invoke('dict:folder:delete', id),
  lookupWordDefinition: (word) => ipcRenderer.invoke('dict:lookup', word),
  openExternalUrl: (url) => ipcRenderer.invoke('shell:open-external', url),
  writeClipboardText: (text) => ipcRenderer.invoke('clipboard:write', text),

  // Importers
  importFileDialog: () => ipcRenderer.invoke('import:dialog'),
  importFilePaths: (filePaths: string[]) => ipcRenderer.invoke('import:paths', filePaths),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  importUrl: (url: string) => ipcRenderer.invoke('import:url', url),
  importText: (text: string, title?: string) =>
    ipcRenderer.invoke('import:text', text, title),
  readClipboardText: () => ipcRenderer.invoke('clipboard:read'),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:save', patch),

  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  onWindowStateChange: (cb) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      state: { maximized: boolean; fullscreen: boolean },
    ) => cb(state);
    ipcRenderer.on('window:state', handler);
    return () => ipcRenderer.removeListener('window:state', handler);
  },

  // Auto-updater
  getUpdaterState: () => ipcRenderer.invoke('updater:state'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdateNow: () => ipcRenderer.invoke('updater:install'),
  onUpdaterState: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, state: UpdaterState) => cb(state);
    ipcRenderer.on('updater:state', handler);
    return () => ipcRenderer.removeListener('updater:state', handler);
  },
};

contextBridge.exposeInMainWorld('dotReader', api);
