'use strict';

const { AUTO_CHECK_INTERVAL_MS } = require('./constants');

function isAutoCheckDue({ autoCheck, lastAutoCheckAt, now, intervalMs = AUTO_CHECK_INTERVAL_MS }) {
  if (autoCheck !== true || !Number.isFinite(now)) return false;
  if (!Number.isFinite(lastAutoCheckAt) || lastAutoCheckAt <= 0) return true;
  return now - lastAutoCheckAt >= intervalMs;
}

function nextAutoCheckDelay({ autoCheck, lastAutoCheckAt, now, intervalMs = AUTO_CHECK_INTERVAL_MS }) {
  if (autoCheck !== true) return null;
  if (!Number.isFinite(lastAutoCheckAt) || lastAutoCheckAt <= 0) return 0;
  return Math.max(0, intervalMs - (now - lastAutoCheckAt));
}

module.exports = { isAutoCheckDue, nextAutoCheckDelay };
