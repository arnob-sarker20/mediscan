/* MediScan BD - service worker
   Caches the app shell, the full medicine photo set and the OCR engine
   script so search, medicine details, alternatives, prices and the
   symptom guide keep working offline after the first visit.
   Paths are built from this worker's own scope, so the same file works
   from assets/ and when copied next to index.html (site root). */
var CACHE = 'mediscan-bd-v5';
var SCOPE = self.registration.scope;                 /* .../ or .../assets/ */
var ROOT = SCOPE.replace(/assets\/$/, '');          /* site root URL */
var PHOTOS = ["ace.webp", "acesyr.webp", "afenac.webp", "aflox.webp", "alatrol.webp", "alatrolsyr.webp", "albends.webp", "alcet.webp", "almex.webp", "ambrox.webp", "amdocal.webp", "amlocard.webp", "amodis.webp", "anclog.webp", "angilock.webp", "apdox.webp", "atinid.webp", "atova.webp", "atrizin.webp", "avolac.webp", "axodin.webp", "azicin.webp", "azimex.webp", "azithrocin.webp", "azmasol.webp", "bextram.webp", "bilastin.webp", "brodil.webp", "brofex.webp", "butapan.webp", "calbod.webp", "calcind.webp", "camlodin.webp", "cardipin.webp", "ceevit.webp", "cef3.webp", "cefdox.webp", "cefim3.webp", "cefotil.webp", "ceftid.webp", "ciprocin.webp", "clamox.webp", "claricin.webp", "clarin.webp", "clarith.webp", "clofenac.webp", "comet.webp", "cortan.webp", "cosec.webp", "d3.webp", "deltasone.webp", "deslor.webp", "diamicron.webp", "doxacil.webp", "doxibac.webp", "doxicap.webp", "doxin.webp", "drise.webp", "dysmen.webp", "ebatin.webp", "ecosprin.webp", "emistat.webp", "entacydplus.webp", "esonix.webp", "evo.webp", "famotack.webp", "fast.webp", "fenadin.webp", "fenamic.webp", "fenaton.webp", "fexo.webp", "fexofast.webp", "fexosyr.webp", "filmet.webp", "filwel.webp", "fimoxyl.webp", "finix.webp", "flagyl.webp", "flexi.webp", "flubex.webp", "flupen.webp", "glucomet.webp", "glucomin.webp", "histacin.webp", "hysomide.webp", "imotil.webp", "kilbac.webp", "klarix.webp", "lasix.webp", "levox.webp", "linita.webp", "lopamid.webp", "loperin.webp", "loramide.webp", "losectil.webp", "maxima.webp", "maxpro.webp", "metform.webp", "monas.webp", "montene.webp", "motigut.webp", "moxacil.webp", "moxaclav.webp", "napa.webp", "napasyr.webp", "naprosyn.webp", "neofloxin.webp", "nexum.webp", "nitanid.webp", "nitanidsyr.webp", "nitaxide.webp", "ometid.webp", "omg3.webp", "omidon.webp", "orsalinen.webp", "osartil.webp", "pack-antibiotic.webp", "pack-tablets.webp", "pantonix.webp", "paracetamol.webp", "podo.webp", "precodil.webp", "progut.webp", "rabeca.webp", "renova.webp", "rolac.webp", "rovantin.webp", "rupa.webp", "scabo.webp", "seclo.webp", "sergel.webp", "spanil.webp", "sultolin.webp", "tamen.webp", "tenoren.webp", "thyrox.webp", "tofen.webp", "tomephen.webp", "tridosil.webp", "triocim.webp", "tycil.webp", "tyclav.webp", "xeldrin.webp", "ximeprox.webp", "xinc.webp", "zimax.webp", "zimaxsyr.webp", "zithrin.webp"];
var CORE = [
  ROOT,
  ROOT + 'index.html',
  ROOT + 'assets/manifest.webmanifest',
  ROOT + 'assets/icon-192.png',
  ROOT + 'assets/icon-512.png',
  ROOT + 'assets/apple-touch-icon.png',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];
var PRECACHE = CORE.concat(PHOTOS.map(function (p) { return ROOT + 'assets/' + p; }));

function cacheAll(cache, urls) {
  /* One missing file must never abort the whole offline copy. */
  return Promise.all(urls.map(function (u) {
    return cache.add(u).catch(function () { /* skip single failures */ });
  }));
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return cacheAll(c, PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  /* Page loads: cache first (instant + offline), refresh in background. */
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match(ROOT + 'index.html', { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(ROOT + 'index.html', copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
    return;
  }

  /* Everything else (photos, manifest, icons, Tesseract.js engine files):
     cache first, fall back to network and save what the network returns,
     so a first online scan also caches the OCR worker/core for later
     offline scans. */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
