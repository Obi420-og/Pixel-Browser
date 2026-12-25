(function installStageDragStrip() {
  function install() {
    if (!document.documentElement || document.getElementById('pixel-stage-drag-strip')) return;
    const strip = document.createElement('div');
    strip.id = 'pixel-stage-drag-strip';
    strip.setAttribute('aria-hidden', 'true');
    strip.style.setProperty('position', 'fixed');
    strip.style.setProperty('top', '0');
    strip.style.setProperty('left', '0');
    strip.style.setProperty('right', '0');
    strip.style.setProperty('height', '6px');
    strip.style.setProperty('z-index', '2147483647');
    strip.style.setProperty('background', 'transparent');
    strip.style.setProperty('-webkit-app-region', 'drag');
    document.documentElement.appendChild(strip);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }

  // Some single-page apps replace <html> children. Re-attach the strip if that happens.
  window.setInterval(() => {
    if (!document.getElementById('pixel-stage-drag-strip')) install();
  }, 4000);
})();
