import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalibrationView } from './components/CalibrationView';
import { DictionaryView } from './components/DictionaryView';
import { LibraryView } from './components/LibraryView';
import { OnboardingModal } from './components/OnboardingModal';
import { ReaderView } from './components/ReaderView';
import { SettingsSheet } from './components/SettingsSheet';
import { TitleBar } from './components/TitleBar';
import { getT } from './i18n/translations';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type DictionaryData,
  type DocumentMeta,
  type FullDocument,
  type UpdaterState,
} from './types/models';

type ScreenMode = 'library' | 'reader' | 'dictionary' | 'calibration';

export function App() {
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<ScreenMode>('library');
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [activeDoc, setActiveDoc] = useState<FullDocument | null>(null);
  const [dictionary, setDictionary] = useState<DictionaryData>({
    folders: [],
    entries: [],
  });
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [updater, setUpdater] = useState<UpdaterState>({
    status: 'idle',
    currentVersion: '1.0.0',
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = getT(settings.language);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    const api = window.dotReader;
    if (!api) return;

    void (async () => {
      const [docs, savedSettings, savedDict, maxState, updState] = await Promise.all([
        api.listDocuments(),
        api.getSettings(),
        api.getDictionary(),
        api.isWindowMaximized(),
        api.getUpdaterState(),
      ]);
      setDocuments(docs);
      setSettings(savedSettings);
      setDictionary(savedDict);
      setIsMaximized(maxState);
      setUpdater(updState);
      setOnboardingOpen(!savedSettings.onboardingCompleted);
      setHydrated(true);
    })();

    const unsubWindow = api.onWindowStateChange((st) => {
      setIsMaximized(st.maximized);
      setIsFullscreen(st.fullscreen);
    });

    const unsubUpdater = api.onUpdaterState((st) => {
      setUpdater(st);
      if (st.status === 'downloaded' && st.availableVersion) {
        showToast(getT(settings.language).updateDownloadedMsg(st.availableVersion));
      }
    });

    return () => {
      unsubWindow();
      unsubUpdater();
    };
  }, [settings.language, showToast]);

  const dictionaryWords = useMemo(
    () => new Set(dictionary.entries.map((e) => e.word.toLowerCase())),
    [dictionary.entries],
  );

  const undefinedWordsCount = useMemo(
    () => dictionary.entries.filter((e) => !e.definition.trim()).length,
    [dictionary.entries],
  );

  const refreshLibrary = useCallback(async () => {
    const api = window.dotReader;
    if (!api) return;
    const docs = await api.listDocuments();
    setDocuments(docs);
    return docs;
  }, []);

  const handleOpenDocument = useCallback(async (id: string) => {
    const api = window.dotReader;
    if (!api) return;
    const loaded = await api.getDocument(id);
    if (loaded) {
      setActiveDoc(loaded);
      setMode('reader');
    }
  }, []);

  const handleDeleteDocument = useCallback(
    async (id: string) => {
      const api = window.dotReader;
      if (!api) return;
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      showToast(t.deletedFromShelf);
    },
    [showToast, t.deletedFromShelf],
  );

  const handleImportFilesDialog = useCallback(async () => {
    const api = window.dotReader;
    if (!api) return;
    const added = await api.importFileDialog();
    if (added.length > 0) {
      await refreshLibrary();
      if (added.length === 1) {
        await handleOpenDocument(added[0].id);
      } else {
        showToast(t.addedFiles(added.length));
      }
    }
  }, [handleOpenDocument, refreshLibrary, showToast, t]);

  const handleImportFilePaths = useCallback(
    async (paths: string[]) => {
      const api = window.dotReader;
      if (!api) return;
      const added = await api.importFilePaths(paths);
      if (added.length > 0) {
        await refreshLibrary();
        if (added.length === 1) {
          await handleOpenDocument(added[0].id);
        } else {
          showToast(t.addedFiles(added.length));
        }
      }
    },
    [handleOpenDocument, refreshLibrary, showToast, t],
  );

  const handleImportUrl = useCallback(
    async (url: string) => {
      const api = window.dotReader;
      if (!api) return;
      const added = await api.importUrl(url);
      await refreshLibrary();
      await handleOpenDocument(added.id);
    },
    [handleOpenDocument, refreshLibrary],
  );

  const handleImportText = useCallback(
    async (text: string, title?: string) => {
      const api = window.dotReader;
      if (!api) return;
      const added = await api.importText(text, title);
      await refreshLibrary();
      await handleOpenDocument(added.id);
    },
    [handleOpenDocument, refreshLibrary],
  );

  const handleQuickPasteClipboard = useCallback(async () => {
    const api = window.dotReader;
    if (!api) return;
    const clip = (await api.readClipboardText()).trim();
    if (!clip) {
      throw new Error(t.errClipboardEmpty);
    }
    if (/^https?:\/\/\S+$/i.test(clip)) {
      await handleImportUrl(clip);
    } else {
      await handleImportText(clip);
    }
  }, [handleImportText, handleImportUrl, t.errClipboardEmpty]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      const api = window.dotReader;
      if (api) {
        void api.saveSettings(patch).then(async () => {
          if (patch.language) {
            await refreshLibrary();
            if (activeDoc && activeDoc.meta.sourceType === 'sample') {
              const reloaded = await api.getDocument(activeDoc.meta.id);
              if (reloaded) setActiveDoc(reloaded);
            }
          }
        });
      }
    },
    [activeDoc, refreshLibrary],
  );

  const handleResetDefaults = useCallback(() => {
    const resetPatch: AppSettings = {
      ...DEFAULT_SETTINGS,
      language: settings.language,
      onboardingCompleted: true,
      bestCalibrationWpm: settings.bestCalibrationWpm,
    };
    handleUpdateSettings(resetPatch);
    showToast(t.resetDoneToast);
  }, [
    handleUpdateSettings,
    settings.bestCalibrationWpm,
    settings.language,
    showToast,
    t.resetDoneToast,
  ]);

  const handleSaveProgress = useCallback(
    (wordIndex: number) => {
      const api = window.dotReader;
      if (!api || !activeDoc) return;
      const docId = activeDoc.meta.id;
      void api.updateProgress(docId, wordIndex);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId
            ? { ...d, currentWordIndex: wordIndex, lastReadAt: Date.now() }
            : d,
        ),
      );
    },
    [activeDoc],
  );

  const handleBackToLibrary = useCallback(() => {
    setActiveDoc(null);
    setMode('library');
    setIsPlaying(false);
    void refreshLibrary();
  }, [refreshLibrary]);

  const handleAddWordFromReader = useCallback(
    async (word: string, context: string, sourceTitle: string) => {
      const api = window.dotReader;
      if (!api) return;
      const updated = await api.addDictionaryEntry({
        word,
        context,
        sourceTitle,
      });
      setDictionary(updated);
      const clean = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim();
      showToast(t.addedToDictionaryToast(clean || word));
    },
    [showToast, t],
  );

  const completeOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    if (!settings.onboardingCompleted) {
      handleUpdateSettings({ onboardingCompleted: true });
    }
  }, [handleUpdateSettings, settings.onboardingCompleted]);

  return (
    <div className="app-shell">
      <TitleBar
        mode={mode}
        language={settings.language}
        docTitle={activeDoc?.meta.title}
        dimmed={(mode === 'reader' || mode === 'calibration') && isPlaying && !settingsOpen}
        isMaximized={isMaximized}
        isFullscreen={isFullscreen}
        settingsOpen={settingsOpen}
        dictBadgeCount={undefinedWordsCount}
        updater={updater}
        onBackToLibrary={handleBackToLibrary}
        onOpenDictionary={() => {
          setIsPlaying(false);
          setMode('dictionary');
        }}
        onToggleSettings={() => setSettingsOpen((v) => !v)}
        onInstallUpdate={() => void window.dotReader?.installUpdateNow()}
        onMinimize={() => void window.dotReader?.minimizeWindow()}
        onToggleMaximize={() => void window.dotReader?.toggleMaximizeWindow()}
        onToggleFullscreen={() => void window.dotReader?.toggleFullscreen()}
        onClose={() => void window.dotReader?.closeWindow()}
      />

      <main className="app-main">
        {mode === 'reader' && activeDoc ? (
          <ReaderView
            key={activeDoc.meta.id}
            doc={activeDoc}
            settings={settings}
            isFullscreen={isFullscreen}
            dictionaryWords={dictionaryWords}
            onUpdateSettings={handleUpdateSettings}
            onSaveProgress={handleSaveProgress}
            onToggleBookmark={async (wordIndex, excerpt, label) => {
              const api = window.dotReader;
              if (!api) return [];
              const updated = await api.toggleBookmark(
                activeDoc.meta.id,
                wordIndex,
                excerpt,
                label,
              );
              setActiveDoc((prev) =>
                prev ? { ...prev, meta: { ...prev.meta, bookmarks: updated } } : null,
              );
              return updated;
            }}
            onDeleteBookmark={async (bmId) => {
              const api = window.dotReader;
              if (!api) return [];
              const updated = await api.deleteBookmark(activeDoc.meta.id, bmId);
              setActiveDoc((prev) =>
                prev ? { ...prev, meta: { ...prev.meta, bookmarks: updated } } : null,
              );
              return updated;
            }}
            onAddWordToDictionary={handleAddWordFromReader}
            onToggleFullscreen={() => void window.dotReader?.toggleFullscreen()}
            onPlayingChange={setIsPlaying}
            onBackToLibrary={handleBackToLibrary}
            onNotify={showToast}
          />
        ) : mode === 'dictionary' ? (
          <DictionaryView
            data={dictionary}
            language={settings.language}
            onAddEntry={async (input) => {
              if (!window.dotReader) return;
              setDictionary(await window.dotReader.addDictionaryEntry(input));
            }}
            onUpdateEntry={async (id, patch) => {
              if (!window.dotReader) return;
              setDictionary(await window.dotReader.updateDictionaryEntry(id, patch));
            }}
            onDeleteEntry={async (id) => {
              if (!window.dotReader) return;
              setDictionary(await window.dotReader.deleteDictionaryEntry(id));
              showToast(t.wordDeletedToast);
            }}
            onCreateFolder={async (name) => {
              if (!window.dotReader) return undefined;
              const updated = await window.dotReader.createDictionaryFolder(name);
              setDictionary(updated);
              return updated;
            }}
            onDeleteFolder={async (id) => {
              if (!window.dotReader) return;
              setDictionary(await window.dotReader.deleteDictionaryFolder(id));
              showToast(t.folderDeletedToast);
            }}
            onLookupDefinition={async (word) => {
              if (!window.dotReader) return { found: false };
              return window.dotReader.lookupWordDefinition(word);
            }}
            onOpenExternal={(url) => void window.dotReader?.openExternalUrl(url)}
            onCopyMarkdown={(txt) => void window.dotReader?.writeClipboardText(txt)}
            onNotify={showToast}
          />
        ) : mode === 'calibration' ? (
          <CalibrationView
            settings={settings}
            onApplyCalibration={handleUpdateSettings}
            onPlayingChange={setIsPlaying}
            onBackToLibrary={handleBackToLibrary}
            onNotify={showToast}
          />
        ) : (
          <LibraryView
            documents={documents}
            language={settings.language}
            wpm={settings.wpm}
            smartPacing={settings.smartPacing}
            bestCalibrationWpm={settings.bestCalibrationWpm}
            onOpenDocument={(id) => void handleOpenDocument(id)}
            onOpenCalibration={() => setMode('calibration')}
            onDeleteDocument={handleDeleteDocument}
            onImportFilesDialog={handleImportFilesDialog}
            onImportFilePaths={handleImportFilePaths}
            onImportUrl={handleImportUrl}
            onImportText={handleImportText}
            onQuickPasteClipboard={handleQuickPasteClipboard}
          />
        )}
      </main>

      <SettingsSheet
        open={settingsOpen}
        settings={settings}
        updater={updater}
        onUpdateSettings={handleUpdateSettings}
        onResetDefaults={handleResetDefaults}
        onReopenOnboarding={() => setOnboardingOpen(true)}
        onCheckUpdates={() => void window.dotReader?.checkForUpdates()}
        onInstallUpdate={() => void window.dotReader?.installUpdateNow()}
        onClose={() => setSettingsOpen(false)}
      />

      {hydrated && (
        <OnboardingModal
          open={onboardingOpen}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onFinishToCalibration={() => {
            completeOnboarding();
            setMode('calibration');
          }}
          onFinishToGuide={async () => {
            completeOnboarding();
            const docs = (await refreshLibrary()) ?? documents;
            const guide = docs.find((d) => d.sourceType === 'sample') ?? docs[0];
            if (guide) {
              await handleOpenDocument(guide.id);
            }
          }}
          onFinishToShelf={() => {
            completeOnboarding();
            setMode('library');
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span className="toast__dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
