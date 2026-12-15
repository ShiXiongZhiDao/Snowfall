'use strict';

const {
  UPDATE_GITEE_PAGE_URL,
  UPDATE_RELEASES_BASE_URL,
  UPDATE_SOURCE,
} = require('./constants');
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

function giteeDownloadPageUrl() {
  return UPDATE_GITEE_PAGE_URL;
}

function releasePageUrlForState(state) {
  if (!state) return null;
  if (state.portable) return releasesPageUrl();
  if (state.source === UPDATE_SOURCE.GITEE) return giteeDownloadPageUrl();
  return releaseTagUrl(state.availableVersion);
}

module.exports = {
  giteeDownloadPageUrl,
  isValidReleaseVersion,
  releasePageUrlForState,
  releaseTagUrl,
  releasesPageUrl,
};
