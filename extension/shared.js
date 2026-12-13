/**
 * shared.js - ابزارها و منطق مشترک ClipNote
 * بین popup، options و background استفاده می‌شود.
 */

// ============== Storage Keys ==============
const STORAGE_KEYS = {
  NOTES: 'clipnote_notes',
  SETTINGS: 'clipnote_settings',
  CATEGORIES: 'clipnote_categories',
  WORKSPACES: 'clipnote_workspaces',
  CUSTOM_TAGS: 'clipnote_custom_tags',
  LAST_QUICK_SAVE: 'clipnote_last_quick_save',
  UPDATE_INFO: 'clipnote_update_info',
  LAST_NOTIFIED_VERSION: 'clipnote_last_notified_version',
  UNLOCK_GUARD: 'clipnote_unlock_guard',
  POPUP_DRAFT: 'clipnote_popup_draft'
};

const DEFAULT_WORKSPACE_ID = 'ws_default';

// ============== Default Settings ==============
const DEFAULT_SETTINGS = {
  darkMode: false,
  theme: 'blue',
  fontSize: 14,
  autoSave: true,
  defaultColor: 'blue',
  animations: true,
  sidebarCollapsed: false,
  currentWorkspaceId: DEFAULT_WORKSPACE_ID,
  popupViewMode: 'normal',
  fullViewMode: 'normal',
  language: 'en'
};

const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Programming', 'Shopping', 'Ideas'];
const DEFAULT_TAGS = ['python', 'css', 'api_key', 'text', 'md'];
const DEFAULT_WORKSPACES = [{ id: DEFAULT_WORKSPACE_ID, name: 'General', createdAt: 0 }];

const NOTE_COLORS = {
  red: { bg: '#fee2e2', border: '#ef4444', text: '#991b1b', name: 'Red' },
  blue: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af', name: 'Blue' },
  green: { bg: '#dcfce7', border: '#22c55e', text: '#166534', name: 'Green' },
  orange: { bg: '#ffedd5', border: '#f97316', text: '#9a3412', name: 'Orange' },
  purple: { bg: '#f3e8ff', border: '#a855f7', text: '#6b21a8', name: 'Purple' },
  gray: { bg: '#f3f4f6', border: '#6b7280', text: '#374151', name: 'Gray' }
};

const EMPTY_LOCK = Object.freeze({
  enabled: false,
  type: null,
  salt: '',
  hash: '',
  encrypted: false,
  contentIv: '',
  wrappedKey: '',
  wrapIv: '',
  v: 0,
  iter: 0,
  recoveryReset: false,
  recovery: null
});

const SMART_TAG_RULES = [
  { tag: 'python', regex: /\b(python|pip|django|flask|fastapi|jupyter)\b/i },
  { tag: 'javascript', regex: /\b(javascript|js|ecmascript|typescript)\b/i },
  { tag: 'react', regex: /\b(react|jsx|next\.js|nextjs)\b/i },
  { tag: 'vue', regex: /\b(vue|nuxt)\b/i },
  { tag: 'css', regex: /\b(css|tailwind|sass|scss|flexbox)\b|display\s*:\s*grid/i },
  { tag: 'html', regex: /\bhtml\b/i },
  { tag: 'api', regex: /\b(api|rest\s*api|restful|graphql|endpoint|bearer\s+token)\b/i },
  { tag: 'nodejs', regex: /\b(node\.?js|npm|npx|express\.js)\b/i },
  { tag: 'sql', regex: /\b(sql|mysql|postgres|sqlite|select\s+.+from)\b/i },
  { tag: 'bug', regex: /\b(bug|exception|traceback|stack\s*trace|segfault|debugger)\b/i },
  { tag: 'regex', regex: /\b(regex|regexp|regular expression)\b/i },
  { tag: 'markdown', regex: /(^|\s)(#+\s|```|\*\*|\[[^\]]+\]\([^)]+\)|\|.+\|)|\bmarkdown\b/im },
  { tag: 'json', regex: /\bjson\b/i },
  { tag: 'docker', regex: /\b(docker|dockerfile|docker-compose|kubernetes|k8s)\b/i },
  { tag: 'linux', regex: /\b(linux|ubuntu|debian|bash|chmod|systemctl|sudo)\b/i },
  { tag: 'git', regex: /\b(git|github|gitlab|git\s+(commit|merge|rebase|branch|push|pull|clone))\b/i }
];

const SHARED_I18N = {
  en: {
    copied: 'Copied Successfully',
    copiedShort: 'Copied!',
    copyFailed: 'Copy Failed',
    cannotReadClipboard: 'Cannot read clipboard',
    exportCompleted: 'Export Completed',
    noNotesExport: 'No notes to export',
    invalidBackup: 'Invalid backup file',
    importCompleted: 'Import Completed',
    importFailed: 'Import Failed',
    saveFailed: 'Save failed. Storage may be full.'
  },
  fa: {
    copied: 'با موفقیت کپی شد',
    copiedShort: 'کپی شد!',
    copyFailed: 'کپی انجام نشد',
    cannotReadClipboard: 'خواندن کلیپ‌بورد ممکن نیست',
    exportCompleted: 'خروجی گرفته شد',
    noNotesExport: 'یادداشتی برای خروجی نیست',
    invalidBackup: 'فایل پشتیبان نامعتبر است',
    importCompleted: 'ورود انجام شد',
    importFailed: 'ورود ناموفق بود',
    saveFailed: 'ذخیره نشد. ممکن است فضای ذخیره‌سازی پر باشد.'
  }
};

let sharedLocale = 'en';

function setSharedLocale(lang) {
  sharedLocale = lang === 'fa' ? 'fa' : 'en';
}

function ts(key) {
  return SHARED_I18N[sharedLocale][key] || SHARED_I18N.en[key] || key;
}

const GITHUB_REPO_URL = 'https://github.com/Kourosh242/clipnote';
const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases/latest`;
const GITHUB_API_LATEST_RELEASE_URL = 'https://api.github.com/repos/Kourosh242/clipnote/releases/latest';
const GITHUB_API_TAGS_URL = 'https://api.github.com/repos/Kourosh242/clipnote/tags?per_page=10';
const UPDATE_CHECK_CACHE_MS = 1000 * 60 * 60 * 5;      // successful result is reused for 5 h (alarm period is 6 h)
const UPDATE_ERROR_RETRY_MS = 1000 * 60 * 15;          // minimum back-off after a failed check
const UPDATE_RATE_LIMIT_DEFAULT_MS = 1000 * 60 * 30;   // GitHub 403/429 without a reset header
const UPDATE_RATE_LIMIT_MAX_MS = 1000 * 60 * 60;       // never back off for more than 1 h
const GITHUB_FETCH_TIMEOUT_MS = 10000;

// ============== Lock / crypto parameters ==============
const LOCK_VERSION = 2;
const LEGACY_KDF_ITERATIONS = 150000;
const KDF_ITERATIONS = { password: 600000, pin: 1000000 };
const MIN_PASSWORD_LENGTH = 6;

// ============== Generic Helpers ==============
function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function escapeHtml(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeTag(tag) {
  if (typeof tag !== 'string') return '';
  return tag.replace(/^#+/, '').trim().toLowerCase();
}

function normalizeTags(tags) {
  const source = Array.isArray(tags)
    ? tags
    : typeof tags === 'string'
      ? tags.split(/[\n,،]+/)
      : [];

  return [...new Set(
    source
      .map(normalizeTag)
      .filter(Boolean)
  )];
}

function mergeUniqueStrings(...groups) {
  return [...new Set(groups.flat().filter(Boolean).map(item => String(item).trim()).filter(Boolean))];
}

function getWorkspaceMap(workspaces) {
  return new Map((workspaces || []).map(workspace => [workspace.id, workspace]));
}

function ensureWorkspaceId(workspaceId, workspaces) {
  const existingIds = new Set((workspaces || []).map(workspace => workspace.id));
  return existingIds.has(workspaceId) ? workspaceId : DEFAULT_WORKSPACE_ID;
}

function truncateText(text, max = 72) {
  const safe = normalizeText(text);
  if (!safe) return '';
  return safe.length > max ? `${safe.slice(0, max).trim()}…` : safe;
}

function parseVersionParts(version = '') {
  const raw = String(version || '').trim();
  const match = raw.match(/(\d+(?:\.\d+)+)(-[0-9A-Za-z][0-9A-Za-z.\-]*)?/);
  if (!match) return { core: '', prerelease: false };
  const trailing = raw.slice(match.index + match[0].length - (match[2] ? match[2].length : 0));
  const labelled = /^[-_.]?(alpha|beta|rc|pre|preview|dev|snapshot|canary|nightly)/i.test(trailing);
  return { core: match[1], prerelease: Boolean(match[2]) || labelled };
}

function normalizeVersionString(version = '') {
  // Returns the numeric "x.y[.z...]" core of tags such as "v1.2.3", "Clipnote_1.2.3" or "1.2.3-beta.1".
  // Requires at least one dot, so non-version tags ("new_ver1", "3") are rejected.
  return parseVersionParts(version).core;
}

function isPrereleaseVersion(version = '') {
  return parseVersionParts(version).prerelease;
}

function compareVersions(a = '', b = '') {
  const infoA = parseVersionParts(a);
  const infoB = parseVersionParts(b);
  const partsA = infoA.core.split('.').map(part => parseInt(part, 10) || 0);
  const partsB = infoB.core.split('.').map(part => parseInt(part, 10) || 0);
  const maxLength = Math.max(partsA.length, partsB.length);

  for (let i = 0; i < maxLength; i += 1) {
    const valueA = partsA[i] || 0;
    const valueB = partsB[i] || 0;
    if (valueA > valueB) return 1;
    if (valueA < valueB) return -1;
  }

  // Same numeric core: a pre-release is older than the final release.
  if (infoA.prerelease && !infoB.prerelease) return -1;
  if (!infoA.prerelease && infoB.prerelease) return 1;
  return 0;
}

async function fetchGithubJson(url, timeoutMs = GITHUB_FETCH_TIMEOUT_MS) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  // A hard deadline: the check can never stay "in progress" forever, even if the request never settles.
  const deadline = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      if (controller) controller.abort();
      const timeoutError = new Error('GitHub request timed out.');
      timeoutError.status = 0;
      reject(timeoutError);
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      }),
      deadline
    ]);

    if (!response.ok) {
      const error = new Error(`GitHub request failed: ${response.status}`);
      error.status = response.status;
      error.retryAfterMs = readRetryDelay(response);
      throw error;
    }

    return await Promise.race([response.json(), deadline]);
  } catch (error) {
    if (error && error.name === 'AbortError') {
      const timeoutError = new Error('GitHub request timed out.');
      timeoutError.status = 0;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    deadline.catch(() => {});
  }
}

function readRetryDelay(response) {
  try {
    const headers = response && response.headers;
    if (!headers || typeof headers.get !== 'function') return 0;
    const retryAfter = Number(headers.get('retry-after'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000;
    const remaining = headers.get('x-ratelimit-remaining');
    const reset = Number(headers.get('x-ratelimit-reset'));
    if (remaining === '0' && Number.isFinite(reset) && reset > 0) {
      return Math.max(0, reset * 1000 - Date.now());
    }
  } catch (error) {
    // Ignore malformed headers.
  }
  return 0;
}

function pickHighestVersion(tags) {
  let best = null;
  (tags || []).forEach(tag => {
    const name = tag && (tag.name || tag.tag_name);
    const version = normalizeVersionString(name);
    // Pre-release tags (1.4.0-beta.1, 1.4.0-rc1 ...) are never offered as updates.
    if (!version || isPrereleaseVersion(name)) return;
    if (!best || compareVersions(version, best.latestVersion) > 0) {
      best = { latestVersion: version, latestLabel: version };
    }
  });
  return best;
}

async function fetchLatestGithubVersion() {
  let firstError = null;

  try {
    const release = await fetchGithubJson(GITHUB_API_LATEST_RELEASE_URL);
    if (release && !release.prerelease && !release.draft) {
      const fromTag = normalizeVersionString(release.tag_name);
      const fromName = normalizeVersionString(release.name);
      const latestVersion = fromTag || fromName;
      if (latestVersion) {
        return {
          ok: true,
          latestVersion,
          latestLabel: latestVersion,
          url: sanitizeGithubUrl(release.html_url) || GITHUB_RELEASES_URL,
          publishedAt: release.published_at || null,
          source: 'release'
        };
      }
    }
  } catch (error) {
    firstError = error;
    // Rate-limited, offline or timed out: the tags endpoint would fail the same way (and share the quota).
    // Only a plain HTTP answer such as 404 ("no release published") is worth a second request.
    if (!error || !error.status || error.status === 403 || error.status === 429) {
      return {
        ok: false,
        error: (error && error.message) || 'Network error',
        status: (error && error.status) || 0,
        retryAfterMs: (error && error.retryAfterMs) || 0,
        url: GITHUB_REPO_URL
      };
    }
  }

  try {
    const tags = await fetchGithubJson(GITHUB_API_TAGS_URL);
    const best = pickHighestVersion(Array.isArray(tags) ? tags : []);
    if (best) {
      return {
        ok: true,
        latestVersion: best.latestVersion,
        latestLabel: best.latestLabel,
        url: GITHUB_RELEASES_URL,
        publishedAt: null,
        source: 'tag'
      };
    }
    return { ok: false, error: 'No valid version tag found.', status: 404, url: GITHUB_REPO_URL };
  } catch (error) {
    const reported = (firstError && firstError.status && !error.status) ? firstError : error;
    return {
      ok: false,
      error: reported.message || String(reported),
      status: reported.status || 0,
      retryAfterMs: reported.retryAfterMs || 0,
      url: GITHUB_REPO_URL
    };
  }
}

function sanitizeGithubUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    if (parsed.protocol === 'https:' && parsed.hostname === 'github.com') return parsed.href;
  } catch (error) {
    // Not a valid URL.
  }
  return '';
}

async function notifyUpdateIfNeeded(info) {
  try {
    if (!info || !info.hasUpdate || !info.latestVersion) return;
    if (typeof chrome === 'undefined' || !chrome.notifications || !chrome.notifications.create) return;

    const lastNotifiedVersion = await getStorage(STORAGE_KEYS.LAST_NOTIFIED_VERSION, '');
    if (lastNotifiedVersion === info.latestVersion) return;

    let lang = 'en';
    try {
      const settings = await getSettings();
      lang = settings.language === 'fa' ? 'fa' : 'en';
    } catch (e) {
      lang = 'en';
    }

    const label = normalizeVersionString(info.latestVersion) || info.latestVersion;
    const message = lang === 'fa'
      ? `نسخه جدید v${label} آماده است. برای مشاهده کلیک کنید.`
      : `New version v${label} is available. Click to view the release.`;

    const created = await new Promise(resolve => {
      try {
        chrome.notifications.create(`clipnote_update_${info.latestVersion}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: 'ClipNote',
          message
        }, () => resolve(!chrome.runtime.lastError));
      } catch (error) {
        resolve(false);
      }
    });

    // Only remember the version once the notification was actually created.
    if (created) await setStorage(STORAGE_KEYS.LAST_NOTIFIED_VERSION, info.latestVersion);
  } catch (error) {
    console.error('Update notification failed:', error);
  }
}

