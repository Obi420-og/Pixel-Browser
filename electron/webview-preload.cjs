const { ipcRenderer } = require('electron');

function findLink(event) {
  if (!(event.target instanceof Element)) return null;
  const anchor = event.target.closest('a[href]');
  if (!anchor) return null;
  const href = anchor.href || anchor.getAttribute('href') || '';
  if (!/^https?:\/\//i.test(href)) return null;
  return { href, target: anchor.target || '' };
}

// Middle-click is the one "open in new tab" gesture that Chromium does not turn
// into a window-open call inside a webview. Forward it to the Pixel tab strip.
window.addEventListener(
  'auxclick',
  (event) => {
    if (event.button !== 1) return;
    const link = findLink(event);
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    ipcRenderer.sendToHost('pixel:open-tab', {
      url: link.href,
      activate: event.shiftKey,
    });
  },
  true,
);
