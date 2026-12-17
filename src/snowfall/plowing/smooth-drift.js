// snowfall: shapes the drift when a plow meets a snow bank far deeper than its
// blade.
//
// The upstream plow caps every column inside a fixed window ahead of the blade
// to `bladeH * 1.12` and throws the excess. Against a blizzard-deep drift that
// leaves a flat shelf at blade height with a vertical wall where the window
// ends: the snow looks sliced rather than swept. This pass runs right after the
// plow's update: starting at the blade it walks outward and limits how fast the
// surface may climb (repose slope), lowering the columns above that bound at a
// bounded rate so the bank slumps and streams onto the blade instead of being
// cut off. The carved mass leaves as clumps and powder sliding toward the blade.

import { CELL } from '../../overlay/engine/roofs.js';

const SLOPE = 0.6;        // how fast the surface may climb beyond the blade (rise per DIP)
const CUT_SECONDS = 0.8;  // time for the full height difference to be carved
const MIN_RATE = 160;     // DIP per second, so even shallow cuts still flow
const SPRAY_SHARE = 0.03; // fraction of carved mass that leaves as visible snow

export function shapePlowDrift(plow, dt, P, ledges) {
  if (!plow || !plow.roof || !P || dt <= 0) return;
  if (plow.state !== 'enter' && plow.state !== 'drive') return;
  const r = plow.roof;
  const h = r.h;
  const n = r.n;
  if (!h || n < 2) return;
  const dir = plow.dir;
  const nf = plow.frontLx;
  const shelf = plow.bladeH * 1.12;
  const peak = r.peak || 0;
  if (peak <= shelf + 1) return;

  const rise = SLOPE * CELL;
  const dmax = (peak - shelf) / SLOPE + CELL * 2;
  const maxDrop = Math.max(MIN_RATE, (peak - shelf) / CUT_SECONDS) * dt;
  const step = dir > 0 ? 1 : -1;
  const end = dir > 0 ? n - 1 : 0;
  const z = r.kind === 'ground' ? 0 : r.depth;
  const visible = r.kind === 'ground' || !ledges
    || !ledges.occluded(r.x + nf, r.baseY(nf) - Math.min(peak, shelf) - 4, r.z);
  let budget = plow._sfSpray || 0;
  let chunks = 0;
  let puffs = 0;
  let prev = shelf;
  let i = dir > 0 ? Math.ceil(nf / CELL) : Math.floor(nf / CELL);

  for (; dir > 0 ? i <= end : i >= end; i += step) {
    const x = i * CELL;
    const d = dir > 0 ? x - nf : nf - x;
    if (d <= 0) continue;
    if (d > dmax) break;
    const bound = prev + rise;
    const cur = h[i];
    if (cur <= bound) { prev = cur; continue; }
    let drop = cur - bound;
    if (drop > maxDrop) drop = maxDrop;
    const now = cur - drop;
    h[i] = now;
    prev = now;
    budget += drop * CELL * SPRAY_SHARE;
    while (visible && budget >= 9 && chunks < 5) {
      budget -= 9 + Math.random() * 7;
      chunks++;
      const wx = r.x + x;
      const wy = r.baseY(x) - now + 0.6;
      P.clump(wx, wy, -dir * (18 + Math.random() * 52), -8 - Math.random() * 26, 9 + Math.random() * 9, z);
      if (puffs < 3 && Math.random() < 0.45) {
        puffs++;
        P.powder(wx, wy, -dir * 26, -18, 32, 1, z, 1.05);
      }
    }
  }
  plow._sfSpray = visible ? Math.min(budget, 120) : 0;
}
