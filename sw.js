// Service worker: app funciona offline depois da primeira visita.
// Estratégia "rede primeiro" para os arquivos do app (atualizações chegam na hora)
// com o cache como reserva offline. Troque a versão ao publicar mudanças grandes.
const CACHE_NAME = 'casino-academy-v2.4.0';
const ASSETS = [
  './', './index.html', './style.css', './manifest.json', './icon.svg',
  './src/app.js', './src/state.js',
  './src/core/rng.js', './src/core/pokerRules.js', './src/core/pokerEngine.js', './src/core/equityEngine.js', './src/core/casinoRules.js', './src/core/videoPoker.js', './src/core/craps.js', './src/core/ranges.js', './src/core/tournament.js',
  './src/training/omahaTrainers.js', './src/services/profileStats.js', './src/views/ranges.js', './src/views/replay.js',
  './src/ai/botProfiles.js', './src/ai/aiCoach.js',
  './src/academy/curriculum.js', './src/academy/holdemPro.js', './src/training/trainers.js', './src/training/advancedTrainers.js',
  './src/services/storageService.js', './src/services/gamification.js',
  './src/ui/dom.js', './src/ui/audio.js', './src/ui/reload.js', './src/utils/format.js',
  './src/views/lobby.js', './src/views/poker.js', './src/views/blackjack.js', './src/views/roulette.js', './src/views/baccarat.js', './src/views/videopoker.js', './src/views/craps.js',
  './src/views/academy.js', './src/views/training.js', './src/views/stats.js', './src/views/profile.js', './src/views/admin.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok && (sameOrigin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
