// snowfall: Christmas tab behaviour. Labels and tips are bound by panel.js
// through data-i18n; this module only handles the mode switch, the presets,
// the custom colour and the state readout for this display.
import * as constantsNs from './constants.js';

const Constants = globalThis.SnowfallFestiveConstants || constantsNs;
const api = window.frost;
const festive = api && api.festive;

const PRESET_KEYS = [...Object.keys(Constants.PRESETS), 'custom'];
const PRESET_COLORS = { ...Constants.PRESETS, custom: [] };
// The default palette comes from the shared constants so the panel and the
// preference store cannot drift apart.
const DEFAULT_PRESET = Constants.DEFAULT_GARLAND_PRESET;
const SIZE_KEYS = ['small', 'medium', 'large', 'huge'];

if (festive) {
  const t = (key, params) => api.i18n.t(key, params);
  const toggle = document.querySelector('#festive-enabled');
  const presets = document.querySelector('#festive-presets');
  const sizes = document.querySelector('#festive-sizes');
  const twinkle = document.querySelector('#festive-twinkle');
  const colorInput = document.querySelector('#festive-custom-color');
  const swatches = document.querySelector('#festive-swatches');
  const stateLabel = document.querySelector('#festive-state-label');
  const santaSub = document.querySelector('#festive-santa-sub');
  const counts = {
    snowballs: document.querySelector('#fc-snowballs'),
    snowmen: document.querySelector('#fc-snowmen'),
    garlands: document.querySelector('#fc-garlands'),
    trees: document.querySelector('#fc-trees'),
    gifts: document.querySelector('#fc-gifts'),
  };
  let state = null;
  let lastNotice = '';

  function presetColors(id, custom) {
    if (id === 'custom') return [custom || '#ffd9a3', custom || '#ffd9a3', custom || '#ffd9a3'];
    return PRESET_COLORS[id] || PRESET_COLORS[DEFAULT_PRESET];
  }

  function buildPresets() {
    if (!presets) return;
    presets.innerHTML = '';
    for (const id of PRESET_KEYS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.preset = id;
      const label = document.createElement('span');
      // The key travels with the element so the panel's static-text pass can
      // relabel it after a live language switch.
      label.dataset.i18n = `festive.preset.${id}`;
      label.textContent = t(`festive.preset.${id}`);
      button.append(label);
      presets.appendChild(button);
    }
  }

  function buildSizes() {
    if (!sizes) return;
    sizes.innerHTML = '';
    for (const id of SIZE_KEYS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.size = id;
      button.dataset.i18n = `festive.size.${id}`;
      button.textContent = t(`festive.size.${id}`);
      sizes.appendChild(button);
    }
  }

  function renderSwatches() {
    if (!swatches) return;
    swatches.innerHTML = '';
    const colors = state ? state.colors : PRESET_COLORS[DEFAULT_PRESET];
    for (const color of colors.slice(0, 5)) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.background = color;
      dot.style.color = color;
      swatches.appendChild(dot);
    }
    if (colorInput && state && state.garlandCustomColor !== undefined) colorInput.value = state.garlandCustomColor;
  }

  function render() {
    if (!state) return;
    const on = state.enabled === true;
    if (toggle) toggle.checked = on;
    const paused = state.paused === true;
    for (const button of document.querySelectorAll('[data-festive]')) {
      const action = button.dataset.festive;
      button.disabled = !on || paused;
    }
    const status = state.status || {};
    const flying = status.santaFlying === true;
    const santaButton = document.querySelector('[data-festive="sendSanta"]');
    if (santaButton) santaButton.disabled = !on || paused || flying;
    if (santaSub) santaSub.textContent = flying ? t('festive.status.santaFlying') : t('festive.hero.santaSubtitle');

    if (presets) {
      for (const button of presets.querySelectorAll('button')) {
        button.classList.toggle('on', button.dataset.preset === state.garlandPreset);
      }
    }
    if (sizes) {
      for (const button of sizes.querySelectorAll('button')) {
        button.classList.toggle('on', button.dataset.size === state.garlandSize);
      }
    }
    if (twinkle) twinkle.checked = state.garlandTwinkle !== false;
    if (stateLabel) {
      stateLabel.textContent = !on
        ? t('festive.status.off')
        : paused ? t('festive.status.paused') : flying ? t('festive.status.santaFlying') : '';
    }
    if (counts.snowballs) counts.snowballs.textContent = String(status.snowballs || 0);
    if (counts.snowmen) counts.snowmen.textContent = String(status.snowmen || 0);
    if (counts.garlands) counts.garlands.textContent = String(status.garlands || 0);
    if (counts.trees) counts.trees.textContent = String(status.trees || 0);
    if (counts.gifts) counts.gifts.textContent = String(status.gifts || 0);
    renderSwatches();
  }

  function adopt(next) {
    if (!next) return;
    state = next;
    render();
  }

  function notice(code) {
    const key = {
      'no-snow': 'festive.notice.noSnow',
      'snowball-limit': 'festive.notice.snowballLimit',
      'snowman-limit': 'festive.notice.snowmanLimit',
      'garland-limit': 'festive.notice.garlandLimit',
      'tree-limit': 'festive.notice.treeLimit',
      'gift-limit': 'festive.notice.giftLimit',
      'anchor-limit': 'festive.notice.anchorLimit',
      'no-display': 'festive.notice.noDisplay',
      'santa-in-flight': 'festive.notice.santaInFlight',
      'mode-off': 'festive.notice.modeOff',
      'snow-paused': 'festive.notice.snowPaused',
      'already-placing': 'festive.notice.alreadyPlacing',
      'too-few-anchors': 'festive.notice.tooFewAnchors',
      'session-timeout': 'festive.notice.sessionTimeout',
    }[code];
    if (!key) return;
    // Let the shared toast in panel.js show the localized text.
    window.dispatchEvent(new CustomEvent('snowfall:toast', { detail: t(key) }));
  }

  if (toggle) {
    toggle.addEventListener('change', async () => {
      try {
        adopt(await festive.setMode(toggle.checked));
      } catch {
        toggle.checked = !toggle.checked;
      }
    });
  }

  if (presets) {
    presets.addEventListener('click', async (event) => {
      const button = event.target.closest('button[data-preset]');
      if (!button) return;
      try {
        adopt(await festive.setPreset(button.dataset.preset));
      } catch {
        render();
      }
    });
  }

  if (sizes) {
    sizes.addEventListener('click', async (event) => {
      const button = event.target.closest('button[data-size]');
      if (!button) return;
      try {
        adopt(await festive.setGarlandStyle({ size: button.dataset.size }));
      } catch {
        render();
      }
    });
  }

  if (twinkle) {
    twinkle.addEventListener('change', async () => {
      try {
        adopt(await festive.setGarlandStyle({ twinkle: twinkle.checked }));
      } catch {
        twinkle.checked = !twinkle.checked;
      }
    });
  }

  if (colorInput) {
    colorInput.addEventListener('change', async () => {
      try {
        adopt(await festive.setCustomColor(colorInput.value));
      } catch {
        render();
      }
    });
  }

  for (const button of document.querySelectorAll('[data-festive]')) {
    button.addEventListener('click', async () => {
      const action = button.dataset.festive;
      try {
        // A repeated request must be able to raise the same notice again.
        lastNotice = '';
        const next = await festive.action(action);
        adopt(next);
        // snowfall: a garland or tree is placed on the desktop, and the panel
        // would sit right on top of it, so it steps out of the way. A panel-made
        // snowball keeps the panel open so the snowball counter visibly ticks up.
        if ((action === 'placeGarland' || action === 'placeTree') && next && next.placement) api.hide();
      } catch {
        render();
      }
    });
  }

  festive.onState((next) => adopt(next));
  festive.onNotice((payload) => {
    if (!payload || payload.code === lastNotice) return;
    lastNotice = payload.code;
    notice(payload.code);
  });
  api.on('panel:state', (payload) => { if (payload && payload.festive) adopt(payload.festive); });

  buildPresets();
  buildSizes();
  festive.getState().then(adopt).catch(() => {});
}
