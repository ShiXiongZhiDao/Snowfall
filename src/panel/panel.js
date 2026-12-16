import { STYLES, drawFolderIcon, renderIconSet } from './folderArt.js';

const api = window.frost;
// snowfall: the active locale arrives with panel state; t() comes from the preload bridge.
const t = (key, params) => api.i18n.t(key, params);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

document.body.classList.add(api.platform === 'win32' ? 'win' : 'mac');

let settings = {};
let runtime = {};
let language = { preference: 'system', locale: 'en-US' };
let stats = null;
let styleId = localStorage.getItem('frost.style') || STYLES[0].id;
const PLOW_STEPS = [15, 30, 45, 60, 90, 120, 180];
const QUALITY_HINTS = {
  high: 'quality.hints.high',
  balanced: 'quality.hints.balanced',
  battery: 'quality.hints.battery',
};
const FOLDER_ERRORS = {
  'Not a folder': 'folders.notDirectory',
};

// ------------------------------------------------------------------ language
function adoptLanguage(next) {
  const incoming = next && next.locale ? next : { preference: 'system', locale: api.i18n.locale() };
  const changed = incoming.locale !== language.locale;
  language = incoming;
  api.i18n.setLocale(incoming.locale);
  document.documentElement.lang = incoming.locale;
  if (changed) $('#toast').classList.remove('show');
  return changed;
}

