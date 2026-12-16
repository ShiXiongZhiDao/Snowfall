'use strict';

// snowfall: Explorer caches a folder's icon per path and only re-parses
// `desktop.ini` when the file itself is new. Rewriting an existing
// `desktop.ini` in place therefore keeps the old icon, and the upstream
// service's single `SHChangeNotify(..., SHCNF_FLUSHNOWAIT)` returns before the
// shell has handled it. Together they produce the reported "sometimes the
// desktop updates, sometimes it does not" behaviour: the shell stays one step
// behind and shows the previous style.
//
// This module makes the refresh deterministic: it re-creates `desktop.ini` so
// the shell must re-read it, restores the hidden+system attributes the icon
// contract requires, and repeats the notifications once for a desktop view that
// was still painting.
//
// It only touches `desktop.ini` and the shell notifications; `src/main/folders.js`
// stays the owner of the icon files, the folder attribute and the backup record.
//
// Everything here is asynchronous on purpose: the main process must never block
// on a child process or a shell round trip while a window is being painted.
// `SHCNF_FLUSH` is avoided for the same reason — it waits for the shell, which
// re-enters this process while it waits.

const IS_WIN = process.platform === 'win32';

const SHCNE_UPDATEDIR = 0x00001000;
const SHCNE_UPDATEITEM = 0x00002000;
const SHCNF_PATHW = 0x0005;
const SHCNF_FLUSHNOWAIT = 0x3000;

const RETRY_MS = 550;

// The upstream folder service owns the icon contract: it writes
// `IconResource=.frostline-<id>.ico` into `desktop.ini`. Refresh only ever
// rewrites a file carrying that marker, so it can never touch an unrelated
// `desktop.ini` that happens to sit in a folder it was handed.
const OWNED_INI = /IconResource=\.frostline-[0-9a-z]+\.ico/i;

let notify = null;

function shellNotify() {
  if (notify) return notify;
  const koffi = require('koffi');
  const shell32 = koffi.load('shell32.dll');
  notify = shell32.func('SHChangeNotify', 'void', ['int32_t', 'uint32_t', 'str16', 'void *']);
  return notify;
}

function notifyPath(event, target) {
  try {
    shellNotify()(event, SHCNF_PATHW | SHCNF_FLUSHNOWAIT, target, null);
  } catch (error) {
    console.warn('[folders] notify failed', target, error.message);
  }
}

function notifyFolder(folder) {
  const path = require('path');
  notifyPath(SHCNE_UPDATEITEM, folder);
  notifyPath(SHCNE_UPDATEDIR, path.dirname(folder));
  notifyPath(SHCNE_UPDATEDIR, folder);
}

function attrib(args, done) {
  require('child_process').execFile('attrib', args, { windowsHide: true, timeout: 15000 }, () => {
    if (typeof done === 'function') done();
  });
}

/**
 * Re-create `desktop.ini` with the same bytes so the shell cannot reuse its
 * cached parse of the old file, then restore the attributes Explorer requires.
 */
function reparse(folder, done) {
  const fs = require('fs');
  const path = require('path');
  const ini = path.join(folder, 'desktop.ini');
  let body;
  try {
    body = fs.readFileSync(ini);
  } catch {
    if (typeof done === 'function') done();
    return;
  }
  if (!OWNED_INI.test(body.toString('utf16le'))) {
    if (typeof done === 'function') done();
    return;
  }
  attrib(['-h', '-s', ini], () => {
    try {
      fs.rmSync(ini, { force: true });
    } catch (error) {
      console.warn('[folders] reparse remove failed', folder, error.message);
    }
    notifyPath(SHCNE_UPDATEITEM, folder);
    try {
      fs.writeFileSync(ini, body);
    } catch (error) {
      console.warn('[folders] reparse write failed', folder, error.message);
    }
    attrib(['+h', '+s', ini], done);
  });
}

/** Refresh these folders' icons now, then once more shortly after. */
function refreshFolderIcons(paths) {
  if (!IS_WIN) return [];
  const folders = (paths || []).filter(Boolean);
  if (!folders.length) return [];

  for (const folder of folders) {
    reparse(folder, () => notifyFolder(folder));
    notifyFolder(folder);
  }

  const later = setTimeout(() => {
    for (const folder of folders) notifyFolder(folder);
  }, RETRY_MS);
  if (later.unref) later.unref();

  return folders;
}

module.exports = { refreshFolderIcons };
