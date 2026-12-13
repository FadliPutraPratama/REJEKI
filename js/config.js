/* REJEKI — konfigurasi publik.
   Token Mapbox TIDAK disimpan di repo. Saat deploy, GitHub Actions mengganti __MAPBOX_TOKEN__
   dengan secret repo MAPBOX_TOKEN (Settings → Secrets and variables → Actions).
   Tanpa secret, token bisa diisi per perangkat di tab Atur. */
window.REJEKI_CONFIG = {
  mapboxToken: '__MAPBOX_TOKEN__',
};
window.PP_MAPBOX_DEFAULT = /^pk\./.test(window.REJEKI_CONFIG.mapboxToken) ? window.REJEKI_CONFIG.mapboxToken : '';