async function checkForUpdates(force = false) {
  const currentVersion = normalizeVersionString(chrome.runtime.getManifest().version || '0.0.0');
  const cached = await getUpdateInfo();
  const now = Date.now();
  const sameVersion = Boolean(cached && cached.currentVersion === currentVersion);

  if (sameVersion) {
    // Back-off after a failure / rate limit: honoured even when a check is forced.
    if (cached.nextCheckAt && now < cached.nextCheckAt) {
      await notifyUpdateIfNeeded(cached);
      return cached;
    }
    if (!force && !cached.error && (now - (cached.checkedAt || 0)) < UPDATE_CHECK_CACHE_MS) {
      await notifyUpdateIfNeeded(cached);
      return cached;
    }
  }

  const fresh = {
    currentVersion,
    latestVersion: currentVersion,
    latestLabel: currentVersion,
    hasUpdate: false,
    checkedAt: now,
    nextCheckAt: 0,
    url: GITHUB_REPO_URL,
    latestReleaseUrl: GITHUB_RELEASES_URL,
    source: 'github',
    error: null,
    stale: false,
    publishedAt: null
  };

  const remote = await fetchLatestGithubVersion();
  let info = fresh;

  if (remote.ok && remote.latestVersion) {
    info.latestVersion = normalizeVersionString(remote.latestVersion);
    info.latestLabel = info.latestVersion;
    info.latestReleaseUrl = remote.url || GITHUB_RELEASES_URL;
    info.source = remote.source || 'github';
    info.publishedAt = remote.publishedAt || null;
    info.hasUpdate = info.latestVersion ? compareVersions(info.latestVersion, currentVersion) > 0 : false;
  } else {
    // Keep the last known good answer (an update we already know about must not vanish
    // because of a transient network error) and retry after a short back-off.
    const knownGood = sameVersion && cached && cached.latestVersion && cached.lastSuccessAt ? cached : null;
    if (knownGood) {
      info = { ...knownGood, checkedAt: now, stale: true };
    }
    const rateLimited = remote.status === 403 || remote.status === 429;
    const backoff = Math.min(
      UPDATE_RATE_LIMIT_MAX_MS,
      Math.max(UPDATE_ERROR_RETRY_MS, remote.retryAfterMs || (rateLimited ? UPDATE_RATE_LIMIT_DEFAULT_MS : 0))
    );
    info.error = remote.error || 'Unable to check updates.';
    info.nextCheckAt = now + backoff;
    await saveUpdateInfo(info);
    return info;
  }

  info.lastSuccessAt = now;
  await saveUpdateInfo(info);
  await notifyUpdateIfNeeded(info);
  return info;
}

// ============== Storage Helpers ==============
async function getStorage(key, defaultValue = null) {
  try {
    const result = await chrome.storage.local.get(key);
    return result[key] !== undefined ? result[key] : defaultValue;
  } catch (e) {
    console.error('Storage read error:', e);
    return defaultValue;
  }
}

async function setStorage(key, value) {
  try {
    await chrome.storage.local.set({ [key]: value });
    return true;
  } catch (e) {
    console.error('Storage write error:', e);
    return false;
  }
}

async function getNotes() {
  return await getStorage(STORAGE_KEYS.NOTES, []);
}

async function saveNotes(notes) {
  const ok = await setStorage(STORAGE_KEYS.NOTES, notes);
  if (!ok) showToast(ts('saveFailed'), 'error');
  return ok;
}

async function getSettings() {
  const settings = await getStorage(STORAGE_KEYS.SETTINGS, {});
  const theme = settings.theme === 'default' ? 'blue' : settings.theme;
  return { ...DEFAULT_SETTINGS, ...settings, theme };
}

async function saveSettings(settings) {
  return await setStorage(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...settings });
}

async function getCategories() {
  return await getStorage(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES);
}

async function saveCategories(categories) {
  return await setStorage(STORAGE_KEYS.CATEGORIES, categories);
}

async function getWorkspaces() {
  return await getStorage(STORAGE_KEYS.WORKSPACES, DEFAULT_WORKSPACES);
}

async function saveWorkspaces(workspaces) {
  return await setStorage(STORAGE_KEYS.WORKSPACES, workspaces);
}

async function getCustomTags() {
  return await getStorage(STORAGE_KEYS.CUSTOM_TAGS, []);
}

async function saveCustomTags(tags) {
  return await setStorage(STORAGE_KEYS.CUSTOM_TAGS, normalizeTags(tags));
}

async function getLastQuickSave() {
  return await getStorage(STORAGE_KEYS.LAST_QUICK_SAVE, null);
}

async function saveLastQuickSave(payload) {
  return await setStorage(STORAGE_KEYS.LAST_QUICK_SAVE, payload);
}

async function getUpdateInfo() {
  return await getStorage(STORAGE_KEYS.UPDATE_INFO, null);
}

async function saveUpdateInfo(info) {
  return await setStorage(STORAGE_KEYS.UPDATE_INFO, info);
}


