'use strict';

const { UPDATE_RELEASES_BASE_URL } = require('./constants');
const STABLE_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function isValidReleaseVersion(version) {
  return typeof version === 'string' && STABLE_VERSION.test(version);
}

function releaseTagUrl(version) {
  if (!isValidReleaseVersion(version)) return null;
  return `${UPDATE_RELEASES_BASE_URL}/tag/v${version}`;
}

function releasesPageUrl() {
  return `${UPDATE_RELEASES_BASE_URL}/latest`;
}

module.exports = { isValidReleaseVersion, releaseTagUrl, releasesPageUrl };
