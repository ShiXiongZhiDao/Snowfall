const api = window.frost;
const update = api && api.update;

if (update) {
  const ATTENTION_STATUSES = new Set(['available', 'downloaded']);
  const CHECK_STATUSES = new Set(['idle', 'up-to-date', 'error']);
  const RELEASE_STATUSES = new Set(['available', 'downloading', 'downloaded']);
  const card = document.querySelector('[data-update-card]');
  if (card) {
    const t = (key, params) => api.i18n.t(key, params);
    const settingsTab = document.querySelector('#tabs button[data-tab="settings"]');
    const currentEl = document.querySelector('#update-current');
    const autoRow = document.querySelector('#update-auto-row');
    const autoCheck = document.querySelector('#update-auto-check');
    const statusEl = document.querySelector('#update-status');
    const errorEl = document.querySelector('#update-error');
    const progressEl = document.querySelector('#update-progress');
    const checkButton = document.querySelector('#update-check');
    const downloadButton = document.querySelector('#update-download');
    const installButton = document.querySelector('#update-install');
    const giteeButton = document.querySelector('#update-gitee-download');
    const giteeInfo = document.querySelector('#update-gitee');
    const giteeFile = document.querySelector('#update-gitee-file');
    const giteeSize = document.querySelector('#update-gitee-size');
    const giteeSha512 = document.querySelector('#update-gitee-sha512');
    const releaseButton = document.querySelector('#update-release-notes');
    const releasesButton = document.querySelector('#update-open-releases');

    let state = null;
    let localError = null;
    let pendingOpenSettings = false;

    function formatSize(bytes) {
      return new Intl.NumberFormat(api.i18n.locale(), {
        style: 'unit',
        unit: 'megabyte',
        unitDisplay: 'short',
        maximumFractionDigits: 2,
      }).format(bytes / (1024 * 1024));
    }

    function errorMessage(code) {
      switch (code) {
        case 'download': return t('update.errors.download');
        case 'install': return t('update.errors.install');
        case 'verify': return t('update.errors.verify');
        case 'preferences': return t('update.errors.preferences');
        case 'check':
        default: return t('update.errors.check');
      }
    }

    function statusMessage(current) {
      switch (current.status) {
        case 'idle': return t('update.status.idle');
        case 'checking': return t('update.status.checking');
        case 'up-to-date': return t('update.status.upToDate');
        case 'available': return current.manualDownload === true
          ? t('update.status.giteeAvailable', { version: current.availableVersion || '' })
          : t('update.status.available', { version: current.availableVersion || '' });
        case 'downloading': return t('update.status.downloading', {
          percent: Math.round(Number(current.progress && current.progress.percent) || 0),
        });
        case 'downloaded': return t('update.status.downloaded', { version: current.availableVersion || '' });
        case 'installing': return t('update.status.installing');
        case 'portable': return t('update.portable');
        default: return '';
      }
    }

    function render() {
      const supported = !!state && state.supported === true;
      const portable = !!state && state.portable === true;
      const visible = !!state && (supported || portable);
      card.hidden = !visible;
      if (settingsTab) {
        settingsTab.classList.toggle(
          'update-dot',
          visible && ATTENTION_STATUSES.has(state.status),
        );
      }
      if (!visible) return;

      currentEl.textContent = t('update.current', { version: state.currentVersion || '' });
      autoRow.hidden = !supported;
      autoCheck.checked = !!state.autoCheck;

      const errorCode = localError || state.error || (state.status === 'error' ? 'check' : null);
      errorEl.hidden = !errorCode;
      errorEl.textContent = errorCode ? errorMessage(errorCode) : '';
      const message = !errorCode && state.status !== 'error' ? statusMessage(state) : '';
      statusEl.hidden = !message;
      statusEl.textContent = message;

      const downloading = state.status === 'downloading';
      const percent = Math.max(0, Math.min(100, Number(state.progress && state.progress.percent) || 0));
      progressEl.hidden = !downloading;
      progressEl.value = percent;

      const manual = state.manualDownload === true;
      checkButton.hidden = !CHECK_STATUSES.has(state.status);
      downloadButton.hidden = state.status !== 'available' || manual;
      installButton.hidden = state.status !== 'downloaded' || manual;
      giteeButton.hidden = !manual || state.status !== 'available';
      releaseButton.hidden = !RELEASE_STATUSES.has(state.status) || !state.availableVersion || manual;
      releasesButton.hidden = state.status !== 'portable';

      const showGiteeInfo = manual && state.status === 'available' && !!state.fileInfo;
      giteeInfo.hidden = !showGiteeInfo;
      if (showGiteeInfo) {
        giteeFile.textContent = t('update.gitee.file', { file: state.fileInfo.name || '' });
        const hasSize = Number.isFinite(state.fileInfo.size) && state.fileInfo.size >= 0;
        giteeSize.hidden = !hasSize;
        giteeSize.textContent = hasSize ? t('update.gitee.size', { size: formatSize(state.fileInfo.size) }) : '';
        giteeSha512.textContent = t('update.gitee.sha512', { sha512: state.fileInfo.sha512 || '' });
      }

      if (pendingOpenSettings) {
        pendingOpenSettings = false;
        scrollToCard();
      }
    }

    function scrollToCard() {
      const view = card.closest('.view');
      if (!view) return;
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      requestAnimationFrame(() => view.scrollTo({ top: view.scrollHeight, behavior }));
    }

    function runOperation(start, fallbackError) {
      localError = null;
      Promise.resolve()
        .then(start)
        .then((next) => {
          if (next) {
            state = next;
            render();
          }
        })
        .catch(() => {
          localError = fallbackError;
          render();
        });
    }

    checkButton.addEventListener('click', () => runOperation(() => update.check(), 'check'));
    downloadButton.addEventListener('click', () => runOperation(() => update.download(), 'download'));
    installButton.addEventListener('click', () => runOperation(() => update.install(), 'install'));
    giteeButton.addEventListener('click', () => {
      update.openReleasePage().catch(() => {});
    });
    releaseButton.addEventListener('click', () => {
      update.openReleasePage().catch(() => {});
    });
    releasesButton.addEventListener('click', () => {
      update.openReleasePage().catch(() => {});
    });
    autoCheck.addEventListener('change', async () => {
      localError = null;
      try {
        const next = await update.setAutoCheck(autoCheck.checked);
        if (next) {
          state = next;
          render();
        }
      } catch {
        localError = 'preferences';
        render();
      }
    });

    update.onState((next) => {
      if (!next) return;
      state = next;
      localError = null;
      render();
    });
    update.onOpenSettings(() => {
      if (settingsTab) settingsTab.click();
      pendingOpenSettings = true;
      if (state && (state.supported || state.portable)) {
        pendingOpenSettings = false;
        scrollToCard();
      }
    });
    // Re-render after the panel adopts its persisted language, or switches it later.
    api.on('panel:state', render);
    api.on('panel:shown', render);

    update.getState()
      .then((next) => {
        state = next;
        render();
      })
      .catch(() => {
        card.hidden = true;
      });
  }
}