// ============== Atomic Storage Helpers ==============
// Several extension contexts (popup, manager tabs, service worker) write the same notes array.
// Every note mutation therefore goes through one cross-context lock and works on the *latest*
// stored array, so a stale in-memory copy can never overwrite notes saved elsewhere.
function withLock(name, task) {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : null;
  if (locks && typeof locks.request === 'function') {
    return locks.request(name, task);
  }
  return task();
}

async function readStorageStrict(key, defaultValue) {
  // Unlike getStorage() this THROWS when the read fails, so a failed read is never mistaken for "empty".
  const result = await chrome.storage.local.get(key);
  return result[key] !== undefined ? result[key] : defaultValue;
}

async function updateNotes(mutator) {
  return withLock('clipnote-notes', async () => {
    let stored;
    try {
      stored = await readStorageStrict(STORAGE_KEYS.NOTES, []);
    } catch (error) {
      console.error('Storage read error:', error);
      showToast(ts('saveFailed'), 'error');
      return { ok: false, changed: false, result: undefined, notes: [] };
    }
    const notes = Array.isArray(stored) ? stored : [];
    const outcome = await mutator(notes);
    if (!outcome || !Array.isArray(outcome.notes)) {
      return { ok: true, changed: false, result: outcome ? outcome.result : undefined, notes };
    }
    const ok = await saveNotes(outcome.notes);
    return { ok, changed: true, result: outcome.result, notes: ok ? outcome.notes : notes };
  });
}

async function addNoteAtomic(note) {
  return updateNotes(notes => ({
    notes: [note, ...notes.filter(item => item && item.id !== note.id)],
    result: note
  }));
}

async function patchNoteAtomic(id, patcher) {
  return updateNotes(async notes => {
    const index = notes.findIndex(item => item && item.id === id);
    if (index === -1) return { result: { missing: true } };
    const updated = await patcher(notes[index], notes);
    if (updated === false || updated === undefined || updated === null) return { result: { aborted: true } };
    const next = notes.slice();
    next[index] = updated;
    return { notes: next, result: updated };
  });
}

async function removeNotesAtomic(ids) {
  const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
  return updateNotes(notes => {
    const next = notes.filter(item => item && !idSet.has(item.id));
    if (next.length === notes.length) return { result: 0 };
    return { notes: next, result: notes.length - next.length };
  });
}

async function mapNotesAtomic(mapper) {
  return updateNotes(async notes => {
    let changed = 0;
    const next = [];
    for (const note of notes) {
      const before = JSON.stringify(note);
      const mapped = (await mapper(note)) || note;
      if (JSON.stringify(mapped) !== before) changed += 1;
      next.push(mapped);
    }
    return changed ? { notes: next, result: changed } : { result: 0 };
  });
}

async function patchSettings(partial) {
  return withLock('clipnote-meta', async () => {
    let stored = {};
    try {
      stored = await readStorageStrict(STORAGE_KEYS.SETTINGS, {});
    } catch (error) {
      console.error('Storage read error:', error);
      return false;
    }
    const theme = stored.theme === 'default' ? 'blue' : stored.theme;
    return setStorage(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...stored, theme, ...partial });
  });
}

async function patchLastQuickSave(partial) {
  return withLock('clipnote-meta', async () => {
    const current = await getStorage(STORAGE_KEYS.LAST_QUICK_SAVE, null);
    if (!current) return false;
    return setStorage(STORAGE_KEYS.LAST_QUICK_SAVE, { ...current, ...partial });
  });
}

// ============== Note / Workspace Helpers ==============
function createWorkspace(data = {}) {
  return {
    id: data.id || generateId('ws'),
    name: normalizeText(data.name) || 'Workspace',
    createdAt: Number(data.createdAt) || Date.now()
  };
}

function deriveAutoTitle(content) {
  return truncateText(String(content || '').split('\n').find(line => line.trim()) || '', 60);
}

function scrubAutoTitle(note, plaintext) {
  // Titles that were auto-generated from the first line of a note would leak its content once locked.
  if (note && note.title && note.title === deriveAutoTitle(plaintext)) note.title = '';
  return note;
}

function createNote(data = {}, workspaces = DEFAULT_WORKSPACES) {
  const now = Date.now();
  const workspaceId = ensureWorkspaceId(data.workspaceId || DEFAULT_WORKSPACE_ID, workspaces);
  const rawTitle = normalizeText(data.title);
  const rawContent = typeof data.content === 'string' ? data.content : '';
  // A locked note never derives its title from its content: the title is stored in clear text.
  const isLockedNote = !!(data.lock && data.lock.enabled);
  const computedTitle = rawTitle || (isLockedNote ? '' : deriveAutoTitle(rawContent)) || '';

  return {
    id: data.id || generateId('note'),
    title: computedTitle,
    content: rawContent,
    tags: normalizeTags(data.tags),
    category: normalizeText(data.category),
    color: NOTE_COLORS[data.color] ? data.color : 'blue',
    isFavorite: !!data.isFavorite,
    isPinned: !!data.isPinned,
    createdAt: Number(data.createdAt) || now,
    updatedAt: Number(data.updatedAt) || now,
    workspaceId,
    source: {
      type: data.source?.type || 'manual',
      pageTitle: normalizeText(data.source?.pageTitle || data.pageTitle || ''),
      pageUrl: normalizeText(data.source?.pageUrl || data.pageUrl || ''),
      capturedAt: Number(data.source?.capturedAt || data.capturedAt) || (Number(data.createdAt) || now)
    },
    lock: normalizeLockObject(data.lock),
    ignoredSuggestedTags: normalizeTags(data.ignoredSuggestedTags)
  };
}

function normalizeRecoveryObject(recovery) {
  if (!recovery || !recovery.question || !recovery.hash || !recovery.salt) {
    return null;
  }
  const normalized = {
    question: normalizeText(recovery.question),
    salt: String(recovery.salt),
    hash: String(recovery.hash),
    v: Number(recovery.v) >= 2 ? Number(recovery.v) : 1,
    iter: Number(recovery.iter) > 0 ? Number(recovery.iter) : LEGACY_KDF_ITERATIONS
  };
  if (recovery.wrappedKey) normalized.wrappedKey = String(recovery.wrappedKey);
  if (recovery.wrapIv) normalized.wrapIv = String(recovery.wrapIv);
  return normalized;
}

function normalizeLockObject(lock) {
  if (!lock || !lock.enabled || !lock.hash || !lock.salt) {
    return { ...EMPTY_LOCK };
  }
  return {
    enabled: true,
    type: lock.type === 'pin' ? 'pin' : 'password',
    salt: String(lock.salt),
    hash: String(lock.hash),
    encrypted: !!lock.encrypted,
    contentIv: lock.contentIv ? String(lock.contentIv) : '',
    wrappedKey: lock.wrappedKey ? String(lock.wrappedKey) : '',
    wrapIv: lock.wrapIv ? String(lock.wrapIv) : '',
    v: Number(lock.v) >= 2 ? Number(lock.v) : 1,
    iter: Number(lock.iter) > 0 ? Number(lock.iter) : LEGACY_KDF_ITERATIONS,
    recoveryReset: !!lock.recoveryReset,
    recovery: normalizeRecoveryObject(lock.recovery)
  };
}

function isNoteLocked(note) {
  return !!(note && note.lock && note.lock.enabled && note.lock.hash && note.lock.salt);
}

function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

function getNoteWorkspace(note, workspaces) {
  const workspaceMap = getWorkspaceMap(workspaces);
  return workspaceMap.get(note.workspaceId) || workspaceMap.get(DEFAULT_WORKSPACE_ID) || null;
}

