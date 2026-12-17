// snowfall: Settings → Keyboard shortcuts. This module only drives the settings
// card; main owns validation, conflict checks, persistence and registration.
import './accelerator.js';

const api = window.frost;
const shortcuts = api && api.shortcuts;
const Accelerator = globalThis.SnowfallShortcutAccelerator;

if (shortcuts && Accelerator) {
  const t = (key, params) => api.i18n.t(key, params);
  const card = document.querySelector('#shortcuts-card');
  const list = document.querySelector('#shortcuts-list');
  const resetButton = document.querySelector('#shortcuts-reset');

  const labelFor = (action) => t(`shortcuts.action.${action}`);

  let state = null;
  let recording = null; // { action } while a row is listening
  let saving = false;

  function notify(message) {
    window.dispatchEvent(new CustomEvent('snowfall:toast', { detail: message }));
  }

  function rowOf(action) {
    return list ? list.querySelector(`li[data-action="${action}"]`) : null;
  }

  function setRowValue(row, entry) {
    const keyEl = row.querySelector('.shortcut-key');
    const noteEl = row.querySelector('.shortcut-note');
    const recordBtn = row.querySelector('[data-op="record"]');
    const clearBtn = row.querySelector('[data-op="clear"]');
    if (!keyEl) return;
    const isRecording = recording && recording.action === entry.id;
    row.classList.toggle('recording', !!isRecording);
    keyEl.classList.remove('unset', 'taken');
    keyEl.title = '';
    if (noteEl) noteEl.textContent = '';
    if (isRecording) {
      keyEl.textContent = t('shortcuts.recording');
    } else if (!entry.accelerator) {
      keyEl.classList.add('unset');
      keyEl.textContent = t('shortcuts.unset');
    } else {
      keyEl.textContent = entry.display || entry.accelerator;
      if (entry.status === 'taken') {
        keyEl.classList.add('taken');
        keyEl.title = t('shortcuts.taken');
        if (noteEl) noteEl.textContent = t('shortcuts.taken');
      }
    }
    if (recordBtn) {
      recordBtn.classList.toggle('on', !!isRecording);
      recordBtn.textContent = isRecording ? t('shortcuts.cancel') : t('shortcuts.record');
    }
    if (clearBtn) clearBtn.disabled = !entry.accelerator || !!isRecording;
  }

  function buildRow(entry) {
    const row = document.createElement('li');
    row.className = 'shortcut-row';
    row.dataset.action = entry.id;

    const name = document.createElement('span');
    name.className = 'shortcut-name';
    name.textContent = labelFor(entry.id);

    const key = document.createElement('span');
    key.className = 'shortcut-key';

    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.className = 'shortcut-btn';
    recordBtn.dataset.op = 'record';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'shortcut-btn';
    clearBtn.dataset.op = 'clear';
    clearBtn.textContent = t('shortcuts.clear');

    const note = document.createElement('span');
    note.className = 'shortcut-note';

    row.append(name, key, recordBtn, clearBtn, note);
    setRowValue(row, entry);
    return row;
  }

  function render() {
    if (!list) return;
    if (!state) {
      list.textContent = '';
      return;
    }
    const existing = [...list.children].map((row) => row.dataset.action);
    const wanted = state.actions.map((entry) => entry.id);
    const same = existing.length === wanted.length && existing.every((id, i) => id === wanted[i]);
    if (!same) {
      list.textContent = '';
      for (const entry of state.actions) list.appendChild(buildRow(entry));
    } else {
      for (const entry of state.actions) {
        const row = rowOf(entry.id);
        if (!row) continue;
        const nameEl = row.querySelector('.shortcut-name');
        if (nameEl) nameEl.textContent = labelFor(entry.id);
        setRowValue(row, entry);
      }
    }
  }

  async function endCapture() {
    if (!recording) return;
    recording = null;
    try {
      const next = await shortcuts.capture(false);
      if (next) adopt(next);
    } catch { /* main restores on its own watchdog */ }
  }

  function cancelRecording() {
    if (!recording) return;
    const action = recording.action;
    recording = null;
    const row = rowOf(action);
    const entry = state && state.actions.find((item) => item.id === action);
    if (row && entry) setRowValue(row, entry);
    endCapture();
  }

  async function startRecording(action) {
    if (saving) return;
    if (recording) await endCapture();
    const row = rowOf(action);
    const entry = state && state.actions.find((item) => item.id === action);
    if (!row || !entry) return;
    try {
      const next = await shortcuts.capture(true);
      if (next) adopt(next);
    } catch { return; }
    recording = { action };
    setRowValue(row, entry);
  }

  async function commitRecording(accelerator) {
    const action = recording.action;
    recording = null;
    saving = true;
    try {
      const result = await shortcuts.set(action, accelerator);
      const next = await shortcuts.capture(false);
      if (next) adopt(next);
      else if (result && result.state) adopt(result.state);
      if (result && !result.ok) {
        if (result.reason === 'conflict' && result.conflictWith) {
          const conflictEntry = state && state.actions.find((item) => item.id === result.conflictWith);
          const label = conflictEntry ? labelFor(conflictEntry.id) : result.conflictWith;
          notify(t('shortcuts.conflict', { action: label }));
        } else {
          notify(t('shortcuts.invalid'));
        }
      }
    } catch {
      notify(t('shortcuts.invalid'));
      try {
        const next = await shortcuts.capture(false);
        if (next) adopt(next);
      } catch { /* watchdog restores */ }
    } finally {
      saving = false;
      render();
    }
  }

  function onKeyDown(event) {
    if (!recording) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelRecording();
      return;
    }
    if (Accelerator.isModifierOnly(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const accelerator = Accelerator.eventToAccelerator(event, state ? state.platform : api.platform);
    if (!accelerator) {
      notify(t('shortcuts.invalid'));
      return;
    }
    commitRecording(accelerator);
  }

  function onPointerDown(event) {
    if (!recording) return;
    const row = rowOf(recording.action);
    const recordBtn = row && row.querySelector('[data-op="record"]');
    if (recordBtn && recordBtn.contains(event.target)) return;
    cancelRecording();
  }

  function adopt(next) {
    if (!next) return;
    state = next;
    render();
  }

  if (list) {
    list.addEventListener('click', async (event) => {
      const button = event.target.closest('button[data-op]');
      if (!button) return;
      const row = button.closest('li[data-action]');
      if (!row) return;
      const action = row.dataset.action;
      if (button.dataset.op === 'record') {
        if (recording && recording.action === action) cancelRecording();
        else startRecording(action);
        return;
      }
      if (button.dataset.op === 'clear' && !saving) {
        saving = true;
        try {
          const result = await shortcuts.clear(action);
          if (result && result.state) adopt(result.state);
        } finally {
          saving = false;
        }
      }
    });
  }

  if (resetButton) {
    resetButton.addEventListener('click', async () => {
      if (saving) return;
      cancelRecording();
      saving = true;
      try {
        const result = await shortcuts.reset();
        if (result && result.state) adopt(result.state);
      } finally {
        saving = false;
      }
    });
  }

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('pointerdown', onPointerDown, true);
  // Losing focus or closing the panel must never keep global shortcuts lifted.
  api.on('panel:shown', () => { if (recording) cancelRecording(); });
  api.on('panel:state', () => { if (state) render(); });
  shortcuts.onState((next) => {
    // The watchdog restores registrations on its own, so an unsuspended state
    // arriving mid-recording means the session is over.
    if (recording && next && next.suspended === false) recording = null;
    adopt(next);
  });

  shortcuts.getState().then(adopt).catch(() => {});
}
