/* ==========================================================================
   PRAWESH OJHA — MOTION EXPERIENCE LAYER (Night Survey edition)
   GSAP + ScrollTrigger · Lenis smooth scroll (desktop wheel only)
   Mobile / touch devices use native momentum scrolling for zero lag.
   ========================================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && window.matchMedia('(hover: none)').matches);
  const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const isSmall = window.innerWidth < 900;
  const lowPower = isTouch || isCoarse || isSmall;

  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = hasGSAP && typeof window.ScrollTrigger !== 'undefined';

  if (hasST) {
    gsap.registerPlugin(ScrollTrigger);
    // Mobile browsers fire resize when the URL bar hides/shows — don't re-layout for that
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  let lenis = null;

  /* ==========================================================================
     PROJECT + PHOTO DATA
     ========================================================================== */
  const PROJECTS = {
    resq: {
      label: 'plate 01 · routing & hazard mcdm',
      title: 'ResQ AI / SafeRoute',
      status: 'in development',
      desc: 'A risk-aware emergency routing concept combining road-network data with terrain and hazard information to explore safer routes during emergencies in Nepal.',
      points: [
        'Combines OpenStreetMap road networks with digital elevation models and hazard layers.',
        'Uses OSRM routing with a multi-criteria decision model to weigh risk along each route.',
        'Aims to surface safer paths during landslides, floods and road closures in hilly Nepal.'
      ],
      tags: ['openstreetmap', 'osrm', 'dem', 'mcdm'],
      link: 'https://github.com/Praweshojha/SafeRouteNepal',
      tpl: 'tpl-resq'
    },
    geosurvey: {
      label: 'plate 02 · desktop geomatics tool',
      title: 'GeoSurveyAssistant',
      status: 'complete',
      desc: 'A desktop application for geomatics engineering designed to assist with spatial data, surveying workflows, and coordinate system management.',
      points: [
        'Built in Java (Swing) as a practical companion for surveying coursework and field workflows.',
        'Handles spatial data, coordinate systems and survey computations in one desktop tool.',
        'Focused on making routine geomatics workflows faster and less error-prone.'
      ],
      tags: ['java', 'swing', 'spatial data'],
      link: 'https://github.com/Praweshojha/GeoSurveyAssistant',
      tpl: 'tpl-geosurvey'
    },
    wordquest: {
      label: 'plate 03 · algorithmic logic puzzle',
      title: 'WordQuest',
      status: 'complete',
      desc: 'A polished Java desktop word puzzle game featuring 5 unique modes, 3 difficulty levels, real-time scoring, and persistent SQLite leaderboard tracking.',
      points: [
        'Five unique puzzle modes across three difficulty levels with real-time scoring.',
        'Persistent SQLite leaderboard tracking via JDBC.',
        'An exercise in clean algorithmic logic, game state and desktop UI polish.'
      ],
      tags: ['java', 'sqlite', 'jdbc', 'algorithms'],
      link: 'https://github.com/Praweshojha/WordQuest',
      tpl: 'tpl-wordquest'
    }
  };

  // Use WebP when the browser supports it (all modern Android/iOS/laptop browsers do);
  // fall back to the original PNG otherwise.
  const CAN_WEBP = (() => {
    try {
      const c = document.createElement('canvas');
      return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { return false; }
  })();
  // (kept as a function so it is evaluated once the DOM is ready)
  const cut = (name) => `img/photos/cut/${name}.${CAN_WEBP ? 'webp' : 'png'}`;

  const GALLERY = [
    { src: cut('cutout-1'), title: 'Off duty.', desc: 'Sunglasses, mountain air, and a rare free afternoon away from the survey sheet.', alt: 'Prawesh Ojha smiling in a purple sleeveless top and sunglasses' },
    { src: cut('cutout-4'), title: 'Golden hour.', desc: 'Adjusting the shades in a terracotta suit — the frame that anchors the hero of this portfolio.', alt: 'Prawesh Ojha adjusting sunglasses in golden light' }
  ];

  // Chip → action map (hero floating chips are interactive)
  const CHIP_ACTIONS = {
    gis: () => scrollToTarget(document.getElementById('expertise')),
    rs: () => {
      scrollToTarget(document.getElementById('instrument'));
      const btn = document.querySelector('[data-map-style="satellite"]');
      if (btn) setTimeout(() => btn.click(), 900);
    },
    ai: () => scrollToTarget(document.getElementById('work')),
    gnss: () => { if (window.PO_MAP) window.PO_MAP.flyTo('ku'); }
  };

  /* ==========================================================================
     HELPERS
     ========================================================================== */
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function cloneTemplate(id) {
    const tpl = document.getElementById(id);
    if (!tpl) return null;
    return tpl.content.cloneNode(true);
  }

  /* ==========================================================================
     1. LENIS SMOOTH SCROLL
     ========================================================================== */
  function initLenis() {
    // Desktop wheel only — on phones/tablets native momentum scroll is smoother and cheaper
    if (reduceMotion || lowPower || typeof window.Lenis === 'undefined') {
      // Native smooth anchors for touch / reduced-motion / no-Lenis
      qsa('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
          const id = link.getAttribute('href');
          if (!id || id === '#') return;
          const target = document.querySelector(id);
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        });
      });
      return null;
    }

    lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      anchors: false
    });
    window.__lenis = lenis;

    if (hasGSAP) {
      lenis.on('scroll', () => { if (hasST) ScrollTrigger.update(); });
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    // Smooth anchor navigation
    qsa('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const id = link.getAttribute('href');
        if (!id || id === '#') return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: id === '#home' ? 0 : -10, duration: 1.35 });
      });
    });

    return lenis;
  }

  function scrollToTarget(target) {
    if (!target) return;
    if (lenis) {
      lenis.scrollTo(target, { offset: target.id === 'home' ? 0 : -10, duration: 1.35 });
    } else {
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ==========================================================================
     2. HERO CANVAS — DRIFTING TERRAIN / STAR POINTS
     ========================================================================== */
  function initHeroCanvas() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, dpr = 1;
    let particles = [];
    let rafId = null;
    let running = true;
    let visible = true;
    let mouseX = 0, mouseY = 0;

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = rect.width; h = rect.height;
      // Cap DPR harder on phones — 2.5-3x screens otherwise burn fill-rate for tiny dots
      dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.75);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = clamp(Math.floor((w * h) / (lowPower ? 42000 : 26000)), lowPower ? 12 : 28, lowPower ? 28 : 80);
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.4,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        a: Math.random() * 0.5 + 0.12,
        tw: Math.random() * Math.PI * 2,
        amber: Math.random() < 0.28
      }));
    };

    const draw = () => {
      rafId = null;
      if (!running || !visible || document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      const t = performance.now() * 0.001;
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
        const px = p.x + mouseX * 10 * (p.r / 1.5);
        const py = p.y + mouseY * 10 * (p.r / 1.5);
        const alpha = p.a * (0.65 + 0.35 * Math.sin(t * 1.4 + p.tw));
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.amber ? `rgba(224,163,90,${alpha})` : `rgba(239,233,223,${alpha * 0.75})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };

    const kick = () => {
      if (!rafId && running && visible && !document.hidden) rafId = requestAnimationFrame(draw);
    };

    resize();
    kick();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { resize(); kick(); }, 180);
    });
    if (!isTouch) {
      window.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        mouseY = (e.clientY / window.innerHeight) * 2 - 1;
      }, { passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running) kick();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    });

    // Stop drawing entirely while the hero is scrolled out of view (phones / long pages)
    if ('IntersectionObserver' in window) {
      const heroEl = canvas.closest('.hero') || canvas;
      const hio = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          visible = entry.isIntersecting;
          if (visible) kick();
          else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        });
      }, { threshold: 0.01 });
      hio.observe(heroEl);
    }
  }

  /* ==========================================================================
     3. CUSTOM CURSOR
     ========================================================================== */
  function initCursor() {
    if (isTouch || reduceMotion) return;
    const dot = qs('#cursor-dot');
    const ring = qs('#cursor-ring');
    if (!dot || !ring) return;

    document.body.classList.add('has-cursor');

    let dx = window.innerWidth / 2, dy = window.innerHeight / 2;
    let rx = dx, ry = dy;
    let shown = false;

    window.addEventListener('mousemove', (e) => {
      dx = e.clientX; dy = e.clientY;
      if (!shown) { shown = true; rx = dx; ry = dy; dot.style.opacity = '1'; ring.style.opacity = '1'; }
      dot.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }, { passive: true });
    document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; shown = false; });
    document.addEventListener('mouseenter', () => { if (shown) { dot.style.opacity = '1'; ring.style.opacity = '1'; } });

    const tick = () => {
      rx += (dx - rx) * 0.16;
      ry += (dy - ry) * 0.16;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    const hoverSel = 'a, button, .project-row, .xcard, .play-entry, .chip-btn, .mode-pill, .gallery-thumbs button, .rail-dot';
    document.addEventListener('pointerover', (e) => {
      if (e.target.closest && e.target.closest(hoverSel)) ring.classList.add('is-hover');
    });
    document.addEventListener('pointerout', (e) => {
      if (e.target.closest && e.target.closest(hoverSel)) ring.classList.remove('is-hover');
    });
  }

  /* ==========================================================================
     4. LOADER — "Hello." BOOT SEQUENCE
     ========================================================================== */
  function initLoader() {
    const loader = qs('#loader');
    const bar = qs('#loader-bar');
    const dots = qsa('.loader-dots i');
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      document.documentElement.classList.remove('is-loading');
      document.body.classList.remove('is-loading');
      if (loader) { loader.classList.add('is-done'); loader.style.display = 'none'; }
      if (lenis) lenis.start();
      if (hasST) ScrollTrigger.refresh();
      window.dispatchEvent(new CustomEvent('po:loaded'));
    };

    if (!loader) { finish(); return; }

    if (reduceMotion || !hasGSAP) { finish(); return; }

    // Touch / small screens: skip the loader entirely so first paint is instant
    if (lowPower) { finish(); return; }

    // Hard safety net: never let the page stay hidden if the timeline stalls
    setTimeout(finish, 4200);

    if (lenis) lenis.stop();

    const counter = { v: 0 };
    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: finish
    });

    tl.set('.loader-word', { opacity: 0, y: 30, filter: 'blur(14px)' })
      .set('.loader-dots i', { opacity: 0.15, scale: 0.7 })
      .set(bar, { scaleX: 0 })
      .to('.loader-word', { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55 })
      .to('.loader-dots i', {
        opacity: 1, scale: 1, duration: 0.22, stagger: 0.07,
        onStart: () => {
          dots.forEach((d, i) => {
            gsap.to(d, { opacity: 0.15, duration: 0.25, delay: 0.4 + i * 0.07, yoyo: true, repeat: 1 });
          });
        }
      }, '-=0.15')
      .to(counter, {
        v: 100, duration: 1.15, ease: 'power2.inOut',
        onUpdate: () => { if (bar) bar.style.transform = `scaleX(${counter.v / 100})`; }
      }, 0.05)
      .to('.loader-word', { opacity: 0, filter: 'blur(12px)', scale: 1.06, duration: 0.4, ease: 'power2.in' }, '+=0.05')
      .to('.loader-meta, .loader-progress, .loader-dots', { opacity: 0, y: -8, duration: 0.3, ease: 'power2.in' }, '-=0.3')
      .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.75, ease: 'power4.inOut' }, '-=0.12');
  }

  /* ==========================================================================
     5. HERO ENTRANCE + PARALLAX
     ========================================================================== */
  function initHero() {
    if (reduceMotion || !hasGSAP) return;

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } });

    tl.from('.hero-lockup', { y: -16, opacity: 0, duration: 0.7 }, 0.1)
      .from('.hero-avail', { y: -16, opacity: 0, duration: 0.7 }, 0.15)
      .from('.hero-name', { y: 90, opacity: 0, duration: 1.2, ease: 'expo.out' }, 0.1)
      .from('.hero-portrait', { y: 90, opacity: 0, scale: 0.94, duration: 1.25, ease: 'expo.out' }, 0.18)
      .from('.hero-chip', { opacity: 0, scale: 0.7, duration: 0.6, stagger: 0.08, ease: 'back.out(2)' }, 0.7)
      .from('.hero-intro', { y: 26, opacity: 0, duration: 0.8 }, 0.42)
      .from('.hero-bottom', { y: 18, opacity: 0, duration: 0.7 }, 0.5);

    const playHero = () => { if (tl.progress() === 0) tl.play(); };
    window.addEventListener('po:loaded', playHero, { once: true });
    // Safety: if the loaded event already fired or is delayed, play anyway once the page is unlocked
    const heroPoll = setInterval(() => {
      if (!document.documentElement.classList.contains('is-loading')) {
        playHero();
        clearInterval(heroPoll);
      }
    }, 250);
    setTimeout(() => { playHero(); clearInterval(heroPoll); }, 5000);

    // Cursive marquee: infinite horizontal loop, scroll-velocity reactive.
    // On touch / small screens it runs as a pure CSS keyframe animation instead of a
    // GSAP ticker tween (compositor-only, no JS work per frame while scrolling).
    const track = qs('#hero-marquee-track');
    if (track) {
      if (lowPower) {
        track.classList.add('marquee-css');
      } else {
        const marquee = gsap.to(track, { xPercent: -50, duration: 38, ease: 'none', repeat: -1 });
        let resetTween = null;
        let lastY = 0;
        let rafPending = false;
        window.addEventListener('scroll', () => {
          if (rafPending) return;
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            const y = window.scrollY;
            const v = Math.min(3.5, 1 + Math.abs(y - lastY) * 0.04);
            lastY = y;
            gsap.to(marquee, { timeScale: v, duration: 0.25, overwrite: true });
            if (resetTween) resetTween.kill();
            resetTween = gsap.to(marquee, { timeScale: 1, duration: 1.2, delay: 0.15, ease: 'power2.out' });
          });
        }, { passive: true });
      }
    }

    // Scroll parallax: portrait drifts, name lifts, marquee shifts.
    // Disabled on touch / small screens — scrub parallax on mobile is the #1 source of scroll jank.
    if (hasST && !lowPower) {
      gsap.to('.hero-portrait', {
        yPercent: -8,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
      });
      gsap.to('.hero-name', {
        yPercent: 14,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
      });
      gsap.to('.hero-marquee-track', {
        xPercent: -6,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
      });
      gsap.to('.hero-intro, .hero-bottom', {
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: '60% top', scrub: true }
      });
    }
  }

  /* ==========================================================================
     6. SCROLL REVEALS + SPLIT HEADLINES
     ========================================================================== */
  function initReveals() {
    if (reduceMotion || !hasST) {
      qsa('.reveal').forEach((el) => { el.style.opacity = '1'; el.style.transform = 'none'; });
      return;
    }

    qsa('.reveal').forEach((el) => {
      gsap.to(el, {
        y: 0, opacity: 1, duration: 0.85, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });

    // Masked line reveals for display statements
    const lineBlocks = [
      { root: '.about-statement', items: '.stmt-inner', stagger: 0.1 },
      { root: '.contact-title', items: '.ct-inner', stagger: 0.1 }
    ];
    lineBlocks.forEach(({ root, items, stagger }) => {
      const scope = qs(root);
      if (!scope) return;
      gsap.set(items, { yPercent: 115 });
      gsap.to(items, {
        yPercent: 0, duration: 1.05, ease: 'power4.out', stagger,
        scrollTrigger: { trigger: scope, start: 'top 82%', once: true }
      });
    });

    // Section titles: clean rise-in (no overflow clipping)
    qsa('.sec-title').forEach((title) => {
      gsap.fromTo(title,
        { y: 56, opacity: 0 },
        {
          y: 0, opacity: 1, duration: 1, ease: 'power4.out',
          scrollTrigger: { trigger: title, start: 'top 88%', once: true }
        }
      );
    });

    // About giant background text drift (desktop only — scrubbed transform on a huge text node is expensive on phones)
    if (!lowPower) {
      gsap.to('.about-bg-text', {
        xPercent: -8, yPercent: -4, ease: 'none',
        scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    // About stats count-up
    qsa('.stat-num[data-count]').forEach((el) => {
      const target = parseInt(el.getAttribute('data-count'), 10) || 0;
      const suffix = el.getAttribute('data-suffix') || '';
      const pad = String(target).length < 2 ? 2 : 0;
      const obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => {
          gsap.to(obj, {
            v: target, duration: 1.4, ease: 'power2.out',
            onUpdate: () => {
              const n = Math.round(obj.v);
              el.textContent = (pad ? String(n).padStart(pad, '0') : n.toLocaleString('en-US')) + suffix;
            }
          });
        }
      });
    });

    // Journey rule grows
    gsap.fromTo('.journey-rule', { scaleX: 0 }, {
      scaleX: 1, duration: 1.1, ease: 'power3.out',
      scrollTrigger: { trigger: '.journey-rule', start: 'top 88%', once: true }
    });
  }

  /* ==========================================================================
     7. PROJECT ROWS — FLOATING PREVIEW + MODAL
     ========================================================================== */
  function initProjects() {
    const list = qs('#project-list');
    const preview = qs('#project-preview');
    const previewVisual = qs('#project-preview-visual');
    const previewLabel = qs('#project-preview-label');
    const previewStatus = qs('#project-preview-status');
    const modal = qs('#project-modal');

    let currentKey = null;

    // Preview follows pointer on hover (desktop)
    if (list && preview && previewVisual && !isTouch && !reduceMotion) {
      let tx = 0, ty = 0, cx = 0, cy = 0, active = false, rafId = null;

      const render = () => {
        cx += (tx - cx) * 0.14;
        cy += (ty - cy) * 0.14;
        preview.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%) rotate(${clamp((tx - cx) * 0.05, -6, 6)}deg) scale(${active ? 1 : 0.9})`;
        if (!active && Math.abs(tx - cx) < 0.3 && Math.abs(ty - cy) < 0.3) { rafId = null; return; }
        rafId = requestAnimationFrame(render);
      };

      const show = (row) => {
        const key = row.getAttribute('data-project');
        const data = PROJECTS[key];
        if (!data) return;
        currentKey = key;
        previewVisual.innerHTML = '';
        const tpl = cloneTemplate(data.tpl);
        if (tpl) previewVisual.appendChild(tpl);
        if (previewLabel) previewLabel.textContent = data.label;
        if (previewStatus) previewStatus.textContent = data.status;
        active = true;
        preview.classList.add('is-visible');
        if (!rafId) rafId = requestAnimationFrame(render);
      };

      const hide = () => {
        if (!active) return;
        active = false;
        preview.classList.remove('is-visible');
        if (!rafId) rafId = requestAnimationFrame(render);
      };

      qsa('.project-row', list).forEach((row) => {
        row.addEventListener('pointerenter', () => show(row));
        row.addEventListener('pointerleave', hide);
        row.addEventListener('focus', () => show(row));
        row.addEventListener('blur', hide);
      });

      list.addEventListener('pointermove', (e) => {
        const offset = window.innerWidth > 1100 ? 230 : 160;
        tx = e.clientX + offset;
        ty = e.clientY;
      }, { passive: true });
      list.addEventListener('pointerleave', hide);
      window.addEventListener('scroll', hide, { passive: true });
      if (lenis) lenis.on('scroll', hide);
      qsa('.project-row', list).forEach((row) => row.addEventListener('click', hide));
    }

    // Open modal
    const openProject = (key) => {
      const data = PROJECTS[key];
      if (!data || !modal) return;
      const visual = qs('#project-modal-visual', modal);
      const title = qs('#project-modal-title', modal);
      const desc = qs('#project-modal-desc', modal);
      const points = qs('#project-modal-points', modal);
      const tags = qs('#project-modal-tags', modal);
      const link = qs('#project-modal-link', modal);
      const label = qs('#project-modal-label', modal);
      const status = qs('#project-modal-status', modal);

      if (visual) {
        visual.innerHTML = '';
        const tpl = cloneTemplate(data.tpl);
        if (tpl) visual.appendChild(tpl);
      }
      if (title) title.textContent = data.title;
      if (desc) desc.textContent = data.desc;
      if (label) label.textContent = data.label;
      if (status) status.textContent = data.status;
      if (points) {
        points.innerHTML = '';
        data.points.forEach((pt) => {
          const li = document.createElement('li');
          li.textContent = pt;
          points.appendChild(li);
        });
      }
      if (tags) {
        tags.innerHTML = '';
        data.tags.forEach((t) => {
          const s = document.createElement('span');
          s.textContent = t;
          tags.appendChild(s);
        });
      }
      if (link) link.href = data.link;

      openModal(modal);
    };

    qsa('.project-row').forEach((row) => {
      row.addEventListener('click', () => openProject(row.getAttribute('data-project')));
    });

    // Animate inner SVG draw when modal opens
    const observer = new MutationObserver(() => {
      if (modal && modal.classList.contains('is-open') && hasGSAP && !reduceMotion) {
        const paths = qsa('.modal-visual .proj-svg path', modal);
        if (paths.length) {
          gsap.fromTo(paths, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.03, ease: 'power2.out' });
        }
      }
    });
    if (modal) observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  /* ==========================================================================
     8. EXPERTISE — HORIZONTAL RAIL (scroll-linked on desktop, drag/swipe)
     ========================================================================== */
  function initExpertise() {
    const section = qs('#expertise');
    const viewport = qs('#expertise-viewport');
    const track = qs('#expertise-track');
    if (!section || !viewport || !track) return;

    // Drag-to-scroll (mouse + pen). Touch uses native momentum scroll.
    let down = false, startX = 0, startLeft = 0, moved = false;
    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      down = true; moved = false;
      startX = e.clientX;
      startLeft = viewport.scrollLeft;
      viewport.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      viewport.scrollLeft = startLeft - dx;
      // If the user drags during the pinned horizontal phase, let the rail drive the page scroll
      if (hasST && !isTouch) {
        const st = ScrollTrigger.getById && ScrollTrigger.getById('expertise-pin');
        if (st && st.isActive) {
          const max = Math.max(1, viewport.scrollWidth - viewport.clientWidth);
          const targetY = st.start + (viewport.scrollLeft / max) * (st.end - st.start);
          if (lenis) lenis.scrollTo(targetY, { duration: 0.35, immediate: false });
        }
      }
    });
    const endDrag = () => {
      if (!down) return;
      down = false;
      viewport.classList.remove('is-dragging');
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);

    // Desktop: vertical scroll drives horizontal rail, with pin
    if (reduceMotion || !hasST || isTouch) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', () => {
      const getDistance = () => Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      if (getDistance() < 10) return;

      const tween = gsap.to(viewport, {
        scrollLeft: () => getDistance(),
        ease: 'none',
        scrollTrigger: {
          id: 'expertise-pin',
          trigger: section,
          start: 'top top',
          end: () => '+=' + (getDistance() + window.innerHeight * 0.7),
          pin: true,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });

      return () => { tween.scrollTrigger && tween.scrollTrigger.kill(); tween.kill(); };
    });
  }

  /* ==========================================================================
     9. MODALS (generic open/close + focus + ESC)
     ========================================================================== */
  let lastFocused = null;
  let lockCount = 0;
  function lockScroll() {
    lockCount += 1;
    document.documentElement.classList.add('is-locked');
    document.body.classList.add('is-locked');
    if (lenis) lenis.stop();
  }
  function unlockScroll() {
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.documentElement.classList.remove('is-locked');
      document.body.classList.remove('is-locked');
      if (lenis) lenis.start();
    }
  }
  function openModal(modal) {
    if (!modal || modal.classList.contains('is-open')) return;
    lastFocused = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    lockScroll();
    const closeBtn = qs('.modal-close', modal);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function closeModal(modal) {
    if (!modal || !modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    unlockScroll();
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus({ preventScroll: true });
  }
  window.__openModal = openModal;
  window.__closeModal = closeModal;
  function initModalClosers() {
    qsa('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target.closest('[data-close-modal]')) closeModal(modal);
      });
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const open = qs('.modal.is-open');
        if (open) closeModal(open);
      }
    });
  }

  /* ==========================================================================
     10. GALLERY LIGHTBOX
     ========================================================================== */
  function initGallery() {
    const modal = qs('#gallery-modal');
    const opener = qs('#open-gallery');
    const img = qs('#gallery-img');
    const count = qs('#gallery-count');
    const title = qs('#gallery-title');
    const desc = qs('#gallery-desc');
    const thumbs = qs('#gallery-thumbs');
    const prev = qs('#gallery-prev');
    const next = qs('#gallery-next');
    if (!modal || !opener || !img) return;

    let index = 0;

    if (thumbs) {
      GALLERY.forEach((item, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-label', `Show photo ${i + 1}: ${item.title}`);
        const t = document.createElement('img');
        t.src = item.src; t.alt = ''; t.loading = 'lazy';
        btn.appendChild(t);
        btn.addEventListener('click', () => show(i));
        thumbs.appendChild(btn);
      });
    }

    let switchTimer = null;
    const show = (i) => {
      index = (i + GALLERY.length) % GALLERY.length;
      const item = GALLERY[index];
      clearTimeout(switchTimer);
      img.classList.add('is-switching');
      switchTimer = setTimeout(() => {
        img.src = item.src;
        img.alt = item.alt;
        img.classList.remove('is-switching');
      }, reduceMotion ? 0 : 160);
      if (count) count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(GALLERY.length).padStart(2, '0')}`;
      if (title) title.textContent = item.title;
      if (desc) desc.textContent = item.desc;
      qsa('button', thumbs).forEach((b, bi) => b.classList.toggle('is-active', bi === index));
    };

    opener.addEventListener('click', () => {
      show(index);
      openModal(modal);
    });
    if (prev) prev.addEventListener('click', () => show(index - 1));
    if (next) next.addEventListener('click', () => show(index + 1));
    window.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });

    // Swipe left/right on the photo stage (touch devices)
    const stage = qs('.gallery-stage', modal);
    if (stage) {
      let sx = 0, sy = 0, tracking = false;
      stage.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (!tracking) return;
        tracking = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          show(index + (dx < 0 ? 1 : -1));
        }
      }, { passive: true });
    }
  }

  /* ==========================================================================
     12. SCROLL RAIL + ACTIVE NAV
     ========================================================================== */
  function initScrollRail() {
    const fill = qs('#scroll-rail-fill');
    const dots = qsa('.rail-dot');
    const navLinks = qsa('.nav-link[data-nav]');

    const sections = ['home', 'about', 'work', 'expertise', 'instrument', 'play', 'journey', 'contact']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const updateProgress = (progress) => {
      if (fill) fill.style.transform = `scaleY(${clamp(progress, 0, 1)})`;
    };

    const setActive = (id) => {
      dots.forEach((d) => d.classList.toggle('is-active', d.getAttribute('data-target') === id));
      navLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('data-nav') === id));
    };

    dots.forEach((dot) => {
      dot.addEventListener('click', () => scrollToTarget(document.getElementById(dot.getAttribute('data-target'))));
    });

    if (hasST) {
      ScrollTrigger.create({
        start: 0, end: 'max',
        onUpdate: (self) => updateProgress(self.progress)
      });
      sections.forEach((sec) => {
        ScrollTrigger.create({
          trigger: sec,
          start: 'top 45%',
          end: 'bottom 45%',
          onToggle: (self) => { if (self.isActive) setActive(sec.id); }
        });
      });
    } else {
      window.addEventListener('scroll', () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        updateProgress(max > 0 ? window.scrollY / max : 0);
      }, { passive: true });
    }
  }

  /* ==========================================================================
     13. NAV REVEAL AFTER HERO + MAGNETIC BUTTONS + EASTER EGG
     ========================================================================== */
  function initNavReveal() {
    const nav = qs('#site-nav');
    if (!nav) return;
    const videoToggle = qs('#video-motion-toggle');
    let ticking = false;
    let lastPast = null;
    const apply = () => {
      ticking = false;
      const threshold = window.innerHeight * 0.72;
      const past = window.scrollY > threshold;
      if (past !== lastPast) {
        lastPast = past;
        nav.classList.toggle('is-hero', !past);
      }
      // keep mobile menu toggle reachable while menu is open
      const mobileNav = qs('#mobile-navigation');
      if (mobileNav && mobileNav.classList.contains('is-open')) nav.classList.remove('is-hero');
      // the video control only matters while the hero (and its video) is on screen
      if (videoToggle) videoToggle.classList.toggle('is-away', window.scrollY > window.innerHeight * 0.85);
    };
    const toggle = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', toggle, { passive: true });
    if (lenis) lenis.on('scroll', toggle);
  }

  function initMagnetic() {
    if (isTouch || reduceMotion || !hasGSAP) return;
    qsa('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.22);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.28);
      });
      el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
  }

  function initEasterEgg() {
    const btn = qs('#footer-egg');
    const toast = qs('#egg-toast');
    if (!btn || !toast) return;
    let timer = null;
    btn.addEventListener('click', () => {
      toast.textContent = '📍 27.6195°N · 85.5385°E — Dhulikhel, Nepal · 1,450 m above sea level · WGS 84';
      toast.classList.add('is-visible');
      clearTimeout(timer);
      timer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
    });
  }

  /* ==========================================================================
     14. XCARD HOVER MICRO (subtle tilt)
     ========================================================================== */
  function initXCardMicro() {
    if (isTouch || reduceMotion || !hasGSAP) return;
    qsa('.xcard').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(card, { rotateY: px * 6, rotateX: -py * 5, transformPerspective: 900, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      });
      card.addEventListener('pointerleave', () => {
        gsap.to(card, { rotateY: 0, rotateX: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
      });
    });
  }

  /* ==========================================================================
     15. CINEMATIC INTERACTIONS — chips, cue, coords, about portrait, gallery sync
     ========================================================================== */
  function initCinematics() {
    // Hero floating chips → jump to relevant section / map
    qsa('.hero-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const key = chip.getAttribute('data-chip');
        const fn = CHIP_ACTIONS[key];
        if (fn) fn();
      });
    });

    // Scroll cue → smooth scroll to about
    const cue = qs('#hero-scroll-cue');
    if (cue) cue.addEventListener('click', () => scrollToTarget(document.getElementById('about')));

    // Coordinates → copy to clipboard
    const coords = qs('#coords-copy');
    if (coords) {
      coords.addEventListener('click', async () => {
        const text = '27.6195°N, 85.5385°E';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
          const old = coords.innerHTML;
          coords.innerHTML = 'COPIED ✓';
          coords.classList.add('is-copied');
          setTimeout(() => { coords.innerHTML = old; coords.classList.remove('is-copied'); }, 1800);
        } catch (err) { /* noop */ }
      });
    }

    // About portrait → opens the gallery at the formal frame (second photo)
    const aboutPortrait = qs('#about-portrait');
    if (aboutPortrait) {
      aboutPortrait.addEventListener('click', () => {
        const opener = qs('#open-gallery');
        if (opener) {
          opener.click();
          const secondThumb = qs('#gallery-thumbs button:nth-child(2)');
          if (secondThumb) secondThumb.click();
        }
      });
    }
  }

  /* ==========================================================================
     16. PAUSE OFF-SCREEN CSS ANIMATIONS (phones)
     Decorative infinite animations (floating chips, compass needle, bezel spin)
     keep compositing even when their section is far off-screen. Pause them
     with a class while off-screen so the phone GPU only animates what is visible.
     ========================================================================== */
  function initOffscreenPause() {
    if (!lowPower || !('IntersectionObserver' in window)) return;
    const sections = qsa('#about, #work, #expertise, #instrument, #play, #journey, #contact');
    if (!sections.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
      });
    }, { rootMargin: '160px 0px' });
    sections.forEach((s) => io.observe(s));
  }

  /* ==========================================================================
     BOOT
     ========================================================================== */
  function boot() {
    const noMotion = reduceMotion || !hasGSAP;
    if (noMotion) document.documentElement.classList.add('no-motion');
    if (lowPower) document.documentElement.classList.add('low-power');

    lenis = initLenis();
    initHeroCanvas();
    initCursor();
    initHero();
    initReveals();
    initProjects();
    initExpertise();
    initModalClosers();
    initGallery();
    initScrollRail();
    initNavReveal();
    initMagnetic();
    initEasterEgg();
    initXCardMicro();
    initCinematics();
    initOffscreenPause();
    initLoader();

    // Keep GSAP measurements fresh when the device rotates or fonts finish loading
    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (!hasST) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 220);
    };
    window.addEventListener('orientationchange', scheduleRefresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleRefresh);
    window.addEventListener('load', scheduleRefresh, { once: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