// ============== Date Helpers ==============
function formatDate(timestamp, locale = 'en-US') {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleString(locale === 'fa' ? 'fa-IR' : locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatRelativeDate(timestamp) {
  if (!timestamp) return '';
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(timestamp);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function calendarDayNumber(date) {
  // Whole calendar days (not 24 h blocks), so daylight-saving changes never shift a note into the wrong bucket.
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function getTimelineBucket(timestamp, nowTs = Date.now()) {
  const noteDate = new Date(timestamp || nowTs);
  const now = new Date(nowTs);
  const diffDays = calendarDayNumber(now) - calendarDayNumber(noteDate);

  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return 'this_week';
  if (noteDate.getFullYear() === now.getFullYear() && noteDate.getMonth() === now.getMonth()) {
    return 'this_month';
  }
  return 'older';
}

function getTimelineLabel(bucket) {
  return {
    today: 'Today',
    yesterday: 'Yesterday',
    this_week: 'This Week',
    this_month: 'This Month',
    older: 'Older'
  }[bucket] || 'Older';
}

function getTimelineGroups(notes, sortFn = sortNotes) {
  const buckets = {
    today: [],
    yesterday: [],
    this_week: [],
    this_month: [],
    older: []
  };

  (sortFn(notes) || []).forEach(note => {
    const bucket = getTimelineBucket(note.updatedAt || note.createdAt || Date.now());
    buckets[bucket].push(note);
  });

  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([key, items]) => ({ key, label: getTimelineLabel(key), notes: items }));
}

// ============== Tag Helpers ==============
function extractTags(text) {
  if (typeof text !== 'string') return [];
  // Includes combining marks and the Persian half-space (ZWNJ) so tags like #می‌خواهم are not cut.
  const matches = (text.match(/(?<![\p{L}\p{N}])#[\p{L}\p{N}\p{M}_\u200c-]+/gu) || [])
    .map(tag => tag.replace(/[-_\u200c]+$/u, ''));
  return normalizeTags(matches);
}

function getTagCatalog(notes = [], customTags = []) {
  const noteTags = [];
  (notes || []).forEach(note => noteTags.push(...normalizeTags(note.tags)));
  return normalizeTags([...DEFAULT_TAGS, ...customTags, ...noteTags]);
}

function getQuickTagList(notes = [], customTags = []) {
  const usage = new Map();
  normalizeTags(DEFAULT_TAGS).forEach(tag => usage.set(tag, 2));
  normalizeTags(customTags).forEach(tag => usage.set(tag, (usage.get(tag) || 0) + 1));
  (notes || []).forEach(note => {
    normalizeTags(note.tags).forEach(tag => usage.set(tag, (usage.get(tag) || 0) + 1));
  });

  return [...usage.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
}

function suggestTags(text = '', existingTags = [], ignoredTags = []) {
  const content = typeof text === 'string' ? text : '';
  const existing = new Set(normalizeTags(existingTags));
  const ignored = new Set(normalizeTags(ignoredTags));
  const suggestions = [];

  SMART_TAG_RULES.forEach(rule => {
    if (rule.regex.test(content) && !existing.has(rule.tag) && !ignored.has(rule.tag)) {
      suggestions.push(rule.tag);
    }
  });

  return normalizeTags(suggestions);
}

async function mergeCustomTags(tags) {
  return withLock('clipnote-meta', async () => {
    const incoming = normalizeTags(tags);
    if (!incoming.length) return false;
    let current;
    try {
      current = await readStorageStrict(STORAGE_KEYS.CUSTOM_TAGS, []);
    } catch (error) {
      return false;
    }
    const merged = normalizeTags([...(Array.isArray(current) ? current : []), ...incoming]);
    if (merged.length === (Array.isArray(current) ? current.length : 0)) return false;
    return saveCustomTags(merged);
  });
}

function linkifyUrls(text) {
  if (typeof text !== 'string') return '';
  const links = [];
  let html = extractAutolinks(escapeHtml(text), links);
  links.forEach((link, index) => {
    html = html.split(`%%CNLK${index}%%`).join(`<a href="${safeMarkdownUrl(link.url)}" target="_blank" rel="noopener noreferrer" class="cn-link">${link.label}</a>`);
  });
  return html.replace(/\n/g, '<br>');
}

// ============== Markdown Parser ==============
function safeMarkdownUrl(url) {
  // `url` is already HTML-escaped. Only http(s), mailto and tel links (plus in-page anchors) are kept.
  const raw = String(url || '').trim();
  if (!raw) return '#';
  const decoded = raw.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  // Browsers ignore tabs, newlines and control characters inside a URL scheme ("java\tscript:").
  const compact = decoded.replace(/[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  const scheme = compact.toLowerCase().match(/^([a-z][a-z0-9+.\-]*):/);
  if (scheme) {
    return ['http', 'https', 'mailto', 'tel'].includes(scheme[1]) ? raw : '#';
  }
  if (compact.startsWith('#')) return raw;
  if (/^(www\.|[\w-]+(\.[\w-]+)+(\/|$))/i.test(compact)) return `https://${raw}`;
  return '#';
}

function safeImageUrl(url) {
  const decoded = String(url || '').replace(/&amp;/g, '&').replace(/\s+/g, '');
  return /^data:image\/(png|jpe?g|gif|webp|bmp|avif);base64,[A-Za-z0-9+/=]+$/i.test(decoded) ? decoded : '';
}

function renderMarkdownImage(alt, url) {
  const dataUrl = safeImageUrl(url);
  if (dataUrl) {
    return `<img src="${dataUrl}" alt="${alt}" class="cn-md-image" loading="lazy">`;
  }
  // Remote images are intentionally not loaded (privacy + extension CSP): keep them as a link.
  const href = safeMarkdownUrl(url);
  return `<a href="${href}" target="_blank" rel="noopener noreferrer" class="cn-link cn-md-image-link">\u{1F5BC} ${alt || href}</a>`;
}

function applyInlineFormatting(html) {
  html = html.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/(?<![*\w])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![*\w])/g, '<em>$1</em>');
  html = html.replace(/(?<![A-Za-z0-9_])__(.+?)__(?![A-Za-z0-9_])/g, (match, inner) => {
    if (/^[A-Za-z0-9_]+$/.test(inner)) return match;
    return `<strong>${inner}</strong>`;
  });
  html = html.replace(/(?<![A-Za-z0-9_])_(?!_)(?=\S)([^_\n]+?)(?<!\s)_(?!_)(?![A-Za-z0-9_])/g, '<em>$1</em>');
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');
  return html;
}

// Bare URLs are linked and, like [text](url) links, shielded from emphasis/heading processing.
function extractAutolinks(html, links) {
  return html.replace(/(^|[^\w/])(https?:\/\/[^\s<]+)/g, (match, prefix, raw) => {
    let url = raw.split(/&quot;|&gt;|&lt;|&#39;/)[0];
    let tail = raw.slice(url.length);
    const trimmed = url.replace(/[.,;:!?)\]]+$/, '');
    tail = url.slice(trimmed.length) + tail;
    url = trimmed;
    if (!/^https?:\/\/[^\s/]+/i.test(url)) return match;
    const index = links.push({ label: url, url, autolink: true }) - 1;
    return `${prefix}%%CNLK${index}%%${tail}`;
  });
}

function parseMarkdown(text) {
  if (!text) return '';

  const fences = [];
  const inlines = [];
  const links = [];
  const images = [];
  let src = String(text).replace(/\r\n?/g, '\n');

  // ```inline``` on one line is inline code.
  src = src.replace(/```([^`\n]+)```/g, (match, code) => {
    const index = inlines.push(code) - 1;
    return `%%CNIC${index}%%`;
  });

  // Fenced block: the language label must be a single token on the opening line (c++, c#, js ...).
  src = src.replace(/```([^\n`]*)\n([\s\S]*?)```/g, (match, info, code) => {
    const label = String(info || '').trim();
    const isLanguage = /^[\w+#.\-]{1,24}$/.test(label);
    let body = String(code || '');
    if (label && !isLanguage) body = `${info}\n${body}`;
    const index = fences.push({ lang: isLanguage ? label : '', code: body.replace(/\n$/, '') }) - 1;
    return `\n\n%%CNCB${index}%%\n\n`;
  });

  src = src.replace(/`([^`\n]+)`/g, (match, code) => {
    const index = inlines.push(code) - 1;
    return `%%CNIC${index}%%`;
  });

  let html = escapeHtml(src);

  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => `%%CNIM${images.push({ alt, url }) - 1}%%`);
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => `%%CNLK${links.push({ label, url }) - 1}%%`);
  html = extractAutolinks(html, links);

  html = html.replace(/^###### (.*$)/gm, '<h6>$1</h6>\n\n');
  html = html.replace(/^##### (.*$)/gm, '<h5>$1</h5>\n\n');
  html = html.replace(/^#### (.*$)/gm, '<h4>$1</h4>\n\n');
  html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>\n\n');
  html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>\n\n');
  html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>\n\n');
  html = applyInlineFormatting(html);
  html = html.replace(/^&gt; (.*$)/gm, '<blockquote>$1</blockquote>');
  html = html.replace(/^---+$/gm, '<hr>\n\n');
  html = parseTables(html);
  html = parseLists(html);

  // Placeholders are restored with split/join so "$&", "$'" or "$$" in user text are never interpreted.
  links.forEach((link, index) => {
    const label = link.autolink ? link.label : applyInlineFormatting(link.label);
    const anchor = `<a href="${safeMarkdownUrl(link.url)}" target="_blank" rel="noopener noreferrer" class="cn-link">${label}</a>`;
    html = html.split(`%%CNLK${index}%%`).join(anchor);
  });

  images.forEach((image, index) => {
    html = html.split(`%%CNIM${index}%%`).join(renderMarkdownImage(image.alt, image.url));
  });

  inlines.forEach((code, index) => {
    html = html.split(`%%CNIC${index}%%`).join(`<code class="cn-inline-code">${escapeHtml(code)}</code>`);
  });

  fences.forEach((block, index) => {
    const language = escapeHtml(block.lang);
    const codeContent = escapeHtml(block.code);
    const blockHtml = `<div class="cn-code-block"><div class="cn-code-header"><span class="cn-code-lang">${language || 'code'}</span><button class="cn-copy-code-btn" data-code="${codeContent}">Copy</button></div><pre><code>${codeContent}</code></pre></div>`;
    html = html.split(`%%CNCB${index}%%`).join(blockHtml);
  });

  html = html.split(/\n\n+/).map(block => {
    block = block.trim();
    if (!block) return '';
    if (block.startsWith('<h') || block.startsWith('<ul') || block.startsWith('<ol') ||
        block.startsWith('<blockquote') || block.startsWith('<div') ||
        block.startsWith('<hr') || block.startsWith('<table')) {
      return block;
    }
    return `<p>${block.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');

  return html;
}

function parseTables(html) {
  const lines = html.split('\n');
  const result = [];
  let inTable = false;
  let tableLines = [];

  for (const line of lines) {
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      inTable = true;
      tableLines.push(line);
    } else {
      if (inTable) {
        result.push(buildTable(tableLines));
        tableLines = [];
        inTable = false;
      }
      result.push(line);
    }
  }

  if (inTable) result.push(buildTable(tableLines));
  return result.join('\n');
}

function buildTable(lines) {
  if (lines.length < 2) return lines.join('\n');
  const headerLine = lines[0];
  const separatorLine = lines[1];
  const bodyLines = lines.slice(2);
  const parseRow = (line) => line.split('|').slice(1, -1).map(cell => cell.trim());
  const headers = parseRow(headerLine);
  const separators = parseRow(separatorLine);

  if (separators.some(separator => !separator.match(/^:?-+:?$/))) {
    return lines.join('\n');
  }

  let table = '<table class="cn-md-table"><thead><tr>';
  headers.forEach(header => { table += `<th>${header}</th>`; });
  table += '</tr></thead><tbody>';

  bodyLines.forEach(rowLine => {
    const cells = parseRow(rowLine);
    table += '<tr>';
    cells.forEach(cell => { table += `<td>${cell}</td>`; });
    table += '</tr>';
  });

  table += '</tbody></table>';
  return table;
}

function parseLists(html) {
  const lines = html.split('\n');
  const result = [];
  const listStack = [];
  const itemPattern = /^\s*(?:[-*]\s+|\d+\.\s+)/;

  const openTag = (ordered, start) => {
    if (!ordered) return '<ul>';
    return start > 1 ? `<ol start="${start}">` : '<ol>';
  };

  function closeOne() {
    const item = listStack.pop();
    if (!item) return '';
    const closeTag = item.ordered ? '</ol>' : '</ul>';
    return item.closeLi ? `${closeTag}</li>` : closeTag;
  }

  function closeLists() {
    let out = '';
    while (listStack.length > 0) out += closeOne();
    return out;
  }

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    const unordered = line.match(/^(\s*)[-*]\s+(.*)$/);
    const ordered = line.match(/^(\s*)(\d+)\.\s+(.*)$/);

    if (unordered || ordered) {
      const indent = (ordered || unordered)[1].length;
      const content = ordered ? ordered[3] : unordered[2];
      const orderedList = !!ordered;
      const startNumber = ordered ? parseInt(ordered[2], 10) || 1 : 1;

      if (listStack.length === 0) {
        listStack.push({ indent, ordered: orderedList, closeLi: false });
        result.push(openTag(orderedList, startNumber));
      } else {
        const top = listStack[listStack.length - 1];
        if (indent > top.indent) {
          const last = result[result.length - 1];
          if (last && last.startsWith('<li>') && last.endsWith('</li>')) {
            result[result.length - 1] = last.slice(0, -5);
            listStack.push({ indent, ordered: orderedList, closeLi: true });
          } else {
            listStack.push({ indent, ordered: orderedList, closeLi: false });
          }
          result.push(openTag(orderedList, startNumber));
        } else if (indent < top.indent || orderedList !== top.ordered) {
          while (listStack.length > 0 && (listStack[listStack.length - 1].indent > indent || listStack[listStack.length - 1].ordered !== orderedList)) {
            result.push(closeOne());
          }
          if (listStack.length === 0 || listStack[listStack.length - 1].indent < indent) {
            listStack.push({ indent, ordered: orderedList, closeLi: false });
            result.push(openTag(orderedList, startNumber));
          }
        }
      }
      result.push(`<li>${content}</li>`);
    } else {
      if (listStack.length > 0) {
        if (!line.trim()) {
          // A blank line between items keeps the same (loose) list open.
          let next = lineIndex + 1;
          while (next < lines.length && !lines[next].trim()) next += 1;
          if (next < lines.length && itemPattern.test(lines[next])) continue;
        }
        result.push(closeLists(), '');
      }
      result.push(line);
    }
  }

  if (listStack.length > 0) result.push(closeLists());
  return result.join('\n');
}

// ============== Clipboard Helpers ==============
const copyFeedbackTimers = new WeakMap();

function flashCopyButton(button) {
  if (!button) return;
  // Remember the ORIGINAL markup once, so repeated clicks can never leave "Copied!" stuck on the button.
  if (button.dataset.cnOriginalHtml === undefined) button.dataset.cnOriginalHtml = button.innerHTML;
  const original = button.dataset.cnOriginalHtml;
  clearTimeout(copyFeedbackTimers.get(button));
  button.textContent = ts('copiedShort');
  copyFeedbackTimers.set(button, setTimeout(() => {
    button.innerHTML = original;
    delete button.dataset.cnOriginalHtml;
  }, 1500));
}

async function copyToClipboard(text, buttonElement = null) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch (err) {
    console.error('Copy failed:', err);
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand('copy') === true;
      document.body.removeChild(textarea);
    } catch (e) {
      copied = false;
    }
  }

  if (copied) {
    showToast(ts('copied'), 'success');
    flashCopyButton(buttonElement);
  } else {
    showToast(ts('copyFailed'), 'error');
  }
  return copied;
}

async function readFromClipboard() {
  try {
    return await navigator.clipboard.readText();
  } catch (err) {
    console.error('Paste failed:', err);
    showToast(ts('cannotReadClipboard'), 'error');
    return '';
  }
}

// ============== Search ==============
function filterNotes(notes, query, getContent = null) {
  if (!query || !query.trim()) return notes;
  const q = query.toLowerCase().trim();
  return (notes || []).filter(note => {
    const inTitle = (note.title || '').toLowerCase().includes(q);
    const locked = isNoteLocked(note);
    let inContent = false;
    if (!locked) {
      inContent = (note.content || '').toLowerCase().includes(q);
    } else if (typeof getContent === 'function') {
      const plain = getContent(note);
      if (typeof plain === 'string') inContent = plain.toLowerCase().includes(q);
    }
    const inTags = (note.tags || []).some(tag => tag.toLowerCase().includes(q));
    const inCategory = (note.category || '').toLowerCase().includes(q);
    return inTitle || inContent || inTags || inCategory;
  });
}

// ============== Theme System ==============
async function applyTheme(settings = null) {
  if (!settings) settings = await getSettings();
  if (typeof document === 'undefined') return;

  const theme = settings.theme === 'default' ? 'blue' : settings.theme;
  document.documentElement.setAttribute('data-theme', theme);

  if (settings.darkMode) {
    document.documentElement.setAttribute('data-dark', 'true');
  } else {
    document.documentElement.removeAttribute('data-dark');
  }

  document.documentElement.style.setProperty('--cn-font-size', `${settings.fontSize}px`);

  if (!settings.animations) {
    document.documentElement.classList.add('no-animations');
  } else {
    document.documentElement.classList.remove('no-animations');
  }
}

// ============== Toast Notifications ==============
function showToast(message, type = 'success', duration = 2500) {
  if (typeof document === 'undefined') return;

  let container = document.getElementById('cn-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'cn-toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `cn-toast cn-toast-${type}`;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'info' ? 'ℹ' : '⚠';
  toast.innerHTML = `<span class="cn-toast-icon">${icon}</span><span class="cn-toast-message">${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, duration);
}

// ============== Import / Export ==============
function downloadFile(content, filename, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function mergeWorkspaceCollections(currentWorkspaces = [], importedWorkspaces = []) {
  const mergedById = new Map();
  [...currentWorkspaces, ...importedWorkspaces].forEach((workspace) => {
    const normalized = createWorkspace(workspace);
    const existing = mergedById.get(normalized.id);
    if (!existing) {
      mergedById.set(normalized.id, normalized);
      return;
    }
    // The workspace that already exists keeps its (possibly renamed) name.
    mergedById.set(normalized.id, {
      ...normalized,
      ...existing,
      name: normalizeText(existing.name) || normalized.name,
      createdAt: Math.min(existing.createdAt || Date.now(), normalized.createdAt || Date.now())
    });
  });

  const merged = [...mergedById.values()];
  const hasDefault = merged.some(workspace => workspace.id === DEFAULT_WORKSPACE_ID);
  if (!hasDefault) merged.unshift(createWorkspace(DEFAULT_WORKSPACES[0]));
  return merged;
}

function mergeNoteCollections(currentNotes = [], importedNotes = [], mergedWorkspaces = DEFAULT_WORKSPACES) {
  const notesById = new Map();
  currentNotes.forEach(note => {
    const normalized = createNote(note, mergedWorkspaces);
    notesById.set(normalized.id, normalized);
  });

  importedNotes.forEach(note => {
    const normalized = createNote(note, mergedWorkspaces);
    const existing = notesById.get(normalized.id);
    if (!existing) {
      notesById.set(normalized.id, normalized);
      return;
    }
    const preferred = (normalized.updatedAt || 0) >= (existing.updatedAt || 0) ? normalized : existing;
    notesById.set(normalized.id, createNote(preferred, mergedWorkspaces));
  });

  return [...notesById.values()];
}

function mergeSettingsCollections(currentSettings = {}, importedSettings = {}, mergedWorkspaces = DEFAULT_WORKSPACES) {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(currentSettings || {}),
    ...(importedSettings || {})
  };
  const workspaceIds = new Set((mergedWorkspaces || []).map(workspace => workspace.id));
  if (!workspaceIds.has(merged.currentWorkspaceId)) {
    merged.currentWorkspaceId = DEFAULT_WORKSPACE_ID;
  }
  if (merged.theme === 'default') merged.theme = 'blue';
  return merged;
}

function mergeLastQuickSave(currentValue = null, importedValue = null) {
  if (!currentValue && !importedValue) return null;
  if (!currentValue) return importedValue;
  if (!importedValue) return currentValue;
  return (importedValue.savedAt || 0) >= (currentValue.savedAt || 0) ? importedValue : currentValue;
}

async function exportToJson() {
  const [notes, settings, categories, workspaces, customTags, lastQuickSave] = await Promise.all([
    getNotes(),
    getSettings(),
    getCategories(),
    getWorkspaces(),
    getCustomTags(),
    getLastQuickSave()
  ]);

  const data = {
    version: 4,
    appVersion: (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) ? chrome.runtime.getManifest().version : '',
    exportedAt: Date.now(),
    notes,
    settings,
    categories,
    workspaces,
    customTags,
    lastQuickSave,
    metadata: {
      noteCount: notes.length,
      workspaceCount: workspaces.length,
      categoryCount: categories.length,
      customTagCount: customTags.length
    }
  };

  downloadFile(
    JSON.stringify(data, null, 2),
    `clipnote-backup-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json'
  );
  showToast(ts('exportCompleted'), 'success');
}

async function exportToTxt() {
  const [notes, workspaces, settings] = await Promise.all([getNotes(), getWorkspaces(), getSettings()]);
  if (!notes.length) {
    showToast(ts('noNotesExport'), 'info');
    return;
  }

  const workspaceMap = getWorkspaceMap(workspaces);
  const locale = settings.language === 'fa' ? 'fa' : 'en-US';
  const lines = [];

  notes.forEach(note => {
    const locked = isNoteLocked(note);
    lines.push('='.repeat(60));
    lines.push(`Title: ${note.title || ''}`);
    lines.push(`Workspace: ${workspaceMap.get(note.workspaceId)?.name || 'General'}`);
    lines.push(`Category: ${note.category || 'None'}`);
    lines.push(`Tags: ${(note.tags || []).join(', ') || 'None'}`);
    lines.push(`Created: ${formatDate(note.createdAt, locale)}`);
    lines.push(`Updated: ${formatDate(note.updatedAt, locale)}`);
    if (note.source?.pageUrl) lines.push(`Source URL: ${note.source.pageUrl}`);
    if (note.source?.pageTitle) lines.push(`Source Title: ${note.source.pageTitle}`);
    lines.push('-'.repeat(60));
    if (locked) {
      lines.push(note.lock?.encrypted ? '[encrypted]' : '[locked]');
    } else {
      lines.push(note.content || '');
    }
    lines.push('');
  });

  downloadFile(lines.join('\n'), `clipnote-notes-${new Date().toISOString().slice(0, 10)}.txt`, 'text/plain');
  showToast(ts('exportCompleted'), 'success');
}

async function importFromJson(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data || !Array.isArray(data.notes)) {
          showToast(ts('invalidBackup'), 'error');
          resolve(false);
          return;
        }

        const importedNotes = data.notes.filter(note => note && typeof note === 'object' && !Array.isArray(note));
        const [currentSettings, currentCategories, currentWorkspaces, currentCustomTags, currentLastQuickSave] = await Promise.all([
          getSettings(),
          getCategories(),
          getWorkspaces(),
          getCustomTags(),
          getLastQuickSave()
        ]);

        const importedWorkspaces = Array.isArray(data.workspaces)
          ? data.workspaces.filter(item => item && typeof item === 'object').map(createWorkspace)
          : [];

        const mergedWorkspaces = mergeWorkspaceCollections(currentWorkspaces, importedWorkspaces);
        const mergedCategories = mergeUniqueStrings(currentCategories, Array.isArray(data.categories) ? data.categories : []);
        const mergedCustomTags = normalizeTags([...(currentCustomTags || []), ...((Array.isArray(data.customTags) ? data.customTags : []))]);
        const mergedSettings = mergeSettingsCollections(currentSettings, data.settings || {}, mergedWorkspaces);
        const mergedLastQuickSave = mergeLastQuickSave(currentLastQuickSave, data.lastQuickSave || null);

        // Notes are merged into the LATEST stored array under the notes lock.
        const outcome = await updateNotes(currentNotes => ({
          notes: mergeNoteCollections(currentNotes, importedNotes, mergedWorkspaces)
        }));
        if (!outcome.ok) {
          resolve(false);
          return;
        }

        await chrome.storage.local.set({
          [STORAGE_KEYS.WORKSPACES]: mergedWorkspaces,
          [STORAGE_KEYS.SETTINGS]: mergedSettings,
          [STORAGE_KEYS.CATEGORIES]: mergedCategories.length ? mergedCategories : DEFAULT_CATEGORIES,
          [STORAGE_KEYS.CUSTOM_TAGS]: mergedCustomTags,
          [STORAGE_KEYS.LAST_QUICK_SAVE]: mergedLastQuickSave
        });

        await migrateStorageData();
        showToast(ts('importCompleted'), 'success');
        resolve(true);
      } catch (err) {
        console.error(err);
        showToast(ts('importFailed'), 'error');
        resolve(false);
      }
    };
    reader.onerror = () => {
      showToast(ts('importFailed'), 'error');
      resolve(false);
    };
    reader.readAsText(file);
  });
}

