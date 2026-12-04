
(() => {
  'use strict';

  const doc = document.documentElement;
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopMQ = window.matchMedia('(min-width: 981px)');
  const hoverMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  let reduced = reduceMQ.matches;

  const nav = qs('#nav');
  const progress = qs('#progressBar');
  const spot = qs('#spot');
  const hero = qs('#top');
  const heroL = qs('.hero-l');
  const heroR = qs('.hero-r');
  const portal = qs('#portal');
  const intro = qs('#intro');
  const introSkip = qs('#introSkip');
  const promptTxt = qs('#promptTxt');
  const scenesWrap = qs('#scenesWrap');
  const scenesStage = qs('#scenesStage');
  const railFill = qs('#railFill');
  const scenes = scenesStage ? qsa('.scene', scenesStage) : [];
  const railItems = qsa('.rail-list li[data-rail]');
  const claimWrap = qs('#claimWrap');
  const claimBg = qs('.claim-bg');
  const cw = qsa('.cw');
  const footBig = qs('#footBig');
  const entries = qsa('.entry');
  const entryPreview = qs('#entryPreview');
  const previewPanels = qsa('[data-preview-panel]');
  const bgLayers = qsa('[data-depth]');
  const starsCanvas = qs('#stars');
  const navLinks = qsa('.nav-links .ulink');
  const menu = qs('#menu');
  const menuBtn = qs('#menuBtn');
  const magneticEls = qsa('.magnetic');

  let lenis = null;
  let introFinished = false;
  let menuOpen = false;
  let promptOn = false;
  let promptIndex = 0;
  let promptCount = 0;
  let promptPhase = 'type';
  let promptHold = 0;

  const PHRASES = [
    '帮我把这个想法，做成一个小作品。',
    '帮我看看这张图里有什么。',
    '把这周的灵感整理成一份 PPT。',
    '把这些资料整理成一张表格。'
  ];

  function initLenis() {
    if (reduced || !window.Lenis) return;
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.92, smoothWheel: true });
    lenis.on('scroll', () => {});
  }

  function scrollToTarget(target, opts) {
    if (lenis) lenis.scrollTo(target, Object.assign({ duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) }, opts || {}));
    else {
      const el = typeof target === 'string' ? qs(target) : target;
      if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function introAlreadySeen() {
    try { return sessionStorage.getItem('ac-intro-seen') === '1'; } catch (e) { return false; }
  }

  function cleanupIntroListeners() {
    if (intro) intro.removeEventListener('click', skipIntro);
    window.removeEventListener('wheel', skipIntro);
    window.removeEventListener('touchstart', skipIntro);
    window.removeEventListener('keydown', onIntroKey);
  }

  function finishIntro() {
    if (introFinished) return;
    introFinished = true;
    cleanupIntroListeners();
    doc.classList.add('intro-done');
    doc.classList.remove('is-locked');
    if (lenis) lenis.start();
    if (intro) {
      intro.classList.add('is-done');
      intro.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => { intro.style.display = 'none'; }, 1200);
    }
    try { sessionStorage.setItem('ac-intro-seen', '1'); } catch (e) { /* file:// privacy mode */ }
    promptOn = true;
    promptIndex = 0;
    promptCount = 0;
    promptPhase = 'type';
    if (reduced && promptTxt) promptTxt.textContent = PHRASES[0];
  }

  function skipIntro() {
    if (!introFinished) finishIntro();
  }

  function onIntroKey() {
    if (!introFinished) skipIntro();
  }

  function beginIntro() {
    if (!intro || reduced || introAlreadySeen() || window.scrollY > 24) {
      if (intro) { intro.style.display = 'none'; intro.setAttribute('aria-hidden', 'true'); }
      finishIntro();
      return;
    }
    doc.classList.add('is-locked');
    if (lenis) lenis.stop();
    intro.classList.add('is-in');
    window.setTimeout(() => { if (!introFinished) finishIntro(); }, 2450);
    intro.addEventListener('click', skipIntro);
    window.addEventListener('wheel', skipIntro, { passive: true });
    window.addEventListener('touchstart', skipIntro, { passive: true });
    window.addEventListener('keydown', onIntroKey, { passive: true });
    if (introSkip) {
      introSkip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); skipIntro(); }
      });
    }
  }

  const promptVisible = () => window.scrollY < Math.max(1, hero ? hero.offsetHeight : 1);

  function updatePrompt(dt) {
    if (!promptOn || !promptTxt || reduced) return;
    if (document.hidden || !promptVisible()) return;
    if (!introFinished) return;

    if (promptPhase === 'type') {
      promptCount += dt * 22;
      if (promptCount >= PHRASES[promptIndex].length) {
        promptCount = PHRASES[promptIndex].length;
        promptPhase = 'hold';
        promptHold = 0;
      }
    } else if (promptPhase === 'hold') {
      promptHold += dt;
      if (promptHold > 4.4) promptPhase = 'erase';
    } else if (promptPhase === 'erase') {
      promptCount -= dt * 52;
      if (promptCount <= 0) {
        promptCount = 0;
        promptPhase = 'type';
        promptIndex = (promptIndex + 1) % PHRASES.length;
      }
    }
    promptTxt.textContent = PHRASES[promptIndex].slice(0, Math.floor(promptCount));
  }

  let lastY = 0;

  function setMenu(open) {
    menuOpen = open;
    doc.classList.toggle('menu-open', open);
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    }
    if (menu) {
      menu.setAttribute('aria-hidden', String(!open));
      if ('inert' in menu) menu.inert = !open;
    }
    if (open) {
      if (lenis) lenis.stop();
      const first = menu ? qs('a', menu) : null;
      if (first) window.setTimeout(() => first.focus(), 80);
    } else {
      if (lenis && introFinished) lenis.start();
    }
  }

  function initMenu() {
    if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!menuOpen));
    if (menu) {
      qsa('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuOpen) {
        setMenu(false);
        if (menuBtn) menuBtn.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 980 && menuOpen) setMenu(false);
    });
  }

  function initAnchors() {
    qsa('a[href^="#"]').forEach((a) => {
      if (a.classList.contains('skip')) return;
      a.addEventListener('click', (e) => {
        const href = a.getAttribute('href');
        if (!href || href === '#') return;
        const target = qs(href);
        if (!target) return;
        e.preventDefault();
        if (menuOpen) setMenu(false);
        scrollToTarget(target);
      });
    });
  }

  function updateScrollUI() {
    const y = window.scrollY || 0;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    if (progress) progress.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(5)})`;
    if (nav) {
      nav.classList.toggle('is-solid', y > 40);
      if (!menuOpen) {
        if (y > 320 && y > lastY + 2) nav.classList.add('is-hidden');
        else if (y < lastY - 2 || y <= 320) nav.classList.remove('is-hidden');
      } else {
        nav.classList.remove('is-hidden');
      }
    }
    lastY = y;

    if (navLinks.length && navTops.length === navLinks.length) {
      const mid = y + window.innerHeight * 0.42;
      navLinks.forEach((a, i) => {
        const top = navTops[i];
        const next = i + 1 < navTops.length ? navTops[i + 1] : Infinity;
        a.classList.toggle('is-on', mid >= top && mid < next);
      });
    }
  }

  let heroH = 1;
  let sceneTop = 0;
  let sceneRange = 1;
  let claimTop = 0;
  let claimRange = 1;
  let navTops = [];

  function measure() {
    heroH = Math.max(1, hero ? hero.offsetHeight : 1);
    if (scenesWrap) {
      const r = scenesWrap.getBoundingClientRect();
      sceneTop = r.top + window.scrollY;
      sceneRange = Math.max(1, scenesWrap.offsetHeight - window.innerHeight);
    }
    if (claimWrap) {
      const r = claimWrap.getBoundingClientRect();
      claimTop = r.top + window.scrollY;
      claimRange = Math.max(1, claimWrap.offsetHeight - window.innerHeight);
    }
    if (navLinks.length) {
      navTops = navLinks.map((a) => {
        const target = qs(a.getAttribute('href'));
        return target ? target.getBoundingClientRect().top + window.scrollY : 0;
      });
    }
  }

  function initReveals() {
    const revealEls = qsa('[data-reveal]');
    const linesEls = qsa('.lines');

    if (reduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-in'));
      linesEls.forEach((el) => el.classList.add('is-in'));
      if (footBig) footBig.classList.add('is-in');
      return;
    }

    const io = new IntersectionObserver((entriesList) => {
      entriesList.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    revealEls.forEach((el) => io.observe(el));
    linesEls.forEach((el) => io.observe(el));

    if (footBig) {
      const fio = new IntersectionObserver((entriesList) => {
        entriesList.forEach((entry) => {
          if (!entry.isIntersecting) return;
          footBig.classList.add('is-in');
          fio.unobserve(footBig);
        });
      }, { threshold: 0.15 });
      fio.observe(footBig);
    }
  }

  let activeScene = -1;

  function scenesInteractive() {
    return !reduced && desktopMQ.matches;
  }

  function setActiveScene(index) {
    activeScene = index;
    scenes.forEach((scene, i) => {
      const on = i === index;
      scene.classList.toggle('is-active', on);
      scene.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
    railItems.forEach((li, i) => li.classList.toggle('is-on', i === index));
  }

  function syncSceneMode() {
    if (!scenes.length) return;
    if (!scenesInteractive()) {
      scenes.forEach((scene) => {
        scene.classList.add('is-active');
        scene.setAttribute('aria-hidden', 'false');
      });
      railItems.forEach((li) => li.classList.remove('is-on'));
      if (railFill) railFill.style.transform = 'scaleY(0)';
      activeScene = -1;
      return;
    }
    if (activeScene < 0) setActiveScene(0);
    else setActiveScene(activeScene);
  }

  function updateScenes() {
    if (!scenesInteractive() || !scenes.length) return;
    const p = clamp((window.scrollY - sceneTop) / sceneRange, 0, 1);
    const index = Math.min(scenes.length - 1, Math.floor(p * scenes.length));
    if (index !== activeScene) setActiveScene(index);
    if (railFill) railFill.style.transform = `scaleY(${p.toFixed(4)})`;
  }

  function resetClaimStyles() {
    cw.forEach((w) => {
      w.style.opacity = '';
      w.style.filter = '';
      w.style.transform = '';
    });
    if (claimBg) claimBg.style.transform = '';
  }

  function updateClaim() {
    if (reduced || !desktopMQ.matches || !cw.length) return;
    const p = clamp((window.scrollY - claimTop) / claimRange, 0, 1);
    cw.forEach((w, i) => {
      const t = clamp((p - 0.06 - i * 0.072) / 0.17, 0, 1);
      w.style.opacity = (0.13 + 0.87 * t).toFixed(3);
      w.style.filter = t < 0.99 ? `blur(${((1 - t) * 3).toFixed(2)}px)` : 'none';
      w.style.transform = `translateY(${((1 - t) * 10).toFixed(2)}px)`;
    });
    if (claimBg) claimBg.style.transform = `translate(-50%, -50%) translateX(${((p - 0.5) * 80).toFixed(1)}px)`;
  }

  let pointerX = 0.5;
  let pointerY = 0.28;
  let tiltTargetX = 0;
  let tiltTargetY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function resetHeroMotion() {
    if (heroL) { heroL.style.transform = ''; heroL.style.opacity = ''; }
    if (heroR) { heroR.style.transform = ''; heroR.style.opacity = ''; }
    tiltTargetX = 0;
    tiltTargetY = 0;
  }

  function initPointer() {
    window.addEventListener('pointermove', (e) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = e.clientY / Math.max(1, window.innerHeight);
      if (spot) {
        spot.style.setProperty('--mx', (pointerX * 100).toFixed(2) + '%');
        spot.style.setProperty('--my', (pointerY * 100).toFixed(2) + '%');
      }
    }, { passive: true });

    if (hero && !reduced) {
      hero.addEventListener('pointermove', (e) => {
        if (!desktopMQ.matches) return;
        const r = hero.getBoundingClientRect();
        const px = clamp((e.clientX - r.left) / r.width, 0, 1);
        const py = clamp((e.clientY - r.top) / r.height, 0, 1);
        tiltTargetX = (py - 0.5) * -7;
        tiltTargetY = (px - 0.5) * 9;
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { tiltTargetX = 0; tiltTargetY = 0; });
    }
  }

  function updateHero() {
    if (reduced || !introFinished) return;
    const y = window.scrollY || 0;
    if (desktopMQ.matches) {
      const p = clamp(y / heroH, 0, 1);
      if (heroL) {
        heroL.style.transform = `translate3d(0, ${(-38 * p).toFixed(2)}px, 0)`;
        heroL.style.opacity = (1 - p * 0.7).toFixed(3);
      }
      if (heroR) {
        heroR.style.transform = `translate3d(0, ${(-76 * p).toFixed(2)}px, 0)`;
        heroR.style.opacity = (1 - p * 0.55).toFixed(3);
      }
    }
    if (portal) {
      tiltX = lerp(tiltX, tiltTargetX, 0.07);
      tiltY = lerp(tiltY, tiltTargetY, 0.07);
      portal.style.setProperty('--rx', tiltX.toFixed(2) + 'deg');
      portal.style.setProperty('--ry', tiltY.toFixed(2) + 'deg');
    }
  }

  function updateBackground() {
    const y = window.scrollY || 0;
    bgLayers.forEach((el) => {
      const depth = parseFloat(el.getAttribute('data-depth')) || 0;
      const tx = (pointerX - 0.5) * 18 * depth;
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${(y * depth).toFixed(1)}px, 0)`;
    });
  }

  const ctx = starsCanvas ? starsCanvas.getContext('2d') : null;
  let starList = [];
  let starW = 0;
  let starH = 0;
  let starDpr = 1;

  function buildStars() {
    if (!starsCanvas || !ctx) return;
    starW = window.innerWidth;
    starH = window.innerHeight;
    starDpr = Math.min(window.devicePixelRatio || 1, 2);
    starsCanvas.width = Math.round(starW * starDpr);
    starsCanvas.height = Math.round(starH * starDpr);
    starsCanvas.style.width = starW + 'px';
    starsCanvas.style.height = starH + 'px';
    ctx.setTransform(starDpr, 0, 0, starDpr, 0, 0);
    const count = starW < 700 ? 64 : 150;
    starList = Array.from({ length: count }, () => ({
      x: Math.random() * starW,
      y: Math.random() * starH,
      r: Math.random() * 1.3 + 0.35,
      d: Math.random() * 0.85 + 0.15,
      p: Math.random() * Math.PI * 2,
      s: Math.random() * 0.9 + 0.3
    }));
  }

  function drawStars(ts) {
    if (!ctx) return;
    ctx.clearRect(0, 0, starW, starH);
    const scroll = window.scrollY || 0;
    const t = ts || 0;
    for (let i = 0; i < starList.length; i++) {
      const st = starList[i];
      const y = ((st.y - scroll * 0.015 * st.s) % starH + starH) % starH;
      const x = st.x + (pointerX - 0.5) * 16 * st.d;
      const a = (0.22 + 0.5 * Math.abs(Math.sin(t * 0.00042 * st.s + st.p))) * st.d;
      ctx.beginPath();
      ctx.arc(x, y, st.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(196, 232, 255, ' + a.toFixed(3) + ')';
      ctx.fill();
    }
  }

  const magnets = [];

  function initMagnets() {
    if (reduced || !hoverMQ.matches) return;
    magneticEls.forEach((el) => {
      const state = { el, tx: 0, ty: 0, cx: 0, cy: 0 };
      magnets.push(state);
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - (r.left + r.width / 2);
        const my = e.clientY - (r.top + r.height / 2);
        const dist = Math.hypot(mx, my);
        const reach = Math.max(r.width, r.height) * 0.8;
        if (dist < reach) {
          state.tx = clamp(mx * 0.12, -8, 8);
          state.ty = clamp(my * 0.12, -8, 8);
        } else {
          state.tx = 0;
          state.ty = 0;
        }
      }, { passive: true });
      el.addEventListener('pointerleave', () => { state.tx = 0; state.ty = 0; });
    });
  }

  function updateMagnets() {
    for (let i = 0; i < magnets.length; i++) {
      const m = magnets[i];
      m.cx = lerp(m.cx, m.tx, 0.16);
      m.cy = lerp(m.cy, m.ty, 0.16);
      m.el.style.translate = m.cx.toFixed(2) + 'px ' + m.cy.toFixed(2) + 'px';
    }
  }

  let previewOn = false;
  let previewX = 0;
  let previewY = 0;
  let previewCX = 0;
  let previewCY = 0;

  function initEntryPreview() {
    if (!entryPreview || reduced || !hoverMQ.matches) return;
    entries.forEach((entry) => {
      entry.addEventListener('pointerenter', (e) => {
        if (!desktopMQ.matches) return;
        const kind = entry.getAttribute('data-preview');
        previewPanels.forEach((panel) => {
          panel.classList.toggle('is-on', panel.getAttribute('data-preview-panel') === kind);
        });
        entryPreview.classList.add('is-on');
        entryPreview.setAttribute('aria-hidden', 'false');
        previewOn = true;
        previewX = e.clientX;
        previewY = e.clientY;
        entryPreview.style.left = previewX + 'px';
        entryPreview.style.top = previewY + 'px';
        if (!previewCX && !previewCY) { previewCX = previewX; previewCY = previewY; }
      });
      entry.addEventListener('pointermove', (e) => {
        previewX = e.clientX;
        previewY = e.clientY;
      });
      entry.addEventListener('pointerleave', () => {
        previewOn = false;
        entryPreview.classList.remove('is-on');
        entryPreview.setAttribute('aria-hidden', 'true');
      });
    });
  }

  function updateEntryPreview() {
    if (!previewOn || !entryPreview) return;
    previewCX = lerp(previewCX, previewX, 0.18);
    previewCY = lerp(previewCY, previewY, 0.18);
    entryPreview.style.left = previewCX.toFixed(1) + 'px';
    entryPreview.style.top = previewCY.toFixed(1) + 'px';
  }

  let lastTime = 0;

  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTime) / 1000));
    lastTime = ts;

    if (lenis) lenis.raf(ts);
    updateScrollUI();
    updatePrompt(dt);

    if (!reduced) {
      updateHero();
      updateBackground();
      drawStars(ts);
      updateScenes();
      updateClaim();
      updateMagnets();
      updateEntryPreview();
    }

    window.requestAnimationFrame(frame);
  }

  function applyMotionMode() {
    if (reduced || !desktopMQ.matches) {
      resetHeroMotion();
      resetClaimStyles();
    }
    syncSceneMode();
  }

  function handleResize() {
    if (lenis) lenis.resize();
    measure();
    buildStars();
    drawStars(0);
    applyMotionMode();
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    if (resizeTimer) return;
    resizeTimer = window.setTimeout(() => { resizeTimer = 0; handleResize(); }, 140);
  });

  window.addEventListener('load', () => {
    measure();
    buildStars();
    drawStars(0);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { measure(); }).catch(() => {});
  }

  reduceMQ.addEventListener('change', (event) => {
    reduced = event.matches;
    if (reduced) {
      resetHeroMotion();
      resetClaimStyles();
      if (lenis) lenis.stop();
      lenis = null;
    }
    applyMotionMode();
  });

  function init() {
    initLenis();
    initMenu();
    initAnchors();
    initPointer();
    initMagnets();
    initEntryPreview();
    initReveals();
    measure();
    applyMotionMode();
    buildStars();
    drawStars(0);
    beginIntro();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && lenis) lenis.stop();
      else if (!document.hidden && introFinished && lenis && !menuOpen) lenis.start();
    });
    window.requestAnimationFrame(frame);
    window.__AC = {
      measure,
      setScene: (i) => { if (scenesInteractive()) setActiveScene(i); },
      finishIntro,
      get lenis() { return lenis; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
