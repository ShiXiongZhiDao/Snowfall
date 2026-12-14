// snowfall: Snowfall-owned About-tab behaviour. Labels and alt text are bound
// by panel.js through data-i18n / data-i18n-alt; this module only handles
// remote QR loading, the support disclosure and allowlisted external links.

const QR_MIRRORS = [
  'https://raw.githubusercontent.com/ShiXiongZhiDao/BrandAssets/main/images/about/',
  'https://gitee.com/ShiXiongZhiDao/BrandAssets/raw/main/images/about/',
];

const QR_FILES = Object.freeze({
  wechat: 'wechat-official.png',
  alipay: 'alipay.png',
  wechatPay: 'wechat-pay.png',
});

function makeQrLoader(image, fallback) {
  const file = QR_FILES[image.dataset.qrKey];
  let mirror = 0;
  let state = 'idle';

  image.addEventListener('load', () => {
    state = 'loaded';
    image.hidden = false;
    fallback.hidden = true;
  });
  image.addEventListener('error', () => {
    mirror += 1;
    if (mirror < QR_MIRRORS.length) {
      image.src = QR_MIRRORS[mirror] + file;
      return;
    }
    state = 'failed';
    image.hidden = true;
    fallback.hidden = false;
  });

  return () => {
    if (!file || state === 'loaded' || state === 'loading') return;
    state = 'loading';
    mirror = 0;
    fallback.hidden = true;
    image.src = QR_MIRRORS[0] + file;
  };
}

const aboutTab = document.querySelector('[data-tab="about"]');
const accountImage = document.querySelector('[data-qr-key="wechat"]');
const accountFallback = document.querySelector('[data-qr-fallback="wechat"]');
const accountLoader = accountImage && accountFallback
  ? makeQrLoader(accountImage, accountFallback)
  : null;
if (aboutTab && accountLoader) aboutTab.addEventListener('click', accountLoader);

const paymentLoaders = ['alipay', 'wechatPay'].map((key) => {
  const image = document.querySelector(`[data-qr-key="${key}"]`);
  const fallback = document.querySelector(`[data-qr-fallback="${key}"]`);
  return image && fallback ? makeQrLoader(image, fallback) : null;
}).filter(Boolean);

const support = document.querySelector('#about-support');
if (support) {
  const paymentSettled = () => [...support.querySelectorAll('.about-qr')].every((image) => {
    const fallback = support.querySelector(`[data-qr-fallback="${image.dataset.qrKey}"]`);
    return (!image.hidden && image.complete && image.naturalWidth > 0) || (fallback && !fallback.hidden);
  });
  const revealSupport = () => {
    if (!support.open || !paymentSettled()) return;
    const view = support.closest('.view');
    if (!view) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.scrollTo({ top: view.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  support.addEventListener('toggle', () => {
    if (!support.open) return;
    for (const load of paymentLoaders) load();
    requestAnimationFrame(revealSupport);
  });
  // Reveal the whole support block once the displaced QRs finish loading (or fail).
  for (const image of support.querySelectorAll('.about-qr')) {
    image.addEventListener('load', () => requestAnimationFrame(revealSupport));
    image.addEventListener('error', () => requestAnimationFrame(revealSupport));
  }
  // The account banner sits above the support block; a late banner load or
  // failure shifts the support block down, so keep it visible while open.
  if (accountImage) {
    for (const event of ['load', 'error']) {
      accountImage.addEventListener(event, () => {
        if (support.open) requestAnimationFrame(revealSupport);
      });
    }
  }
}

const api = window.frost;
for (const button of document.querySelectorAll('[data-about-link]')) {
  button.addEventListener('click', () => {
    if (!api || !api.about || typeof api.about.openLink !== 'function') return;
    Promise.resolve(api.about.openLink(button.dataset.aboutLink)).catch(() => {});
  });
}