// ============== Keyboard Shortcuts ==============
function shortcutLetter(event) {
  // Prefer the typed Latin letter; on non-Latin layouts (e.g. Persian) fall back to the physical key.
  const key = typeof event.key === 'string' ? event.key : '';
  if (key.length === 1 && /[a-z]/i.test(key)) return key.toLowerCase();
  const code = typeof event.code === 'string' ? event.code : '';
  const match = code.match(/^Key([A-Z])$/);
  return match ? match[1].toLowerCase() : key.toLowerCase();
}

function setupKeyboardShortcuts(handlers) {
  document.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    const letter = shortcutLetter(e);

    if (mod && !e.altKey && !e.shiftKey && letter === 's') {
      e.preventDefault();
      handlers.save && handlers.save();
    } else if (mod && !e.altKey && !e.shiftKey && letter === 'f') {
      e.preventDefault();
      handlers.search && handlers.search();
    } else if ((mod && !e.altKey && !e.shiftKey && letter === 'n') || (e.altKey && !mod && !e.shiftKey && letter === 'n')) {
      // Ctrl/Cmd+N is reserved by the browser in most setups, so Alt+N is the supported shortcut.
      e.preventDefault();
      handlers.newNote && handlers.newNote();
    } else if (e.key === 'Escape') {
      if (e.defaultPrevented) return;
      handlers.escape && handlers.escape(e);
    }
  });
}

