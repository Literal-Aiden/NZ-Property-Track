// Offline support and quick starts. The app's own files are opened from the copy saved on the device, so it starts at once
// even on a weak signal. An update is a new CACHE name: the browser checks this file each time the app opens, saves the
// whole new set in one go (never a mix of old and new files), and main.js reloads once if the app has only just opened.
// So every change to the app MUST bump CACHE, or nobody gets it. On localhost files always come fresh, for working on it.
// Other sites (maps, address search) are never cached here. The browser's own cache is skipped when saving a new set
// (GitHub Pages lets it keep files for 10 minutes).
var CACHE='nzpt-v81',FILES=['./','index.html','privacy.html','styles.css','layout.css','fonts/rethink-sans.woff2','fonts/rethink-sans-ext.woff2','js/data.js','js/util.js','js/merge.js','js/receipts.js','js/sales.js','js/costs.js','js/timeline.js','js/rental.js','js/potential.js','js/settings.js','js/tax.js','js/address.js','js/councils.js','js/charts.js','js/views.js','js/home.js','js/planner.js','js/forms.js','js/tools.js','js/tour.js','js/picker.js','js/sync.js','js/team.js','js/onboard.js','js/main.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES.map(function(f){return new Request(f,{cache:'reload'})}))}));self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==CACHE}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
var LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||/\.csv$/i.test(u.pathname))return;
  function saved(){return caches.open(CACHE).then(function(c){return c.match(e.request,{ignoreSearch:true})})}
  function fetched(){return fetch(u.href,{cache:'no-cache'})}
  // Anything not saved comes from the network; offline, a page that isn't saved opens the app.
  function offline(){return saved().then(function(r){return r||(e.request.mode==='navigate'?caches.match('index.html'):Response.error())})}
  e.respondWith(LOCAL?fetched().catch(offline):saved().then(function(r){return r||fetched().catch(offline)}));
});