function applyStaticTexts() {
  document.title = t('app.name');
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  $$('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  $$('[data-i18n-aria-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
  $$('[data-i18n-alt]').forEach((el) => { el.alt = t(el.dataset.i18nAlt); });
}

// ------------------------------------------------------------------ header sky
function skyAnimation(canvas, count, opts = {}) {
  const g = canvas.getContext('2d');
  const flakes = [];
  let w = 0, h = 0, dpr = 1, burst = 0;
  const resize = () => {
    dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  };
  const spawn = (top) => ({ x: Math.random() * w, y: top ? -5 : Math.random() * h, r: 0.6 + Math.random() * (opts.big || 1.6), v: 8 + Math.random() * 22, p: Math.random() * 6.28, a: 0.35 + Math.random() * 0.6 });
  resize();
  for (let i = 0; i < count; i++) flakes.push(spawn(false));
  let last = performance.now();
  const loop = (time) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (canvas.clientWidth !== w) resize();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const speed = 1 + burst * 6;
    burst = Math.max(0, burst - dt * 0.8);
    for (const f of flakes) {
      f.y += f.v * dt * speed;
      f.x += Math.sin(time / 900 + f.p) * 6 * dt + burst * 40 * dt;
      if (f.y > h + 4) Object.assign(f, spawn(true));
      if (f.x > w + 4) f.x = -4;
      g.globalAlpha = f.a;
      g.beginPath();
      g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { burst: () => { burst = 1.2; } };
}
const sky = skyAnimation($('#sky'), 46);
const heroSky = skyAnimation($('.hero .tile-sky'), 26, { big: 1.3 });

// ------------------------------------------------------------------ tabs
const tabs = $$('#tabs button');
function moveInk() {
  const on = $('#tabs button.on');
  const ink = $('#ink');
  ink.style.width = on.offsetWidth + 'px';
  ink.style.transform = `translateX(${on.offsetLeft - 3}px)`;
}
tabs.forEach((b) => b.addEventListener('click', () => {
  const cur = tabs.findIndex((x) => x.classList.contains('on'));
  const idx = tabs.indexOf(b);
  tabs.forEach((x) => x.classList.toggle('on', x === b));
  // snowfall: views are matched by name, not by index, so a tab can never
  // open the wrong panel when the tab and section orders differ.
  const activeName = b.dataset.tab;
  const views = $$('.view');
  const activeIndex = views.findIndex((v) => v.dataset.view === activeName);
  views.forEach((v, i) => {
    v.classList.toggle('on', i === activeIndex);
    v.classList.toggle('left', i < activeIndex);
  });
  if (cur !== idx) moveInk();
  if (activeName === 'folders') refreshFolders();
}));
requestAnimationFrame(moveInk);

// ------------------------------------------------------------------ labels
const WORD_KEYS = {
  snowfall: [
    [0.02, 'levels.snowfall.off'],
    [0.25, 'levels.snowfall.flurries'],
    [0.5, 'levels.snowfall.steady'],
    [0.75, 'levels.snowfall.heavy'],
    [Infinity, 'levels.snowfall.whiteout'],
  ],
  accumulation: [
    [0.25, 'levels.accumulation.slow'],
    [0.6, 'levels.accumulation.natural'],
    [0.85, 'levels.accumulation.fast'],
    [Infinity, 'levels.accumulation.avalanche'],
  ],
  wind: [
    [0.1, 'levels.wind.calm'],
    [0.4, 'levels.wind.breezy'],
    [0.7, 'levels.wind.gusty'],
    [Infinity, 'levels.wind.stormy'],
  ],
};
function levelLabel(kind, value) {
  const bucket = WORD_KEYS[kind].find(([limit]) => value < limit) || WORD_KEYS[kind][WORD_KEYS[kind].length - 1];
  return t(bucket[1]);
}

function fmtMin(m) {
  if (m < 60) return t('duration.minutes', { count: m });
  if (m % 60 === 0) return t('duration.hours', { count: m / 60 });
  return t('duration.hoursMinutes', { hours: Math.floor(m / 60), minutes: m % 60 });
}

function formatNumber(value, digits) {
  return new Intl.NumberFormat(language.locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatFlakes(value) {
  if (value < 1000) return new Intl.NumberFormat(language.locale).format(value);
  return new Intl.NumberFormat(language.locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function formatSnoozeTitle(timestamp) {
  const until = new Date(timestamp);
  const sameDay = until.toDateString() === new Date().toDateString();
  const time = new Intl.DateTimeFormat(language.locale, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(until);
  return t(sameDay ? 'panel.weather.snoozeUntil' : 'panel.weather.snoozeUntilTomorrow', { time });
}

function folderErrorText(error) {
  if (FOLDER_ERRORS[error]) return t(FOLDER_ERRORS[error]);
  return error ? String(error) : '';
}

function paintRange(r) {
  const p = ((r.value - r.min) / (r.max - r.min)) * 100;
  r.style.setProperty('--p', p + '%');
}

// ------------------------------------------------------------------ bind settings
function render() {
  $('#enabled').checked = !!settings.enabled;
  $$('input[type=range][data-set]').forEach((r) => {
    const k = r.dataset.set;
    if (document.activeElement !== r) r.value = settings[k];
    paintRange(r);
    const lv = $('#lv-' + k);
    if (lv) lv.textContent = levelLabel(k, +r.value);
  });
  const pi = $('#plow-interval');
  let idx = PLOW_STEPS.indexOf(settings.plowIntervalMin);
  if (idx < 0) idx = 3;
  if (document.activeElement !== pi) pi.value = idx;
  paintRange(pi);
  $('#lv-plow').textContent = fmtMin(PLOW_STEPS[+pi.value]);
  $$('input[type=checkbox][data-set]').forEach((c) => { c.checked = !!settings[c.dataset.set]; });
  $$('.seg[data-seg]').forEach((seg) => {
    const k = seg.dataset.seg;
    $$('button', seg).forEach((b) => b.classList.toggle('on', String(settings[k]) === b.dataset.v));
  });
  $$('#language-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === language.preference));
  $('#q-hint').textContent = QUALITY_HINTS[settings.quality] ? t(QUALITY_HINTS[settings.quality]) : '';
  $('#ver').textContent = t('panel.footer.brand');
  // snooze
  const snoozing = runtime.snoozedUntil > Date.now();
  const sheet = $('#snooze-sheet');
  sheet.classList.toggle('snoozing', snoozing);
  if (snoozing) {
    sheet.classList.add('open');
    $('#snooze-title').textContent = formatSnoozeTitle(runtime.snoozedUntil);
  } else {
    $('#snooze-title').textContent = t('panel.weather.snoozeSheetTitle');
  }
  $('[data-act=snooze]').classList.toggle('snoozed', snoozing);
  $('#snooze-sub').textContent = snoozing
    ? t('panel.weather.snoozingSubtitle')
    : t('panel.weather.snoozeSubtitle');
  renderStatus();
}

function renderStatus() {
  const s = $('#status');
  let text;
  if (!settings.enabled) text = t('panel.status.off');
  else if (runtime.snoozedUntil > Date.now()) text = t('panel.status.snoozing');
  else {
    const f = stats ? stats.flakes : 0;
    const moodKey = f > 1800 ? 'mood.blizzard'
      : f > 700 ? 'mood.heavy'
        : f > 120 ? 'mood.soft'
          : f > 0 ? 'mood.flurries' : 'mood.quiet';
    const depth = stats ? stats.maxDepth / 10 : 0;
    text = depth > 0.2
      ? t('panel.status.depth', {
        mood: t(moodKey),
        depth: formatNumber(depth, 1),
        unit: t('units.centimeters'),
      })
      : t(moodKey);
  }
  if (s.textContent !== text) s.textContent = text;
}

function renderStats() {
  if (!stats) return;
  $('#st-depth-val').textContent = formatNumber(stats.maxDepth / 10, 1);
  $('#st-flakes').textContent = formatFlakes(stats.flakes);
  const next = runtime.nextPlowAt - Date.now();
  let p = '—';
  if (stats.plows > 0) p = t('panel.status.plowing');
  else if (settings.enabled && !(runtime.snoozedUntil > Date.now()) && next > 0) {
    const m = Math.floor(next / 60000), s2 = Math.floor((next % 60000) / 1000);
    p = m >= 60
      ? t('panel.countdown.hours', { hours: Math.floor(m / 60), minutes: String(m % 60).padStart(2, '0') })
      : `${m}:${String(s2).padStart(2, '0')}`;
  }
  $('#st-plow').textContent = p;
  renderStatus();
}

// inputs
$('#enabled').addEventListener('change', (e) => { settings.enabled = e.target.checked; api.set('enabled', e.target.checked); render(); });
$$('input[type=range][data-set]').forEach((r) => {
  r.addEventListener('input', () => {
    paintRange(r);
    settings[r.dataset.set] = +r.value;
    $('#lv-' + r.dataset.set).textContent = levelLabel(r.dataset.set, +r.value);
    api.set(r.dataset.set, +r.value);
  });
});
$('#plow-interval').addEventListener('input', (e) => {
  paintRange(e.target);
  const m = PLOW_STEPS[+e.target.value];
  $('#lv-plow').textContent = fmtMin(m);
  settings.plowIntervalMin = m;
  api.set('plowIntervalMin', m);
});
$$('input[type=checkbox][data-set]').forEach((c) => c.addEventListener('change', () => {
  settings[c.dataset.set] = c.checked;
  api.set(c.dataset.set, c.checked);
}));
$$('.seg[data-seg]').forEach((seg) => $$('button', seg).forEach((b) => b.addEventListener('click', () => {
  const k = seg.dataset.seg;
  const v = k === 'idleThresholdMin' ? +b.dataset.v : b.dataset.v;
  settings[k] = v;
  api.set(k, v);
  render();
})));

let changingLanguage = false;
$$('#language-seg button').forEach((b) => b.addEventListener('click', async () => {
  if (changingLanguage || b.dataset.v === language.preference) return;
  changingLanguage = true;
  try {
    await api.i18n.setLanguage(b.dataset.v);
  } catch {
    toast(t('toast.languageSaveFailed'));
  } finally {
    changingLanguage = false;
  }
}));

// actions
function pulse(el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
$$('[data-act]').forEach((b) => b.addEventListener('click', () => {
  const act = b.dataset.act;
  pulse(b);
  if (act === 'snooze') {
    $('#snooze-sheet').classList.toggle('open');
    return;
  }
  if (act === 'bury') { sky.burst(); heroSky.burst(); toast(t('toast.bury')); }
  if (act === 'plow') toast(t('toast.plow'));
  if (act === 'clear') toast(t('toast.clear'));
  api.action(act);
}));
$$('#snooze-opts button').forEach((b) => b.addEventListener('click', () => {
  const value = b.dataset.min === 'tomorrow' ? 'tomorrow' : +b.dataset.min;
  api.action('snooze', value);
  toast(value === 'tomorrow'
    ? t('toast.snoozeTomorrow')
    : t('toast.snooze', { duration: fmtMin(value) }));
}));
$('#wake').addEventListener('click', () => { api.action('wake'); $('#snooze-sheet').classList.remove('open'); toast(t('toast.wake')); });
// The footer's brand name opens the About view; quitting stays on the tray.
// When the bento board is active it raises the sheet itself, so the plain tab
// click is only the fallback for the dark panel.
$('#about-open').addEventListener('click', () => {
  if ($('#shell').classList.contains('bento')) return;
  const tab = $('#tabs button[data-tab="about"]');
  if (tab) tab.click();
});

let toastT = 0;
function toast(msg) {
  const tEl = $('#toast');
  tEl.textContent = msg;
  tEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => tEl.classList.remove('show'), 2200);
}

// ------------------------------------------------------------------ folders
function iconCanvas(id, cssSize) {
  const c = document.createElement('canvas');
  const px = Math.round(cssSize * (window.devicePixelRatio || 2));
  c.width = c.height = px;
  drawFolderIcon(c.getContext('2d'), px, id);
  return c;
}

function buildStyles() {
  const wrap = $('#styles');
  wrap.innerHTML = '';
  for (const s of STYLES) {
    const b = document.createElement('button');
    b.className = 'style' + (s.id === styleId ? ' on' : '');
    b.appendChild(iconCanvas(s.id, 62));
    const label = document.createElement('span');
    label.textContent = t(`folderStyles.${s.id}`);
    b.appendChild(label);
    b.addEventListener('click', () => {
      styleId = s.id;
      localStorage.setItem('frost.style', styleId);
      $$('.style').forEach((x) => x.classList.toggle('on', x === b));
    });
    wrap.appendChild(b);
  }
}

async function refreshFolders() {
  const items = await api.folders.list();
  const ul = $('#folder-list');
  ul.innerHTML = '';
  $('#restore-all').style.visibility = items.length ? 'visible' : 'hidden';
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = t('folders.empty');
    ul.appendChild(li);
    return;
  }
  items.sort((a, b) => b.appliedAt - a.appliedAt);
  for (const it of items) {
    const li = document.createElement('li');
    li.appendChild(iconCanvas(it.styleId, 32));
    const meta = document.createElement('div');
    meta.className = 'meta';
    const b = document.createElement('b');
    b.textContent = it.name;
    const sm = document.createElement('small');
    // LRM marks keep the slashes in place while the rtl trick ellipsizes from the left
    sm.textContent = it.exists ? '\u200E' + it.path + '\u200E' : t('folders.missing');
    meta.append(b, sm);
    const btn = document.createElement('button');
    btn.className = 'restore';
    btn.innerHTML = '<svg><use href="#i-undo"/></svg>';
    btn.append(t('folders.restore'));
    btn.addEventListener('click', async () => {
      li.classList.add('gone');
      const r = await api.folders.restore(it.path);
      if (!r.ok) toast(t('folders.restoreFailed', { error: folderErrorText(r.error) }));
      setTimeout(refreshFolders, 300);
    });
    li.append(meta, btn);
    ul.appendChild(li);
  }
}

async function decorate(paths) {
  if (!paths.length) return;
  const drop = $('#drop');
  drop.classList.add('busy');
  try {
    const images = renderIconSet(styleId);
    const res = await api.folders.apply({ paths, styleId, images });
    const ok = res.filter((r) => r.ok).length;
    const bad = res.filter((r) => !r.ok);
    if (ok) toast(t('folders.decorated', { count: ok }));
    if (bad.length) setTimeout(() => toast(t('folders.skipped', { count: bad.length, error: folderErrorText(bad[0].error) })), ok ? 2300 : 0);
  } catch (e) {
    toast(t('folders.error', { error: e.message }));
  } finally {
    drop.classList.remove('busy');
    refreshFolders();
  }
}

const drop = $('#drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'dragend'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  const paths = [...e.dataTransfer.files].map((f) => api.folders.pathForFile(f)).filter(Boolean);
  decorate(paths);
});
// keep the window from navigating to a file dropped outside the zone
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());
$('#choose').addEventListener('click', async () => decorate(await api.folders.choose()));
$('#restore-all').addEventListener('click', async () => {
  $$('#folder-list li').forEach((li) => li.classList.add('gone'));
  await api.folders.restoreAll();
  toast(t('folders.allRestored'));
  setTimeout(refreshFolders, 300);
});

window.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.hide(); });

// snowfall: the Christmas tab raises localized toasts through this one channel,
// so its own module never touches the shared toast element directly.
window.addEventListener('snowfall:toast', (event) => {
  if (event.detail) toast(String(event.detail));
});

// ------------------------------------------------------------------ wiring
api.on('panel:state', (s) => {
  const localeChanged = adoptLanguage(s.language);
  settings = s.settings;
  runtime = s.runtime;
  if (localeChanged) {
    applyStaticTexts();
    buildStyles();
    refreshFolders();
    requestAnimationFrame(moveInk);
  }
  render();
  if (stats) renderStats();
});
api.on('panel:shown', () => {
  const sh = $('#shell');
  sh.classList.remove('enter');
  void sh.offsetWidth;
  sh.classList.add('enter');
  moveInk();
  pollStats();
});

async function pollStats() {
  try { stats = await api.stats(); renderStats(); } catch { /* ignore */ }
}
setInterval(() => { if (document.visibilityState === 'visible') pollStats(); }, 1000);

(async () => {
  const s = await api.get();
  settings = s.settings;
  runtime = s.runtime;
  adoptLanguage(s.language);
  applyStaticTexts();
  buildStyles();
  render();
  refreshFolders();
  pollStats();
  requestAnimationFrame(moveInk);
})();
