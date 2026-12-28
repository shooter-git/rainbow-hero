// iPhone Home Screen app bug: with the see-through status bar, the page is laid out as if the
// screen were shorter by the status bar's height, which leaves an empty band at the bottom.
// Measure the real screen and let the CSS (html.ios-app) fill it.
//
// (Until the title menu is ready in its final form, the CSS shows just the sky and a spinner, and
// main.js fades the menu in once: see html:not(.booted) in style.css.)
if (navigator.standalone) {
  const root = document.documentElement;
  const fit = () => {
    const portrait = matchMedia('(orientation: portrait)').matches;
    const sw = Math.min(screen.width, screen.height), sh = Math.max(screen.width, screen.height);
    const fullW = portrait ? sw : sh, fullH = portrait ? sh : sw;
    const gap = fullH - root.clientHeight;
    // Only when the app fills the screen and the gap is a status bar's worth.
    const on = Math.abs(innerWidth - fullW) < 2 && gap > 0 && gap <= 70;
    root.classList.toggle('ios-app', on);
    root.style.setProperty('--app-h', on ? `${fullH}px` : '100%');
    root.style.setProperty('--app-gap', on ? `${gap}px` : '0px');
  };
  fit();
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => { setTimeout(fit, 60); setTimeout(fit, 400); });
}
