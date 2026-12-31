// Vollbild: direkt umschalten, wo der Browser es kann, sonst (iPhone) der Weg über den Home-Bildschirm.

/** 'none': läuft schon als App oder steckt in einer fremden Seite · 'toggle': umschalten · 'guide': Anleitung zeigen */
export const fullscreenMode = ({ app, able, framed }) => app ? 'none' : able ? 'toggle' : framed ? 'none' : 'guide';

const d = globalThis.document;
export const detect = () => fullscreenMode({
  app: navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches),
  able: !!(d.fullscreenEnabled ?? d.webkitFullscreenEnabled),
  framed: window.top !== window,
});
export const isFull = () => !!(d.fullscreenElement ?? d.webkitFullscreenElement);

/** Schaltet um; false, wenn der Browser es doch ablehnt */
export async function toggleFull() {
  try {
    if (isFull()) await (d.exitFullscreen ?? d.webkitExitFullscreen).call(d);
    else {
      const el = d.documentElement;
      await (el.requestFullscreen ?? el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape').catch(() => {}); // nur Android kann das
    }
    return true;
  } catch { return false; }
}
