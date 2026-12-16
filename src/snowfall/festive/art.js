(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveArt = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: original festive art. Every shape is drawn from code: no image
  // files, no fonts, no third-party assets. The visual language follows the
  // existing snow — soft gradients, a cool shade side, one highlight, and a
  // contact shadow so each object reads as resting on a surface.

  const ART = Object.freeze({
    snowCore: '#ffffff',
    snowLight: '#f4f9ff',
    snowMid: '#dfecfa',
    snowShade: '#b8cee7',
    snowContact: 'rgba(23, 38, 62, 0.26)',
    santaRed: '#d63a45',
    santaRedDeep: '#a72933',
    santaWhite: '#fff5f2',
    santaSkin: '#f6c9a8',
    santaSkinShade: '#e0ab8b',
    santaGold: '#ffce6a',
    giftWrap: '#ff6b6b',
    giftRibbon: '#ffe9a8',
    giftRibbonDeep: '#dcb04f',
    evergreenDeep: '#1e4d39',
  });

  function hexToRgba(hex, alpha) {
    const value = String(hex || '').replace('#', '');
    if (value.length !== 6) return 'rgba(255, 231, 189, ' + alpha + ')';
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function roundRectPath(g, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.lineTo(x + w - radius, y);
    g.quadraticCurveTo(x + w, y, x + w, y + radius);
    g.lineTo(x + w, y + h - radius);
    g.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    g.lineTo(x + radius, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - radius);
    g.lineTo(x, y + radius);
    g.quadraticCurveTo(x, y, x + radius, y);
    g.closePath();
  }

  /** A round snow body: cool limb, bright core, single warm highlight. */
  function drawSnowBody(g, x, y, r) {
    if (!(r > 0)) return;
    const grad = g.createRadialGradient(x - r * 0.42, y - r * 0.48, Math.max(0.5, r * 0.15), x, y, r * 1.06);
    grad.addColorStop(0, ART.snowCore);
    grad.addColorStop(0.55, ART.snowLight);
    grad.addColorStop(0.82, ART.snowMid);
    grad.addColorStop(1, ART.snowShade);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(126, 158, 196, 0.5)';
    g.lineWidth = Math.max(0.7, r * 0.1);
    g.beginPath();
    g.arc(x, y, r * 0.92, Math.PI * 0.18, Math.PI * 0.82);
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.ellipse(x - r * 0.34, y - r * 0.42, r * 0.33, r * 0.2, -0.5, 0, Math.PI * 2);
    g.fill();
  }

  /** Soft contact shadow; keeps objects from looking pasted on. */
  function drawContactShadow(g, x, y, width, alpha) {
    const a = Number.isFinite(alpha) ? alpha : 1;
    const half = Math.max(2, width * 0.5);
    const grad = g.createRadialGradient(x, y, 1, x, y, half);
    grad.addColorStop(0, 'rgba(23, 38, 62, ' + 0.3 * a + ')');
    grad.addColorStop(0.62, 'rgba(23, 38, 62, ' + 0.11 * a + ')');
    grad.addColorStop(1, 'rgba(23, 38, 62, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, half, Math.max(1.6, half * 0.28), 0, 0, Math.PI * 2);
    g.fill();
  }

  function drawEye(g, x, y, r) {
    const radius = Math.max(0.9, r);
    g.fillStyle = '#2b3a4d';
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.beginPath();
    g.arc(x - radius * 0.3, y - radius * 0.35, Math.max(0.4, radius * 0.35), 0, Math.PI * 2);
    g.fill();
  }

  function drawSnowball(g, opts) {
    const x = opts.x;
    const y = opts.y;
    const radius = opts.radius;
    if (!(radius > 0)) return;
    if (opts.resting !== false) drawContactShadow(g, x, y + radius * 0.94, radius * 1.9, 0.85);
    drawSnowBody(g, x, y, radius);
    g.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + radius;
      g.beginPath();
      g.arc(x + Math.cos(a) * radius * 0.54, y + Math.sin(a) * radius * 0.5, Math.max(0.6, radius * 0.09), 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawSnowman(g, opts) {
    const x = opts.x;
    const y = opts.y;
    const alpha = Number.isFinite(opts.alpha) ? opts.alpha : 1;
    if (!(alpha > 0)) return;
    const radii = opts.radii || [12, 9, 7];
    const bottomR = radii[0];
    const midR = radii[1];
    const topR = radii[2];
    const bottomY = y;
    const midY = bottomY - bottomR - midR * 0.84;
    const topY = midY - midR - topR * 0.82;
    g.save();
    g.globalAlpha = alpha;
    drawContactShadow(g, x, bottomY + bottomR * 0.9, bottomR * 2.3, 0.9);
    drawSnowBody(g, x, bottomY, bottomR);
    drawSnowBody(g, x, midY, midR);
    drawSnowBody(g, x, topY, topR);
    // scarf
    g.fillStyle = ART.santaRed;
    roundRectPath(g, x - midR * 0.95, midY - midR * 0.46, midR * 1.9, midR * 0.4, midR * 0.2);
    g.fill();
    g.fillStyle = ART.santaRedDeep;
    g.beginPath();
    g.moveTo(x + midR * 0.5, midY - midR * 0.2);
    g.lineTo(x + midR * 0.86, midY + midR * 0.9);
    g.lineTo(x + midR * 0.5, midY + midR * 0.9);
    g.lineTo(x + midR * 0.24, midY - midR * 0.2);
    g.closePath();
    g.fill();
    // face
    drawEye(g, x - topR * 0.33, topY - topR * 0.12, topR * 0.14);
    drawEye(g, x + topR * 0.33, topY - topR * 0.12, topR * 0.14);
    g.fillStyle = '#ff9a4d';
    g.beginPath();
    g.moveTo(x, topY + topR * 0.02);
    g.lineTo(x + topR * 0.54, topY + topR * 0.17);
    g.lineTo(x, topY + topR * 0.32);
    g.closePath();
    g.fill();
    // buttons
    g.fillStyle = 'rgba(60, 78, 100, 0.72)';
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.arc(x, midY + midR * (0.08 + i * 0.3), Math.max(0.7, midR * 0.1), 0, Math.PI * 2);
      g.fill();
    }
    // twig arms
    g.strokeStyle = ART.evergreenDeep;
    g.lineWidth = Math.max(1, midR * 0.13);
    g.beginPath();
    g.moveTo(x - midR * 0.85, midY + midR * 0.06);
    g.lineTo(x - midR * 1.6, midY - midR * 0.4);
    g.moveTo(x + midR * 0.85, midY + midR * 0.06);
    g.lineTo(x + midR * 1.55, midY - midR * 0.44);
    g.stroke();
    g.restore();
  }

  function drawGiftBox(g, opts) {
    const x = opts.x;
    const y = opts.y;
    const size = opts.size;
    const alpha = Number.isFinite(opts.alpha) ? opts.alpha : 1;
    const opened = Number.isFinite(opts.opened) ? opts.opened : 0;
    if (!(alpha > 0) || !(size > 0)) return;
    const colors = opts.colors || {};
    const body = colors.body || ART.giftWrap;
    const ribbon = colors.ribbon || ART.giftRibbon;
    const w = size;
    const h = size * 0.86;
    const x0 = x - w / 2;
    const y0 = y - h / 2;
    g.save();
    g.globalAlpha = alpha;
    drawContactShadow(g, x, y + h * 0.66, w * 1.6, 0.85);
    const shade = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
    shade.addColorStop(0, hexToRgba('#ffffff', 0.24));
    shade.addColorStop(0.55, hexToRgba('#000000', 0));
    shade.addColorStop(1, hexToRgba('#000000', 0.22));
    g.fillStyle = body;
    roundRectPath(g, x0, y0, w, h, size * 0.12);
    g.fill();
    g.fillStyle = shade;
    roundRectPath(g, x0, y0, w, h, size * 0.12);
    g.fill();
    g.fillStyle = ribbon;
    g.fillRect(x - w * 0.11, y0, w * 0.22, h);
    g.fillRect(x0, y0 + h * 0.4, w, h * 0.18);
    const lift = opened * size * 0.45;
    g.fillStyle = body;
    roundRectPath(g, x0 - w * 0.05, y0 - h * 0.2 - lift, w * 1.1, h * 0.26, size * 0.1);
    g.fill();
    g.fillStyle = ribbon;
    g.fillRect(x - w * 0.11, y0 - h * 0.2 - lift, w * 0.22, h * 0.26);
    g.strokeStyle = ribbon;
    g.lineWidth = Math.max(1, size * 0.09);
    g.beginPath();
    g.ellipse(x - size * 0.15, y0 - h * 0.32 - lift, size * 0.15, size * 0.1, -0.4, 0, Math.PI * 2);
    g.ellipse(x + size * 0.15, y0 - h * 0.32 - lift, size * 0.15, size * 0.1, 0.4, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  /**
   * One fairy-light bulb hanging from a wire: a short pendant drops from the
   * wire point `(x, y)`, then a socket and the glass envelope point downwards.
   * The bulb must sit *below* the cord — drawn on the cord it reads as a bead
   * threaded on a string, which is not what a garland looks like.
   */
  function drawBulb(g, x, y, radius, color, brightness) {
    const level = Number.isFinite(brightness) ? Math.max(0.12, Math.min(1, brightness)) : 1;
    const r = Math.max(1.4, radius);
    const drop = r * 0.5;                    // pendant between cord and socket
    const socketH = r * 0.62;
    const socketW = r * 0.5;
    const socketTop = y + drop;
    const glassY = socketTop + socketH + r * 1.02;
    const glassRX = r * 0.92;
    const glassRY = r * 1.12;

    // halo: scales with brightness, so a dim bulb looks almost unlit
    const haloRadius = r * (3.2 + 3.2 * level);
    const halo = g.createRadialGradient(x, glassY, 0, x, glassY, haloRadius);
    halo.addColorStop(0, hexToRgba(color, 0.55 * level));
    halo.addColorStop(0.35, hexToRgba(color, 0.22 * level));
    halo.addColorStop(0.7, hexToRgba(color, 0.07 * level));
    halo.addColorStop(1, hexToRgba(color, 0));
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, glassY, haloRadius, 0, Math.PI * 2);
    g.fill();

    // pendant wire from the cord down to the socket
    g.strokeStyle = 'rgba(150, 176, 202, 0.7)';
    g.lineWidth = Math.max(0.6, r * 0.12);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, socketTop);
    g.stroke();

    // socket, a small metal collar under the pendant
    g.fillStyle = 'rgba(86, 104, 128, 0.88)';
    g.beginPath();
    g.roundRect
      ? g.roundRect(x - socketW / 2, socketTop, socketW, socketH, r * 0.16)
      : g.rect(x - socketW / 2, socketTop, socketW, socketH);
    g.fill();

    // glass envelope: an ovoid with the wet, warm look of a lit bulb
    const glass = g.createRadialGradient(x - r * 0.3, glassY - r * 0.35, r * 0.1, x, glassY, r * 1.15);
    glass.addColorStop(0, hexToRgba('#ffffff', 0.9 * level + 0.1));
    glass.addColorStop(0.4, hexToRgba(color, 0.72 * level + 0.28));
    glass.addColorStop(1, hexToRgba(color, 0.5 * level + 0.2));
    g.fillStyle = glass;
    g.beginPath();
    g.ellipse(x, glassY, glassRX, glassRY, 0, 0, Math.PI * 2);
    g.fill();

    // filament: a short hot line in the middle
    if (level > 0.35) {
      g.strokeStyle = hexToRgba('#fffbe8', 0.55 * level);
      g.lineWidth = Math.max(0.7, r * 0.2);
      g.beginPath();
      g.moveTo(x - r * 0.22, glassY + r * 0.1);
      g.quadraticCurveTo(x, glassY - r * 0.42, x + r * 0.22, glassY + r * 0.1);
      g.stroke();
    }

    // specular highlight so the glass looks glassy
    g.fillStyle = hexToRgba('#ffffff', 0.55 + 0.35 * level);
    g.beginPath();
    g.ellipse(x - r * 0.3, glassY - r * 0.42, r * 0.22, r * 0.3, -0.4, 0, Math.PI * 2);
    g.fill();
  }

  /** Where a bulb's glass centre lies for a given cord point; export-free helper. */
  function bulbGlassY(cordY, radius) {
    const r = Math.max(1.4, radius);
    return cordY + r * 0.5 + r * 0.62 + r * 1.02;
  }

  /**
   * A garland: a slack wire through the node path with fairy lights spaced along
   * it. Every bulb twinkles on its own phase and a slow wave travels down the
   * string, so it reads as a lit garland rather than a dotted line.
   */
  function drawGarland(g, nodes, colors, opts) {
    const options = opts || {};
    if (!nodes || nodes.length < 2) return;
    const alpha = Number.isFinite(options.alpha) ? options.alpha : 1;
    if (!(alpha > 0)) return;
    const time = Number.isFinite(options.time) ? options.time : 0;
    const bulbSpacing = Number.isFinite(options.bulbSpacing) ? options.bulbSpacing : 32;
    const bulbRadius = Number.isFinite(options.bulbRadius) ? options.bulbRadius : 5.6;
    const glow = options.glow !== false;
    const twinkle = options.twinkle !== false;
    g.save();
    g.globalAlpha = alpha;

    // the wire: two passes so it looks like a cord with a soft edge
    g.strokeStyle = 'rgba(150, 176, 202, 0.5)';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) g.lineTo(nodes[i].x, nodes[i].y);
    g.stroke();
    g.strokeStyle = 'rgba(226, 238, 250, 0.62)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) g.lineTo(nodes[i].x, nodes[i].y);
    g.stroke();

    const palette = colors && colors.length ? colors : ['#ffe7bd'];
    let travelled = 0;
    let nextBulb = bulbSpacing * 0.5;
    let bulbIndex = 0;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const segment = Math.hypot(b.x - a.x, b.y - a.y);
      while (travelled + segment >= nextBulb) {
        const t = segment > 0 ? (nextBulb - travelled) / segment : 0;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const color = palette[bulbIndex % palette.length];

        // Each bulb owns both a phase and a slightly different rate, so the
        // string never blinks as one unit: at any moment some bulbs flare and
        // others sit in a soft glow. The floor keeps every bulb visibly lit —
        // a real string twinkles, it does not switch off.
        let level = 1;
        if (twinkle) {
          const rate = 2.3 + (bulbIndex % 5) * 0.42;
          const wave = Math.sin(time * rate + bulbIndex * 1.45);
          const drift = Math.sin(time * 0.53 + bulbIndex * 0.62 + 1.1);
          const mix = wave * 0.72 + drift * 0.28;
          level = 0.3 + 0.7 * (0.5 + 0.5 * mix);
        }
        if (glow) {
          drawBulb(g, x, y, bulbRadius * (0.9 + 0.2 * level), color, level);
        } else {
          // no halo on battery: the bulb still hangs under the cord
          const gy = bulbGlassY(y, bulbRadius);
          g.fillStyle = color;
          g.beginPath();
          g.ellipse(x, gy, bulbRadius * 0.7, bulbRadius * 0.86, 0, 0, Math.PI * 2);
          g.fill();
        }
        bulbIndex++;
        nextBulb += bulbSpacing;
      }
      travelled += segment;
    }
    g.restore();
  }

  // ------------------------------------------------------------- Santa's team
  // Wintermas-inspired composition. The whole team is drawn in one compact
  // coordinate space of roughly 214 x 57 units with the origin at the sleigh's
  // centre: the sleigh spans about -41..36, Santa rises to -39, and three
  // bounding reindeer trail ahead at x = 61, 105 and 148, climbing slightly as
  // a team in mid-leap climbs across the sky. Callers only pass position, time
  // and tilt; everything else is sized for this scale.

  /** Vertical metallic gold gradient used by rims, runners and scrollwork. */
  function goldGradient(g, y0, y1) {
    const grad = g.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, '#fff0a8');
    grad.addColorStop(0.35, '#e8b830');
    grad.addColorStop(0.7, '#c18a1c');
    grad.addColorStop(1, '#f3d36a');
    return grad;
  }

  /** A spherical gold bead: bright top-left, deep bronze at the lower rim. */
  function fillGoldBall(g, cx, cy, r) {
    const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1);
    grad.addColorStop(0, '#fff6c0');
    grad.addColorStop(0.5, '#e3ae2a');
    grad.addColorStop(1, '#8a5e10');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }

  /** A rounded white fur puff (hat band, pom-pom, cuff). */
  function fillFluff(g, cx, cy, rx, ry, rot) {
    const grad = g.createRadialGradient(cx - rx * 0.3, cy - ry * 0.35, rx * 0.1, cx, cy, Math.max(rx, ry) * 1.15);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#c9ccd8');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
    g.fill();
  }

  /**
   * One reindeer limb: three tapered segments from hip to hoof, rotated by
   * `angle` around the hip so the bound animates without distorting the body.
   * `points` runs hip -> upper joint -> lower joint -> hoof.
   */
  function drawDeerLimb(g, points, widths, colors, angle) {
    const hip = points[0];
    g.save();
    g.translate(hip[0], hip[1]);
    g.rotate(angle);
    g.translate(-hip[0], -hip[1]);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      g.strokeStyle = colors[Math.min(i, colors.length - 1)];
      g.lineWidth = widths[i];
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    const hoof = points[points.length - 1];
    g.fillStyle = '#1d1410';
    g.beginPath();
    g.arc(hoof[0], hoof[1], widths[widths.length - 1] * 0.55, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /**
   * One gold antler, drawn around its own local origin so the far one can be
   * offset and dimmed. `sway` tilts the whole antler a fraction as the deer bobs.
   */
  function drawAntler(g, dx, dy, scale, alpha, sway) {
    g.save();
    g.translate(dx, dy);
    g.translate(13, -16);
    g.rotate(sway);
    g.translate(-13, 16);
    g.scale(scale, scale);
    if (alpha < 1) g.globalAlpha *= alpha;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#b58c58';
    // main beam sweeping back
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(17.3, -17.7);
    g.bezierCurveTo(16.7, -22.1, 14.3, -25.8, 10.2, -28.2);
    g.stroke();
    // brow tine forward
    g.lineWidth = 0.85;
    g.beginPath();
    g.moveTo(16.0, -21.1);
    g.bezierCurveTo(17.3, -23.5, 19.0, -24.8, 21.1, -25.2);
    g.stroke();
    // upper tine
    g.beginPath();
    g.moveTo(13.9, -24.8);
    g.bezierCurveTo(14.3, -27.2, 13.6, -29.6, 12.2, -31.3);
    g.stroke();
    // rear tine
    g.lineWidth = 0.77;
    g.beginPath();
    g.moveTo(11.9, -26.5);
    g.bezierCurveTo(10.2, -25.8, 8.2, -26.2, 6.8, -25.2);
    g.stroke();
    // base pointing forward
    g.lineWidth = 0.94;
    g.beginPath();
    g.moveTo(17.7, -18.4);
    g.bezierCurveTo(19.7, -20.1, 21.4, -20.4, 22.8, -19.7);
    g.stroke();
    // pale highlight along the top of each tine
    g.strokeStyle = '#ecd7ae';
    g.globalAlpha *= 0.85;
    g.lineWidth = 0.42;
    g.beginPath();
    g.moveTo(17.1, -18.0);
    g.bezierCurveTo(16.5, -22.1, 14.1, -25.7, 10.2, -28.0);
    g.stroke();
    g.lineWidth = 0.32;
    g.beginPath();
    g.moveTo(16.0, -21.3);
    g.bezierCurveTo(17.3, -23.6, 19.0, -24.9, 21.0, -25.3);
    g.moveTo(13.9, -25.0);
    g.bezierCurveTo(14.3, -27.4, 13.6, -29.8, 12.3, -31.4);
    g.moveTo(17.5, -18.6);
    g.bezierCurveTo(19.5, -20.2, 21.2, -20.5, 22.6, -19.8);
    g.stroke();
    g.restore();
  }

  /**
   * One reindeer of the sleigh team, bounding to the right. The pose is the
   * classic flying gallop: the near pair of legs stretched out ahead and behind,
   * the far pair tucked under the belly, a white chest ruff and tail streaming
   * back. `time` animates the bound; `lead` gives the front deer a glowing red
   * nose.
   */
  function drawReindeer(g, opts) {
    const scale = Number.isFinite(opts.scale) ? opts.scale : 1;
    const alpha = Number.isFinite(opts.alpha) ? opts.alpha : 1;
    const time = Number.isFinite(opts.time) ? opts.time : 0;
    const phase = Number.isFinite(opts.phase) ? opts.phase : 0;
    const lead = opts.lead === true;
    if (!(alpha > 0)) return;

    const cycle = time * 8.2 + phase;
    const bound = Math.sin(cycle);
    const lift = Math.max(0, Math.sin(cycle)) * 1.3;
    const pitch = Math.cos(cycle) * 0.045;
    const sway = Math.sin(cycle) * 0.035;

    const farHide = ['#4a2c12', '#4a2c12', '#1d1410'];
    const nearHide = ['#6f4520', '#6f4520', '#1d1410'];

    g.save();
    g.globalAlpha = alpha;
    g.translate(opts.x, opts.y - lift);
    g.scale(scale, scale);
    g.rotate(pitch);

    // ---- far pair of legs, tucked under the belly and kept dark for depth
    drawDeerLimb(g, [[6.8, 3.4], [10.9, 7.8], [14.3, 10.2], [15.6, 11.4]],
      [2.4, 1.4, 1.7], farHide, -bound * 0.22);
    drawDeerLimb(g, [[-6.8, 2.4], [-10.2, 7.5], [-11.6, 12.6], [-11.6, 14.3]],
      [3.1, 1.4, 1.7], farHide, bound * 0.22);

    // ---- antlers: the far one offset, dimmed and behind the near one
    drawAntler(g, 2.72, -0.85, 0.93, 0.7, sway);
    drawAntler(g, 0, 0, 1, 1, sway);

    const fur = g.createLinearGradient(0, -8.5, 0, 6.1);
    fur.addColorStop(0, '#5e3718');
    fur.addColorStop(0.45, '#8c5a2b');
    fur.addColorStop(0.8, '#b58a58');
    fur.addColorStop(1, '#e2d0b0');

    // ---- neck, rising into the head
    g.fillStyle = fur;
    g.beginPath();
    g.moveTo(8.5, -6.8);
    g.bezierCurveTo(10.9, -10.5, 12.9, -14.3, 15.3, -17.0);
    g.lineTo(19.4, -13.9);
    g.bezierCurveTo(18.4, -10.2, 17.3, -6.1, 15.6, -2.0);
    g.bezierCurveTo(14.3, -0.3, 11.9, 0.7, 9.9, 2.0);
    g.closePath();
    g.fill();

    // ---- body: deep chest, tucked waist, dark back fading to a cream belly
    g.fillStyle = fur;
    g.beginPath();
    g.moveTo(-12.2, -1.7);
    g.bezierCurveTo(-12.6, -6.1, -6.8, -7.8, 0, -7.5);
    g.bezierCurveTo(6.1, -7.5, 10.5, -6.8, 12.9, -4.1);
    g.bezierCurveTo(14.3, -1.4, 13.3, 3.1, 9.9, 4.8);
    g.bezierCurveTo(5.1, 6.5, -1.7, 5.8, -6.8, 5.1);
    g.bezierCurveTo(-10.9, 4.4, -12.1, 1.7, -12.2, -1.7);
    g.closePath();
    g.fill();

    // ---- white chest ruff streaming over the shoulder
    g.fillStyle = 'rgba(240, 232, 216, 0.92)';
    g.beginPath();
    g.moveTo(15.0, -2.0);
    g.bezierCurveTo(16.7, -5.8, 18.0, -9.9, 19.0, -13.6);
    g.bezierCurveTo(20.4, -11.9, 21.1, -7.8, 19.7, -3.7);
    g.bezierCurveTo(18.7, -1.4, 16.7, 0.3, 14.3, 1.7);
    g.closePath();
    g.fill();

    // ---- volume: a light stroke along the spine, soft shadows at the joints
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(194, 140, 82, 0.5)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(-10.2, -5.4);
    g.bezierCurveTo(-5.1, -7.5, 3.4, -7.5, 10.5, -5.8);
    g.stroke();
    g.strokeStyle = 'rgba(61, 34, 16, 0.4)';
    g.lineWidth = 0.85;
    g.beginPath();
    g.moveTo(6.8, -5.1);
    g.bezierCurveTo(8.8, -1.7, 8.5, 1.7, 6.5, 4.1);
    g.stroke();
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(-8.5, -4.8);
    g.bezierCurveTo(-10.9, -1.0, -10.2, 2.4, -7.5, 4.8);
    g.stroke();

    // ---- tail: a cream plume swept back, streaming with the bound
    g.fillStyle = '#ecdfc8';
    g.beginPath();
    g.moveTo(-11.9, -4.4);
    g.bezierCurveTo(-13.9, -5.8, -15.6, -5.1, -16.0, -3.4);
    g.bezierCurveTo(-15.0, -3.1, -13.3, -3.4, -11.9, -2.7);
    g.closePath();
    g.fill();

    // ---- ear behind the skull
    g.fillStyle = '#5e3718';
    g.beginPath();
    g.moveTo(15.6, -17.0);
    g.bezierCurveTo(13.6, -20.1, 11.2, -20.7, 9.9, -19.4);
    g.bezierCurveTo(11.2, -18.4, 13.6, -17.3, 15.6, -16.0);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(212, 154, 114, 0.7)';
    g.beginPath();
    g.moveTo(14.6, -17.3);
    g.bezierCurveTo(13.3, -19.0, 11.9, -19.4, 11.2, -19.0);
    g.bezierCurveTo(12.2, -18.4, 13.6, -17.7, 14.9, -16.7);
    g.closePath();
    g.fill();

    // ---- head: long profile, darker at the crown, warm muzzle
    const headGrad = g.createLinearGradient(0, -18.4, 0, -9.2);
    headGrad.addColorStop(0, '#5e3718');
    headGrad.addColorStop(1, '#9a6a38');
    g.fillStyle = headGrad;
    g.beginPath();
    g.moveTo(15.0, -16.7);
    g.bezierCurveTo(17.0, -18.4, 20.4, -17.3, 22.8, -14.6);
    g.bezierCurveTo(24.5, -12.9, 25.5, -11.6, 25.2, -10.2);
    g.bezierCurveTo(24.5, -9.2, 22.8, -9.5, 21.4, -10.2);
    g.bezierCurveTo(19.0, -10.9, 16.7, -11.9, 15.3, -13.6);
    g.closePath();
    g.fill();

    // ---- cream muzzle and mouth line
    g.fillStyle = '#cfa97f';
    g.beginPath();
    g.ellipse(23.6, -10.5, 2.04, 1.19, -0.14, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2a1d18';
    g.lineWidth = 0.26;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(22.1, -9.9);
    g.bezierCurveTo(23.5, -9.5, 24.8, -9.7, 25.5, -10.2);
    g.stroke();

    // ---- nose: glowing red on the lead deer, dark otherwise
    if (lead) {
      const glow = g.createRadialGradient(25.2, -10.5, 0.2, 25.2, -10.5, 5.1);
      glow.addColorStop(0, 'rgba(255, 48, 48, 0.95)');
      glow.addColorStop(0.45, 'rgba(255, 48, 48, 0.45)');
      glow.addColorStop(1, 'rgba(255, 48, 48, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(25.2, -10.5, 5.1, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = lead ? '#ff2323' : '#241914';
    g.beginPath();
    g.arc(25.2, -10.5, 0.94, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = lead ? '#ffc2c2' : '#6b5a50';
    g.beginPath();
    g.arc(24.8, -10.9, lead ? 0.34 : 0.27, 0, Math.PI * 2);
    g.fill();

    // ---- eye: dark almond with a highlight and a soft lid
    g.fillStyle = '#1a110c';
    g.beginPath();
    g.ellipse(18.2, -15.1, 0.78, 0.61, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(18.4, -15.4, 0.22, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3d2210';
    g.lineWidth = 0.27;
    g.beginPath();
    g.moveTo(17.0, -15.8);
    g.bezierCurveTo(17.8, -16.5, 19.0, -16.3, 19.6, -15.6);
    g.stroke();

    // ---- near pair of legs: stretched out ahead and behind in the flying gallop
    drawDeerLimb(g, [[8.5, 2.7], [15.0, 5.1], [20.4, 5.4], [22.4, 5.8]],
      [2.55, 1.53, 1.7], nearHide, -bound * 0.26);
    drawDeerLimb(g, [[-8.8, 1.7], [-13.9, 5.8], [-19.4, 7.5], [-21.3, 8.2]],
      [3.74, 1.7, 1.87], nearHide, bound * 0.26);

    // ---- harness: a red belly strap with a bell, and a collar round the neck
    g.strokeStyle = '#7d1620';
    g.lineWidth = 1.19;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(1.4, -7.1);
    g.bezierCurveTo(2.4, -2.0, 1.0, 2.7, -0.3, 5.8);
    g.stroke();
    fillGoldBall(g, 1.5, -2.4, 0.77);

    g.strokeStyle = '#8c1b24';
    g.lineWidth = 1.53;
    g.beginPath();
    g.moveTo(11.9, -9.9);
    g.bezierCurveTo(14.3, -8.8, 16.7, -7.8, 18.4, -6.8);
    g.stroke();
    g.setLineDash([0.51, 0.51]);
    g.strokeStyle = '#e8c15a';
    g.lineWidth = 0.2;
    g.beginPath();
    g.moveTo(12.2, -10.4);
    g.bezierCurveTo(14.45, -9.35, 16.66, -8.33, 18.02, -7.48);
    g.stroke();
    g.setLineDash([]);
    fillGoldBall(g, 18.4, -6.0, 1.19);
    g.strokeStyle = '#7a5410';
    g.lineWidth = 0.2;
    g.beginPath();
    g.moveTo(17.34, -5.95);
    g.lineTo(19.38, -5.95);
    g.stroke();

    g.restore();
  }

  /**
   * One complete sleigh team: a red lacquered sleigh with gold trim and runner,
   * Santa seated large inside with a sack of gifts behind him, and three
   * bounding reindeer pulling it through the sky. `time` drives the gallop and
   * `tilt` leans the whole team along the flight path.
   */
  function drawSanta(g, opts) {
    const x = opts.x;
    const y = opts.y;
    const alpha = Number.isFinite(opts.alpha) ? opts.alpha : 1;
    const scale = Number.isFinite(opts.scale) ? opts.scale : 1;
    const facing = opts.facing === -1 ? -1 : 1;
    const time = Number.isFinite(opts.time) ? opts.time : 0;
    const tilt = Number.isFinite(opts.tilt) ? opts.tilt : 0;
    if (!(alpha > 0)) return;

    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(scale * facing, scale);

    const goldH = goldGradient(g, -16, 13);
    const suit = g.createLinearGradient(-13, -23, 7, -8);
    suit.addColorStop(0, '#e84545');
    suit.addColorStop(0.55, '#bd1f2b');
    suit.addColorStop(1, '#7d1019');

    // ---- the team: nearest deer first, Rudolph leading on top
    const team = [
      { x: 61.2, y: 3.4, phase: 0.9, lead: false, pitch: -0.052 },
      { x: 104.6, y: 0.3, phase: 2.1, lead: false, pitch: -0.070 },
      { x: 147.9, y: -2.7, phase: 3.4, lead: true, pitch: -0.087 },
    ];

    // harness shafts linking the sleigh and the deer, drawn behind the animals
    g.strokeStyle = '#4a2d16';
    g.lineWidth = 0.51;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(31.3, -7.1);
    g.bezierCurveTo(38.1, -5.4, 44.2, -2.0, 49.6, 1.4);
    g.moveTo(74.5, 0.0);
    g.bezierCurveTo(80.8, 0.3, 86.7, -0.3, 92.7, -1.4);
    g.moveTo(117.8, -3.1);
    g.bezierCurveTo(124.1, -3.1, 130.1, -4.1, 136.0, -4.8);
    g.stroke();

    // the rein runs from Santa's mitten to the first deer's collar; drawn before
    // the team so each body masks it, otherwise it reads as a spear
    g.strokeStyle = '#3a2312';
    g.lineWidth = 0.43;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(15.6, -14.6);
    g.bezierCurveTo(37.4, -16.0, 64.6, -9.2, 79.2, -3.7);
    g.stroke();

    for (const deer of team) {
      g.save();
      g.rotate(deer.pitch);
      drawReindeer(g, {
        x: deer.x,
        y: deer.y,
        scale: 1,
        time,
        phase: deer.phase,
        lead: deer.lead,
        alpha: 1,
      });
      g.restore();
    }

    // ============================================== the sleigh and Santa
    // Gifts peeking out of the sack behind Santa
    g.save();
    g.translate(-21.6, -24.0);
    g.rotate(-0.21);
    g.fillStyle = '#1f7a4d';
    g.fillRect(-2.55, -2.55, 5.1, 5.1);
    g.fillStyle = '#e8b830';
    g.fillRect(-0.5, -2.55, 1.0, 5.1);
    g.fillRect(-2.55, -0.5, 5.1, 1.0);
    g.restore();
    g.save();
    g.translate(-14.1, -26.9);
    g.rotate(0.17);
    g.fillStyle = '#2a5db0';
    g.fillRect(-2.2, -2.2, 4.4, 4.4);
    g.fillStyle = '#ffffff';
    g.fillRect(-0.5, -2.2, 1.0, 4.4);
    g.fillRect(-2.2, -0.42, 4.4, 0.85);
    g.restore();

    // the sack itself, leaning behind the seat
    const sack = g.createLinearGradient(-29, -23, -9, -8);
    sack.addColorStop(0, '#cfa471');
    sack.addColorStop(1, '#7b5330');
    g.fillStyle = sack;
    g.beginPath();
    g.moveTo(-27.2, -7.8);
    g.bezierCurveTo(-29.9, -15.3, -25.5, -22.1, -17.7, -22.4);
    g.bezierCurveTo(-10.5, -22.1, -8.2, -15.3, -10.5, -7.8);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(92, 58, 30, 0.5)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(-23.8, -13.6);
    g.bezierCurveTo(-23.1, -17.0, -21.4, -19.7, -19.4, -21.1);
    g.stroke();
    // gathered neck of the sack and its red tie
    g.fillStyle = sack;
    g.beginPath();
    g.moveTo(-20.1, -22.1);
    g.bezierCurveTo(-19.7, -25.2, -15.3, -25.5, -15.0, -22.1);
    g.closePath();
    g.fill();
    g.strokeStyle = '#5c3a1e';
    g.lineWidth = 0.25;
    g.stroke();
    g.strokeStyle = '#8c1b24';
    g.lineWidth = 1.0;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-20.7, -21.8);
    g.bezierCurveTo(-18.7, -20.7, -16.3, -20.7, -14.3, -21.8);
    g.stroke();

    // ---- runner (patin): a gold blade curled up at both ends, with struts
    g.strokeStyle = goldH;
    g.lineWidth = 1.53;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-37.4, 12.58);
    g.lineTo(27.2, 12.58);
    g.bezierCurveTo(34.0, 12.58, 35.7, 8.84, 33.3, 5.44);
    g.stroke();
    g.beginPath();
    g.moveTo(-37.4, 12.58);
    g.bezierCurveTo(-40.8, 12.58, -40.8, 8.84, -38.8, 7.48);
    g.stroke();
    g.lineWidth = 1.19;
    g.beginPath();
    g.moveTo(-20.4, 6.46);
    g.lineTo(-21.4, 12.58);
    g.moveTo(17.0, 6.12);
    g.lineTo(18.0, 12.58);
    g.stroke();
    g.strokeStyle = 'rgba(255, 246, 192, 0.7)';
    g.lineWidth = 0.27;
    g.beginPath();
    g.moveTo(-36.4, 12.07);
    g.lineTo(26.9, 12.07);
    g.stroke();

    // ---- sleigh body: red lacquer boat with a deep curved belly
    const body = g.createLinearGradient(0, -16, 0, 8);
    body.addColorStop(0, '#d8343f');
    body.addColorStop(0.55, '#a51826');
    body.addColorStop(1, '#5e0c16');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(-32.0, -16.0);
    g.bezierCurveTo(-34.7, -10.2, -33.0, -1.7, -27.2, 3.1);
    g.bezierCurveTo(-21.3, 7.5, -6.8, 8.2, 6.0, 7.5);
    g.bezierCurveTo(19.6, 6.8, 28.1, 2.7, 31.3, -7.5);
    g.bezierCurveTo(32.0, -9.9, 31.3, -11.2, 29.9, -11.9);
    g.bezierCurveTo(28.2, -9.2, 25.5, -7.8, 22.1, -7.8);
    g.lineTo(-23.8, -7.8);
    g.bezierCurveTo(-27.9, -7.8, -30.6, -11.6, -32.0, -16.0);
    g.closePath();
    g.fill();

    // lacquer gloss: a warm streak along the belly and a highlight up top
    g.strokeStyle = 'rgba(255, 123, 123, 0.28)';
    g.lineWidth = 1.0;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-27.9, -0.7);
    g.bezierCurveTo(-18.7, 5.4, -3.4, 6.1, 7.5, 5.4);
    g.stroke();
    g.strokeStyle = 'rgba(255, 123, 123, 0.25)';
    g.lineWidth = 0.68;
    g.beginPath();
    g.moveTo(-22.1, -5.8);
    g.lineTo(21.4, -5.8);
    g.stroke();
    g.strokeStyle = 'rgba(44, 4, 8, 0.35)';
    g.lineWidth = 1.36;
    g.beginPath();
    g.moveTo(-22.1, 6.8);
    g.bezierCurveTo(-8.5, 8.2, 13.6, 7.5, 27.2, 0.0);
    g.stroke();

    // gold scrollwork with beads across the flank
    g.strokeStyle = goldH;
    g.lineWidth = 0.51;
    g.beginPath();
    g.moveTo(-20.4, -0.68);
    g.bezierCurveTo(-15.3, -4.08, -7.8, -4.08, -4.1, -0.68);
    g.bezierCurveTo(-0.3, 2.72, 7.5, 2.72, 12.6, -0.68);
    g.bezierCurveTo(15.6, -2.72, 19.0, -2.72, 22.1, -1.36);
    g.stroke();
    fillGoldBall(g, -20.4, -0.68, 0.68);
    fillGoldBall(g, -4.1, -0.68, 0.68);
    fillGoldBall(g, 12.6, -0.68, 0.68);
    fillGoldBall(g, 22.1, -1.36, 0.6);

    // gold rim along the gunwale, with its highlight and end beads
    g.strokeStyle = goldH;
    g.lineWidth = 1.36;
    g.beginPath();
    g.moveTo(-32.0, -16.0);
    g.bezierCurveTo(-29.4, -11.6, -26.2, -7.8, -23.8, -7.8);
    g.lineTo(22.1, -7.8);
    g.bezierCurveTo(25.5, -7.8, 28.2, -9.2, 29.9, -11.9);
    g.stroke();
    g.strokeStyle = 'rgba(255, 246, 192, 0.7)';
    g.lineWidth = 0.27;
    g.beginPath();
    g.moveTo(-31.7, -16.3);
    g.bezierCurveTo(-29.1, -12.0, -26.0, -8.25, -23.8, -8.25);
    g.lineTo(22.1, -8.25);
    g.bezierCurveTo(25.3, -8.25, 27.9, -9.6, 29.5, -12.2);
    g.stroke();
    fillGoldBall(g, -32.0, -16.5, 1.02);
    fillGoldBall(g, 29.9, -13.1, 1.02);

    // gifts riding at the front of the seat
    g.fillStyle = '#1f7a4d';
    g.fillRect(8.84, -11.22, 5.78, 4.42);
    g.fillStyle = '#e8b830';
    g.fillRect(10.88, -11.22, 1.02, 4.42);
    g.fillRect(8.84, -9.86, 5.78, 0.85);
    g.fillStyle = '#2a5db0';
    g.fillRect(14.96, -10.2, 5.1, 3.4);
    g.fillStyle = '#ffffff';
    g.fillRect(16.83, -10.2, 1.02, 3.4);

    // ---- Santa: big lacquered coat seated in the sleigh
    g.fillStyle = suit;
    g.beginPath();
    g.moveTo(-13.3, -7.8);
    g.bezierCurveTo(-14.3, -15.3, -11.2, -20.7, -5.1, -22.1);
    g.bezierCurveTo(1.7, -23.1, 6.1, -19.0, 6.5, -11.9);
    g.lineTo(6.8, -7.8);
    g.closePath();
    g.fill();
    // coat folds and shoulder highlight
    g.strokeStyle = 'rgba(106, 13, 22, 0.5)';
    g.lineWidth = 0.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-8.8, -17.3);
    g.bezierCurveTo(-7.8, -13.9, -8.2, -10.2, -9.2, -7.8);
    g.stroke();
    g.strokeStyle = 'rgba(106, 13, 22, 0.45)';
    g.beginPath();
    g.moveTo(0.3, -18.7);
    g.bezierCurveTo(1.7, -15.3, 2.4, -11.9, 2.0, -7.8);
    g.stroke();
    g.strokeStyle = 'rgba(255, 138, 138, 0.35)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(-10.2, -19.7);
    g.bezierCurveTo(-6.8, -22.1, -1.7, -22.4, 2.4, -20.4);
    g.stroke();

    // white fur collar
    fillFluff(g, -3.1, -20.7, 5.78, 1.7, 0);

    // black belt with gold buckle
    g.strokeStyle = '#17120f';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-13.3, -11.2);
    g.bezierCurveTo(-6.8, -10.2, 1.7, -10.2, 6.6, -11.6);
    g.stroke();
    g.strokeStyle = 'rgba(74, 64, 56, 0.7)';
    g.lineWidth = 0.35;
    g.beginPath();
    g.moveTo(-13.1, -12.0);
    g.bezierCurveTo(-6.8, -11.0, 1.7, -11.0, 6.5, -12.3);
    g.stroke();
    fillGoldBall(g, -3.2, -11.8, 2.1);
    g.fillStyle = '#17120f';
    g.fillRect(-4.08, -12.41, 1.7, 1.36);

    // arm reaching forward to the reins: red sleeve, fur cuff, dark mitten
    g.strokeStyle = '#a51826';
    g.lineWidth = 3.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(2.7, -18.7);
    g.bezierCurveTo(5.8, -17.3, 8.8, -16.0, 12.2, -15.0);
    g.stroke();
    g.strokeStyle = 'rgba(232, 69, 69, 0.5)';
    g.lineWidth = 0.85;
    g.beginPath();
    g.moveTo(2.7, -19.5);
    g.bezierCurveTo(5.8, -18.1, 8.8, -16.8, 11.9, -15.8);
    g.stroke();
    fillFluff(g, 11.9, -15.0, 1.36, 2.04, -0.31);
    g.fillStyle = '#241a14';
    g.beginPath();
    g.ellipse(14.6, -14.6, 1.7, 1.53, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(90, 80, 72, 0.7)';
    g.beginPath();
    g.ellipse(14.1, -15.1, 0.7, 0.45, 0, 0, Math.PI * 2);
    g.fill();

    // ---- head: big and round, with ears at the sides and rosy cheeks
    const skin = g.createRadialGradient(-4.6, -27.6, 0.5, -3.1, -25.8, 5.0);
    skin.addColorStop(0, '#ffdcc2');
    skin.addColorStop(1, '#e0a07e');
    g.fillStyle = '#e0a07e';
    g.beginPath();
    g.arc(-6.1, -25.8, 0.85, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d99777';
    g.beginPath();
    g.arc(2.4, -25.8, 0.85, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = skin;
    g.beginPath();
    g.arc(-3.1, -25.8, 4.42, 0, Math.PI * 2);
    g.fill();
    // soft rosy cheeks
    for (const cheek of [[-5.44, -24.48], [-0.34, -24.48]]) {
      const glow = g.createRadialGradient(cheek[0], cheek[1], 0.1, cheek[0], cheek[1], 1.5);
      glow.addColorStop(0, 'rgba(232, 128, 111, 0.5)');
      glow.addColorStop(1, 'rgba(232, 128, 111, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(cheek[0], cheek[1], 1.5, 0, Math.PI * 2);
      g.fill();
    }

    // ---- beard: a broad white mass falling over the chest, with strand lines
    const beardGrad = g.createLinearGradient(0, -26, 0, -14);
    beardGrad.addColorStop(0, '#ffffff');
    beardGrad.addColorStop(1, '#d3d6e0');
    g.fillStyle = beardGrad;
    g.beginPath();
    g.moveTo(-7.48, -26.18);
    g.bezierCurveTo(-8.67, -20.4, -7.31, -15.3, -2.72, -13.94);
    g.bezierCurveTo(1.87, -15.3, 3.23, -20.4, 1.87, -26.18);
    g.bezierCurveTo(0.51, -23.46, -0.85, -22.78, -2.72, -23.12);
    g.bezierCurveTo(-4.59, -22.78, -5.95, -23.46, -7.48, -26.18);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(196, 196, 208, 0.9)';
    g.lineWidth = 0.24;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-6.12, -22.44);
    g.bezierCurveTo(-6.12, -19.72, -5.1, -17.34, -3.4, -15.64);
    g.moveTo(-4.42, -21.42);
    g.bezierCurveTo(-4.42, -19.04, -3.74, -17.0, -2.72, -15.3);
    g.moveTo(-1.02, -21.42);
    g.bezierCurveTo(-1.02, -19.04, -1.7, -17.0, -2.72, -15.3);
    g.moveTo(0.68, -22.44);
    g.bezierCurveTo(0.68, -19.72, -0.34, -17.34, -2.04, -15.64);
    g.moveTo(-7.14, -23.8);
    g.bezierCurveTo(-7.48, -20.74, -6.8, -18.36, -5.44, -16.66);
    g.moveTo(1.7, -23.8);
    g.bezierCurveTo(2.04, -20.74, 1.36, -18.36, 0.0, -16.66);
    g.stroke();

    // moustache: two white wings sweeping out from under the nose
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#d2d2dc';
    g.lineWidth = 0.17;
    g.beginPath();
    g.moveTo(-2.72, -23.28);
    g.bezierCurveTo(-5.27, -24.8, -7.48, -23.6, -8.16, -21.6);
    g.bezierCurveTo(-5.95, -21.25, -4.08, -21.76, -2.72, -22.44);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-2.72, -23.28);
    g.bezierCurveTo(-0.17, -24.8, 2.04, -23.6, 2.72, -21.6);
    g.bezierCurveTo(0.51, -21.25, -1.36, -21.76, -2.72, -22.44);
    g.closePath();
    g.fill();
    g.stroke();

    // smiling mouth
    g.strokeStyle = '#9c4a3e';
    g.lineWidth = 0.34;
    g.beginPath();
    g.moveTo(-3.91, -20.9);
    g.bezierCurveTo(-3.23, -20.2, -2.21, -20.2, -1.53, -20.9);
    g.stroke();

    // round nose with its highlight
    g.fillStyle = '#e99a86';
    g.beginPath();
    g.ellipse(-2.72, -24.82, 1.105, 0.935, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(247, 196, 180, 0.8)';
    g.beginPath();
    g.ellipse(-2.98, -25.16, 0.37, 0.24, 0, 0, Math.PI * 2);
    g.fill();

    // eyes and bushy white eyebrows
    g.fillStyle = '#1d2b44';
    g.beginPath();
    g.ellipse(-4.59, -26.69, 0.51, 0.58, 0, 0, Math.PI * 2);
    g.ellipse(-0.85, -26.69, 0.51, 0.58, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(-4.38, -26.9, 0.17, 0, Math.PI * 2);
    g.arc(-0.68, -26.9, 0.17, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.68;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-6.12, -27.7);
    g.bezierCurveTo(-5.27, -28.7, -3.91, -28.5, -3.4, -27.7);
    g.moveTo(-2.04, -27.7);
    g.bezierCurveTo(-1.53, -28.5, -0.17, -28.7, 0.68, -27.7);
    g.stroke();

    // ---- hat: a red cone blown back by the wind, fur band, pom-pom
    g.fillStyle = suit;
    g.beginPath();
    g.moveTo(1.7, -28.22);
    g.bezierCurveTo(3.06, -35.0, -3.4, -39.1, -9.86, -36.0);
    g.bezierCurveTo(-13.94, -34.0, -16.66, -29.92, -18.36, -25.5);
    g.bezierCurveTo(-15.98, -26.86, -13.94, -28.9, -11.56, -29.24);
    g.bezierCurveTo(-9.52, -29.58, -7.82, -28.9, -7.82, -28.22);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255, 154, 154, 0.35)';
    g.lineWidth = 0.68;
    g.beginPath();
    g.moveTo(-8.84, -35.36);
    g.bezierCurveTo(-5.1, -37.7, -0.34, -37.4, 2.04, -33.7);
    g.stroke();
    g.strokeStyle = 'rgba(106, 13, 22, 0.4)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(-10.2, -31.3);
    g.bezierCurveTo(-12.58, -30.9, -14.96, -29.24, -16.66, -26.86);
    g.stroke();
    // fur band: one ellipse plus soft puffs along its lower edge
    fillFluff(g, -3.06, -28.05, 5.95, 1.7, 0);
    fillFluff(g, -7.82, -27.9, 1.19, 1.19, 0);
    fillFluff(g, -5.78, -26.86, 1.19, 1.19, 0);
    fillFluff(g, -3.06, -26.52, 1.275, 1.275, 0);
    fillFluff(g, -0.34, -26.86, 1.19, 1.19, 0);
    fillFluff(g, 1.7, -27.9, 1.19, 1.19, 0);
    // pom-pom at the tip of the hat
    fillFluff(g, -18.7, -24.8, 2.04, 2.04, 0);

    g.restore();
  }

  /**
   * A magic spark trailing behind Santa's sleigh: a warm glowing core with a
   * four-point twinkle, fading as `alpha` drops.
   */
  function drawSpark(g, opts) {
    const alpha = Number.isFinite(opts.alpha) ? Math.max(0, Math.min(1, opts.alpha)) : 1;
    const size = Number.isFinite(opts.size) ? Math.max(0.4, opts.size) : 1.2;
    if (!(alpha > 0)) return;
    const x = opts.x;
    const y = opts.y;
    const r = size * 3.4;
    g.save();
    g.globalAlpha *= alpha;
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255, 247, 206, 0.9)');
    glow.addColorStop(0.45, 'rgba(255, 222, 132, 0.36)');
    glow.addColorStop(1, 'rgba(255, 206, 110, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    const long = size * 1.8;
    const short = size * 0.62;
    g.fillStyle = 'rgba(255, 251, 230, 0.96)';
    g.beginPath();
    g.moveTo(x, y - long);
    g.quadraticCurveTo(x + short * 0.25, y - short * 0.25, x + long * 0.72, y);
    g.quadraticCurveTo(x + short * 0.25, y + short * 0.25, x, y + long);
    g.quadraticCurveTo(x - short * 0.25, y + short * 0.25, x - long * 0.72, y);
    g.quadraticCurveTo(x - short * 0.25, y - short * 0.25, x, y - long);
    g.closePath();
    g.fill();
    g.restore();
  }

  /**
   * A potted evergreen Christmas tree, drawn from the ground contact point up:
   * a ceramic pot with a gold rim, a short trunk, stacked green tiers with
   * snow-dusted boughs, a glowing gold star on top and a string of coloured
   * fairy lights wound up the tree. `tilt` is fed by the overlay's sway
   * physics so the tree wobbles when the cursor brushes past it; `time` drives
   * the twinkle, and `colors` comes from the active garland palette.
   */
  function drawTree(g, opts) {
    const x = opts.x;
    const y = opts.y;
    const alpha = Number.isFinite(opts.alpha) ? opts.alpha : 1;
    const scale = Number.isFinite(opts.scale) ? opts.scale : 1;
    const tilt = Number.isFinite(opts.tilt) ? opts.tilt : 0;
    const time = Number.isFinite(opts.time) ? opts.time : 0;
    const glow = opts.glow !== false;
    const twinkle = opts.twinkle !== false;
    const palette = opts.colors && opts.colors.length ? opts.colors : ['#ffe7bd', '#ffd293', '#fff3dc'];
    if (!(alpha > 0)) return;

    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.scale(scale, scale);

    // ---- contact shadow on the surface the pot rests on
    drawContactShadow(g, 0, 1.5, 34, 0.9);

    // ---- everything above the pot pivots around the base of the pot
    g.rotate(tilt);

    // ---- pot: a ceramic flower pot with a flared rim and a gold band
    const pot = g.createLinearGradient(-16, -16, 16, 0);
    pot.addColorStop(0, '#7a2431');
    pot.addColorStop(0.38, '#c25057');
    pot.addColorStop(1, '#5e1b27');
    g.fillStyle = pot;
    g.beginPath();
    g.moveTo(-11.5, -13.5);
    g.lineTo(11.5, -13.5);
    g.lineTo(8.4, -1.2);
    g.quadraticCurveTo(0, 0.8, -8.4, -1.2);
    g.closePath();
    g.fill();
    // rim
    g.fillStyle = '#d06a70';
    roundRectPath(g, -14, -17.2, 28, 4.6, 2.2);
    g.fill();
    g.fillStyle = 'rgba(255, 220, 210, 0.35)';
    roundRectPath(g, -12.6, -16.8, 25.2, 1.3, 0.65);
    g.fill();
    // gold band under the rim
    g.fillStyle = '#e6b453';
    g.fillRect(-12.4, -10.6, 24.8, 1.6);

    // ---- trunk
    g.fillStyle = '#6a4526';
    g.beginPath();
    g.moveTo(-3.6, -17);
    g.lineTo(3.6, -17);
    g.lineTo(3.0, -27);
    g.lineTo(-3.0, -27);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 220, 180, 0.18)';
    g.fillRect(-3.2, -26.4, 2.2, 9.4);

    // ---- foliage: stacked tiers from the bottom up, so the top tier overlaps
    const tiers = 8;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const baseY = -22 - i * 8.2;
      const halfW = 27 * (1 - t * 0.74);
      const topY = baseY - 17.5;
      const green = g.createLinearGradient(0, topY, 0, baseY + 4);
      green.addColorStop(0, i === tiers - 1 ? '#3d7a5a' : '#4b8c66');
      green.addColorStop(0.55, '#2f6b4c');
      green.addColorStop(1, '#1d4a35');
      g.fillStyle = green;
      // a tier is a rounded cone with three drooping bough tips along its hem
      g.beginPath();
      g.moveTo(0, topY);
      g.quadraticCurveTo(halfW * 0.62, topY + 6, halfW, baseY - 1.5);
      g.quadraticCurveTo(halfW * 0.62, baseY + 3.4, halfW * 0.34, baseY + 1.2);
      g.quadraticCurveTo(halfW * 0.1, baseY + 4.2, 0, baseY + 2.2);
      g.quadraticCurveTo(-halfW * 0.1, baseY + 4.2, -halfW * 0.34, baseY + 1.2);
      g.quadraticCurveTo(-halfW * 0.62, baseY + 3.4, -halfW, baseY - 1.5);
      g.quadraticCurveTo(-halfW * 0.62, topY + 6, 0, topY);
      g.closePath();
      g.fill();

      // snow sitting on the upper faces of the boughs: two soft white strokes
      g.strokeStyle = 'rgba(240, 250, 255, 0.82)';
      g.lineWidth = 1.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-halfW * 0.92, baseY - 3.0);
      g.quadraticCurveTo(-halfW * 0.62, baseY + 0.8, -halfW * 0.4, baseY - 0.6);
      g.moveTo(halfW * 0.92, baseY - 3.0);
      g.quadraticCurveTo(halfW * 0.62, baseY + 0.8, halfW * 0.4, baseY - 0.6);
      g.stroke();
      // a highlight down the lit side of the tier
      g.strokeStyle = 'rgba(150, 210, 170, 0.35)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(0, topY + 1.5);
      g.quadraticCurveTo(-halfW * 0.34, topY + 8, -halfW * 0.5, baseY - 3);
      g.stroke();
    }

    // ---- star: a five-point gold star with a warm halo
    const starY = -94;
    const halo = g.createRadialGradient(0, starY, 0.5, 0, starY, 15);
    halo.addColorStop(0, 'rgba(255, 236, 158, 0.72)');
    halo.addColorStop(0.5, 'rgba(255, 214, 110, 0.24)');
    halo.addColorStop(1, 'rgba(255, 200, 90, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, starY, 15, 0, Math.PI * 2);
    g.fill();
    const starGrad = g.createLinearGradient(0, starY - 8, 0, starY + 7);
    starGrad.addColorStop(0, '#fff6c2');
    starGrad.addColorStop(0.5, '#ffd75e');
    starGrad.addColorStop(1, '#e09a22');
    g.fillStyle = starGrad;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? 7.6 : 3.3;
      const px = Math.cos(angle) * radius;
      const py = starY + Math.sin(angle) * radius;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.7)';
    g.beginPath();
    g.arc(-1.8, starY - 2.4, 1.2, 0, Math.PI * 2);
    g.fill();

    // ---- fairy lights wound up the tree in a spiral
    const count = 20;
    for (let i = 0; i < count; i++) {
      const k = i / (count - 1);
      const ly = -31 - k * 57;
      const lx = Math.sin(i * 2.28) * (20.5 * (1 - k * 0.62));
      const color = palette[i % palette.length];
      let level = 1;
      if (twinkle) {
        level = 0.34 + 0.66 * (0.5 + 0.5 * Math.sin(time * 2.6 + i * 1.37));
      }
      if (glow) {
        drawBulb(g, lx, ly, 2.5, color, level);
      } else {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(lx, ly + 2.2, 1.9, 2.4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    g.restore();
  }

  function drawGiftBurst(g, opts) {
    const p = Math.max(0, Math.min(1, opts.progress || 0));
    const alpha = 1 - p;
    drawGiftBox(g, { x: opts.x, y: opts.y, size: opts.size, colors: opts.colors, alpha: alpha, opened: Math.min(1, p * 2) });
    g.save();
    g.globalAlpha = alpha;
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const distance = opts.size * (0.4 + p * 1.5);
      g.fillStyle = i % 2 ? ART.giftRibbon : '#ffffff';
      g.beginPath();
      g.arc(opts.x + Math.cos(angle) * distance, opts.y - opts.size * 0.4 + Math.sin(angle) * distance * 0.7,
        Math.max(0.6, opts.size * 0.11 * (1 - p * 0.6)), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawSnowSpray(g, opts) {
    const p = Math.max(0, Math.min(1, opts.progress || 0));
    const radius = Math.max(2, opts.radius || 4);
    g.save();
    g.globalAlpha = 1 - p;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + radius;
      const distance = radius * (0.3 + p * 1.9);
      g.beginPath();
      g.arc(opts.x + Math.cos(angle) * distance, opts.y + Math.sin(angle) * distance * 0.8 - p * radius * 0.4,
        Math.max(0.7, radius * 0.12 * (1 - p * 0.7)), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  return {
    ART,
    hexToRgba,
    roundRectPath,
    drawSnowBody,
    drawContactShadow,
    drawSnowball,
    drawSnowman,
    drawGiftBox,
    drawGiftBurst,
    drawGarland,
    drawBulb,
    drawSanta,
    drawReindeer,
    drawSpark,
    drawTree,
    drawSnowSpray,
  };
});
