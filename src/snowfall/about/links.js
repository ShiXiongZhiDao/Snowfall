'use strict';

// Only these fixed destinations may be opened from the About tab. The renderer
// passes a key, never a URL, so it cannot open an arbitrary address.
const ABOUT_LINKS = Object.freeze({
  website: 'https://shixiongzhidao.cn',
  github: 'https://github.com/ShiXiongZhiDao/Snowfall',
  gitee: 'https://gitee.com/ShiXiongZhiDao/snowfall',
});

function getAboutLink(id) {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(ABOUT_LINKS, id)) return null;
  const url = ABOUT_LINKS[id];
  return url.startsWith('https://') ? url : null;
}

module.exports = { ABOUT_LINKS, getAboutLink };
