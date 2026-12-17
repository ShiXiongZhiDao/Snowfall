// snowfall: Bento panel shell.
//
// This module only re-presents the existing panel; it never owns new state and
// never replaces a control. Tiles are proxies that dispatch a click on the
// original button, so panel.js / festive / about / update keep their single
// source of truth and their existing IPC. The existing views move into a
// bottom sheet, which is why the dark upstream styling can stay untouched
// underneath bento.css.
//
// Tile shape follows the approved board exactly: a small label, a large live
// reading with an optional unit, then a short action line. Every reading is
// mirrored from the element that already owns it.
//
// The shell only receives the `bento` class after the board is built, so any
// failure here leaves the untouched dark panel fully usable.

import * as heroStateNs from './hero-state.js';

(() => {
  const api = window.frost;
  const shell = document.querySelector('#shell');
  const views = document.querySelector('#views');
  const tabs = document.querySelector('#tabs');
  const chips = document.querySelector('.chips');
  const foot = document.querySelector('.foot');
  const header = document.querySelector('.top');
  const brand = document.querySelector('.brand');
  if (!api || !shell || !views || !tabs || !chips || !foot || !header || !brand) return;

  const Hero = globalThis.SnowfallHeroState || heroStateNs;
  const t = (key, params) => api.i18n.t(key, params);
  const $ = (selector, root = document) => root.querySelector(selector);

  // SVG must be built in the SVG namespace: `createElement('svg')` yields an
  // HTML element that never renders, which showed up as empty white blocks.
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name) => document.createElementNS(SVG_NS, name);

  // The five tab titles live in one map. Full keys keep the i18n check happy,
  // which rejects a concatenated key prefix.
  const TAB_LABEL = {
    snow: 'panel.tabs.weather',
    folders: 'panel.tabs.folders',
    christmas: 'panel.tabs.christmas',
    settings: 'panel.tabs.settings',
    about: 'panel.tabs.about',
  };

  // Label + icon keys per tile. Keys live under `labelKey`/`icon` so the i18n
  // check does not read a bare `label:`/`title:` property as native untranslated
  // UI text. The action line was dropped: the board reads cleaner with a label,
  // a live value and one recognisable icon per tile.
  const TILE = {
    plow: { labelKey: 'bento.tile.plow', icon: '#i-plow' },
    clear: { labelKey: 'bento.tile.clear', icon: '#i-sparkle' },
    snooze: { labelKey: 'bento.tile.snooze', icon: '#i-moon' },
    christmas: { labelKey: 'bento.tile.christmas', icon: '#i-tree' },
    folders: { labelKey: 'bento.tile.folders', icon: '#i-folder' },
    garland: { labelKey: 'bento.tile.garland', icon: '#i-garland' },
  };

  // Icons are assembled in the SVG namespace; `createElement('svg')` would yield
  // an HTML element that never renders.
  function iconEl(href, className) {
    const svg = svgEl('svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const use = svgEl('use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    if (className) svg.classList.add(className);
    return svg;
  }

  // ---------------------------------------------------------------- tile parts
  function labelEl(key) {
    const el = document.createElement('span');
    el.className = 'bt-k';
    el.dataset.i18n = key;
    el.textContent = t(key);
    return el;
  }

  function valueEl() {
    const el = document.createElement('span');
    el.className = 'bt-v';
    return el;
  }

  // A live reading changes length ("—" to a countdown to "正在扫雪！"). The value
  // is locked to one line by CSS, so if a longer word would overflow its tile
  // the font steps down until it fits, keeping the label and icon badge fixed.
  function fitValue(el) {
    if (!el) return;
    el.style.fontSize = '';
    let size = 19;
    while (el.scrollWidth > el.clientWidth + 0.5 && size > 12) {
      size -= 0.5;
      el.style.fontSize = size + 'px';
    }
  }

  function gauge(kind, extra) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bento-tile gauge' + (extra ? ' ' + extra : '');
    button.dataset.tile = kind;
    const badge = document.createElement('span');
    badge.className = 'bt-ic';
    badge.appendChild(iconEl(TILE[kind].icon, 'bt-ic-svg'));
    button.append(badge, labelEl(TILE[kind].labelKey), valueEl());
    return button;
  }

  // ---------------------------------------------------------------- board
  const grid = document.createElement('div');
  grid.className = 'bento-grid';

  // Spotlight: kicker, title, one sentence, a badge, and a live snow-line.
  const spot = document.createElement('button');
  spot.type = 'button';
  spot.className = 'bento-tile spot';
  spot.dataset.tile = 'bury';

  const spotText = document.createElement('span');
  spotText.className = 'bt-text';
  const spotKicker = document.createElement('span');
  spotKicker.className = 'bt-k';
  const spotLabel = document.createElement('b');
  const spotHint = document.createElement('small');
  spotText.append(spotKicker, spotLabel, spotHint);

  const spotBadge = document.createElement('span');
  spotBadge.className = 'bt-badge';
  const spotIcon = iconEl('#i-flake');
  spotBadge.appendChild(spotIcon);

  // The six states of the weather card: copy and icon are set by applyHero()
  // from the shared hero-state rules, so no data-i18n attribute stays behind.
  const HERO_ICON = {
    off: '#i-moon',
    snoozed: '#i-moon',
    blizzard: '#i-storm',
    heavy: '#i-cloud',
    light: '#i-snow',
    calm: '#i-flake',
  };
  let heroStateName = 'calm';
  let heroEnabled = true;
  let heroSnoozedUntil = 0;
  let heroBuryUntil = 0;
  let heroFlakes = 0;
  let heroSwapTimer = null;
  const HERO_FADE_MS = 160;

  function paintHeroCopy() {
    const key = (part) => `bento.hero.${part}.${heroStateName}`;
    spotKicker.textContent = t(key('kicker'));
    spotLabel.textContent = t(key('title'));
    spotHint.textContent = t(key('subtitle'));
  }

  function paintHeroIdentity() {
    const use = spotIcon.querySelector('use');
    const href = HERO_ICON[heroStateName] || HERO_ICON.calm;
    if (use) use.setAttribute('href', href);
    paintHeroCopy();
  }

  function applyHero(next) {
    const changed = !!next && next !== heroStateName;
    if (!changed) {
      // The periodic refresh only keeps copy/icon in step; it never replays the fade.
      if (heroSwapTimer === null) paintHeroIdentity();
      return;
    }
    heroStateName = next;
    // The card colours start easing toward the new state at once, while the
    // old copy and icon fade out before the new ones fade back in.
    spot.dataset.state = heroStateName;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      if (heroSwapTimer !== null) { clearTimeout(heroSwapTimer); heroSwapTimer = null; }
      spot.classList.remove('hero-fading');
      paintHeroIdentity();
      return;
    }
    spot.classList.add('hero-fading');
    if (heroSwapTimer !== null) clearTimeout(heroSwapTimer);
    heroSwapTimer = setTimeout(() => {
      heroSwapTimer = null;
      paintHeroIdentity();
      spot.classList.remove('hero-fading');
    }, HERO_FADE_MS);
  }

  // The snow-line is decorative, so it is hidden from assistive tech; it renders
  // the recent drift depth so the spotlight has a live texture, not a fake curve.
  const spark = svgEl('svg');
  spark.classList.add('bt-spark');
  spark.setAttribute('aria-hidden', 'true');
  spark.setAttribute('viewBox', '0 0 300 40');
  spark.setAttribute('preserveAspectRatio', 'none');
  const sparkPath = svgEl('path');
  sparkPath.setAttribute('fill', 'none');
  sparkPath.setAttribute('stroke', '#5fa7c9');
  sparkPath.setAttribute('stroke-width', '1.4');
  spark.appendChild(sparkPath);

  spot.append(spotText, spotBadge, spark);

  const folders = gauge('folders', 'span2');
  const folderValue = $('.bt-v', folders);
  const folderUnit = document.createElement('small');
  folderUnit.dataset.i18n = 'bento.tile.dressed';
  folderUnit.textContent = t('bento.tile.dressed');
  const folderCount = document.createTextNode('0');
  folderValue.append(folderCount, folderUnit);
  // The bar sits at the bottom edge of the tile.
  const folderBar = document.createElement('span');
  folderBar.className = 'bt-mini';
  const folderFill = document.createElement('i');
  folderBar.appendChild(folderFill);
  folders.appendChild(folderBar);

  const garland = gauge('garland', 'span2 dark');
  // The dark card reads "暖白 中号" — a large colour name with a small size
  // qualifier right after it — rather than a joined "暖白 · 中" line, so the
  // value is split into a text node plus a trailing <small>.
  const garlandValue = $('.bt-v', garland);
  const garlandText = document.createTextNode('');
  const garlandSize = document.createElement('small');
  garlandValue.append(garlandText, garlandSize);
  const garlandActs = document.createElement('span');
  garlandActs.className = 'bt-acts';
  const garlandTwinkle = document.createElement('span');
  const garlandCount = document.createElement('span');
  garlandTwinkle.className = 'bt-chip';
  garlandCount.className = 'bt-chip';
  garlandActs.append(garlandTwinkle, garlandCount);
  garland.appendChild(garlandActs);

  grid.append(
    spot,
    gauge('plow'),
    gauge('clear'),
    gauge('snooze'),
    gauge('christmas'),
    folders,
    garland,
  );

  // ---------------------------------------------------------------- dock
  const dock = document.createElement('div');
  dock.className = 'bento-dock';

  // The label lives on its own span: panel.js re-applies every [data-i18n]
  // node via textContent, which would wipe an icon sitting next to it.
  function dockButton(key, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.appendChild(iconEl(icon));
    const label = document.createElement('span');
    label.dataset.i18n = key;
    label.textContent = t(key);
    button.appendChild(label);
    return button;
  }

  const toBury = dockButton('bento.dock.bury', '#i-cloud');
  const toPlow = dockButton('bento.dock.plow', '#i-plow');
  const toSettings = dockButton('bento.dock.settings', '#i-gear');
  toSettings.classList.add('primary');
  dock.append(toBury, toPlow, toSettings);

  // ---------------------------------------------------------------- sheet
  const scrim = document.createElement('div');
  scrim.className = 'bento-scrim';

  const sheet = document.createElement('section');
  sheet.className = 'bento-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.hidden = true;
  sheet.inert = true;

  const bar = document.createElement('div');
  bar.className = 'bento-bar';
  const grab = document.createElement('span');
  grab.className = 'bento-grab';
  const sheetTitle = document.createElement('b');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'bento-close';
  closeBtn.dataset.i18nAriaLabel = 'bento.close';
  closeBtn.setAttribute('aria-label', t('bento.close'));
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  bar.append(grab, sheetTitle, closeBtn);

  sheet.append(bar, views, foot);

  // #tabs stays where it is: panel.js and update/panel.js both switch views by
  // clicking those buttons, and a tab strip inside the sheet would reintroduce
  // the persistent nav the board replaces. bento.css hides it; it remains a
  // programmatic switch, not a visible control.

  header.insertAdjacentElement('afterend', grid);
  grid.insertAdjacentElement('afterend', dock);
  shell.append(scrim, sheet);

  shell.classList.add('bento');

  // ---------------------------------------------------------------- sheet flow
  let lastFocus = null;

  function openSheet(name) {
    lastFocus = document.activeElement;
    // Lay the sheet out first: panel.js measures the tab ink rects the moment
    // the tab click lands, and a hidden parent would report zero widths.
    sheet.inert = false;
    sheet.hidden = false;
    // Force a layout read so the slide-up transition runs from the closed
    // position instead of jumping.
    void sheet.offsetHeight;
    shell.classList.add('sheet-open');
    const tab = $(`#tabs button[data-tab="${name}"]`, shell);
    if (tab && !tab.classList.contains('on')) tab.click();
    sheetTitle.dataset.i18n = TAB_LABEL[name];
    sheetTitle.textContent = t(TAB_LABEL[name]);
    // A view keeps the scroll offset it had while hidden, and a hidden view has
    // zero height, so it can sit pinned near the bottom and open with its
    // headline controls (e.g. the Christmas action tiles) scrolled out of sight.
    // Every sheet open starts at the top of its view.
    const view = $(`.view[data-view="${name}"]`, shell);
    if (view) view.scrollTop = 0;
    closeBtn.focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!shell.classList.contains('sheet-open')) return;
    shell.classList.remove('sheet-open');
    // `inert` immediately takes the sheet out of the tab order and the
    // accessibility tree; `hidden` lands after the slide-out so the transition
    // still plays.
    sheet.inert = true;
    clearTimeout(closeSheet._t);
    closeSheet._t = setTimeout(() => {
      if (!shell.classList.contains('sheet-open')) sheet.hidden = true;
    }, 320);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  closeBtn.addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);

  // panel.js hides the whole panel on Escape; inside the sheet Escape closes
  // the sheet first, so a reader never loses the panel by accident.
  window.addEventListener('keydown', (event) => {
    if (!shell.classList.contains('sheet-open')) return;
    if (event.key === 'Escape') {
      event.stopImmediatePropagation();
      event.preventDefault();
      closeSheet();
      return;
    }
    if (event.key !== 'Tab') return;
    // Only the active view is on screen; the others are opacity:0 but still
    // report a rect, so filtering by rect alone would let Tab land on a control
    // the reader cannot see.
    const activeView = $('.view.on', views) || sheet;
    const reachable = [...activeView.querySelectorAll('button, input, [href], select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0 && !el.disabled);
    const last = reachable.length ? reachable[reachable.length - 1] : closeBtn;
    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      closeBtn.focus({ preventScroll: true });
    } else if (event.shiftKey && (document.activeElement === closeBtn || !sheet.contains(document.activeElement))) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    }
  }, true);

  // ---------------------------------------------------------------- tiles act as proxies
  const proxy = (kind, act, done) => {
    const button = $(`[data-tile="${kind}"]`, grid);
    button.addEventListener('click', () => {
      const source = $(`[data-act="${act}"]`, shell);
      if (source) source.click();
      if (done) done();
    });
    return button;
  };

  // The spotlight is the weather card: its tap follows the state (off wakes the
  // switch, snoozed resumes, otherwise it starts a blizzard).
  spot.addEventListener('click', () => {
    const action = Hero.heroAction(Hero.heroState(heroFacts()));
    if (action === 'enable') {
      if (enabledSwitch) enabledSwitch.click();
    } else if (action === 'wake') {
      const wakeBtn = $('#wake', shell);
      if (wakeBtn) wakeBtn.click();
      else api.action('wake');
    } else {
      const source = $('[data-act="bury"]', shell);
      if (source) source.click();
    }
  });
  proxy('plow', 'plow');
  proxy('clear', 'clear');

  // Snooze is navigation, not a toggle: the upstream button expands a sheet
  // inside the weather view, and a second tap would collapse what the reader
  // just opened. The board opens the weather sheet with the options expanded,
  // so a repeated tap is idempotent.
  proxy('snooze', 'snooze', () => {
    openSheet('snow');
    const options = $('#snooze-sheet', shell);
    if (options) options.classList.add('open');
  });

  // The Christmas tile is the mode switch itself: a tap toggles the same hidden
  // checkbox the Christmas view uses. The garland tile still opens the full
  // Christmas sheet.
  $(`[data-tile="christmas"]`, grid).addEventListener('click', () => {
    const toggle = $('#festive-enabled', shell);
    if (toggle) toggle.click();
  });
  folders.addEventListener('click', () => openSheet('folders'));
  garland.addEventListener('click', () => openSheet('christmas'));

  toBury.addEventListener('click', () => {
    const source = $('[data-act="bury"]', shell);
    if (source) source.click();
  });
  toPlow.addEventListener('click', () => {
    const source = $('[data-act="plow"]', shell);
    if (source) source.click();
  });
  toSettings.addEventListener('click', () => openSheet('settings'));

  // The board has no spare button for About, and the sheet head only holds
  // title + close, so the brand block carries it: the app mark opening the app
  // page is the least surprising home, and it adds no control to the board.
  brand.setAttribute('role', 'button');
  brand.setAttribute('tabindex', '0');
  brand.dataset.i18nAriaLabel = 'panel.tabs.about';
  brand.setAttribute('aria-label', t('panel.tabs.about'));
  brand.classList.add('bt-brand-btn');
  brand.addEventListener('click', () => openSheet('about'));
  brand.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openSheet('about');
  });

  // The sheet footer carries the same door: panel.js switches the view, but only
  // this module can raise the sheet and retitle it.
  const footerAbout = $('#about-open', shell);
  if (footerAbout) footerAbout.addEventListener('click', () => openSheet('about'));

  // The status dot in front of the brand was removed with the rest of the
  // header chrome; the switch itself is the only on/off signal now.
  const enabledSwitch = $('#enabled', shell);
  const flakesSource = $('#st-flakes', shell);

  // ---------------------------------------------------------------- weather card
  // The card follows the same facts the header status already uses: the switch,
  // the snooze deadline, the running blizzard and the airborne flake count.
  function heroFacts() {
    return {
      enabled: heroEnabled,
      snoozedUntil: heroSnoozedUntil,
      buryUntil: heroBuryUntil,
      flakes: heroFlakes,
      now: Date.now(),
    };
  }
  function readFlakes() {
    if (!flakesSource) return;
    const raw = (flakesSource.textContent || '').trim();
    if (!raw || raw === '—') return;
    // The header formats large counts compactly ("1.2K"), so multiply back.
    const compact = /^([\d.]+)\s*[kK]$/.exec(raw);
    const value = compact ? Number(compact[1]) * 1000 : Number(raw.replace(/[^\d.]/g, ''));
    if (Number.isFinite(value)) heroFlakes = value;
  }
  function refreshHero() {
    applyHero(Hero.heroState(heroFacts()));
  }

  // ---------------------------------------------------------------- live mirrors
  // Every reading follows the element that already owns it instead of polling
  // settings or re-deriving the value.
  const plowValue = $(`[data-tile="plow"] .bt-v`, grid);
  const clearValue = $(`[data-tile="clear"] .bt-v`, grid);
  const snoozeTile = $(`[data-tile="snooze"]`, grid);
  const snoozeValue = $('.bt-v', snoozeTile);
  const christmasValue = $(`[data-tile="christmas"] .bt-v`, grid);

  const plowSource = $('#st-plow', shell);
  const depthSource = $('#st-depth-val', shell);
  const festiveSwitch = $('#festive-enabled', shell);
  const presetRow = $('#festive-presets', shell);
  const sizeRow = $('#festive-sizes', shell);
  const twinkleSwitch = $('#festive-twinkle', shell);
  const garlandCountSource = $('#fc-garlands', shell);
  const folderList = $('#folder-list', shell);

  // The drift reading is a text node BEFORE its unit, so a value write never
  // lands on the unit element itself (assigning nodeValue to an element is a
  // no-op).
  const clearText = document.createTextNode(t('bento.tile.idle'));
  const clearUnit = document.createElement('small');
  clearUnit.dataset.i18n = 'units.centimeters';
  clearUnit.textContent = t('units.centimeters');
  clearValue.append(clearText, clearUnit);

  function mirrorPlow() {
    if (!plowSource) return;
    const text = (plowSource.textContent || '').trim();
    // The status line spells the plowing state as a sentence; the tile uses its
    // own short word so it reads as a gauge value rather than a wrapped phrase.
    const plowing = text && text === t('panel.status.plowing');
    plowValue.textContent = plowing ? t('bento.tile.plowing') : (text || t('bento.tile.idle'));
    fitValue(plowValue);
  }

  function mirrorDepth() {
    if (!depthSource) return;
    clearText.nodeValue = (depthSource.textContent || '').trim() || t('bento.tile.idle');
    fitValue(clearValue);
    depth.push(Number((depthSource.textContent || '0').replace(/[^\d.]/g, '')) || 0);
    if (depth.length > DEPTH_POINTS) depth.shift();
    paintSpark();
  }

  function mirrorChristmas() {
    if (!festiveSwitch) return;
    christmasValue.textContent = festiveSwitch.checked ? t('bento.tile.on') : t('bento.tile.off');
  }

  // The single user-visible Christmas switch runs through main's
  // `setFestiveMode`, which pushes `panel:state` with a `festive` snapshot — it
  // does not emit `festive:state`. `checked` is also a property, not an
  // attribute, so a MutationObserver on attributes never sees a programmatic
  // change. Reading the pushed snapshot is the only reliable sync.
  function adoptFestive(state) {
    if (!state) return;
    const on = state.enabled === true;
    christmasValue.textContent = on ? t('bento.tile.on') : t('bento.tile.off');
    if (festiveSwitch) festiveSwitch.checked = on;
  }
  if (typeof api.festive.getState === 'function') {
    api.festive.getState().then(adoptFestive).catch(() => {});
  }

  function mirrorGarland() {
    const preset = presetRow && $('button.on span', presetRow);
    const size = sizeRow && $('button.on', sizeRow);
    garlandText.nodeValue = preset ? preset.textContent : t('bento.tile.idle');
    garlandSize.textContent = size ? size.textContent : '';
    if (twinkleSwitch) {
      garlandTwinkle.textContent = t('bento.tile.twinkleState', {
        state: twinkleSwitch.checked ? t('bento.tile.on') : t('bento.tile.off'),
      });
    }
    if (garlandCountSource) {
      // The chip reads like a count of hung garlands, not a sentence, so it uses
      // its own short key instead of the full status sentence.
      const count = Number(garlandCountSource.textContent) || 0;
      garlandCount.textContent = t('bento.tile.garlandCount', { count });
    }
  }

  function mirrorFolders() {
    if (!folderList) return;
    const count = folderList.querySelectorAll('li:not(.empty)').length;
    folderCount.nodeValue = String(count);
    // The bar is a decorative gauge: eight is the number of supplied styles,
    // so a full bar reads as "the whole set is dressed".
    folderFill.style.width = Math.min(100, (count / 8) * 100) + '%';
  }

  // Snooze has no value in the DOM, so the board keeps the deadline it already
  // receives and ticks the remaining time itself.
  let snoozedUntil = 0;
  const twoDigit = new Intl.NumberFormat(api.i18n.locale(), {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  function mirrorSnooze() {
    const snoozing = snoozedUntil > Date.now();
    snoozeTile.classList.toggle('on', snoozing);
    if (!snoozing) {
      snoozeValue.textContent = t('bento.tile.idle');
    } else {
      const left = Math.max(0, snoozedUntil - Date.now());
      const m = Math.floor(left / 60000);
      const s = Math.floor((left % 60000) / 1000);
      snoozeValue.textContent = [m, twoDigit.format(s)].join(':');
    }
  }

  // ---------------------------------------------------------------- snow-line
  // The spotlight's curve is the recent drift depth, so the shape is real data
  // rather than a decorative squiggle. An empty history draws a flat line.
  const DEPTH_POINTS = 24;
  const depth = [];
  const SPARK_W = 300;
  const SPARK_H = 40;

  function paintSpark() {
    if (depth.length < 2) {
      sparkPath.setAttribute('d', `M0 ${SPARK_H / 2} L${SPARK_W} ${SPARK_H / 2}`);
      return;
    }
    const max = Math.max(...depth, 0.1);
    const step = SPARK_W / (DEPTH_POINTS - 1);
    const offset = DEPTH_POINTS - depth.length;
    const points = depth.map((value, i) => {
      const x = (i + offset) * step;
      const y = SPARK_H - 4 - (value / max) * (SPARK_H - 12);
      return `${Math.round(x)} ${Math.round(y)}`;
    });
    sparkPath.setAttribute('d', 'M' + points.join(' L'));
  }

  const watch = (node, fn, options) => {
    if (!node) return;
    new MutationObserver(fn).observe(node, options);
    fn();
  };

  watch(plowSource, mirrorPlow, { childList: true, characterData: true, subtree: true });
  watch(depthSource, mirrorDepth, { childList: true, characterData: true, subtree: true });
  watch(flakesSource, () => { readFlakes(); refreshHero(); }, { childList: true, characterData: true, subtree: true });
  watch(festiveSwitch, mirrorChristmas, { attributes: true, attributeFilter: ['checked'] });
  watch(presetRow, mirrorGarland, { subtree: true, childList: true, attributeFilter: ['class'] });
  watch(sizeRow, mirrorGarland, { subtree: true, childList: true, attributeFilter: ['class'] });
  watch(twinkleSwitch, mirrorGarland, { attributes: true, attributeFilter: ['checked'] });
  watch(garlandCountSource, mirrorGarland, { childList: true, characterData: true, subtree: true });
  watch(folderList, mirrorFolders, { childList: true, subtree: true });

  // Tiles write their values imperatively, so a live language switch would leave
  // them in the previous locale — panel.js only re-applies nodes that carry
  // data-i18n. Re-running every mirror once a new locale arrives fixes that.
  let lastLocale = api.i18n.locale();
  api.on('panel:state', (state) => {
    const runtime = state && state.runtime ? state.runtime : null;
    snoozedUntil = runtime ? Number(runtime.snoozedUntil) || 0 : 0;
    heroSnoozedUntil = snoozedUntil;
    heroBuryUntil = runtime ? Number(runtime.buryUntil) || 0 : 0;
    if (state && state.settings) heroEnabled = state.settings.enabled !== false;
    // setFestiveMode pushes the Christmas snapshot on this channel.
    if (state && state.festive) adoptFestive(state.festive);
    refreshHero();
    const locale = api.i18n.locale();
    if (locale !== lastLocale) {
      lastLocale = locale;
      clearUnit.textContent = t('units.centimeters');
      folderUnit.textContent = t('bento.tile.dressed');
      mirrorPlow();
      mirrorDepth();
      mirrorFolders();
      mirrorSnooze();
      paintHeroCopy();
      // Re-translate the Christmas tile without re-reading its state, so a
      // locale switch never flips it to the wrong word.
      if (state && state.festive) adoptFestive(state.festive);
      else mirrorChristmas();
      return;
    }
    mirrorSnooze();
  });
  mirrorSnooze();
  setInterval(() => {
    mirrorSnooze();
    // A snooze or blizzard can expire without a panel:state push.
    refreshHero();
  }, 1000);
  refreshHero();

  // update/panel.js flags the hidden Settings tab; the dock mirrors the dot.
  const settingsTab = $('#tabs button[data-tab="settings"]', shell);
  if (settingsTab) {
    const mirrorDot = () => toSettings.classList.toggle('dot', settingsTab.classList.contains('update-dot'));
    new MutationObserver(mirrorDot).observe(settingsTab, { attributes: true, attributeFilter: ['class'] });
    mirrorDot();
  }

  // update/panel.js registers its own onOpenSettings handler first, and that
  // handler scrolls to the update card while the sheet is still collapsed — a
  // zero height view cannot scroll, so the card stayed off screen. Opening the
  // sheet here and re-running the scroll afterwards fixes the ordering.
  if (api.update && typeof api.update.onOpenSettings === 'function') {
    api.update.onOpenSettings(() => {
      openSheet('settings');
      const card = $('[data-update-card]', shell);
      const view = card && card.closest('.view');
      if (!view) return;
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      requestAnimationFrame(() => view.scrollTo({ top: view.scrollHeight, behavior }));
    });
  }
})();