// ============== Debounce ==============
function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// ============== Lock / Security Helpers ==============
function bytesToBase64(bytes) {
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function safeEqual(a, b) {
  const left = String(a);
  const right = String(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function lockError(code, message) {
  const error = new Error(message || code);
  error.code = code;
  return error;
}

// Recovery answers are compared case-insensitively and ignore spacing / Arabic-vs-Persian letter variants (v2 only).
function normalizeRecoveryAnswer(value) {
  return String(value == null ? '' : value)
    .normalize('NFKC')
    .replace(/[\u200c\u200d\u200e\u200f]/g, '')
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function lockParams(lockLike) {
  const lock = lockLike || {};
  return {
    v: Number(lock.v) >= 2 ? Number(lock.v) : 1,
    iter: Number(lock.iter) > 0 ? Number(lock.iter) : LEGACY_KDF_ITERATIONS
  };
}

const LOCK_LABEL_VERIFY = 'clipnote/v2/verify';
const LOCK_LABEL_KEK = 'clipnote/v2/kek';

/**
 * Derives the verifier and the key-encryption key (KEK) from a secret.
 *  - v2: PBKDF2 -> master; verifier = HMAC(master, "verify"), KEK = HMAC(master, "kek").
 *        The stored verifier therefore reveals nothing about the KEK.
 *  - v1 (legacy, only used to unlock and migrate old data): the stored hash WAS the KEK.
 */
async function deriveLockMaterial(secret, { salt = '', version = LOCK_VERSION, iterations = KDF_ITERATIONS.password } = {}) {
  const encoder = new TextEncoder();
  const saltBytes = salt ? base64ToBytes(salt) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(String(secret == null ? '' : secret)), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: saltBytes,
    iterations,
    hash: 'SHA-256'
  }, keyMaterial, 256));
  const aes = { name: 'AES-GCM', length: 256 };

  if (version < 2) {
    const kek = await crypto.subtle.importKey('raw', bits, aes, false, ['encrypt', 'decrypt']);
    return { salt: bytesToBase64(saltBytes), verifier: bytesToBase64(bits), kek };
  }

  const hmacKey = await crypto.subtle.importKey('raw', bits, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const verifier = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(LOCK_LABEL_VERIFY)));
  const kekBytes = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(LOCK_LABEL_KEK)));
  const kek = await crypto.subtle.importKey('raw', kekBytes, aes, false, ['encrypt', 'decrypt']);
  return { salt: bytesToBase64(saltBytes), verifier: bytesToBase64(verifier), kek };
}

async function hashSecret(secret, saltBase64 = '') {
  const material = await deriveLockMaterial(String(secret || ''), { salt: saltBase64, version: LOCK_VERSION, iterations: KDF_ITERATIONS.password });
  return { salt: material.salt, hash: material.verifier };
}

function validateLockSecret(type, secret, enforcePolicy = true) {
  const value = String(secret == null ? '' : secret);
  if (type === 'pin') return /^\d{4}$/.test(value);
  // Upgrading an OLD lock must accept the (possibly short) password the user already has.
  return value.trim().length > 0 && (!enforcePolicy || value.length >= MIN_PASSWORD_LENGTH);
}

