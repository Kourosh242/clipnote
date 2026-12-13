/**
 * background.js - Service worker for ClipNote.
 * نصب/به‌روزرسانی، مهاجرت داده‌ها و Quick Save از منوی راست‌کلیک.
 */

importScripts('shared.js');

const CONTEXT_MENU_ID = 'clipnote-save-selection';

const UPDATE_CHECK_ALARM = 'clipnote-update-check';
const UPDATE_CHECK_FIRST_DELAY_MINUTES = 5;
const UPDATE_CHECK_PERIOD_MINUTES = 360;

const BG_I18N = {
  en: {
    menuTitle: 'Save to ClipNote',
    saved: 'Saved successfully to ClipNote.',
    saveFailed: 'Quick save failed.'
  },
  fa: {
    menuTitle: 'ذخیره در ClipNote',
    saved: 'با موفقیت در ClipNote ذخیره شد.',
    saveFailed: 'ذخیره سریع انجام نشد.'
  }
};

async function getBgLang() {
  try {
    const settings = await ClipNote.getSettings();
    return settings.language === 'fa' ? 'fa' : 'en';
  } catch (error) {
    return 'en';
  }
}

function bt(lang, key, ...args) {
  const pack = BG_I18N[lang] || BG_I18N.en;
  const value = pack[key];
  return typeof value === 'function' ? value(...args) : value;
}

async function ensureBaseStorage() {
  try {
    await ClipNote.migrateStorageData();
  } catch (error) {
    console.error('Storage migration failed:', error);
  }
}

function setupUpdateAlarm() {
  chrome.alarms.create(UPDATE_CHECK_ALARM, {
    delayInMinutes: UPDATE_CHECK_FIRST_DELAY_MINUTES,
    periodInMinutes: UPDATE_CHECK_PERIOD_MINUTES
  });
}

// Alarms can be cleared (extension disabled/re-enabled, browser profile repair): re-create it whenever
// the service worker starts and the alarm is missing.
function ensureUpdateAlarm() {
  try {
    chrome.alarms.get(UPDATE_CHECK_ALARM, (alarm) => {
      void chrome.runtime.lastError;
      if (!alarm) setupUpdateAlarm();
    });
  } catch (error) {
    console.warn('Alarm check failed:', error);
  }
}

// Context-menu (re)creation is serialised: overlapping removeAll()/create() calls produce duplicate-id errors.
let contextMenuQueue = Promise.resolve();
let contextMenuLang = null;

function createContextMenus() {
  contextMenuQueue = contextMenuQueue.then(async () => {
    const lang = await getBgLang();
    await new Promise((resolve) => {
      chrome.contextMenus.removeAll(() => {
        void chrome.runtime.lastError;
        chrome.contextMenus.create({
          id: CONTEXT_MENU_ID,
          title: bt(lang, 'menuTitle'),
          contexts: ['selection']
        }, () => {
          if (chrome.runtime.lastError) {
            console.warn('Context menu create warning:', chrome.runtime.lastError.message);
          }
          contextMenuLang = lang;
          resolve();
        });
      });
    });
  }).catch((error) => console.warn('Context menu update failed:', error));
  return contextMenuQueue;
}

/**
 * chrome.contextMenus reports `selectionText` with all line breaks removed, which flattens code and lists.
 * The context-menu click grants `activeTab`, so the selection is re-read from the page (keeping its
 * line breaks). The page text is only used when it is the same text Chrome reported.
 */
async function readSelectionWithLineBreaks(info, tab) {
  const fallback = String(info.selectionText || '');
  try {
    if (!tab || typeof tab.id !== 'number' || !chrome.scripting || !chrome.scripting.executeScript) return fallback;
    const frameId = typeof info.frameId === 'number' ? info.frameId : 0;
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [frameId] },
      func: () => {
        const active = document.activeElement;
        if (active && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && /^(text|search|url|tel|email)$/i.test(active.type)))) {
          try {
            const start = active.selectionStart;
            const end = active.selectionEnd;
            if (typeof start === 'number' && typeof end === 'number' && end > start) return active.value.slice(start, end);
          } catch (error) {
            // Fall through to the document selection.
          }
        }
        const selection = window.getSelection();
        return selection ? selection.toString() : '';
      }
    });
    const scripted = results && results[0] && typeof results[0].result === 'string' ? results[0].result : '';
    const squash = (value) => value.replace(/\s+/g, ' ').trim();
    if (scripted && squash(scripted) === squash(fallback)) return scripted;
  } catch (error) {
    // Restricted pages (chrome://, the Web Store, PDF viewer ...) cannot be scripted: use Chrome's text.
  }
  return fallback;
}

