// ==========================================================================
// PRAWESH OJHA — CORE BEHAVIOUR (navigation, video, email copy, contact form)
// Motion & scroll choreography live in experience.js
// ==========================================================================

// Dynamic Footer Year
const yearEl = document.querySelector('#year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Mobile Navigation
const mobileToggle = document.querySelector('.mobile-nav-toggle');
const mobileNav = document.getElementById('mobile-navigation');
if (mobileToggle && mobileNav) {
  const closeNav = () => {
    if (!mobileNav.classList.contains('is-open')) return;
    mobileNav.classList.remove('is-open');
    mobileToggle.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('is-locked');
    document.body.classList.remove('is-locked');
    if (window.__lenis && typeof window.__lenis.start === 'function') window.__lenis.start();
  };
  mobileToggle.addEventListener('click', () => {
    const open = !mobileNav.classList.contains('is-open');
    mobileNav.classList.toggle('is-open', open);
    mobileToggle.setAttribute('aria-expanded', String(open));
    // Lock the html element too — body overflow:hidden alone is ignored on iOS Safari
    document.documentElement.classList.toggle('is-locked', open);
    document.body.classList.toggle('is-locked', open);
    if (window.__lenis && typeof window.__lenis.start === 'function') {
      open ? window.__lenis.stop() : window.__lenis.start();
    }
  });
  mobileNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });
}

// Background Video Controller
// Performance: the 10 MB drone loop is desktop-only. Phones/tablets (and
// reduced-motion users) keep the lightweight hero poster frame, which saves
// data and battery and avoids iOS low-power autoplay stalls.
const bgVideo = document.getElementById('bg-video');
const videoToggleBtn = document.getElementById('video-motion-toggle');

if (bgVideo && videoToggleBtn) {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const isSmall = window.innerWidth < 900;
  const saveData = navigator.connection && navigator.connection.saveData;
  const skipVideo = reduceMotion || isTouch || isSmall || saveData;

  let userPaused = false;

  const updateBtnState = (isPaused) => {
    videoToggleBtn.classList.toggle('paused', isPaused);
    const label = isPaused ? 'Play background video' : 'Pause background video';
    videoToggleBtn.setAttribute('aria-label', label);
    videoToggleBtn.setAttribute('title', label);
  };

  const playVideo = () => {
    bgVideo.muted = true;
    bgVideo.defaultMuted = true;
    bgVideo.playsInline = true;
    const p = bgVideo.play();
    if (p !== undefined) {
      p.then(() => updateBtnState(false)).catch(() => updateBtnState(true));
    }
  };

  if (skipVideo) {
    // Drop the source so the browser never fetches the 10 MB file; poster stays visible.
    userPaused = true;
    bgVideo.removeAttribute('autoplay');
    bgVideo.querySelectorAll('source').forEach((s) => s.remove());
    bgVideo.load();
    videoToggleBtn.classList.add('is-away');
    // The toggle now has no video to control — remove it completely on touch/small screens
    videoToggleBtn.style.display = 'none';
  } else {
    playVideo();
    videoToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (bgVideo.paused) {
        userPaused = false;
        playVideo();
      } else {
        userPaused = true;
        bgVideo.pause();
        updateBtnState(true);
      }
    });

    // Pause the video while it is scrolled out of view (saves CPU/GPU on laptops)
    if ('IntersectionObserver' in window) {
      const vio = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!userPaused && bgVideo.paused) playVideo();
          } else if (!bgVideo.paused) {
            bgVideo.pause();
          }
        });
      }, { threshold: 0.01 });
      vio.observe(bgVideo);
    }

    window.addEventListener('pointerdown', () => {
      if (bgVideo.paused && !userPaused) playVideo();
    }, { once: true, passive: true });
  }
}

// 1-Click Email Copy
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailText = document.getElementById('copy-email-text');

if (copyEmailBtn && copyEmailText) {
  copyEmailBtn.addEventListener('click', async () => {
    const email = 'ojhaprawesh@gmail.com';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = email;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      copyEmailText.textContent = 'COPIED ✓';
      copyEmailBtn.classList.add('is-copied');
      setTimeout(() => {
        copyEmailText.textContent = 'COPY EMAIL';
        copyEmailBtn.classList.remove('is-copied');
      }, 2500);
    } catch (err) {
      copyEmailText.textContent = 'ojhaprawesh@gmail.com';
    }
  });
}

// Direct Message Contact Form (Cloudflare Worker API + Google Apps Script fallback)
const contactForm = document.getElementById('contact-form');
const contactStatus = document.getElementById('contact-status');
const contactSubmitBtn = document.getElementById('contact-submit-btn');

