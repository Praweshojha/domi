/* ==========================================================================
   PRAWESH OJHA — EARTH, LIVE
   Real MapLibre GL map (vector tiles via OpenFreeMap + Esri satellite)
   inside the instrument dial + a full-screen map explorer modal.
   Hooks: window.isRealMapActive / showDhulikhelMap / showGlobeOrbit / setRealMapLayer
   ========================================================================== */
(function () {
  'use strict';

  const mapEl = document.getElementById('interactive-map');
  if (!mapEl || typeof window.maplibregl === 'undefined') return;

  const maplibregl = window.maplibregl;
  try { maplibregl.setWorkerUrl('js/vendor/maplibre-gl-csp-worker.js'); } catch (e) { /* older builds */ }

  const DHULIKHEL = [85.5385, 27.6195]; // Kathmandu University, Dhulikhel

  const PLACES = [
    { id: 'ku', name: 'Kathmandu University', short: 'KU', lng: 85.5385, lat: 27.6195, zoom: 16.4, pitch: 52, bearing: -28, note: 'Home campus · Geomatics Engineering · 1,450 m' },
    { id: 'dhulikhel', name: 'Dhulikhel', short: 'Dhulikhel', lng: 85.5397, lat: 27.6222, zoom: 14.6, pitch: 44, bearing: -18, note: '27.62°N 85.54°E · hill town of Kavrepalanchok' },
    { id: 'banepa', name: 'Banepa', short: 'Banepa', lng: 85.5219, lat: 27.6325, zoom: 14.4, pitch: 40, bearing: 12, note: 'Valley town · Araniko Highway · drone survey base' },
    { id: 'nagarkot', name: 'Nagarkot', short: 'Nagarkot', lng: 85.5206, lat: 27.7154, zoom: 13.8, pitch: 55, bearing: 24, note: '2,175 m ridge · Himalayan panorama' },
    { id: 'kathmandu', name: 'Kathmandu', short: 'Kathmandu', lng: 85.3240, lat: 27.7172, zoom: 12.6, pitch: 35, bearing: 0, note: 'Capital valley · 1,400 m' },
    { id: 'everest', name: 'Mount Everest', short: 'Everest', lng: 86.9250, lat: 27.9881, zoom: 11.4, pitch: 60, bearing: -20, note: '8,848.86 m · Sagarmatha' },
    { id: 'pokhara', name: 'Pokhara', short: 'Pokhara', lng: 83.9856, lat: 28.2096, zoom: 12.4, pitch: 45, bearing: 0, note: 'Lakeside city · Annapurna gateway' },
    { id: 'lumbini', name: 'Lumbini', short: 'Lumbini', lng: 83.2762, lat: 27.4847, zoom: 13.6, pitch: 35, bearing: 0, note: 'Birthplace of the Buddha' }
  ];

  // ---- Styles -------------------------------------------------------------
  const STYLE_URLS = {
    dark: 'https://tiles.openfreemap.org/styles/dark',
    liberty: 'https://tiles.openfreemap.org/styles/liberty',
    bright: 'https://tiles.openfreemap.org/styles/bright',
    positron: 'https://tiles.openfreemap.org/styles/positron'
  };

  function satelliteStyle() {
    return {
      version: 8,
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        sat: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Esri World Imagery'
        },
        labels: {
          type: 'raster',
          tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19
        }
      },
      layers: [
        { id: 'sat', type: 'raster', source: 'sat' },
        { id: 'labels', type: 'raster', source: 'labels', paint: { 'raster-opacity': 0.72 } }
      ]
    };
  }

  const styleCache = {};
  async function getStyle(key) {
    if (styleCache[key]) return styleCache[key];
    if (key === 'satellite') {
      const s = satelliteStyle();
      styleCache[key] = s;
      return s;
    }
    try {
      const res = await fetch(STYLE_URLS[key] || STYLE_URLS.dark);
      const style = await res.json();
      // Use English / Latin labels only — avoids missing glyph ranges (e.g. Newa script) returning 404
      (style.layers || []).forEach((l) => {
        if (l.layout && l.layout['text-field']) {
          l.layout['text-field'] = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ''];
        }
        if (l.layout && l.layout['text-font']) {
          l.layout['text-font'] = ['Noto Sans Regular'];
        }
      });
      styleCache[key] = style;
      return style;
    } catch (e) {
      return STYLE_URLS.dark;
    }
  }

  const BLANK_STYLE = {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0b0b0c' } }]
  };

  function applyStyle(map, key) {
    return getStyle(key).then((style) => {
      if (map && style) {
        try { map.setStyle(style); } catch (e) { /* noop */ }
      }
    });
  }

  // ---- Pin element --------------------------------------------------------
  function makePin(place, isMain) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ml-pin' + (isMain ? ' ml-pin-main' : '');
    el.setAttribute('aria-label', place.name);
    el.innerHTML = '<span class="ml-pin-dot"></span><span class="ml-pin-label"></span>';
    el.querySelector('.ml-pin-label').textContent = place.short;
    return el;
  }

  // ---- Create a map instance ---------------------------------------------
  function createMap(container, opts) {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const small = window.innerWidth < 900;
    const map = new maplibregl.Map({
      container,
      style: BLANK_STYLE,
      center: opts.center || DHULIKHEL,
      zoom: opts.zoom || 13.2,
      pitch: opts.pitch || 40,
      bearing: opts.bearing || -18,
      minZoom: opts.minZoom || 3,
      maxZoom: 19,
      antialias: !coarse && !small,
      pixelRatio: Math.min(window.devicePixelRatio || 1, coarse || small ? 1.5 : 2),
      attributionControl: false,
      localIdeographFontFamily: 'sans-serif',
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true,
      cooperativeGestures: false,
      fadeDuration: coarse || small ? 0 : 200
    });
    applyStyle(map, 'dark');
    return map;
  }

  function addMarkers(map) {
    const markers = [];
    PLACES.forEach((place, i) => {
      const el = makePin(place, i === 0);

      // Build popup content as a DOM node (safe, no innerHTML with data)
      const popupEl = document.createElement('div');
      popupEl.className = 'ml-popup-in';
      const b = document.createElement('b');
      b.textContent = place.name;
      const s = document.createElement('span');
      s.textContent = place.note;
      popupEl.appendChild(b);
      popupEl.appendChild(s);

      const popup = new maplibregl.Popup({
        offset: 18,
        closeButton: false,
        className: 'ml-popup',
        maxWidth: '220px'
      })
        .setLngLat([place.lng, place.lat])
        .setDOMContent(popupEl);

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([place.lng, place.lat])
        .setPopup(popup)
        .addTo(map);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        flyToPlace(map, place);
      });
      markers.push({ marker, place });
    });
    return markers;
  }

  function flyToPlace(map, place) {
    map.flyTo({
      center: [place.lng, place.lat],
      zoom: place.zoom,
      pitch: place.pitch,
      bearing: place.bearing,
      speed: 0.9,
      curve: 1.42,
      essential: true
    });
  }

  // ==========================================================================
  // 1. DIAL MAP (inside the instrument)
  // ==========================================================================
  const captionText = document.getElementById('dial-mode-text');
  const dialWrapper = document.getElementById('instrument-dial');
  const earthCanvas = document.getElementById('earth-canvas');
  const workstationCanvas = document.getElementById('workstation-canvas');
  const pinCallout = document.getElementById('dial-pin-callout');
  const zoomControls = document.querySelector('.dial-zoom-controls');

  let dialMap = null;
  let dialMarkers = [];
  let isMapActive = false;
  let currentStyle = 'dark';
  let currentStyleMode = 'dark';

  function initDialMap() {
    if (dialMap) return dialMap;
    dialMap = createMap(mapEl, { center: DHULIKHEL, zoom: 13.6, pitch: 46, bearing: -20 });
    dialMap.on('load', () => {
      dialMarkers = addMarkers(dialMap);
      updateDialCaption();
    });
    dialMap.on('move', () => {
      const c = dialMap.getCenter();
      const z = dialMap.getZoom().toFixed(2);
      const el = document.getElementById('map-readout');
      if (el) el.textContent = `${Math.abs(c.lat).toFixed(4)}°${c.lat >= 0 ? 'N' : 'S'} · ${Math.abs(c.lng).toFixed(4)}°${c.lng >= 0 ? 'E' : 'W'} · z${z}`;
    });
    return dialMap;
  }

  function updateDialCaption() {
    if (!captionText || !isMapActive || !dialMap) return;
    const c = dialMap.getCenter();
    const z = dialMap.getZoom();
    let where = 'dhulikhel · kathmandu university';
    if (z >= 16.5) where = 'kathmandu university campus · building level';
    else if (z >= 14.5) where = 'dhulikhel valley & kathmandu university';
    else if (z >= 11.5) where = 'kavrepalanchok · banepa–dhulikhel corridor';
    else if (z < 8) where = 'nepal & the himalaya';
    captionText.textContent = `fig. 1 · ${Math.abs(c.lat).toFixed(4)}°N ${Math.abs(c.lng).toFixed(4)}°E · ${where} · [drag to pan · scroll to zoom]`;
  }

  function setDialStyle(mode) {
    currentStyleMode = mode;
    currentStyle = mode;
    if (dialMap) applyStyle(dialMap, mode);
    document.querySelectorAll('[data-map-style]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-map-style') === mode);
    });
  }

  function showDhulikhelMap() {
    isMapActive = true;
    initDialMap();
    mapEl.classList.remove('is-hidden');
    if (earthCanvas) earthCanvas.classList.add('is-hidden');
    if (workstationCanvas) workstationCanvas.classList.add('is-hidden');
    if (pinCallout) pinCallout.style.opacity = '0';
    if (dialWrapper) dialWrapper.classList.add('is-map-mode');
    if (zoomControls) zoomControls.style.display = 'flex';

    const btnGlobe = document.getElementById('btn-mode-globe');
    const btnMap = document.getElementById('btn-mode-map');
    const btnPc = document.getElementById('btn-mode-pc');
    if (btnMap) btnMap.classList.add('is-active');
    if (btnGlobe) btnGlobe.classList.remove('is-active');
    if (btnPc) btnPc.classList.remove('is-active');

    setTimeout(() => {
      if (dialMap) {
        dialMap.resize();
        dialMap.flyTo({ center: DHULIKHEL, zoom: 14.4, pitch: 46, bearing: -20, duration: 1200, essential: true });
      }
      updateDialCaption();
    }, 80);
  }

  function showGlobeOrbit() {
    isMapActive = false;
    mapEl.classList.add('is-hidden');
    if (earthCanvas) earthCanvas.classList.remove('is-hidden');
    if (workstationCanvas) workstationCanvas.classList.add('is-hidden');
    if (pinCallout) pinCallout.style.opacity = '1';
    if (dialWrapper) dialWrapper.classList.remove('is-map-mode');
    if (zoomControls) zoomControls.style.display = 'flex';

    const btnGlobe = document.getElementById('btn-mode-globe');
    const btnMap = document.getElementById('btn-mode-map');
    const btnPc = document.getElementById('btn-mode-pc');
    if (btnGlobe) btnGlobe.classList.add('is-active');
    if (btnMap) btnMap.classList.remove('is-active');
    if (btnPc) btnPc.classList.remove('is-active');

    if (captionText) captionText.textContent = 'fig. 1 · 3d geodetic earth globe · [click globe to zoom into dhulikhel map]';
  }

  // ==========================================================================
  // 2. FULL MAP EXPLORER MODAL
  // ==========================================================================
  const mapModal = document.getElementById('map-modal');
  const fullMapEl = document.getElementById('full-map');
  let fullMap = null;
  let fullMarkers = [];
  let fullStyleMode = 'dark';
  let tourTimer = null;

  function initFullMap() {
    if (fullMap) return fullMap;
    fullMap = createMap(fullMapEl, { center: DHULIKHEL, zoom: 12.6, pitch: 42, bearing: -18, minZoom: 2.5 });
    fullMap.on('load', () => {
      fullMarkers = addMarkers(fullMap);
      syncFullMapUI();
    });
    fullMap.on('move', syncFullMapUI);
    fullMap.on('style.load', () => {
      // re-attach markers after style swap
      if (fullMap && fullMarkers.length === 0) fullMarkers = addMarkers(fullMap);
    });
    return fullMap;
  }

  function syncFullMapUI() {
    if (!fullMap) return;
    const c = fullMap.getCenter();
    const z = fullMap.getZoom();
    const b = fullMap.getBearing();
    const p = fullMap.getPitch();
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('fm-lat', `${Math.abs(c.lat).toFixed(4)}° ${c.lat >= 0 ? 'N' : 'S'}`);
    set('fm-lng', `${Math.abs(c.lng).toFixed(4)}° ${c.lng >= 0 ? 'E' : 'W'}`);
    set('fm-zoom', z.toFixed(2));
    set('fm-bearing', `${Math.round(b)}°`);
    set('fm-pitch', `${Math.round(p)}°`);
  }

  function openMapModal(place) {
    if (!mapModal) return;
    if (typeof window.__openModal === 'function') window.__openModal(mapModal);
    else { mapModal.classList.add('is-open'); mapModal.setAttribute('aria-hidden', 'false'); }
    initFullMap();
    setTimeout(() => {
      if (!fullMap) return;
      fullMap.resize();
      if (place) flyToPlace(fullMap, place);
      else fullMap.flyTo({ center: DHULIKHEL, zoom: 13.2, pitch: 46, bearing: -20, duration: 1100 });
      syncFullMapUI();
    }, 260);
  }

  // Free GPU memory when the explorer closes and stop any running tour
  function pauseFullMap() {
    stopTour();
    if (fullMap) {
      try { fullMap.stop(); } catch (e) { /* noop */ }
    }
  }

  function setFullMapStyle(mode) {
    fullStyleMode = mode;
    if (fullMap) {
      applyStyle(fullMap, mode);
    }
    document.querySelectorAll('[data-fm-style]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-fm-style') === mode);
    });
  }

  function stopTour() {
    if (tourTimer) { clearTimeout(tourTimer); tourTimer = null; }
    const btn = document.getElementById('fm-tour');
    if (btn) { btn.classList.remove('is-active'); btn.querySelector('span').textContent = 'TAKE THE TOUR'; }
  }

  function startTour() {
    if (!fullMap) return;
    const btn = document.getElementById('fm-tour');
    if (tourTimer) { stopTour(); return; }
    if (btn) { btn.classList.add('is-active'); btn.querySelector('span').textContent = 'STOP TOUR'; }
    let i = 0;
    const step = () => {
      if (!fullMap) return;
      const place = PLACES[i % PLACES.length];
      flyToPlace(fullMap, place);
      highlightPlaceChip(place.id);
      i += 1;
      tourTimer = setTimeout(step, 3600);
    };
    step();
  }

  function highlightPlaceChip(id) {
    document.querySelectorAll('[data-place]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-place') === id));
  }

  // ==========================================================================
  // 3. WIRE UP BUTTONS
  // ==========================================================================
  const btnGlobe = document.getElementById('btn-mode-globe');
  const btnMap = document.getElementById('btn-mode-map');
  const btnPc = document.getElementById('btn-mode-pc');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  const btnZoomReset = document.getElementById('btn-zoom-reset');

  if (btnGlobe) btnGlobe.addEventListener('click', () => {
    if (typeof window.__stopWorkstation === 'function') window.__stopWorkstation();
    showGlobeOrbit();
  });
  if (btnMap) btnMap.addEventListener('click', () => {
    if (typeof window.__stopWorkstation === 'function') window.__stopWorkstation();
    showDhulikhelMap();
  });

  if (btnZoomIn) btnZoomIn.addEventListener('click', (e) => {
    if (!isMapActive) return;
    e.stopPropagation();
    if (dialMap) dialMap.zoomIn({ duration: 300 });
  });
  if (btnZoomOut) btnZoomOut.addEventListener('click', (e) => {
    if (!isMapActive) return;
    e.stopPropagation();
    if (dialMap) dialMap.zoomOut({ duration: 300 });
  });
  if (btnZoomReset) btnZoomReset.addEventListener('click', (e) => {
    if (!isMapActive) return;
    e.stopPropagation();
    if (dialMap) dialMap.flyTo({ center: DHULIKHEL, zoom: 14.2, pitch: 46, bearing: -20, duration: 900, essential: true });
  });

  // Dial style pills (satellite / streets) in instrument copy
  document.querySelectorAll('[data-map-style]').forEach((b) => {
    b.addEventListener('click', () => {
      const mode = b.getAttribute('data-map-style');
      if (!isMapActive) showDhulikhelMap();
      setDialStyle(mode);
    });
  });

  // "Expand map" button
  const expandBtn = document.getElementById('btn-expand-map');
  if (expandBtn) expandBtn.addEventListener('click', () => openMapModal(null));

  // Full map modal controls
  document.querySelectorAll('[data-fm-style]').forEach((b) => {
    b.addEventListener('click', () => setFullMapStyle(b.getAttribute('data-fm-style')));
  });
  document.querySelectorAll('[data-place]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-place');
      const place = PLACES.find((p) => p.id === id);
      if (!place) return;
      stopTour();
      highlightPlaceChip(id);
      if (fullMap) flyToPlace(fullMap, place);
    });
  });
  const fmZoomIn = document.getElementById('fm-zoom-in');
  const fmZoomOut = document.getElementById('fm-zoom-out');
  const fmRotate = document.getElementById('fm-rotate');
  const fmPitch = document.getElementById('fm-pitch-btn');
  const fmReset = document.getElementById('fm-reset');
  const fmTour = document.getElementById('fm-tour');
  if (fmZoomIn) fmZoomIn.addEventListener('click', () => fullMap && fullMap.zoomIn({ duration: 250 }));
  if (fmZoomOut) fmZoomOut.addEventListener('click', () => fullMap && fullMap.zoomOut({ duration: 250 }));
  if (fmRotate) fmRotate.addEventListener('click', () => fullMap && fullMap.easeTo({ bearing: fullMap.getBearing() + 45, duration: 700 }));
  if (fmPitch) fmPitch.addEventListener('click', () => fullMap && fullMap.easeTo({ pitch: fullMap.getPitch() > 30 ? 0 : 55, duration: 700 }));
  if (fmReset) fmReset.addEventListener('click', () => {
    stopTour();
    if (fullMap) fullMap.flyTo({ center: DHULIKHEL, zoom: 13.4, pitch: 46, bearing: -20, duration: 900, essential: true });
  });
  if (fmTour) fmTour.addEventListener('click', startTour);

  if (mapModal) {
    mapModal.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-modal]')) pauseFullMap();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mapModal.classList.contains('is-open')) pauseFullMap();
    });
    // Pause the tour whenever the modal loses its open state (any close path)
    const mo = new MutationObserver(() => {
      if (!mapModal.classList.contains('is-open')) pauseFullMap();
    });
    mo.observe(mapModal, { attributes: true, attributeFilter: ['class'] });
  }

  // Free resources when the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseFullMap();
  });

  // Map click on dial → open full map at that point
  if (mapEl) {
    mapEl.addEventListener('dblclick', () => openMapModal(null));
  }

  // Public hooks used by earth_globe.js / workstation.js
  window.isRealMapActive = () => isMapActive;
  window.showDhulikhelMap = showDhulikhelMap;
  window.showGlobeOrbit = showGlobeOrbit;
  window.openMapExplorer = openMapModal;
  window.setRealMapLayer = (mode) => setDialStyle(mode === 'osm' ? 'dark' : 'satellite');

  // Expose a small API for experience.js
  window.PO_MAP = {
    open: openMapModal,
    flyTo: (id) => {
      const place = PLACES.find((p) => p.id === id);
      if (place) openMapModal(place);
    },
    places: PLACES
  };
})();
