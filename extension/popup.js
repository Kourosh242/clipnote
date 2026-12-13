/**
 * popup.js - Popup کامل‌تر ClipNote با حفظ پایداری
 */

(function () {
  const {
    STORAGE_KEYS,
    DEFAULT_WORKSPACE_ID,
    NOTE_COLORS,
    getNotes,
    getSettings,
    patchSettings,
    getWorkspaces,
    getCategories,
    getCustomTags,
    saveCustomTags,
    getLastQuickSave,
    patchLastQuickSave,
    addNoteAtomic,
    patchNoteAtomic,
    removeNotesAtomic,
    loadUnlockGuard,
    syncLockSession,
    commitLockUpgrade,
    shortcutLetter,
    createNote,
    sortNotes,
    filterNotes,
    formatRelativeDate,
    escapeHtml,
    applyTheme,
    showToast,
    copyToClipboard,
    normalizeTag,
    normalizeTags,
    getTagCatalog,
    getQuickTagList,
    getTimelineGroups,
    suggestTags,
    mergeCustomTags,
    isNoteLocked,
    hasRecoveryQuestion,
    verifyNoteSecret,
    verifyRecoveryAnswer,
    getNoteWorkspace,
    truncateText,
    migrateStorageData,
    parseMarkdown,
    setSharedLocale,
    createLockSession,
    getNoteDisplayContent,
    persistUnlockedContent,
    unlockNoteSession,
    unlockNoteSessionByRecovery,
    remainingLockoutSeconds
  } = window.ClipNote;

  const lockSession = createLockSession();

  const I18N = {
    en: {
      new: 'New', openManager: 'Open Manager', search: 'Search notes... (Ctrl+F)',
      allNotes: 'All Notes', settings: 'Settings', noNotes: 'No notes found', noNotesSub: 'Create your first note to get started',
      quickSave: 'Quick Save', savedTo: 'saved to', overview: 'Overview', timeline: 'Timeline',
      all: 'All', pinned: 'Pinned', favorites: 'Favorites', quickNote: 'Quick Note',
      titlePlaceholder: 'Title / Topic', contentPlaceholder: 'Write your note here...', tagsPlaceholder: 'python, api, md',
      workspace: 'Workspace', category: 'Category', noCategory: 'No Category', tags: 'Tags', addTag: '+ Tag',
      quickTags: 'Quick Tags', suggestions: 'Suggested Tags', acceptAll: 'Accept All', color: 'Color',
      pin: 'Pin', favorite: 'Favorite', saveNote: 'Save Note', saveChanges: 'Save Changes',
      close: 'Close', copy: 'Copy', edit: 'Edit', delete: 'Delete', undo: 'Undo', cancel: 'Cancel', unlock: 'Unlock',
      editor: 'Editor', preview: 'Preview', unlockNote: 'Unlock Note', unlockHelp: 'Enter the password or PIN to unlock this note.',
      recoverPassword: 'Recover Password', recoveryQuestion: 'Recovery question', recoveryAnswer: 'Answer', recoveryUnavailable: 'No recovery question is set for this note.', recoveryFailed: 'Recovery answer is incorrect.', recoverySuccess: 'Recovery successful. You can now open the note.',
      passwordOrPin: 'Password or PIN', deleted: 'Deleted Successfully', saved: 'Saved Successfully', save: 'Save',
      pinnedAdded: 'Pinned', pinnedRemoved: 'Unpinned', favoriteAdded: 'Added to Favorites', favoriteRemoved: 'Removed from Favorites',
      unlockFirst: 'Unlock note first', invalidSecret: 'Invalid password or PIN', unlocked: 'Note unlocked',
      addTitleOrContent: 'Please enter a title or content', untitled: 'Untitled Note', note: 'note', notes: 'notes', chars: 'chars',
      previewHidden: '🔒 Preview hidden until unlocked', savedFromWeb: 'Saved from webpage', general: 'General', deleteConfirm: 'Delete this note?',
      noSuggestions: 'No suggestions yet.', noTagsYet: 'No tags yet.', customTagAdded: 'Custom tag added', enterTagName: 'Enter new tag name',
      accept: 'Accept', ignore: 'Ignore', unsavedConfirm: 'Discard unsaved changes?', unlockRequired: 'Unlock note first',
      passwordsMismatch: 'Password and confirmation do not match.', tooManyAttempts: 'Too many attempts. Try again in {n}s.',
      unlockError: 'Could not unlock this note.', saveFailed: 'Save failed.', lockedChars: 'hidden',
      lockedNote: 'Locked Note', staleSession: 'This note was changed elsewhere. Unlock it again.',
      recoveryLegacy: 'Recovery for this note must be set again. Unlock it with its password.',
      draftRestored: 'Unsaved draft restored', discardDraft: 'Discard this draft?', discard: 'Discard', copyFailedHint: 'Copy failed'
    },
    fa: {
      new: 'جدید', openManager: 'باز کردن مدیریت', search: 'جستجوی یادداشت‌ها... (Ctrl+F)',
      allNotes: 'همه یادداشت‌ها', settings: 'تنظیمات', noNotes: 'یادداشتی پیدا نشد', noNotesSub: 'اولین یادداشت خود را بسازید',
      quickSave: 'ذخیره سریع', savedTo: 'در این فضا ذخیره شد:', overview: 'نمای کلی', timeline: 'نمای زمانی',
      all: 'همه', pinned: 'پین‌شده', favorites: 'علاقه‌مندی‌ها', quickNote: 'یادداشت سریع',
      titlePlaceholder: 'عنوان / موضوع', contentPlaceholder: 'یادداشت خود را اینجا بنویسید...', tagsPlaceholder: 'python, api, md',
      workspace: 'فضای کاری', category: 'دسته‌بندی', noCategory: 'بدون دسته‌بندی', tags: 'برچسب‌ها', addTag: '+ برچسب',
      quickTags: 'برچسب‌های سریع', suggestions: 'برچسب‌های پیشنهادی', acceptAll: 'افزودن همه', color: 'رنگ',
      pin: 'پین', favorite: 'علاقه‌مندی', save: 'ذخیره', saveNote: 'ذخیره یادداشت', saveChanges: 'ذخیره تغییرات',
      close: 'بستن', copy: 'کپی', edit: 'ویرایش', delete: 'حذف', undo: 'بازگشت', cancel: 'لغو', unlock: 'باز کردن',
      editor: 'ویرایشگر', preview: 'پیش‌نمایش', unlockNote: 'باز کردن یادداشت', unlockHelp: 'برای باز کردن این یادداشت رمز یا پین را وارد کنید.',
      recoverPassword: 'بازیابی رمز', recoveryQuestion: 'سوال بازیابی', recoveryAnswer: 'جواب', recoveryUnavailable: 'برای این یادداشت سوال بازیابی ثبت نشده است.', recoveryFailed: 'پاسخ سوال بازیابی نادرست است.', recoverySuccess: 'بازیابی با موفقیت انجام شد. اکنون می‌توانید یادداشت را باز کنید.',
      passwordOrPin: 'رمز یا پین', deleted: 'یادداشت حذف شد', saved: 'یادداشت ذخیره شد',
      pinnedAdded: 'پین شد', pinnedRemoved: 'از پین خارج شد', favoriteAdded: 'به علاقه‌مندی‌ها اضافه شد', favoriteRemoved: 'از علاقه‌مندی‌ها حذف شد',
      unlockFirst: 'ابتدا یادداشت را باز کنید', invalidSecret: 'رمز یا پین نادرست است', unlocked: 'یادداشت باز شد',
      addTitleOrContent: 'لطفاً عنوان یا محتوا وارد کنید', untitled: 'یادداشت بدون عنوان', note: 'یادداشت', notes: 'یادداشت', chars: 'کاراکتر',
      previewHidden: '🔒 پیش‌نمایش تا زمان باز شدن مخفی است', savedFromWeb: 'ذخیره‌شده از وب', general: 'عمومی', deleteConfirm: 'این یادداشت حذف شود؟',
      noSuggestions: 'فعلاً پیشنهادی وجود ندارد.', noTagsYet: 'هنوز برچسبی وجود ندارد.', customTagAdded: 'برچسب سفارشی اضافه شد', enterTagName: 'نام برچسب جدید را وارد کنید',
      accept: 'پذیرفتن', ignore: 'نادیده بگیر', unsavedConfirm: 'تغییرات ذخیره‌نشده نادیده گرفته شود؟', unlockRequired: 'ابتدا یادداشت را باز کنید',
      passwordsMismatch: 'رمز و تکرار آن یکی نیست.', tooManyAttempts: 'تلاش‌های زیاد. {n} ثانیه دیگر دوباره تلاش کنید.',
      unlockError: 'باز کردن این یادداشت ممکن نشد.', saveFailed: 'ذخیره نشد.', lockedChars: 'مخفی',
      lockedNote: 'یادداشت قفل‌شده', staleSession: 'این یادداشت در جای دیگری تغییر کرده است. دوباره آن را باز کنید.',
      recoveryLegacy: 'سؤال بازیابی این یادداشت باید دوباره ثبت شود. آن را با رمز باز کنید.',
      draftRestored: 'پیش‌نویس ذخیره‌نشده بازیابی شد', discardDraft: 'این پیش‌نویس حذف شود؟', discard: 'حذف', copyFailedHint: 'کپی انجام نشد'
    }
  };

  let allNotes = [];
  let workspaces = [];
  let categories = [];
  let customTags = [];
  let settings = {};
  let lastQuickSave = null;
  let currentWorkspaceFilter = 'all';
  let currentFilter = 'all';
  let currentViewMode = 'overview';
  const unlockedNotes = new Set();
  let unlockTargetNoteId = null;
  let unlockSuccessCallback = null;
  let unlockRecoveryMode = false;
  let currentViewingNoteId = null;
  let captureIgnoredSuggestions = [];
  let popupEditorIgnoredSuggestions = [];
  let popupNoteMode = 'view';
  let popupEditorMode = 'editor';
  let popupEditorHistory = [];
  let popupEditorHistoryIndex = -1;
  let popupHistoryTimer = null;
  let applyingPopupHistory = false;
  let popupDirty = false;
  let capturing = false;
  let savingNote = false;
  let draftTimer = null;

  const els = {
    listShell: document.getElementById('popup-list-shell'),
    quickCapture: document.getElementById('quick-capture'),

    search: document.getElementById('popup-search'),
    workspaceFilter: document.getElementById('popup-workspace-filter'),
    btnOverview: document.getElementById('btn-popup-overview'),
    btnTimeline: document.getElementById('btn-popup-timeline'),
    btnFilterAll: document.getElementById('btn-filter-all'),
    btnFilterPinned: document.getElementById('btn-filter-pinned'),
    btnFilterFavorites: document.getElementById('btn-filter-favorites'),
    notesList: document.getElementById('popup-notes-list'),
    empty: document.getElementById('popup-empty'),
    emptyTitle: document.getElementById('empty-title'),
    emptySubtitle: document.getElementById('empty-subtitle'),
    count: document.getElementById('popup-count'),
    settingsBtn: document.getElementById('btn-settings'),
    openManagerBtn: document.getElementById('btn-open-manager'),
    newNoteBtn: document.getElementById('btn-new-note'),
    newNoteLabel: document.getElementById('label-new-note'),

    quickSaveBanner: document.getElementById('quick-save-banner'),
    quickSaveBannerTitle: document.getElementById('quick-save-banner-title'),
    quickSaveBannerText: document.getElementById('quick-save-banner-text'),
    btnDismissQuickSave: document.getElementById('btn-dismiss-quick-save'),
    quickCaptureTitle: document.getElementById('quick-capture-title'),
    captureTitle: document.getElementById('capture-title'),
    captureContent: document.getElementById('capture-content'),
    captureWorkspace: document.getElementById('capture-workspace'),
    captureCategory: document.getElementById('capture-category'),
    captureTags: document.getElementById('capture-tags'),
    btnCaptureAddTag: document.getElementById('btn-capture-add-tag'),
    captureTagList: document.getElementById('popup-capture-tag-list'),
    captureQuickTagsTitle: document.getElementById('capture-quick-tags-title'),
    captureQuickTags: document.getElementById('capture-quick-tags'),
    captureSuggestionsTitle: document.getElementById('capture-suggestions-title'),
    btnCaptureAcceptAll: document.getElementById('btn-capture-accept-all'),
    captureSuggestions: document.getElementById('capture-suggestions'),
    captureColorTitle: document.getElementById('capture-color-title'),
    captureColorOptions: document.getElementById('capture-color-options'),
    capturePin: document.getElementById('capture-pin'),
    captureFavorite: document.getElementById('capture-favorite'),
    capturePinLabel: document.getElementById('capture-pin-label'),
    captureFavoriteLabel: document.getElementById('capture-favorite-label'),
    captureChars: document.getElementById('capture-chars'),
    btnSaveCapture: document.getElementById('btn-save-capture'),
    btnCancelCapture: document.getElementById('btn-cancel-capture'),

    unlockModal: document.getElementById('popup-unlock-modal'),
    unlockTitle: document.getElementById('popup-unlock-title'),
    unlockText: document.getElementById('popup-unlock-text'),
    unlockSecret: document.getElementById('popup-unlock-secret'),
    btnToggleUnlockSecret: document.getElementById('btn-popup-toggle-secret'),
    recoveryPanel: document.getElementById('popup-recovery-panel'),
    recoveryQuestion: document.getElementById('popup-recovery-question'),
    recoveryAnswer: document.getElementById('popup-recovery-answer'),
    btnCancelUnlock: document.getElementById('btn-popup-cancel-unlock'),
    btnRecoverUnlock: document.getElementById('btn-popup-recover'),
    btnConfirmUnlock: document.getElementById('btn-popup-confirm-unlock'),

    noteModal: document.getElementById('popup-note-modal'),
    noteTitle: document.getElementById('popup-note-title'),
    noteMeta: document.getElementById('popup-note-meta'),
    noteSource: document.getElementById('popup-note-source'),
    noteViewPanel: document.getElementById('popup-note-view-panel'),
    noteViewBadges: document.getElementById('popup-note-view-badges'),
    noteViewContent: document.getElementById('popup-note-view-content'),
    noteEditPanel: document.getElementById('popup-note-edit-panel'),
    noteEditTitle: document.getElementById('popup-note-edit-title'),
    noteWorkspace: document.getElementById('popup-note-workspace'),
    noteCategory: document.getElementById('popup-note-category'),
    noteTags: document.getElementById('popup-note-tags'),
    btnNoteAddTag: document.getElementById('btn-popup-note-add-tag'),
    noteTagList: document.getElementById('popup-editor-tag-list'),
    editorQuickTagsTitle: document.getElementById('editor-quick-tags-title'),
    noteQuickTags: document.getElementById('popup-note-quick-tags'),
    editorSuggestionsTitle: document.getElementById('editor-suggestions-title'),
    btnNoteAcceptAll: document.getElementById('btn-popup-note-accept-all'),
    noteSuggestions: document.getElementById('popup-note-suggestions'),
    editorColorTitle: document.getElementById('editor-color-title'),
    noteColorOptions: document.getElementById('popup-note-color-options'),
    notePin: document.getElementById('popup-note-pin'),
    noteFavorite: document.getElementById('popup-note-favorite'),
    notePinLabel: document.getElementById('popup-note-pin-label'),
    noteFavoriteLabel: document.getElementById('popup-note-favorite-label'),
    btnModeEdit: document.getElementById('btn-popup-mode-edit'),
    btnModePreview: document.getElementById('btn-popup-mode-preview'),
    noteEditContent: document.getElementById('popup-note-edit-content'),
    notePreview: document.getElementById('popup-note-preview'),
    btnCloseNote: document.getElementById('btn-popup-close-note'),
    btnCloseNoteX: document.getElementById('btn-popup-close-note-x'),
    btnStartEdit: document.getElementById('btn-popup-start-edit'),
    btnNoteUndo: document.getElementById('btn-popup-note-undo'),
    btnCopyNote: document.getElementById('btn-popup-copy-note'),
    btnDeleteNote: document.getElementById('btn-popup-delete-note'),
    btnSaveNote: document.getElementById('btn-popup-save-note'),
    confirmModal: document.getElementById('popup-confirm-modal'),
    confirmTitle: document.getElementById('popup-confirm-title'),
    confirmText: document.getElementById('popup-confirm-text'),
    btnConfirmCancel: document.getElementById('btn-popup-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-popup-confirm-ok'),
    tagModal: document.getElementById('popup-tag-modal'),
    tagModalTitle: document.getElementById('popup-tag-modal-title'),
    tagInput: document.getElementById('popup-tag-input'),
    btnTagCancel: document.getElementById('btn-popup-tag-cancel'),
    btnTagSave: document.getElementById('btn-popup-tag-save')
  };

  function locale() {
    return settings.language === 'fa' ? 'fa' : 'en';
  }

  function t(key) {
    return I18N[locale()][key] || I18N.en[key] || key;
  }

  function isFa() {
    return locale() === 'fa';
  }

  function formatLocalRelativeDate(timestamp) {
    if (!isFa()) return formatRelativeDate(timestamp);
    const diff = Date.now() - timestamp;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    if (seconds < 60) return 'همین الآن';
    if (minutes < 60) return `${minutes} دقیقه پیش`;
    if (hours < 24) return `${hours} ساعت پیش`;
    if (days < 7) return `${days} روز پیش`;
    return new Date(timestamp).toLocaleString('fa-IR');
  }

  function workspaceLabel(workspace) {
    if (!workspace) return t('general');
    if (workspace.id === DEFAULT_WORKSPACE_ID && workspace.name === 'General' && isFa()) {
      return t('general');
    }
    return workspace.name;
  }

  function getLocalizedTimelineLabel(key) {
    const labels = {
      today: isFa() ? 'امروز' : 'Today',
      yesterday: isFa() ? 'دیروز' : 'Yesterday',
      this_week: isFa() ? 'این هفته' : 'This Week',
      this_month: isFa() ? 'این ماه' : 'This Month',
      older: isFa() ? 'قدیمی‌تر' : 'Older'
    };
    return labels[key] || (isFa() ? 'قدیمی‌تر' : 'Older');
  }

  function applyLocale() {
    document.documentElement.lang = locale();
    document.documentElement.dir = isFa() ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-lang', locale());
    setSharedLocale(locale());

    els.newNoteLabel.textContent = t('new');
    els.openManagerBtn.title = t('openManager');
    els.search.placeholder = t('search');
    els.btnOverview.textContent = t('overview');
    els.btnTimeline.textContent = t('timeline');
    els.btnFilterAll.textContent = t('all');
    els.btnFilterPinned.textContent = t('pinned');
    els.btnFilterFavorites.textContent = t('favorites');
    els.settingsBtn.textContent = t('settings');
    els.emptyTitle.textContent = t('noNotes');
    els.emptySubtitle.textContent = t('noNotesSub');
    els.quickSaveBannerTitle.textContent = t('quickSave');

    els.quickCaptureTitle.textContent = t('quickNote');
    els.captureTitle.placeholder = t('titlePlaceholder');
    els.captureContent.placeholder = t('contentPlaceholder');
    els.captureTags.placeholder = t('tagsPlaceholder');
    els.btnCaptureAddTag.textContent = t('addTag');
    els.captureQuickTagsTitle.textContent = t('quickTags');
    els.captureSuggestionsTitle.textContent = t('suggestions');
    els.btnCaptureAcceptAll.textContent = t('acceptAll');
    els.captureColorTitle.textContent = t('color');
    els.capturePinLabel.textContent = t('pin');
    els.captureFavoriteLabel.textContent = t('favorite');
    els.btnSaveCapture.textContent = t('saveNote');

    els.unlockTitle.textContent = t('unlockNote');
    els.unlockText.textContent = t('unlockHelp');
    els.unlockSecret.placeholder = t('passwordOrPin');
    els.recoveryAnswer.placeholder = t('recoveryAnswer');
    els.btnCancelUnlock.textContent = t('cancel');
    els.btnRecoverUnlock.textContent = t('recoverPassword');
    els.btnConfirmUnlock.textContent = t('unlock');

    els.noteTitle.textContent = t('edit');
    els.noteEditTitle.placeholder = t('titlePlaceholder');
    if (els.btnStartEdit) els.btnStartEdit.textContent = t('edit');
    els.noteTags.placeholder = t('tagsPlaceholder');
    els.btnNoteAddTag.textContent = t('addTag');
    els.editorQuickTagsTitle.textContent = t('quickTags');
    els.editorSuggestionsTitle.textContent = t('suggestions');
    els.btnNoteAcceptAll.textContent = t('acceptAll');
    els.editorColorTitle.textContent = t('color');
    els.notePinLabel.textContent = t('pin');
    els.noteFavoriteLabel.textContent = t('favorite');
    els.btnModeEdit.textContent = t('editor');
    els.btnModePreview.textContent = t('preview');
    els.noteEditContent.placeholder = t('contentPlaceholder');
    els.btnCloseNote.textContent = t('close');
    els.btnNoteUndo.textContent = t('undo');
    els.btnCopyNote.textContent = t('copy');
    els.btnDeleteNote.textContent = t('delete');
    els.btnSaveNote.textContent = t('saveChanges');
    if (els.confirmTitle) els.confirmTitle.textContent = t('deleteConfirm');
    if (els.btnConfirmCancel) els.btnConfirmCancel.textContent = t('cancel');
    if (els.btnConfirmOk) els.btnConfirmOk.textContent = t('delete');
    if (els.tagModalTitle) els.tagModalTitle.textContent = t('addTag');
    if (els.tagInput) els.tagInput.placeholder = t('enterTagName');
    if (els.btnTagCancel) els.btnTagCancel.textContent = t('cancel');
    if (els.btnTagSave) els.btnTagSave.textContent = t('save');
  }

  async function init() {
    await migrateStorageData();
    await loadUnlockGuard();
    await refreshState();
    currentWorkspaceFilter = workspaces.some(workspace => workspace.id === settings.currentWorkspaceId)
      ? settings.currentWorkspaceId
      : 'all';
    currentViewMode = settings.popupViewMode === 'timeline' ? 'timeline' : 'overview';

    await applyTheme(settings);
    applyLocale();
    renderWorkspaceOptions();
    renderCategoryOptions();
    renderTagDataLists();
    renderCaptureColorOptions(settings.defaultColor || 'blue');
    updateCaptureChars();
    renderCaptureQuickTags();
    renderCaptureSuggestions();
    renderQuickSaveBanner();
    renderViewButtons();
    renderFilterButtons();
    renderNotes();
    setupEventListeners();
    chrome.storage.onChanged.addListener(handleStorageChanges);
    await restoreDraft();
  }

  async function refreshState() {
    [allNotes, workspaces, categories, customTags, settings, lastQuickSave] = await Promise.all([
      getNotes(),
      getWorkspaces(),
      getCategories(),
      getCustomTags(),
      getSettings(),
      getLastQuickSave()
    ]);
  }

  function setupEventListeners() {
    els.search.addEventListener('input', renderNotes);
    els.workspaceFilter.addEventListener('change', async (e) => {
      currentWorkspaceFilter = e.target.value;
      if (currentWorkspaceFilter !== 'all') {
        settings.currentWorkspaceId = currentWorkspaceFilter;
        await patchSettings({ currentWorkspaceId: currentWorkspaceFilter });
      }
      renderNotes();
    });

    els.btnOverview.addEventListener('click', () => setPopupViewMode('overview'));
    els.btnTimeline.addEventListener('click', () => setPopupViewMode('timeline'));
    els.btnFilterAll.addEventListener('click', () => setPopupFilter('all'));
    els.btnFilterPinned.addEventListener('click', () => setPopupFilter('pinned'));
    els.btnFilterFavorites.addEventListener('click', () => setPopupFilter('favorites'));

    els.newNoteBtn.addEventListener('click', toggleQuickCapture);
    els.btnCancelCapture.addEventListener('click', requestCloseQuickCapture);
    els.btnSaveCapture.addEventListener('click', saveQuickCapture);
    els.captureTitle.addEventListener('input', () => {
      renderCaptureSuggestions();
      scheduleDraftSave();
    });
    els.captureContent.addEventListener('input', () => {
      updateCaptureChars();
      renderCaptureSuggestions();
      scheduleDraftSave();
    });
    els.captureTags.addEventListener('input', () => {
      renderCaptureQuickTags();
      renderCaptureSuggestions();
      scheduleDraftSave();
    });
    els.captureCategory.addEventListener('change', scheduleDraftSave);
    els.capturePin.addEventListener('change', scheduleDraftSave);
    els.captureFavorite.addEventListener('change', scheduleDraftSave);
    els.captureWorkspace.addEventListener('change', async () => {
      settings.currentWorkspaceId = els.captureWorkspace.value;
      await patchSettings({ currentWorkspaceId: settings.currentWorkspaceId });
      scheduleDraftSave();
    });
    els.btnCaptureAddTag.addEventListener('click', () => addCustomTagFromPrompt('capture'));
    els.btnCaptureAcceptAll.addEventListener('click', applyAllCaptureSuggestions);

    els.openManagerBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
      window.close();
    });
    els.settingsBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html?view=settings') });
      window.close();
    });
    els.btnDismissQuickSave.addEventListener('click', async () => {
      els.quickSaveBanner.classList.add('cn-hidden');
      if (lastQuickSave) lastQuickSave = { ...lastQuickSave, dismissed: true };
      await patchLastQuickSave({ dismissed: true });
    });

    els.btnToggleUnlockSecret.addEventListener('click', () => {
      els.unlockSecret.type = els.unlockSecret.type === 'password' ? 'text' : 'password';
    });
    els.btnCancelUnlock.addEventListener('click', closeUnlockModal);
    els.btnRecoverUnlock.addEventListener('click', handleRecoveryUnlock);
    els.btnConfirmUnlock.addEventListener('click', confirmUnlock);
    els.unlockSecret.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirmUnlock();
    });
    els.recoveryAnswer.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleRecoveryUnlock();
    });

    els.noteEditTitle.addEventListener('input', onPopupEditorInput);
    els.noteEditContent.addEventListener('input', () => {
      onPopupEditorInput();
      updatePopupNotePreview();
      renderNoteSuggestions();
    });
    els.noteWorkspace.addEventListener('change', onPopupEditorInput);
    els.noteCategory.addEventListener('change', onPopupEditorInput);
    els.noteTags.addEventListener('input', () => {
      onPopupEditorInput();
      renderNoteQuickTags();
      renderNoteSuggestions();
    });
    els.notePin.addEventListener('change', onPopupEditorInput);
    els.noteFavorite.addEventListener('change', onPopupEditorInput);

    els.btnCloseNote.addEventListener('click', requestCloseNoteModal);
    els.btnCloseNoteX.addEventListener('click', requestCloseNoteModal);
    els.btnStartEdit.addEventListener('click', () => setPopupNoteMode('edit'));
    els.btnNoteUndo.addEventListener('click', undoPopupNoteChange);
    els.btnCopyNote.addEventListener('click', () => {
      copyToClipboard(els.noteEditContent.value || els.noteEditTitle.value || '', els.btnCopyNote);
    });
    els.btnDeleteNote.addEventListener('click', deleteCurrentPopupNote);
    els.btnSaveNote.addEventListener('click', savePopupNoteChanges);
    els.btnModeEdit.addEventListener('click', () => setPopupEditorMode('editor'));
    els.btnModePreview.addEventListener('click', () => setPopupEditorMode('preview'));
    els.btnNoteAddTag.addEventListener('click', () => addCustomTagFromPrompt('editor'));
    els.btnNoteAcceptAll.addEventListener('click', applyAllEditorSuggestions);

    if (els.btnConfirmCancel) els.btnConfirmCancel.addEventListener('click', closePopupConfirm);
    if (els.btnConfirmOk) els.btnConfirmOk.addEventListener('click', confirmPopupConfirm);
    if (els.btnTagCancel) els.btnTagCancel.addEventListener('click', closeTagModal);
    if (els.btnTagSave) els.btnTagSave.addEventListener('click', saveTagModal);
    if (els.tagInput) {
      els.tagInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveTagModal();
      });
    }

    const bindCopyCode = (root) => {
      if (!root) return;
      root.addEventListener('click', (e) => {
        const button = e.target.closest('.cn-copy-code-btn');
        if (button && button.dataset.code) copyToClipboard(button.dataset.code, button);
      });
    };
    bindCopyCode(els.notePreview);
    bindCopyCode(els.noteViewContent);

    document.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey;
      const letter = shortcutLetter(e);
      const noteOpen = !els.noteModal.classList.contains('cn-hidden');
      const captureOpen = !els.quickCapture.classList.contains('cn-hidden');
      const editing = noteOpen && popupNoteMode === 'edit';

      if (mod && !e.altKey && letter === 'f' && isListVisible()) {
        e.preventDefault();
        els.search.focus();
      } else if ((mod || e.altKey) && !e.shiftKey && letter === 'n') {
        // Ctrl/Cmd+N is reserved by the browser; Alt+N is the dependable shortcut.
        e.preventDefault();
        if (captureOpen) els.captureTitle.focus();
        else if (!noteOpen) showQuickCapture();
      } else if (mod && !e.altKey && !e.shiftKey && letter === 's') {
        if (noteOpen) {
          e.preventDefault();
          savePopupNoteChanges();
        } else if (captureOpen) {
          e.preventDefault();
          saveQuickCapture();
        }
      } else if (mod && !e.altKey && letter === 'z' && editing) {
        e.preventDefault();
        if (e.shiftKey) redoPopupNoteChange();
        else undoPopupNoteChange();
      } else if (mod && !e.altKey && !e.shiftKey && letter === 'y' && editing) {
        e.preventDefault();
        redoPopupNoteChange();
      } else if (e.key === 'Escape') {
        // Close exactly ONE layer per key press. preventDefault also stops Chrome from closing the whole popup
        // (which would throw away what the user is typing) while a layer is still open.
        let handled = true;
        if (els.tagModal && !els.tagModal.classList.contains('cn-hidden')) closeTagModal();
        else if (els.confirmModal && !els.confirmModal.classList.contains('cn-hidden')) closePopupConfirm();
        else if (!els.unlockModal.classList.contains('cn-hidden')) closeUnlockModal();
        else if (noteOpen) requestCloseNoteModal();
        else if (captureOpen) requestCloseQuickCapture();
        else handled = false;
        if (handled) e.preventDefault();
      }
    });

    // The popup closes as soon as it loses focus: flush the draft so nothing typed is lost.
    window.addEventListener('pagehide', flushDraftNow);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushDraftNow();
    });
  }

  function isListVisible() {
    return els.quickCapture.classList.contains('cn-hidden') && els.noteModal.classList.contains('cn-hidden');
  }

  async function handleStorageChanges(changes, areaName) {
    if (areaName !== 'local') return;
    if (changes[STORAGE_KEYS.UNLOCK_GUARD]) loadUnlockGuard().catch(() => {});
    const relevantKeys = [STORAGE_KEYS.NOTES, STORAGE_KEYS.SETTINGS, STORAGE_KEYS.WORKSPACES, STORAGE_KEYS.CATEGORIES, STORAGE_KEYS.CUSTOM_TAGS, STORAGE_KEYS.LAST_QUICK_SAVE];
    if (!Object.keys(changes).some(key => relevantKeys.includes(key))) return;

    await refreshState();

    // Unlocked notes whose key no longer matches what is stored (changed elsewhere) are locked again.
    const { dropped } = await syncLockSession(lockSession, allNotes);
    dropped.forEach(id => unlockedNotes.delete(id));

    await applyTheme(settings);
    applyLocale();
    renderWorkspaceOptions();
    renderCategoryOptions();
    renderTagDataLists();
    renderCaptureColorOptions(getSelectedCaptureColor());
    renderViewButtons();
    renderFilterButtons();
    renderQuickSaveBanner();
    renderCaptureQuickTags();
    renderCaptureSuggestions();
    renderNotes();
    if (currentViewingNoteId && !els.noteModal.classList.contains('cn-hidden')) {
      if (popupDirty) return;
      const viewing = allNotes.find(entry => entry.id === currentViewingNoteId);
      if (!viewing) return closeNoteModal();
      if (isNoteLocked(viewing) && !lockSession.has(viewing.id)) return closeNoteModal();
      openNoteModal(currentViewingNoteId, popupNoteMode);
    }
  }

  function renderWorkspaceOptions() {
    // Re-rendering the options (storage changed) must never reset what the user already picked.
    const previousCapture = els.captureWorkspace.value;
    const previousNote = els.noteWorkspace.value;
    els.workspaceFilter.innerHTML = `<option value="all">${t('allNotes')}</option>`;
    els.captureWorkspace.innerHTML = '';
    els.noteWorkspace.innerHTML = '';

    workspaces.forEach(workspace => {
      const label = workspaceLabel(workspace);
      [els.workspaceFilter, els.captureWorkspace, els.noteWorkspace].forEach(select => {
        const option = document.createElement('option');
        option.value = workspace.id;
        option.textContent = label;
        select.appendChild(option);
      });
    });

    els.workspaceFilter.value = workspaces.some(workspace => workspace.id === currentWorkspaceFilter) ? currentWorkspaceFilter : 'all';
    const currentWorkspace = settings.currentWorkspaceId || workspaces[0]?.id || DEFAULT_WORKSPACE_ID;
    const exists = (id) => workspaces.some(workspace => workspace.id === id);
    els.captureWorkspace.value = exists(previousCapture)
      ? previousCapture
      : (exists(currentWorkspace) ? currentWorkspace : (workspaces[0]?.id || DEFAULT_WORKSPACE_ID));
    if (exists(previousNote)) {
      els.noteWorkspace.value = previousNote;
    } else if (currentViewingNoteId) {
      const note = allNotes.find(entry => entry.id === currentViewingNoteId);
      els.noteWorkspace.value = note?.workspaceId || currentWorkspace;
    }
  }

  function renderCategoryOptions() {
    const fillSelect = (select, selected = '') => {
      select.innerHTML = `<option value="">${t('noCategory')}</option>`;
      categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        select.appendChild(option);
      });
      select.value = selected;
    };
    fillSelect(els.captureCategory, els.captureCategory.value || '');
    fillSelect(els.noteCategory, els.noteCategory.value || '');
  }

  function renderTagDataLists() {
    const tags = getTagCatalog(allNotes, customTags);
    [els.captureTagList, els.noteTagList].forEach(list => {
      list.innerHTML = '';
      tags.forEach(tag => {
        const option = document.createElement('option');
        option.value = tag;
        list.appendChild(option);
      });
    });
  }

  function parseTagsInput(value) {
    return normalizeTags(value);
  }

  function formatTags(tags) {
    return normalizeTags(tags).join(', ');
  }

  function toggleTagInInput(tag, input) {
    const current = parseTagsInput(input.value);
    input.value = formatTags(current.includes(tag) ? current.filter(item => item !== tag) : [...current, tag]);
  }

  function addTagToInput(tag, input) {
    input.value = formatTags([...parseTagsInput(input.value), tag]);
  }

  function renderColorOptions(container, selectedColor, onSelect) {
    container.innerHTML = '';
    Object.entries(NOTE_COLORS).forEach(([key, value]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `cn-color-option ${selectedColor === key ? 'selected' : ''}`;
      button.style.background = value.border;
      button.title = value.name;
      button.dataset.color = key;
      button.addEventListener('click', () => onSelect(key));
      container.appendChild(button);
    });
  }

  function getSelectedCaptureColor() {
    return els.captureColorOptions.querySelector('.cn-color-option.selected')?.dataset.color || settings.defaultColor || 'blue';
  }

  function getSelectedEditorColor() {
    return els.noteColorOptions.querySelector('.cn-color-option.selected')?.dataset.color || settings.defaultColor || 'blue';
  }

  function renderCaptureColorOptions(selected) {
    renderColorOptions(els.captureColorOptions, selected, (color) => renderCaptureColorOptions(color));
  }

  function renderEditorColorOptions(selected) {
    renderColorOptions(els.noteColorOptions, selected, (color) => {
      renderEditorColorOptions(color);
      onPopupEditorInput();
    });
  }

  function renderQuickTagChips(container, selectedTags, onToggle) {
    const quickTags = getQuickTagList(allNotes, customTags).slice(0, 18);
    container.innerHTML = '';
    if (!quickTags.length) {
      container.innerHTML = `<span class="cn-text-sm cn-text-muted">${t('noTagsYet')}</span>`;
      return;
    }
    quickTags.forEach(tag => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `cn-chip-btn ${selectedTags.includes(tag) ? 'active' : ''}`;
      button.textContent = tag;
      button.addEventListener('click', () => onToggle(tag));
      container.appendChild(button);
    });
  }

  function buildSuggestionItems(container, suggestions, onAccept, onIgnore) {
    container.innerHTML = '';
    if (!suggestions.length) {
      container.innerHTML = `<span class="cn-text-sm cn-text-muted">${t('noSuggestions')}</span>`;
      return;
    }
    suggestions.forEach(tag => {
      const item = document.createElement('div');
      item.className = 'cn-suggestion-item';
      item.innerHTML = `
        <span class="cn-tag">${escapeHtml(tag)}</span>
        <div class="cn-inline-actions">
          <button class="cn-btn cn-btn-ghost cn-btn-sm" type="button" data-accept="1">${t('accept')}</button>
          <button class="cn-btn cn-btn-ghost cn-btn-sm" type="button" data-ignore="1">${t('ignore')}</button>
        </div>
      `;
      item.querySelector('[data-accept]').addEventListener('click', () => onAccept(tag));
      item.querySelector('[data-ignore]').addEventListener('click', () => onIgnore(tag));
      container.appendChild(item);
    });
  }

  function renderCaptureQuickTags() {
    renderQuickTagChips(els.captureQuickTags, parseTagsInput(els.captureTags.value), (tag) => {
      toggleTagInInput(tag, els.captureTags);
      renderCaptureQuickTags();
      renderCaptureSuggestions();
    });
  }

  function getCaptureSuggestions() {
    return suggestTags(`${els.captureTitle.value}\n${els.captureContent.value}`, parseTagsInput(els.captureTags.value), captureIgnoredSuggestions);
  }

  function renderCaptureSuggestions() {
    buildSuggestionItems(
      els.captureSuggestions,
      getCaptureSuggestions(),
      (tag) => {
        addTagToInput(tag, els.captureTags);
        renderCaptureQuickTags();
        renderCaptureSuggestions();
      },
      (tag) => {
        captureIgnoredSuggestions = normalizeTags([...captureIgnoredSuggestions, tag]);
        renderCaptureSuggestions();
      }
    );
  }

  function applyAllCaptureSuggestions() {
    const suggestions = getCaptureSuggestions();
    els.captureTags.value = formatTags([...parseTagsInput(els.captureTags.value), ...suggestions]);
    renderCaptureQuickTags();
    renderCaptureSuggestions();
  }

  function showQuickCapture() {
    els.listShell.classList.add('cn-hidden');
    els.quickCapture.classList.remove('cn-hidden');
    els.newNoteBtn.classList.add('active');
    els.captureWorkspace.value = settings.currentWorkspaceId || workspaces[0]?.id || DEFAULT_WORKSPACE_ID;
    els.captureCategory.value = '';
    els.capturePin.checked = false;
    els.captureFavorite.checked = false;
    renderCaptureColorOptions(settings.defaultColor || 'blue');
    captureIgnoredSuggestions = [];
    renderCaptureQuickTags();
    renderCaptureSuggestions();
    els.captureTitle.focus();
  }

  function captureHasContent() {
    return Boolean(els.captureTitle.value.trim() || els.captureContent.value.trim() || els.captureTags.value.trim());
  }

  function hideQuickCapture() {
    els.listShell.classList.remove('cn-hidden');
    els.quickCapture.classList.add('cn-hidden');
    els.newNoteBtn.classList.remove('active');
    els.captureTitle.value = '';
    els.captureContent.value = '';
    els.captureTags.value = '';
    els.captureCategory.value = '';
    els.capturePin.checked = false;
    els.captureFavorite.checked = false;
    captureIgnoredSuggestions = [];
    updateCaptureChars();
    clearDraft();
  }

  // Cancel / Esc / the "New" button never silently throw away a note that is being written.
  function requestCloseQuickCapture() {
    if (!captureHasContent()) return hideQuickCapture();
    openPopupConfirm({
      title: t('discardDraft'),
      okLabel: t('discard'),
      danger: true,
      onConfirm: () => hideQuickCapture()
    });
  }

  function toggleQuickCapture() {
    if (els.quickCapture.classList.contains('cn-hidden')) showQuickCapture();
    else requestCloseQuickCapture();
  }

  // ---- draft persistence (the popup is destroyed whenever it loses focus) ----
  function readCaptureFields() {
    return {
      title: els.captureTitle.value,
      content: els.captureContent.value,
      tags: els.captureTags.value,
      workspaceId: els.captureWorkspace.value,
      category: els.captureCategory.value,
      color: getSelectedCaptureColor(),
      pin: els.capturePin.checked,
      favorite: els.captureFavorite.checked
    };
  }

  function buildDraft() {
    if (!els.quickCapture.classList.contains('cn-hidden') && captureHasContent()) {
      return { kind: 'capture', fields: readCaptureFields(), savedAt: Date.now() };
    }
    if (!els.noteModal.classList.contains('cn-hidden') && popupNoteMode === 'edit' && popupDirty && currentViewingNoteId) {
      const note = allNotes.find(entry => entry.id === currentViewingNoteId);
      // Locked notes are never written to the draft (it is stored unencrypted).
      if (note && !isNoteLocked(note)) {
        return { kind: 'edit', noteId: note.id, baseUpdatedAt: note.updatedAt, fields: getPopupEditorState(true), savedAt: Date.now() };
      }
    }
    return null;
  }

  function scheduleDraftSave() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(flushDraftNow, 250);
  }

  function flushDraftNow() {
    clearTimeout(draftTimer);
    try {
      const draft = buildDraft();
      if (draft) chrome.storage.local.set({ [STORAGE_KEYS.POPUP_DRAFT]: draft });
    } catch (error) {
      // The popup may already be closing.
    }
  }

  function clearDraft() {
    clearTimeout(draftTimer);
    try {
      chrome.storage.local.remove(STORAGE_KEYS.POPUP_DRAFT);
    } catch (error) {
      // Ignore.
    }
  }

  async function restoreDraft() {
    let draft = null;
    try {
      const result = await chrome.storage.local.get(STORAGE_KEYS.POPUP_DRAFT);
      draft = result[STORAGE_KEYS.POPUP_DRAFT] || null;
    } catch (error) {
      return;
    }
    if (!draft || !draft.fields || Date.now() - (draft.savedAt || 0) > 7 * 24 * 60 * 60 * 1000) {
      if (draft) clearDraft();
      return;
    }

    if (draft.kind === 'capture') {
      showQuickCapture();
      const f = draft.fields;
      els.captureTitle.value = f.title || '';
      els.captureContent.value = f.content || '';
      els.captureTags.value = f.tags || '';
      if (workspaces.some(w => w.id === f.workspaceId)) els.captureWorkspace.value = f.workspaceId;
      if (categories.includes(f.category)) els.captureCategory.value = f.category;
      els.capturePin.checked = !!f.pin;
      els.captureFavorite.checked = !!f.favorite;
      renderCaptureColorOptions(NOTE_COLORS[f.color] ? f.color : (settings.defaultColor || 'blue'));
      updateCaptureChars();
      renderCaptureQuickTags();
      renderCaptureSuggestions();
      showToast(t('draftRestored'), 'info');
    } else if (draft.kind === 'edit') {
      const note = allNotes.find(entry => entry.id === draft.noteId);
      if (!note || isNoteLocked(note)) return clearDraft();
      openNoteModal(note.id, 'edit');
      const f = draft.fields;
      els.noteEditTitle.value = f.title || '';
      els.noteEditContent.value = f.content || '';
      if (workspaces.some(w => w.id === f.workspaceId)) els.noteWorkspace.value = f.workspaceId;
      if (categories.includes(f.category)) els.noteCategory.value = f.category;
      els.noteTags.value = formatTags(f.tags || []);
      els.notePin.checked = !!f.isPinned;
      els.noteFavorite.checked = !!f.isFavorite;
      renderEditorColorOptions(NOTE_COLORS[f.color] ? f.color : (note.color || 'blue'));
      updatePopupNotePreview();
      renderNoteQuickTags();
      renderNoteSuggestions();
      popupDirty = true;
      showToast(t('draftRestored'), 'info');
    } else {
      clearDraft();
    }
  }

  function updateCaptureChars() {
    els.captureChars.textContent = `${els.captureContent.value.length} ${t('chars')}`;
  }

  async function addCustomTagFromPrompt(scope = 'capture') {
    openTagModal(scope);
  }

  async function saveQuickCapture() {
    if (capturing) return;
    const title = els.captureTitle.value.trim();
    const content = els.captureContent.value;
    const tags = parseTagsInput(els.captureTags.value);
    if (!title && !content.trim()) {
      showToast(t('addTitleOrContent'), 'warning');
      return;
    }

    capturing = true;
    els.btnSaveCapture.disabled = true;
    try {
      const workspaceId = els.captureWorkspace.value || settings.currentWorkspaceId || workspaces[0]?.id || DEFAULT_WORKSPACE_ID;
      const note = createNote({
        title: title || truncateText(content.split('\n').find(line => line.trim()) || '', 60) || t('untitled'),
        content,
        tags,
        color: getSelectedCaptureColor(),
        workspaceId,
        category: els.captureCategory.value || '',
        isPinned: els.capturePin.checked,
        isFavorite: els.captureFavorite.checked,
        ignoredSuggestedTags: captureIgnoredSuggestions
      }, workspaces);

      const outcome = await addNoteAtomic(note);
      if (!outcome.ok) return;
      await Promise.all([
        patchSettings({ currentWorkspaceId: workspaceId }),
        mergeCustomTags(tags)
      ]);

      currentWorkspaceFilter = workspaceId;
      hideQuickCapture();
      await refreshState();
      renderWorkspaceOptions();
      renderCategoryOptions();
      renderTagDataLists();
      renderNotes();
      showToast(t('saved'), 'success');
    } finally {
      capturing = false;
      els.btnSaveCapture.disabled = false;
    }
  }

  async function setPopupViewMode(mode) {
    currentViewMode = mode;
    settings.popupViewMode = mode;
    await patchSettings({ popupViewMode: mode });
    renderViewButtons();
    renderNotes();
  }

  function renderViewButtons() {
    els.btnOverview.classList.toggle('active', currentViewMode === 'overview');
    els.btnTimeline.classList.toggle('active', currentViewMode === 'timeline');
  }

  function setPopupFilter(filterName) {
    currentFilter = filterName;
    renderFilterButtons();
    renderNotes();
  }

  function renderFilterButtons() {
    els.btnFilterAll.classList.toggle('active', currentFilter === 'all');
    els.btnFilterPinned.classList.toggle('active', currentFilter === 'pinned');
    els.btnFilterFavorites.classList.toggle('active', currentFilter === 'favorites');
  }

  function getFilteredNotes() {
    let notes = [...allNotes];
    if (currentFilter === 'pinned') notes = notes.filter(note => note.isPinned);
    if (currentFilter === 'favorites') notes = notes.filter(note => note.isFavorite);
    if (currentWorkspaceFilter !== 'all') notes = notes.filter(note => note.workspaceId === currentWorkspaceFilter);
    const query = els.search.value.trim();
    if (query) notes = filterNotes(notes, query, (note) => getNoteDisplayContent(note, lockSession));
    return sortNotes(notes);
  }

  function renderNotes() {
    const notes = getFilteredNotes();
    els.notesList.innerHTML = '';
    if (!notes.length) {
      els.empty.classList.remove('cn-hidden');
      els.count.textContent = `0 ${t('notes')}`;
      return;
    }
    els.empty.classList.add('cn-hidden');
    els.count.textContent = `${notes.length} ${notes.length === 1 ? t('note') : t('notes')}`;

    if (currentViewMode === 'timeline') {
      getTimelineGroups(notes, (items) => items).forEach(group => {
        const section = document.createElement('section');
        section.className = 'cn-popup-overview-group';
        section.innerHTML = `
          <div class="cn-timeline-heading cn-timeline-heading-compact">
            <div>
              <h3>${escapeHtml(getLocalizedTimelineLabel(group.key))}</h3>
              <p>${group.notes.length} ${group.notes.length === 1 ? t('note') : t('notes')}</p>
            </div>
          </div>
        `;
        const list = document.createElement('div');
        list.className = 'cn-popup-overview-list';
        group.notes.forEach(note => list.appendChild(buildNoteItem(note)));
        section.appendChild(list);
        els.notesList.appendChild(section);
      });
      return;
    }

    notes.forEach(note => els.notesList.appendChild(buildNoteItem(note)));
  }

  function buildNoteItem(note) {
    const item = document.createElement('div');
    const noteLocked = isNoteLocked(note) && !unlockedNotes.has(note.id);
    const workspace = getNoteWorkspace(note, workspaces);
    const colorStyle = NOTE_COLORS[note.color] || NOTE_COLORS.blue;
    const displayContent = getNoteDisplayContent(note, lockSession);
    const preview = noteLocked
      ? t('previewHidden')
      : escapeHtml((displayContent || '').replace(/\s*\n\s*/g, ' ').slice(0, 100)) || t('untitled');

    const badges = [];
    if (workspace) badges.push(`<span class="cn-label cn-workspace-badge">${escapeHtml(workspaceLabel(workspace))}</span>`);
    if (note.category) badges.push(`<span class="cn-label" style="background:${colorStyle.bg};color:${colorStyle.text};border:1px solid ${colorStyle.border}">${escapeHtml(note.category)}</span>`);
    if (note.tags?.length) badges.push(...note.tags.slice(0, 3).map(tag => `<span class="cn-tag">${escapeHtml(tag)}</span>`));

    item.className = `cn-note-item cn-animate-fade ${noteLocked ? 'locked' : ''}`;
    item.style.borderTop = `4px solid ${colorStyle.border}`;
    item.innerHTML = `
      <div class="cn-note-header">
        <div class="cn-note-title-wrap">
          <h3 class="cn-note-title" dir="auto">${escapeHtml(note.title || (isNoteLocked(note) ? t('lockedNote') : t('untitled')))}</h3>
          ${isNoteLocked(note) ? '<span class="cn-note-lock-icon">🔒</span>' : ''}
          ${note.isPinned ? '<span class="cn-note-source-icon" title="Pinned">📌</span>' : ''}
          ${note.isFavorite ? '<span class="cn-note-source-icon" title="Favorite">⭐</span>' : ''}
          ${note.source?.type === 'context-menu' ? `<span class="cn-note-source-icon" title="${escapeHtml(t('savedFromWeb'))}">🌐</span>` : ''}
        </div>
        <div class="cn-note-actions">
          <button class="cn-action-btn ${note.isPinned ? 'active' : ''}" type="button" data-action="pin">📌</button>
          <button class="cn-action-btn ${note.isFavorite ? 'active' : ''}" type="button" data-action="favorite">⭐</button>
          <button class="cn-action-btn" type="button" data-action="copy">📋</button>
          <button class="cn-action-btn" type="button" data-action="edit">✏️</button>
          <button class="cn-action-btn danger" type="button" data-action="delete">🗑</button>
        </div>
      </div>
      <div class="cn-note-preview" dir="auto">${preview}</div>
      <div class="cn-note-meta">
        <span>${formatLocalRelativeDate(note.updatedAt)}</span>
        <span>•</span>
        <span>${noteLocked ? t('lockedChars') : `${(displayContent || '').length} ${t('chars')}`}</span>
      </div>
      ${badges.length ? `<div class="cn-note-badges">${badges.join('')}</div>` : ''}
    `;

    item.addEventListener('click', (e) => {
      if (e.target.closest('.cn-note-actions')) return;
      if (noteLocked) return openUnlockModal(note, () => openNoteModal(note.id, 'view'));
      openNoteModal(note.id, 'view');
    });

    item.querySelector('[data-action="pin"]').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (noteLocked) return showToast(t('unlockRequired'), 'warning');
      const outcome = await patchNoteAtomic(note.id, latest => ({ ...latest, isPinned: !latest.isPinned, updatedAt: Date.now() }));
      if (!outcome.ok || !outcome.changed) return;
      allNotes = outcome.notes;
      renderNotes();
      showToast(outcome.result.isPinned ? t('pinnedAdded') : t('pinnedRemoved'), 'success');
    });

    item.querySelector('[data-action="favorite"]').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (noteLocked) return showToast(t('unlockRequired'), 'warning');
      const outcome = await patchNoteAtomic(note.id, latest => ({ ...latest, isFavorite: !latest.isFavorite, updatedAt: Date.now() }));
      if (!outcome.ok || !outcome.changed) return;
      allNotes = outcome.notes;
      renderNotes();
      showToast(outcome.result.isFavorite ? t('favoriteAdded') : t('favoriteRemoved'), 'success');
    });

    item.querySelector('[data-action="copy"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (noteLocked) return showToast(t('unlockFirst'), 'warning');
      copyToClipboard(getNoteDisplayContent(note, lockSession) || note.title || '', e.currentTarget);
    });

    item.querySelector('[data-action="edit"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (noteLocked) return openUnlockModal(note, () => openNoteModal(note.id, 'edit'));
      openNoteModal(note.id, 'edit');
    });

    item.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (noteLocked) return showToast(t('unlockRequired'), 'warning');
      openPopupConfirm({
        title: t('deleteConfirm'),
        onConfirm: async () => {
          const outcome = await removeNotesAtomic(note.id);
          if (!outcome.ok) return;
          allNotes = outcome.notes;
          lockSession.delete(note.id);
          unlockedNotes.delete(note.id);
          if (currentViewingNoteId === note.id) closeNoteModal();
          renderNotes();
          showToast(t('deleted'), 'success');
        }
      });
    });

    return item;
  }

  function renderQuickSaveBanner() {
    if (!lastQuickSave?.savedAt || lastQuickSave.dismissed) {
      els.quickSaveBanner.classList.add('cn-hidden');
      return;
    }
    const age = Date.now() - lastQuickSave.savedAt;
    if (age > 15 * 60 * 1000) {
      els.quickSaveBanner.classList.add('cn-hidden');
      return;
    }
    const workspaceName = isFa() && lastQuickSave.workspaceName === 'General'
      ? t('general')
      : (lastQuickSave.workspaceName || t('general'));
    els.quickSaveBannerText.textContent = `${lastQuickSave.title || t('untitled')} ${t('savedTo')} ${workspaceName}`;
    els.quickSaveBanner.classList.remove('cn-hidden');
  }

  function openUnlockModal(note, callback = null) {
    unlockTargetNoteId = note.id;
    unlockSuccessCallback = callback;
    unlockRecoveryMode = false;
    els.unlockTitle.textContent = t('unlockNote');
    els.unlockText.textContent = note.lock?.type === 'pin'
      ? (isFa() ? 'پین ۴ رقمی این یادداشت را وارد کنید.' : 'Enter the 4-digit PIN to unlock this note.')
      : t('unlockHelp');
    els.unlockSecret.value = '';
    els.unlockSecret.type = 'password';
    els.unlockSecret.inputMode = note.lock?.type === 'pin' ? 'numeric' : 'text';
    els.recoveryAnswer.value = '';
    els.recoveryQuestion.textContent = hasRecoveryQuestion(note) ? note.lock.recovery.question : t('recoveryUnavailable');
    els.recoveryPanel.classList.add('cn-hidden');
    els.unlockModal.classList.remove('cn-hidden');
    els.unlockSecret.focus();
  }

  function closeUnlockModal() {
    unlockTargetNoteId = null;
    unlockSuccessCallback = null;
    unlockRecoveryMode = false;
    els.unlockSecret.value = '';
    els.unlockSecret.type = 'password';
    els.recoveryAnswer.value = '';
    els.recoveryPanel.classList.add('cn-hidden');
    els.unlockModal.classList.add('cn-hidden');
  }

  function handleUnlockError(error, invalidKey) {
    const code = error && (error.code || error.message);
    if (code === 'LOCKED_OUT' || code === 'INVALID_SECRET') {
      const wait = remainingLockoutSeconds(unlockTargetNoteId);
      return showToast(wait ? t('tooManyAttempts').replace('{n}', wait) : t(invalidKey), 'error');
    }
    if (code === 'RECOVERY_UNAVAILABLE') return showToast(t('recoveryLegacy'), 'warning');
    return showToast(t('unlockError'), 'error');
  }

  async function finishUnlock(note, messageKey) {
    unlockedNotes.add(note.id);
    renderNotes();
    const callback = unlockSuccessCallback;
    closeUnlockModal();
    showToast(t(messageKey), 'success');
    if (callback) callback();
  }

  async function handleRecoveryUnlock() {
    const note = allNotes.find(entry => entry.id === unlockTargetNoteId);
    if (!note) return closeUnlockModal();
    if (!hasRecoveryQuestion(note)) {
      showToast(t('recoveryUnavailable'), 'warning');
      return;
    }
    if (els.recoveryPanel.classList.contains('cn-hidden')) {
      unlockRecoveryMode = true;
      els.recoveryPanel.classList.remove('cn-hidden');
      els.recoveryAnswer.focus();
      return;
    }
    try {
      if (remainingLockoutSeconds(note.id)) {
        return showToast(t('tooManyAttempts').replace('{n}', remainingLockoutSeconds(note.id)), 'error');
      }
      await unlockNoteSessionByRecovery(note, els.recoveryAnswer.value, lockSession);
    } catch (error) {
      return handleUnlockError(error, 'recoveryFailed');
    }
    await finishUnlock(note, 'recoverySuccess');
  }

  async function confirmUnlock() {
    const note = allNotes.find(entry => entry.id === unlockTargetNoteId);
    if (!note) return closeUnlockModal();

    try {
      if (remainingLockoutSeconds(note.id)) {
        return showToast(t('tooManyAttempts').replace('{n}', remainingLockoutSeconds(note.id)), 'error');
      }
      if (!els.recoveryPanel.classList.contains('cn-hidden') && els.recoveryAnswer.value.trim()) {
        await unlockNoteSessionByRecovery(note, els.recoveryAnswer.value, lockSession);
        await finishUnlock(note, 'recoverySuccess');
        return;
      }

      await unlockNoteSession(note, els.unlockSecret.value, lockSession);
      // Old (v1) locks and untouched legacy locks are upgraded on unlock; persist that without touching anything else.
      await commitLockUpgrade(note, lockSession);
    } catch (error) {
      return handleUnlockError(error, 'invalidSecret');
    }
    await finishUnlock(note, 'unlocked');
  }

  function getPopupEditorState() {
    const rawTitle = els.noteEditTitle.value.trim();
    const content = els.noteEditContent.value;
    const editedNote = allNotes.find(entry => entry.id === currentViewingNoteId);
    // A locked note's title is stored in clear text, so it is never derived from the (secret) content.
    const fallbackTitle = editedNote && isNoteLocked(editedNote)
      ? t('lockedNote')
      : (truncateText((content || '').split('\n').find(line => line.trim()) || '', 60) || t('untitled'));
    return {
      title: rawTitle || fallbackTitle,
      content,
      workspaceId: els.noteWorkspace.value || DEFAULT_WORKSPACE_ID,
      category: els.noteCategory.value || '',
      tags: parseTagsInput(els.noteTags.value),
      color: getSelectedEditorColor(),
      isPinned: els.notePin.checked,
      isFavorite: els.noteFavorite.checked
    };
  }

  function resetPopupEditorHistory(state) {
    popupEditorHistory = [state];
    popupEditorHistoryIndex = 0;
    updatePopupUndoState();
  }

  function capturePopupHistoryNow() {
    clearTimeout(popupHistoryTimer);
    if (!currentViewingNoteId || applyingPopupHistory) return;
    const snapshot = getPopupEditorState();
    const current = popupEditorHistory[popupEditorHistoryIndex];
    if (JSON.stringify(current) === JSON.stringify(snapshot)) return;
    popupEditorHistory = popupEditorHistory.slice(0, popupEditorHistoryIndex + 1);
    popupEditorHistory.push(snapshot);
    if (popupEditorHistory.length > 60) popupEditorHistory.shift();
    popupEditorHistoryIndex = popupEditorHistory.length - 1;
    updatePopupUndoState();
  }

  function queuePopupEditorHistory() {
    clearTimeout(popupHistoryTimer);
    popupHistoryTimer = setTimeout(capturePopupHistoryNow, 160);
  }

  function updatePopupUndoState() {
    els.btnNoteUndo.disabled = popupEditorHistoryIndex <= 0;
  }

  function onPopupEditorInput() {
    if (applyingPopupHistory) return;
    popupDirty = true;
    queuePopupEditorHistory();
    scheduleDraftSave();
  }

  function renderNoteQuickTags() {
    renderQuickTagChips(els.noteQuickTags, parseTagsInput(els.noteTags.value), (tag) => {
      toggleTagInInput(tag, els.noteTags);
      renderNoteQuickTags();
      renderNoteSuggestions();
      onPopupEditorInput();
    });
  }

  function getEditorSuggestions() {
    const note = allNotes.find(entry => entry.id === currentViewingNoteId);
    const ignored = normalizeTags([...(note?.ignoredSuggestedTags || []), ...popupEditorIgnoredSuggestions]);
    return suggestTags(`${els.noteEditTitle.value}\n${els.noteEditContent.value}`, parseTagsInput(els.noteTags.value), ignored);
  }

  function renderNoteSuggestions() {
    buildSuggestionItems(
      els.noteSuggestions,
      getEditorSuggestions(),
      (tag) => {
        addTagToInput(tag, els.noteTags);
        renderNoteQuickTags();
        renderNoteSuggestions();
        onPopupEditorInput();
      },
      (tag) => {
        popupEditorIgnoredSuggestions = normalizeTags([...popupEditorIgnoredSuggestions, tag]);
        renderNoteSuggestions();
      }
    );
  }

  function applyAllEditorSuggestions() {
    els.noteTags.value = formatTags([...parseTagsInput(els.noteTags.value), ...getEditorSuggestions()]);
    renderNoteQuickTags();
    renderNoteSuggestions();
    onPopupEditorInput();
  }

  function setPopupEditorMode(mode) {
    popupEditorMode = mode;
    els.btnModeEdit.classList.toggle('active', mode === 'editor');
    els.btnModePreview.classList.toggle('active', mode === 'preview');
    els.noteEditContent.classList.toggle('cn-hidden', mode === 'preview');
    els.notePreview.classList.toggle('cn-hidden', mode !== 'preview');
    if (mode === 'preview') updatePopupNotePreview();
  }

  function setPopupNoteMode(mode) {
    popupNoteMode = mode;
    const editMode = mode === 'edit';
    els.noteViewPanel.classList.toggle('cn-hidden', editMode);
    els.noteEditPanel.classList.toggle('cn-hidden', !editMode);
    els.btnStartEdit.classList.toggle('cn-hidden', editMode);
    els.btnNoteUndo.classList.toggle('cn-hidden', !editMode);
    els.btnSaveNote.classList.toggle('cn-hidden', !editMode);
    if (editMode) {
      setPopupEditorMode('editor');
      updatePopupNotePreview();
    }
  }

  function updatePopupNotePreview() {
    els.notePreview.innerHTML = parseMarkdown(els.noteEditContent.value || '');
  }

  function openNoteModal(noteId, mode = 'view') {
    const note = allNotes.find(entry => entry.id === noteId);
    if (!note) return;
    currentViewingNoteId = note.id;
    popupEditorIgnoredSuggestions = normalizeTags(note.ignoredSuggestedTags || []);
    const workspace = getNoteWorkspace(note, workspaces);
    const colorStyle = NOTE_COLORS[note.color] || NOTE_COLORS.blue;
    const badges = [];
    if (workspace) badges.push(`<span class="cn-label cn-workspace-badge">${escapeHtml(workspaceLabel(workspace))}</span>`);
    if (note.category) badges.push(`<span class="cn-label" style="background:${colorStyle.bg};color:${colorStyle.text};border:1px solid ${colorStyle.border}">${escapeHtml(note.category)}</span>`);
    if (note.tags?.length) badges.push(...note.tags.map(tag => `<span class="cn-tag">${escapeHtml(tag)}</span>`));

    const displayContent = getNoteDisplayContent(note, lockSession);
    els.noteTitle.textContent = note.title || (isNoteLocked(note) ? t('lockedNote') : t('untitled'));
    els.noteMeta.textContent = `${formatLocalRelativeDate(note.updatedAt)} • ${(displayContent || '').length} ${t('chars')}`;
    els.noteSource.textContent = workspace ? workspaceLabel(workspace) : '';
    els.noteViewBadges.innerHTML = badges.join('');
    els.noteViewContent.innerHTML = displayContent ? parseMarkdown(displayContent) : `<p>${escapeHtml(t('untitled'))}</p>`;

    renderWorkspaceOptions();
    renderCategoryOptions();
    renderTagDataLists();
    els.noteEditTitle.value = note.title || '';
    els.noteEditContent.value = displayContent || '';
    els.noteWorkspace.value = note.workspaceId || DEFAULT_WORKSPACE_ID;
    els.noteCategory.value = note.category || '';
    els.noteTags.value = formatTags(note.tags || []);
    els.notePin.checked = !!note.isPinned;
    els.noteFavorite.checked = !!note.isFavorite;
    renderEditorColorOptions(note.color || settings.defaultColor || 'blue');
    renderNoteQuickTags();
    renderNoteSuggestions();
    resetPopupEditorHistory(getPopupEditorState());
    popupDirty = false;
    setPopupNoteMode(mode);
    els.noteModal.classList.remove('cn-hidden');
  }

  function requestCloseNoteModal() {
    if (popupNoteMode === 'edit' && popupDirty) {
      openPopupConfirm({
        title: t('unsavedConfirm'),
        okLabel: t('discard'),
        danger: true,
        onConfirm: () => closeNoteModal()
      });
      return;
    }
    closeNoteModal();
  }

  function closeNoteModal() {
    clearDraft();
    currentViewingNoteId = null;
    popupEditorIgnoredSuggestions = [];
    popupEditorHistory = [];
    popupEditorHistoryIndex = -1;
    popupDirty = false;
    clearTimeout(popupHistoryTimer);
    popupNoteMode = 'view';
    els.noteModal.classList.add('cn-hidden');
  }

  function applyPopupHistorySnapshot() {
    const snapshot = popupEditorHistory[popupEditorHistoryIndex];
    if (!snapshot) return;
    applyingPopupHistory = true;
    els.noteEditTitle.value = snapshot.title || '';
    els.noteEditContent.value = snapshot.content || '';
    els.noteWorkspace.value = snapshot.workspaceId || DEFAULT_WORKSPACE_ID;
    els.noteCategory.value = snapshot.category || '';
    els.noteTags.value = formatTags(snapshot.tags || []);
    els.notePin.checked = !!snapshot.isPinned;
    els.noteFavorite.checked = !!snapshot.isFavorite;
    renderEditorColorOptions(snapshot.color || settings.defaultColor || 'blue');
    updatePopupNotePreview();
    renderNoteQuickTags();
    renderNoteSuggestions();
    applyingPopupHistory = false;
    updatePopupUndoState();
    scheduleDraftSave();
  }

  function undoPopupNoteChange() {
    capturePopupHistoryNow(); // a change typed in the last 160 ms must be undoable too
    if (popupEditorHistoryIndex <= 0) return;
    popupEditorHistoryIndex -= 1;
    applyPopupHistorySnapshot();
  }

  function redoPopupNoteChange() {
    capturePopupHistoryNow();
    if (popupEditorHistoryIndex >= popupEditorHistory.length - 1) return;
    popupEditorHistoryIndex += 1;
    applyPopupHistorySnapshot();
  }

  async function savePopupNoteChanges() {
    if (savingNote) return;
    const noteId = currentViewingNoteId;
    if (!noteId || !allNotes.some(entry => entry.id === noteId)) return;
    const next = getPopupEditorState();

    savingNote = true;
    els.btnSaveNote.disabled = true;
    try {
      let outcome;
      try {
        // Applied to the LATEST stored version of this one note: nothing else can be overwritten.
        outcome = await patchNoteAtomic(noteId, async latest => {
          const updated = { ...latest, lock: latest.lock ? { ...latest.lock } : latest.lock };
          updated.title = next.title;
          updated.workspaceId = next.workspaceId;
          updated.category = next.category;
          updated.tags = next.tags;
          updated.color = next.color;
          updated.isPinned = next.isPinned;
          updated.isFavorite = next.isFavorite;
          updated.ignoredSuggestedTags = normalizeTags(popupEditorIgnoredSuggestions);
          updated.updatedAt = Date.now();
          await persistUnlockedContent(updated, next.content, lockSession);
          return updated;
        });
      } catch (error) {
        if (error && error.code === 'STALE_SESSION') {
          unlockedNotes.delete(noteId);
          lockSession.delete(noteId);
          showToast(t('staleSession'), 'warning');
          renderNotes();
        } else {
          showToast(t('unlockRequired'), 'warning');
        }
        return;
      }
      if (!outcome.ok) return;
      if (!outcome.changed) {
        showToast(t('saveFailed'), 'error');
        return;
      }
      allNotes = outcome.notes;
      await mergeCustomTags(next.tags);
      popupDirty = false;
      clearDraft();
      await refreshState();
      renderWorkspaceOptions();
      renderCategoryOptions();
      renderTagDataLists();
      renderNotes();
      openNoteModal(noteId, 'view');
      showToast(t('saved'), 'success');
    } finally {
      savingNote = false;
      els.btnSaveNote.disabled = false;
    }
  }

  async function deleteCurrentPopupNote() {
    if (!currentViewingNoteId) return;
    openPopupConfirm({
      title: t('deleteConfirm'),
      onConfirm: async () => {
        const noteId = currentViewingNoteId;
        const outcome = await removeNotesAtomic(noteId);
        if (!outcome.ok) return;
        allNotes = outcome.notes;
        lockSession.delete(noteId);
        unlockedNotes.delete(noteId);
        closeNoteModal();
        renderNotes();
        showToast(t('deleted'), 'success');
      }
    });
  }

  let popupConfirmHandler = null;
  let tagModalScope = 'capture';

  function openPopupConfirm({ title, text = '', okLabel = null, danger = true, onConfirm }) {
    popupConfirmHandler = onConfirm || null;
    if (els.confirmTitle) els.confirmTitle.textContent = title || t('deleteConfirm');
    if (els.confirmText) els.confirmText.textContent = text || '';
    if (els.btnConfirmOk) {
      els.btnConfirmOk.textContent = okLabel || t('delete');
      els.btnConfirmOk.classList.toggle('cn-btn-danger', !!danger);
      els.btnConfirmOk.classList.toggle('cn-btn-primary', !danger);
    }
    if (els.confirmModal) els.confirmModal.classList.remove('cn-hidden');
  }

  function closePopupConfirm() {
    popupConfirmHandler = null;
    if (els.confirmModal) els.confirmModal.classList.add('cn-hidden');
  }

  async function confirmPopupConfirm() {
    const handler = popupConfirmHandler;
    closePopupConfirm();
    if (handler) await handler();
  }

  function openTagModal(scope = 'capture') {
    tagModalScope = scope;
    if (els.tagModalTitle) els.tagModalTitle.textContent = t('addTag');
    if (els.tagInput) els.tagInput.value = '';
    if (els.tagModal) els.tagModal.classList.remove('cn-hidden');
    if (els.tagInput) els.tagInput.focus();
  }

  function closeTagModal() {
    if (els.tagModal) els.tagModal.classList.add('cn-hidden');
    if (els.tagInput) els.tagInput.value = '';
  }

  async function saveTagModal() {
    const tag = normalizeTag(els.tagInput ? els.tagInput.value : '');
    if (!tag) return;
    await mergeCustomTags([tag]);
    customTags = normalizeTags([...customTags, tag]);
    renderTagDataLists();
    if (tagModalScope === 'editor') {
      addTagToInput(tag, els.noteTags);
      renderNoteQuickTags();
      renderNoteSuggestions();
      onPopupEditorInput();
    } else {
      addTagToInput(tag, els.captureTags);
      renderCaptureQuickTags();
      renderCaptureSuggestions();
      scheduleDraftSave();
    }
    closeTagModal();
    showToast(t('customTagAdded'), 'success');
  }

  function openNoteEditor(id) {
    chrome.tabs.create({ url: chrome.runtime.getURL(`options.html?view=edit&id=${id}`) });
    window.close();
  }

  init();
})();
