/* Insider Island — explorer (filters, list/map toggle, pins). No framework, no build step.
 * Cards are server-rendered for SEO; this script filters/sorts them and draws the map.
 * Map provider: Google Maps JS API (required for real Google Places data) or Leaflet
 * for the fictional demo build only. */
(function () {
  'use strict';
  var CFG = window.II_MAP || { provider: 'leaflet' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString('en-US'); };

  /* ------------------------------------------------------------ map loaders */
  var loaders = {};
  function loadScript(src) {
    if (!loaders[src]) loaders[src] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    return loaders[src];
  }
  function loadCss(href) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }

  function popupHtml(p) {
    return '<div class="ii-pop"><strong><a href="' + esc(p.u) + '">' + esc(p.n) + '</a></strong>' +
      '<p>' + Number(p.r).toFixed(1) + ' ★ <span style="color:#5b6b69">(' + fmt(p.rc) + ' Google reviews)</span>' + (p.pr ? ' · ' + esc(p.pr) : '') + '</p>' +
      (p.s ? '<p style="color:#5b6b69">' + esc(p.s) + '</p>' : '') +
      '<p class="links"><a href="' + esc(p.u) + '">Details</a><a href="' + esc(p.d) + '" target="_blank" rel="noopener">Directions ↗</a></p></div>';
  }
  function pinEl(p) {
    var el = document.createElement('div');
    el.className = 'ii-pin';
    el.textContent = (p.rank ? '#' + p.rank + ' · ' : '') + Number(p.r).toFixed(1) + '★';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', p.n);
    return el;
  }

  function leafletAdapter(el, points, onSelect) {
    loadCss('/assets/vendor/leaflet/leaflet.css');
    return loadScript('/assets/vendor/leaflet/leaflet.js').then(function () {
      var L = window.L;
      var map = L.map(el, { scrollWheelZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      var markers = {};
      points.forEach(function (p) {
        var pin = pinEl(p);
        var m = L.marker([p.lat, p.lng], { icon: L.divIcon({ html: pin, className: 'ii-leaf', iconSize: [0, 0] }), title: p.n });
        m.bindPopup(popupHtml(p));
        m.on('click', function () { onSelect(p.id, 'map'); });
        markers[p.id] = { m: m, pin: pin, p: p };
      });
      var api = {
        show: function (ids) {
          var b = [];
          Object.keys(markers).forEach(function (id) { var on = ids.indexOf(id) > -1; if (on) { markers[id].m.addTo(map); b.push([markers[id].p.lat, markers[id].p.lng]); } else map.removeLayer(markers[id].m); });
          if (b.length === 1) map.setView(b[0], 16); else if (b.length) map.fitBounds(b, { padding: [40, 40], maxZoom: 16 });
        },
        focus: function (id, openPopup) {
          Object.keys(markers).forEach(function (k) { markers[k].pin.classList.toggle('is-active', k === id); });
          var mk = markers[id]; if (!mk) return;
          if (openPopup) { map.setView([mk.p.lat, mk.p.lng], Math.max(map.getZoom(), 15)); mk.m.openPopup(); }
        },
        resize: function () { map.invalidateSize(); },
      };
      return api;
    });
  }

  function googleAdapter(el, points, onSelect) {
    var src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(CFG.key) + '&v=weekly&libraries=marker&loading=async&callback=__iiNoop';
    window.__iiNoop = function () {};
    return loadScript(src).then(function () {
      return new Promise(function (r) { (function wait() { if (window.google && google.maps && google.maps.Map) r(); else setTimeout(wait, 50); })(); });
    }).then(function () {
      var g = window.google.maps;
      var useAdvanced = !!(CFG.mapId && g.marker && g.marker.AdvancedMarkerElement);
      var map = new g.Map(el, { center: points[0] ? { lat: points[0].lat, lng: points[0].lng } : { lat: -8.65, lng: 115.17 }, zoom: 14, mapId: CFG.mapId || undefined, gestureHandling: 'cooperative', mapTypeControl: false, streetViewControl: false, fullscreenControl: true, clickableIcons: false });
      var info = new g.InfoWindow();
      var markers = {};
      points.forEach(function (p) {
        var pos = { lat: p.lat, lng: p.lng }, pin = null, m;
        if (useAdvanced) { pin = pinEl(p); m = new g.marker.AdvancedMarkerElement({ position: pos, content: pin, title: p.n }); }
        else m = new g.Marker({ position: pos, title: p.n, label: { text: Number(p.r).toFixed(1), fontSize: '11px', fontWeight: '700', color: '#fff' } });
        var open = function () { info.setContent(popupHtml(p)); info.open({ map: map, anchor: m }); onSelect(p.id, 'map'); };
        if (useAdvanced) m.addListener('gmp-click', open); else m.addListener('click', open);
        markers[p.id] = { m: m, pin: pin, p: p, open: function () { info.setContent(popupHtml(p)); info.open({ map: map, anchor: m }); } };
      });
      return {
        show: function (ids) {
          var b = new g.LatLngBounds(), n = 0;
          Object.keys(markers).forEach(function (id) { var on = ids.indexOf(id) > -1; markers[id].m.map = on ? map : null; if (markers[id].m.setMap) markers[id].m.setMap(on ? map : null); if (on) { b.extend({ lat: markers[id].p.lat, lng: markers[id].p.lng }); n++; } });
          if (n === 1) { map.setCenter(b.getCenter()); map.setZoom(16); } else if (n) map.fitBounds(b, 40);
        },
        focus: function (id, openPopup) {
          Object.keys(markers).forEach(function (k) { if (markers[k].pin) markers[k].pin.classList.toggle('is-active', k === id); });
          var mk = markers[id]; if (!mk) return;
          if (openPopup) { map.panTo({ lat: mk.p.lat, lng: mk.p.lng }); if (map.getZoom() < 15) map.setZoom(15); mk.open(); }
        },
        resize: function () {},
      };
    });
  }

  function makeMap(el, points, onSelect) {
    return (CFG.provider === 'google' ? googleAdapter : leafletAdapter)(el, points, onSelect);
  }

  /* ------------------------------------------------------------ lazy init */
  function whenVisible(el, cb) {
    if (!('IntersectionObserver' in window)) return cb();
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); } }, { rootMargin: '300px' });
    io.observe(el);
  }

  /* ------------------------------------------------------------ explorer */
  function initExplorer(root) {
    var data = JSON.parse(root.querySelector('.ex-data').textContent);
    var byId = {}; data.forEach(function (p) { byId[p.id] = p; });
    var list = root.querySelector('.ex-list');
    var cards = Array.prototype.slice.call(list.querySelectorAll('.card'));
    var mapEl = root.querySelector('.ex-map');
    var countEl = root.querySelector('.ex-count');
    var empty = root.querySelector('.ex-empty');
    var areaSel = root.querySelector('.ex-area'), minSel = root.querySelector('.ex-min'), sortSel = root.querySelector('.ex-sort');
    var catBtns = Array.prototype.slice.call(root.querySelectorAll('.ex-cats .chip-btn'));
    var viewBtns = Array.prototype.slice.call(root.querySelectorAll('.ex-view button'));
    var onBtn = catBtns.filter(function (b) { return b.classList.contains('is-on'); })[0];
    var state = { area: areaSel.value, cat: onBtn ? onBtn.dataset.cat : '', min: 0, sort: sortSel.value };
    var map = null, mapPromise = null, visibleIds = [];

    // Restore filters from the URL (?area=&cat=&min=&view=) so filtered views are shareable.
    var q = new URLSearchParams(location.search);
    if (q.get('area') && areaSel.querySelector('option[value="' + q.get('area') + '"]')) { state.area = q.get('area'); areaSel.value = state.area; }
    if (q.has('cat') && catBtns.some(function (b) { return b.dataset.cat === q.get('cat'); })) state.cat = q.get('cat');
    if (q.get('min')) { state.min = Number(q.get('min')); minSel.value = q.get('min'); }

    function ensureMap() {
      if (!mapPromise) mapPromise = makeMap(mapEl, data, select).then(function (m) { map = m; m.show(visibleIds); return m; }).catch(function () { mapEl.innerHTML = '<p style="padding:16px">The map could not be loaded. The list view still works.</p>'; });
      return mapPromise;
    }

    function select(id, source) {
      cards.forEach(function (c) { c.classList.toggle('is-active', c.dataset.id === id); });
      if (map) map.focus(id, source !== 'map');
      if (source === 'map' && root.dataset.view === 'split') {
        var c = cards.filter(function (c) { return c.dataset.id === id; })[0];
        if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function apply(pushUrl) {
      var shown = cards.filter(function (c) {
        var ok = (!state.area || c.dataset.area === state.area) && (!state.cat || c.dataset.cat === state.cat) && Number(c.dataset.rating) >= state.min;
        c.hidden = !ok; return ok;
      });
      var key = { rank: function (c) { return Number(c.dataset.rank); }, score: function (c) { return -Number(c.dataset.score); }, rating: function (c) { return -Number(c.dataset.rating) * 1e7 - Number(c.dataset.reviews); }, reviews: function (c) { return -Number(c.dataset.reviews); } }[state.sort];
      shown.sort(function (a, b) { return key(a) - key(b); }).forEach(function (c) { list.insertBefore(c, empty); });
      visibleIds = shown.map(function (c) { return c.dataset.id; });
      countEl.textContent = shown.length + ' place' + (shown.length === 1 ? '' : 's') + ' shown';
      empty.hidden = shown.length > 0;
      catBtns.forEach(function (b) { var on = b.dataset.cat === state.cat; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
      if (map) map.show(visibleIds);
      if (pushUrl) {
        var u = new URL(location.href);
        [['area', state.area], ['cat', state.cat], ['min', state.min || '']].forEach(function (kv) { if (kv[1]) u.searchParams.set(kv[0], kv[1]); else u.searchParams.delete(kv[0]); });
        history.replaceState(null, '', u);
      }
    }

    function setView(v) {
      root.dataset.view = v;
      viewBtns.forEach(function (b) { var on = b.dataset.view === v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
      if (v !== 'list') ensureMap().then(function () { if (map) { map.resize(); map.show(visibleIds); } });
    }

    areaSel.addEventListener('change', function () { state.area = areaSel.value; apply(true); });
    minSel.addEventListener('change', function () { state.min = Number(minSel.value); apply(true); });
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; apply(false); });
    catBtns.forEach(function (b) { b.addEventListener('click', function () { state.cat = b.dataset.cat; apply(true); }); });
    viewBtns.forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.view); }); });
    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.show-on-map'); if (!btn) return;
      if (root.dataset.view === 'list' || !window.matchMedia('(min-width: 1024px)').matches) setView('map');
      ensureMap().then(function () { select(btn.dataset.id, 'list'); root.querySelector('.ex-map-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    });
    list.addEventListener('mouseover', function (e) { var c = e.target.closest('.card'); if (c && map) map.focus(c.dataset.id, false); });

    var desktop = window.matchMedia('(min-width: 1024px)').matches;
    var initial = q.get('view') || (desktop ? 'split' : 'list');
    apply(false);
    setView(initial);
  }

  function initSingle(el) {
    var data = JSON.parse(el.parentNode.querySelector('.ex-data').textContent);
    whenVisible(el, function () { makeMap(el, data, function () {}).then(function (m) { m.show(data.map(function (p) { return p.id; })); }).catch(function () {}); });
  }

  document.querySelectorAll('.explorer').forEach(initExplorer);
  document.querySelectorAll('.ex-map--single').forEach(initSingle);
})();