async function createNoteLockMaterial(type, secret, { enforcePolicy = true } = {}) {
  if (!validateLockSecret(type, secret, enforcePolicy)) {
    throw lockError(
      type === 'pin' ? 'PIN_INVALID' : 'PASSWORD_SHORT',
      type === 'pin' ? 'PIN must be exactly 4 digits.' : `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    );
  }
  const lockType = type === 'pin' ? 'pin' : 'password';
  const iterations = KDF_ITERATIONS[lockType];
  const material = await deriveLockMaterial(String(secret), { iterations });
  return {
    lock: {
      enabled: true,
      type: lockType,
      salt: material.salt,
      hash: material.verifier,
      v: LOCK_VERSION,
      iter: iterations,
      recovery: null
    },
    kek: material.kek
  };
}

async function createNoteLock(type, secret) {
  return (await createNoteLockMaterial(type, secret)).lock;
}

async function createRecoveryMaterial(question, answer) {
  const safeQuestion = normalizeText(question);
  const safeAnswer = normalizeRecoveryAnswer(answer);
  if (!safeQuestion || !safeAnswer) {
    throw lockError('RECOVERY_REQUIRED', 'Recovery question and answer are required.');
  }
  const material = await deriveLockMaterial(safeAnswer, { iterations: KDF_ITERATIONS.password });
  return {
    recovery: {
      question: safeQuestion,
      salt: material.salt,
      hash: material.verifier,
      v: LOCK_VERSION,
      iter: KDF_ITERATIONS.password
    },
    kek: material.kek
  };
}

async function createRecoveryData(question, answer) {
  return (await createRecoveryMaterial(question, answer)).recovery;
}

function hasRecoveryQuestion(note) {
  return !!(note && note.lock && note.lock.recovery && note.lock.recovery.question && note.lock.recovery.hash && note.lock.recovery.salt);
}

async function verifyNoteSecret(note, secret) {
  if (!isNoteLocked(note)) return true;
  const params = lockParams(note.lock);
  const material = await deriveLockMaterial(String(secret == null ? '' : secret), { salt: note.lock.salt, version: params.v, iterations: params.iter });
  return safeEqual(material.verifier, note.lock.hash);
}

async function verifyRecoveryAnswer(note, answer) {
  if (!hasRecoveryQuestion(note)) return false;
  const recovery = note.lock.recovery;
  const params = lockParams(recovery);
  const value = params.v >= 2 ? normalizeRecoveryAnswer(answer) : normalizeText(answer);
  const material = await deriveLockMaterial(value, { salt: recovery.salt, version: params.v, iterations: params.iter });
  return safeEqual(material.verifier, recovery.hash);
}

function createLockSession() {
  const map = new Map();
  return {
    has: (id) => map.has(id),
    get: (id) => map.get(id) || null,
    getPlain: (id) => map.get(id)?.plaintext ?? null,
    getDek: (id) => map.get(id)?.dek ?? null,
    set: (id, value) => map.set(id, value),
    delete: (id) => map.delete(id),
    clear: () => map.clear(),
    ids: () => [...map.keys()]
  };
}

function setSessionEntry(session, note, entry) {
  if (!session) return;
  session.set(note.id, {
    ...entry,
    cipher: note.lock && note.lock.encrypted ? note.content : null,
    wrapSig: note.lock ? note.lock.wrappedKey : ''
  });
}

async function generateDek() {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function wrapDek(dek, kek) {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', dek));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw);
  return { wrappedKey: bytesToBase64(new Uint8Array(cipher)), wrapIv: bytesToBase64(iv) };
}

async function unwrapDek(wrappedKey, wrapIv, kek) {
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(wrapIv) },
    kek,
    base64ToBytes(wrappedKey)
  );
  // Extractable only inside this page's memory: the key must be re-wrapped when the password changes.
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function encryptText(text, dek) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    dek,
    new TextEncoder().encode(String(text || ''))
  );
  return { ciphertext: bytesToBase64(new Uint8Array(cipher)), iv: bytesToBase64(iv) };
}

async function decryptText(ciphertext, dek, ivBase64) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivBase64) },
    dek,
    base64ToBytes(ciphertext)
  );
  return new TextDecoder().decode(plain);
}

function getNoteDisplayContent(note, session) {
  if (!note) return '';
  if (!isNoteLocked(note)) return note.content || '';
  // A locked note never exposes its content (encrypted or legacy) until it is unlocked in this session.
  if (session && session.has(note.id)) return session.getPlain(note.id) || '';
  return '';
}

async function applyEncryptionToNote(note, type, secret, session, options = {}) {
  const wasEncrypted = !!(note.lock && note.lock.enabled && note.lock.encrypted);
  const entry = session ? session.get(note.id) : null;

  let plaintext;
  if (entry) {
    plaintext = entry.plaintext == null ? '' : entry.plaintext;
  } else if (wasEncrypted) {
    // Never re-encrypt "nothing" over a note that has not been unlocked (that would erase it).
    throw lockError('UNLOCK_REQUIRED', 'Unlock the note first.');
  } else {
    plaintext = note.content || '';
  }

  const material = await createNoteLockMaterial(type, secret, { enforcePolicy: !options.legacyUpgrade });
  const oldRecovery = note.lock && note.lock.recovery ? note.lock.recovery : null;
  const oldParams = lockParams(note.lock);
  const recoveryParams = lockParams(oldRecovery);

  // The data key stays the same across password changes, so a recovery key that wraps it stays valid.
  // Legacy (v1) locks exposed the key through their stored hash, so those are always re-keyed.
  const reuseDek = Boolean(
    wasEncrypted && entry && entry.dek && !options.rotateDek &&
    oldParams.v >= 2 && (!oldRecovery || recoveryParams.v >= 2)
  );
  const dek = reuseDek ? entry.dek : await generateDek();

  let recovery = null;
  let recoveryReset = !!(note.lock && note.lock.recoveryReset);
  if (oldRecovery) {
    if (reuseDek && oldRecovery.wrappedKey && oldRecovery.wrapIv) {
      recovery = oldRecovery;
    } else {
      recoveryReset = true;
    }
  }

  const wrapped = await wrapDek(dek, material.kek);
  const enc = await encryptText(plaintext, dek);
  note.content = enc.ciphertext;
  scrubAutoTitle(note, plaintext);
  note.lock = normalizeLockObject({
    ...material.lock,
    encrypted: true,
    contentIv: enc.iv,
    wrappedKey: wrapped.wrappedKey,
    wrapIv: wrapped.wrapIv,
    recoveryReset,
    recovery
  });
  setSessionEntry(session, note, { dek, plaintext });
  return note;
}

async function persistUnlockedContent(note, plaintext, session) {
  if (isNoteLocked(note) && note.lock.encrypted) {
    const entry = session && session.get(note.id);
    if (!entry || !entry.dek) throw lockError('UNLOCK_REQUIRED', 'Unlock the note first.');
    if (entry.cipher !== note.content) {
      // The stored note changed since it was unlocked here: make sure our key still opens it.
      try {
        await decryptText(note.content, entry.dek, note.lock.contentIv);
      } catch (error) {
        session.delete(note.id);
        throw lockError('STALE_SESSION', 'This note was changed elsewhere. Unlock it again.');
      }
    }
    const enc = await encryptText(plaintext, entry.dek);
    note.content = enc.ciphertext;
    note.lock.contentIv = enc.iv;
    setSessionEntry(session, note, { dek: entry.dek, plaintext });
    return note;
  }
  note.content = plaintext;
  return note;
}

async function unlockNoteSession(note, secret, session) {
  await assertNotLockedOut(note.id);
  const params = lockParams(note.lock);

  let material;
  try {
    material = await deriveLockMaterial(String(secret == null ? '' : secret), { salt: note.lock.salt, version: params.v, iterations: params.iter });
  } catch (error) {
    await recordUnlockFailure(note.id);
    throw lockError('UNLOCK_ERROR', 'UNLOCK_ERROR');
  }
  if (!safeEqual(material.verifier, note.lock.hash)) {
    const rec = await recordUnlockFailure(note.id);
    const err = lockError('INVALID_SECRET', 'INVALID_SECRET');
    err.until = rec.until;
    throw err;
  }
  await resetUnlockFailures(note.id);

  const base = { content: note.content, hash: note.lock.hash, wrappedKey: note.lock.wrappedKey };

  if (note.lock.encrypted && note.lock.wrappedKey && note.lock.wrapIv) {
    let dek;
    let plaintext;
    try {
      dek = await unwrapDek(note.lock.wrappedKey, note.lock.wrapIv, material.kek);
      plaintext = await decryptText(note.content, dek, note.lock.contentIv);
    } catch (error) {
      throw lockError('UNLOCK_ERROR', 'UNLOCK_ERROR');
    }
    setSessionEntry(session, note, { dek, plaintext });

    if (params.v < 2) {
      // Upgrade a legacy lock (stored hash == key) to the v2 scheme with a fresh data key.
      await applyEncryptionToNote(note, note.lock.type || 'password', secret, session, { rotateDek: true, legacyUpgrade: true });
      Object.assign(session.get(note.id), { upgraded: true, upgradeBase: base });
      return plaintext;
    }

    const titleBefore = note.title;
    scrubAutoTitle(note, plaintext);
    if (note.title !== titleBefore) Object.assign(session.get(note.id), { upgraded: true, upgradeBase: base });
    return plaintext;
  }

  // Legacy lock that never encrypted the content: encrypt it now.
  const plaintext = note.content || '';
  setSessionEntry(session, note, { dek: null, plaintext });
  await applyEncryptionToNote(note, note.lock.type || 'password', secret, session, { legacyUpgrade: true });
  Object.assign(session.get(note.id), { upgraded: true, upgradeBase: base });
  return plaintext;
}

/** Persists a lock upgrade produced by unlockNoteSession() without clobbering concurrent changes. */
async function commitLockUpgrade(note, session) {
  const entry = session && session.get(note.id);
  if (!entry || !entry.upgraded) return false;
  const base = entry.upgradeBase || {};
  const upgraded = { title: note.title, content: note.content, lock: note.lock };
  const outcome = await patchNoteAtomic(note.id, latest => {
    if (!latest.lock || latest.lock.hash !== base.hash || latest.content !== base.content) return false;
    return { ...latest, title: upgraded.title, content: upgraded.content, lock: upgraded.lock };
  });
  entry.upgraded = false;
  entry.upgradeBase = null;
  if (!outcome.ok || !outcome.changed) {
    session.delete(note.id);
    return false;
  }
  return true;
}

async function unlockNoteSessionByRecovery(note, answer, session) {
  await assertNotLockedOut(note.id);
  if (!hasRecoveryQuestion(note)) throw lockError('NO_RECOVERY', 'NO_RECOVERY');
  const recovery = note.lock.recovery;
  const params = lockParams(recovery);
  const value = params.v >= 2 ? normalizeRecoveryAnswer(answer) : normalizeText(answer);

  let material;
  try {
    material = await deriveLockMaterial(value, { salt: recovery.salt, version: params.v, iterations: params.iter });
  } catch (error) {
    await recordUnlockFailure(note.id);
    throw lockError('UNLOCK_ERROR', 'UNLOCK_ERROR');
  }
  if (!safeEqual(material.verifier, recovery.hash)) {
    const rec = await recordUnlockFailure(note.id);
    const err = lockError('INVALID_SECRET', 'INVALID_SECRET');
    err.until = rec.until;
    throw err;
  }
  await resetUnlockFailures(note.id);

  if (note.lock.encrypted) {
    // Notes whose recovery data predates v2 have no wrapped key: refuse instead of showing an empty note.
    if (!recovery.wrappedKey || !recovery.wrapIv) throw lockError('RECOVERY_UNAVAILABLE', 'RECOVERY_UNAVAILABLE');
    let dek;
    let plaintext;
    try {
      dek = await unwrapDek(recovery.wrappedKey, recovery.wrapIv, material.kek);
      plaintext = await decryptText(note.content, dek, note.lock.contentIv);
    } catch (error) {
      throw lockError('RECOVERY_UNAVAILABLE', 'RECOVERY_UNAVAILABLE');
    }
    setSessionEntry(session, note, { dek, plaintext, viaRecovery: true });
    return plaintext;
  }

  const plaintext = note.content || '';
  setSessionEntry(session, note, { dek: null, plaintext, legacy: true, viaRecovery: true });
  return plaintext;
}

async function attachRecoveryToNote(note, question, answer, session) {
  const entry = session && session.get(note.id);
  if (!entry || !entry.dek) throw lockError('UNLOCK_REQUIRED', 'Unlock the note with its password first.');
  const { recovery, kek } = await createRecoveryMaterial(question, answer);
  const wrapped = await wrapDek(entry.dek, kek);
  recovery.wrappedKey = wrapped.wrappedKey;
  recovery.wrapIv = wrapped.wrapIv;
  note.lock.recovery = recovery;
  note.lock.recoveryReset = false;
  return note;
}

/**
 * Re-aligns unlocked sessions with what is stored (edits made in another tab, the popup, an import ...).
 * Sessions whose key no longer opens the stored note are dropped, so a stale key can never be used to write.
 */
async function syncLockSession(session, notes) {
  const dropped = [];
  const refreshed = [];
  if (!session || typeof session.ids !== 'function') return { dropped, refreshed };
  const byId = new Map((notes || []).map(note => [note.id, note]));

  for (const id of session.ids()) {
    const note = byId.get(id);
    const entry = session.get(id);
    if (!note || !isNoteLocked(note)) {
      session.delete(id);
      dropped.push(id);
      continue;
    }
    if (!note.lock.encrypted || !entry || !entry.dek) continue;
    if (entry.cipher === note.content) {
      entry.wrapSig = note.lock.wrappedKey;
      continue;
    }
    try {
      entry.plaintext = await decryptText(note.content, entry.dek, note.lock.contentIv);
      entry.cipher = note.content;
      entry.wrapSig = note.lock.wrappedKey;
      refreshed.push(id);
    } catch (error) {
      session.delete(id);
      dropped.push(id);
    }
  }
  return { dropped, refreshed };
}

// ---- Unlock attempt limiter (persisted, so closing the popup does not reset it) ----
const unlockGuard = new Map();

async function loadUnlockGuard() {
  const data = await getStorage(STORAGE_KEYS.UNLOCK_GUARD, {});
  unlockGuard.clear();
  if (data && typeof data === 'object') {
    Object.entries(data).forEach(([id, rec]) => {
      if (rec && typeof rec === 'object') {
        unlockGuard.set(id, { n: Number(rec.n) || 0, until: Number(rec.until) || 0, last: Number(rec.last) || 0 });
      }
    });
  }
}

async function persistUnlockGuard() {
  const now = Date.now();
  const plain = {};
  unlockGuard.forEach((rec, id) => {
    if (now - rec.last > 24 * 60 * 60 * 1000 && now >= rec.until) return;
    plain[id] = rec;
  });
  await setStorage(STORAGE_KEYS.UNLOCK_GUARD, plain);
}

function getUnlockBlockSync(noteId) {
  const rec = unlockGuard.get(noteId);
  if (!rec || !rec.until) return 0;
  if (Date.now() >= rec.until) return 0;
  return rec.until;
}

async function getUnlockBlock(noteId) {
  await loadUnlockGuard();
  return getUnlockBlockSync(noteId);
}

async function assertNotLockedOut(noteId) {
  const blockedUntil = await getUnlockBlock(noteId);
  if (blockedUntil) {
    const err = lockError('LOCKED_OUT', 'LOCKED_OUT');
    err.until = blockedUntil;
    throw err;
  }
}

async function recordUnlockFailure(noteId) {
  return withLock('clipnote-guard', async () => {
    await loadUnlockGuard();
    const now = Date.now();
    const rec = unlockGuard.get(noteId) || { n: 0, until: 0, last: 0 };
    if (now - rec.last > 60 * 60 * 1000 && now >= rec.until) rec.n = 0;
    rec.n += 1;
    rec.last = now;
    if (rec.n >= 5) {
      rec.until = now + Math.min(30000 * (2 ** (rec.n - 5)), 5 * 60 * 1000);
    }
    unlockGuard.set(noteId, rec);
    await persistUnlockGuard();
    return rec;
  });
}

async function resetUnlockFailures(noteId) {
  return withLock('clipnote-guard', async () => {
    await loadUnlockGuard();
    if (unlockGuard.delete(noteId)) await persistUnlockGuard();
  });
}

function remainingLockoutSeconds(noteId) {
  const until = getUnlockBlockSync(noteId);
  if (!until) return 0;
  return Math.ceil((until - Date.now()) / 1000);
}

// ============== Migration ==============
async function migrateStorageData() {
  let rawSettings;
  let rawCategories;
  let rawWorkspaces;
  let rawCustomTags;
  try {
    [rawSettings, rawCategories, rawWorkspaces, rawCustomTags] = await Promise.all([
      readStorageStrict(STORAGE_KEYS.SETTINGS, {}),
      readStorageStrict(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES),
      readStorageStrict(STORAGE_KEYS.WORKSPACES, DEFAULT_WORKSPACES),
      readStorageStrict(STORAGE_KEYS.CUSTOM_TAGS, [])
    ]);
  } catch (error) {
    // Never "migrate" on top of a failed read.
    console.error('Migration skipped, storage unreadable:', error);
    return {
      notes: await getNotes(),
      settings: await getSettings(),
      categories: await getCategories(),
      workspaces: await getWorkspaces(),
      customTags: await getCustomTags()
    };
  }

  const writes = {};

  const workspaces = Array.isArray(rawWorkspaces) && rawWorkspaces.length
    ? rawWorkspaces.map(createWorkspace)
    : DEFAULT_WORKSPACES.map(createWorkspace);
  const workspaceIds = new Set(workspaces.map(workspace => workspace.id));
  if (!workspaceIds.has(DEFAULT_WORKSPACE_ID)) {
    workspaces.unshift(createWorkspace(DEFAULT_WORKSPACES[0]));
    workspaceIds.add(DEFAULT_WORKSPACE_ID);
  }
  if (!Array.isArray(rawWorkspaces) || !rawWorkspaces.length || workspaces.length !== rawWorkspaces.length) {
    writes[STORAGE_KEYS.WORKSPACES] = workspaces;
  }

  const settings = { ...DEFAULT_SETTINGS, ...(rawSettings || {}) };
  if (settings.theme === 'default') settings.theme = 'blue';
  if (!workspaceIds.has(settings.currentWorkspaceId)) settings.currentWorkspaceId = DEFAULT_WORKSPACE_ID;
  if (JSON.stringify(settings) !== JSON.stringify(rawSettings || {})) writes[STORAGE_KEYS.SETTINGS] = settings;

  const categories = Array.isArray(rawCategories) && rawCategories.length
    ? mergeUniqueStrings(rawCategories)
    : [...DEFAULT_CATEGORIES];
  if (!Array.isArray(rawCategories) || JSON.stringify(categories) !== JSON.stringify(rawCategories)) {
    writes[STORAGE_KEYS.CATEGORIES] = categories;
  }

  const customTags = normalizeTags(rawCustomTags || []);
  if (JSON.stringify(customTags) !== JSON.stringify(rawCustomTags || [])) writes[STORAGE_KEYS.CUSTOM_TAGS] = customTags;

  if (Object.keys(writes).length) {
    await withLock('clipnote-meta', () => chrome.storage.local.set(writes));
  }

  const outcome = await updateNotes(notes => {
    let changed = !Array.isArray(notes);
    const migratedNotes = notes.map(note => {
      const migrated = createNote(note, workspaces);
      if (!workspaceIds.has(migrated.workspaceId)) migrated.workspaceId = DEFAULT_WORKSPACE_ID;
      if (JSON.stringify(migrated) !== JSON.stringify(note)) changed = true;
      return migrated;
    });
    return changed ? { notes: migratedNotes } : undefined;
  });

  return { notes: outcome.notes, settings, categories, workspaces, customTags };
}

// ============== Expose Shared Utilities ==============
const ClipNote = {
  STORAGE_KEYS,
  DEFAULT_SETTINGS,
  DEFAULT_CATEGORIES,
  DEFAULT_TAGS,
  DEFAULT_WORKSPACES,
  DEFAULT_WORKSPACE_ID,
  GITHUB_REPO_URL,
  GITHUB_RELEASES_URL,
  NOTE_COLORS,
  EMPTY_LOCK,
  SMART_TAG_RULES,
  getStorage,
  setStorage,
  getNotes,
  saveNotes,
  getSettings,
  saveSettings,
  getCategories,
  saveCategories,
  getWorkspaces,
  saveWorkspaces,
  getCustomTags,
  saveCustomTags,
  getLastQuickSave,
  saveLastQuickSave,
  getUpdateInfo,
  saveUpdateInfo,
  createWorkspace,
  createNote,
  normalizeRecoveryObject,
  normalizeLockObject,
  isNoteLocked,
  sortNotes,
  getNoteWorkspace,
  escapeHtml,
  normalizeText,
  normalizeTag,
  normalizeTags,
  mergeUniqueStrings,
  getWorkspaceMap,
  ensureWorkspaceId,
  truncateText,
  normalizeVersionString,
  compareVersions,
  formatDate,
  formatRelativeDate,
  startOfDay,
  getTimelineBucket,
  getTimelineLabel,
  getTimelineGroups,
  extractTags,
  getTagCatalog,
  getQuickTagList,
  suggestTags,
  mergeCustomTags,
  linkifyUrls,
  parseMarkdown,
  checkForUpdates,
  notifyUpdateIfNeeded,
  copyToClipboard,
  readFromClipboard,
  filterNotes,
  applyTheme,
  showToast,
  exportToJson,
  exportToTxt,
  importFromJson,
  downloadFile,
  setupKeyboardShortcuts,
  shortcutLetter,
  debounce,
  generateId,
  hashSecret,
  validateLockSecret,
  createNoteLock,
  createRecoveryData,
  hasRecoveryQuestion,
  verifyNoteSecret,
  verifyRecoveryAnswer,
  migrateStorageData,
  setSharedLocale,
  createLockSession,
  getNoteDisplayContent,
  applyEncryptionToNote,
  persistUnlockedContent,
  unlockNoteSession,
  unlockNoteSessionByRecovery,
  attachRecoveryToNote,
  getUnlockBlock,
  recordUnlockFailure,
  resetUnlockFailures,
  remainingLockoutSeconds,
  loadUnlockGuard,
  lockError,
  normalizeRecoveryAnswer,
  commitLockUpgrade,
  syncLockSession,
  deriveAutoTitle,
  scrubAutoTitle,
  isPrereleaseVersion,
  sanitizeGithubUrl,
  withLock,
  updateNotes,
  addNoteAtomic,
  patchNoteAtomic,
  removeNotesAtomic,
  mapNotesAtomic,
  patchSettings,
  patchLastQuickSave,
  KDF_ITERATIONS,
  MIN_PASSWORD_LENGTH
};

if (typeof globalThis !== 'undefined') {
  globalThis.ClipNote = ClipNote;
}
