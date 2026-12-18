// Analytics: the Zen Triangle GA4 property (G-0FL4KNG3EN). Kept out of index.html because Chrome
// extensions allow no inline scripts. Only nascentsoftware.com sends data; elsewhere (localhost, LAN,
// the extension) gtag() just fills window.dataLayer. Events: js/track.js, docs/ANALYTICS.md.
// player_id: a random anonymous ID kept in this browser (localStorage zt-player) so the dashboard
// can list players. It identifies a browser, not a person.
window.dataLayer = window.dataLayer || [];
window.gtag = function () { window.dataLayer.push(arguments); };
window.ZT_PLAYER_ID = (function () {
  let id = null;
  try { id = localStorage.getItem('zt-player'); } catch (e) {}
  if (!/^Z[0-9A-Z]{8}$/.test(id || '')) {
    id = 'Z';
    for (let i = 0; i < 8; i++) id += '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'.charAt(Math.floor(Math.random() * 34));
    try { localStorage.setItem('zt-player', id); } catch (e) {}
  }
  return id;
})();
if (location.protocol === 'https:' && /(^|\.)nascentsoftware\.com$/.test(location.hostname)) {
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=G-0FL4KNG3EN';
  document.head.appendChild(s);
  gtag('js', new Date());
  gtag('set', 'user_properties', { player_id: window.ZT_PLAYER_ID });
  // ?analytics=debug shows this browser's events in Analytics > Admin > DebugView
  gtag('config', 'G-0FL4KNG3EN', /[?&]analytics=debug/.test(location.search) ? { debug_mode: true } : {});
}