async function saveSelectionToClipNote(info, tab) {
  const rawSelection = await readSelectionWithLineBreaks(info, tab);
  const selectedText = rawSelection.replace(/^\s+|\s+$/g, '');
  if (!selectedText) return false;

  const lang = await getBgLang();
  try {
    const [settings, workspaces] = await Promise.all([
      ClipNote.getSettings(),
      ClipNote.getWorkspaces()
    ]);

    const workspaceMap = ClipNote.getWorkspaceMap(workspaces);
    const targetWorkspaceId = workspaceMap.has(settings.currentWorkspaceId)
      ? settings.currentWorkspaceId
      : ClipNote.DEFAULT_WORKSPACE_ID;

    const suggestedTags = ClipNote.suggestTags(selectedText);
    const tags = suggestedTags.length ? suggestedTags : ['text'];
    const pageTitle = tab?.title || info.pageUrl || 'Quick Saved Note';
    const pageUrl = info.pageUrl || tab?.url || '';

    const note = ClipNote.createNote({
      title: ClipNote.truncateText(selectedText.split('\n').find(line => line.trim()) || pageTitle, 60) || pageTitle,
      content: selectedText,
      tags,
      category: '',
      color: settings.defaultColor || 'blue',
      workspaceId: targetWorkspaceId,
      source: {
        type: 'context-menu',
        pageTitle,
        pageUrl,
        capturedAt: Date.now()
      }
    }, workspaces);

    // Atomic: adds the note to the LATEST stored list, so nothing saved elsewhere is overwritten.
    const outcome = await ClipNote.addNoteAtomic(note);
    if (!outcome.ok) throw new Error('storage');

    await Promise.all([
      ClipNote.mergeCustomTags(tags),
      ClipNote.saveLastQuickSave({
        id: note.id,
        title: note.title,
        workspaceId: targetWorkspaceId,
        workspaceName: workspaceMap.get(targetWorkspaceId)?.name || 'General',
        savedAt: Date.now(),
        dismissed: false,
        pageTitle,
        pageUrl
      })
    ]);

    chrome.notifications.create(`clipnote_saved_${note.id}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'ClipNote',
      message: bt(lang, 'saved')
    }, () => void chrome.runtime.lastError);
    return true;
  } catch (error) {
    console.error('Quick save failed:', error);
    chrome.notifications.create(`clipnote_error_${Date.now()}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'ClipNote',
      message: bt(lang, 'saveFailed')
    }, () => void chrome.runtime.lastError);
    return false;
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    if (details.reason === 'install') {
      await chrome.storage.local.set({
        [ClipNote.STORAGE_KEYS.SETTINGS]: ClipNote.DEFAULT_SETTINGS,
        [ClipNote.STORAGE_KEYS.CATEGORIES]: ClipNote.DEFAULT_CATEGORIES,
        [ClipNote.STORAGE_KEYS.WORKSPACES]: ClipNote.DEFAULT_WORKSPACES,
        [ClipNote.STORAGE_KEYS.CUSTOM_TAGS]: [],
        [ClipNote.STORAGE_KEYS.NOTES]: []
      });

      chrome.tabs.create({
        url: chrome.runtime.getURL('options.html?view=settings')
      }).catch(() => {});
    }

    await ensureBaseStorage();
    await createContextMenus();
    setupUpdateAlarm();
    console.log('ClipNote installed/updated:', details.reason);
  } catch (error) {
    console.error('Install/update handling error:', error);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureBaseStorage();
  await createContextMenus();
  ensureUpdateAlarm();
  ClipNote.checkForUpdates(false).catch((error) => {
    console.error('Startup update check failed:', error);
  });
});

// Also runs every time the service worker wakes up.
ensureUpdateAlarm();

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== UPDATE_CHECK_ALARM) return;
  // The alarm period (6 h) is longer than the cache lifetime, so a scheduled check always goes to the network
  // (a rate-limit back-off is still honoured inside checkForUpdates).
  ClipNote.checkForUpdates(true).catch(error => {
    console.error('Update check failed:', error);
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID) {
    saveSelectionToClipNote(info, tab);
  }
});

chrome.notifications.onClicked.addListener(async (notificationId) => {
  if (!notificationId.startsWith('clipnote_update_')) return;

  try {
    const info = await ClipNote.getUpdateInfo();
    const url = ClipNote.sanitizeGithubUrl(info && info.latestReleaseUrl) || ClipNote.GITHUB_RELEASES_URL;
    await chrome.tabs.create({ url });
  } catch (error) {
    await chrome.tabs.create({ url: ClipNote.GITHUB_RELEASES_URL }).catch(() => {});
  }

  chrome.notifications.clear(notificationId);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  if (message.action === 'open-manager') {
    chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
    sendResponse({ success: true });
    return false;
  }

  if (message.action === 'quick-save-selection' && message.selectionText) {
    saveSelectionToClipNote({ selectionText: message.selectionText, pageUrl: message.pageUrl }, sender.tab)
      .then((saved) => sendResponse({ success: saved }))
      .catch((error) => sendResponse({ success: false, error: String(error) }));
    return true;
  }

  return false;
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  const change = changes[ClipNote.STORAGE_KEYS.SETTINGS];
  if (!change) return;
  // Only the menu language matters: other setting changes must not rebuild the menu.
  const nextLang = change.newValue && change.newValue.language === 'fa' ? 'fa' : 'en';
  if (nextLang !== contextMenuLang) {
    createContextMenus().catch(() => {});
  }
});
