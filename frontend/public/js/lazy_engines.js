/* ==========================================================================
   PRAWESH OJHA â€” LAZY ENGINE LOADER
   Loads heavy 3D / map engines only when they are actually needed:
     â€¢ Globe (Three.js + earth_globe.js)  â†’ when the instrument nears the viewport
     â€¢ Live Map (MapLibre + earth_live.js) â†’ on first map click / style click
     â€¢ Workstation (OrbitControls + GLTFLoader + workstation.js) â†’ on demand
   Keeps initial load light on phones (no WebGL/map work until asked).
   ========================================================================== */
(function () {
  'use strict';

  const loaded = {};
  const pending = {};

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (loaded[src]) { resolve(); return; }
      if (pending[src]) { pending[src].push(resolve); return; }
      pending[src] = [resolve];
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => {
        loaded[src] = true;
        (pending[src] || []).forEach((fn) => fn());
        pending[src] = [];
      };
      s.onerror = () => { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadStyle(href) {
    return new Promise((resolve) => {
      if (document.querySelector('link[data-po-style="' + href + '"]')) { resolve(); return; }
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-po-style', href);
      l.onload = resolve;
      l.onerror = resolve;
      document.head.appendChild(l);
    });
  }

  function loadSeries(list) {
    return list.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve());
  }

  // ---- Globe ---------------------------------------------------------------
  let globePromise = null;
  function ensureGlobe() {
    if (globePromise) return globePromise;
    globePromise = loadSeries([
      'js/three.min.js',
      'js/earth_globe.js?v=dark4'
    ]).catch((e) => { console.warn(e); });
    return globePromise;
  }

  // ---- Live Map ------------------------------------------------------------
  let mapPromise = null;
  function ensureMap() {
    if (mapPromise) return mapPromise;
    mapPromise = loadStyle('css/maplibre-gl.css?v=dark4')
      .then(() => loadSeries([
        'js/vendor/maplibre-gl-csp.js',
        'js/earth_live.js?v=dark4'
      ]))
      .catch((e) => { console.warn(e); });
    return mapPromise;
  }

  // ---- Workstation ---------------------------------------------------------
  let pcPromise = null;
  function ensureWorkstation() {
    if (pcPromise) return pcPromise;
    pcPromise = loadSeries([
      'js/three.min.js',
      'js/OrbitControls.js',
      'js/GLTFLoader.js',
      'js/workstation.js?v=dark4'
    ]).catch((e) => { console.warn(e); });
    return pcPromise;
  }

  // Expose to other scripts
  window.PO_ensureGlobe = ensureGlobe;
  window.PO_ensureMap = ensureMap;
  window.PO_ensureWorkstation = ensureWorkstation;

  // ---- Trigger: load globe when instrument approaches viewport -------------
  const instrument = document.getElementById('instrument');
  if (instrument) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            ensureGlobe();
            io.disconnect();
          }
        });
      }, { rootMargin: '700px 0px' });
      io.observe(instrument);
    } else {
      window.addEventListener('scroll', function onScroll() {
        if (window.scrollY + window.innerHeight > instrument.offsetTop - 700) {
          ensureGlobe();
          window.removeEventListener('scroll', onScroll);
        }
      }, { passive: true });
    }
  }

  // ---- Trigger: map mode buttons (load MapLibre, then replay the action) ----
  function replayAfterLoad(selector, attr) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest && e.target.closest(selector);
      if (!btn) return;
      if (window.isRealMapActive && window.isRealMapActive()) return; // already loaded & handled
      if (loaded['js/earth_live.js?v=dark4']) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ensureMap().then(() => {
        // Let earth_live.js bind, then re-run the intended action
        setTimeout(() => {
          if (selector === '#btn-mode-map' || selector === '#btn-expand-map') {
            if (selector === '#btn-expand-map') {
              if (window.PO_MAP && window.PO_MAP.open) window.PO_MAP.open(null);
            } else if (window.showDhulikhelMap) {
              window.showDhulikhelMap();
            }
          } else if (attr) {
            const mode = btn.getAttribute(attr);
            if (window.showDhulikhelMap) window.showDhulikhelMap();
            if (window.setRealMapLayer) window.setRealMapLayer(mode === 'satellite' ? 'sat' : mode);
          }
        }, 60);
      });
    }, true);
  }
  replayAfterLoad('#btn-mode-map');
  replayAfterLoad('#btn-expand-map');
  replayAfterLoad('[data-map-style]', 'data-map-style');

  // ---- Trigger: workstation button -----------------------------------------
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('#btn-mode-pc');
    if (!btn) return;
    if (loaded['js/workstation.js?v=dark4']) return;
    if (window.__workstationActive) return;
    // Let workstation.js handle it once loaded
    ensureWorkstation().then(() => {
      setTimeout(() => {
        const b = document.getElementById('btn-mode-pc');
        if (b) b.click();
      }, 60);
    });
  }, true);
})();