const sanitizeField = (str, maxLen = 3000) => {
  if (typeof str !== 'string') return '';
  let clean = str
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .slice(0, maxLen);

  clean = clean.split('\n').map((line) => {
    const trimmed = line.trimStart();
    if (/^[=+\-@\t\r]/.test(trimmed)) return "'" + line;
    return line;
  }).join('\n');

  return clean;
};

if (contactForm && contactStatus && contactSubmitBtn) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    contactStatus.className = 'form-status mono';
    contactStatus.textContent = '';

    // 1. Anti-Spam Honeypot
    const honeypot = (document.getElementById('contact-website')?.value || '').trim();
    if (honeypot) {
      contactStatus.className = 'form-status mono is-success';
      contactStatus.textContent = 'Thank you! Your message has been received.';
      contactForm.reset();
      return;
    }

    // 2. Client-side cooldown (45s)
    const LAST_SUBMIT_KEY = 'po_contact_last_submit';
    const COOLDOWN_MS = 45000;
    const lastSubmitTime = sessionStorage.getItem(LAST_SUBMIT_KEY);
    if (lastSubmitTime && (Date.now() - parseInt(lastSubmitTime, 10)) < COOLDOWN_MS) {
      const remainingSec = Math.ceil((COOLDOWN_MS - (Date.now() - parseInt(lastSubmitTime, 10))) / 1000);
      contactStatus.className = 'form-status mono is-error';
      contactStatus.textContent = `Please wait ${remainingSec} seconds before sending another message.`;
      return;
    }

    const rawName = (document.getElementById('contact-name')?.value || '').trim();
    const rawEmail = (document.getElementById('contact-email')?.value || '').trim();
    const rawMessage = (document.getElementById('contact-message')?.value || '').trim();

    if (!rawName || !rawEmail || !rawMessage) {
      contactStatus.className = 'form-status mono is-error';
      contactStatus.textContent = 'Please fill in all fields (name, email, and message).';
      return;
    }

    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    if (!emailRegex.test(rawEmail) || rawEmail.length > 254) {
      contactStatus.className = 'form-status mono is-error';
      contactStatus.textContent = 'Please provide a valid email address.';
      return;
    }

    const name = sanitizeField(rawName, 100);
    const email = rawEmail.toLowerCase().slice(0, 254);
    const message = sanitizeField(rawMessage, 3000);

    contactSubmitBtn.disabled = true;
    contactSubmitBtn.classList.add('is-loading');
    const submitLabel = contactSubmitBtn.querySelector('.btn-label');
    const originalBtnText = submitLabel ? submitLabel.textContent : '';
    if (submitLabel) submitLabel.textContent = 'SENDING...';

    const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzEgoNYmtR96Qyk-x7lxRj-jAVHS8x9-t8bIT2iJnKl1AKxaFEeSlUEUhIDutwprs7J/exec';

    try {
      let isSuccess = false;
      let successMessage = "Thank you! Your message has been saved to Prawesh's Google Sheet and sent to his email.";

      // 1. Primary: Cloudflare edge route
      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, message }),
        });
        if (response.ok) {
          const result = await response.json().catch(() => ({}));
          if (result.success) {
            isSuccess = true;
            successMessage = result.message || successMessage;
          }
        }
      } catch (err) {
        // Fall through to direct Apps Script
      }

      // 2. Direct Google Apps Script webhook
      if (!isSuccess) {
        try {
          await fetch(GOOGLE_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, message }),
          });
          isSuccess = true;
        } catch (err) {
          // Fall through to mailto fallback
        }
      }

      if (isSuccess) {
        sessionStorage.setItem(LAST_SUBMIT_KEY, Date.now().toString());
        contactStatus.className = 'form-status mono is-success';
        contactStatus.textContent = successMessage;
        contactForm.reset();
      } else {
        const mailtoUrl = `mailto:ojhaprawesh@gmail.com?subject=${encodeURIComponent(`Inquiry from ${name}`)}&body=${encodeURIComponent(`${message}\n\nFrom: ${name} (${email})`)}`;
        contactStatus.className = 'form-status mono is-success';
        contactStatus.textContent = 'Opening your email client to send to ojhaprawesh@gmail.com...';
        window.location.href = mailtoUrl;
      }
    } catch (err) {
      const mailtoUrl = `mailto:ojhaprawesh@gmail.com?subject=${encodeURIComponent(`Inquiry from ${name}`)}&body=${encodeURIComponent(`${message}\n\nFrom: ${name} (${email})`)}`;
      contactStatus.className = 'form-status mono is-success';
      contactStatus.textContent = 'Opening your email client to dispatch to ojhaprawesh@gmail.com...';
      window.location.href = mailtoUrl;
    } finally {
      contactSubmitBtn.disabled = false;
      contactSubmitBtn.classList.remove('is-loading');
      if (submitLabel) submitLabel.textContent = originalBtnText;
    }
  });
}
