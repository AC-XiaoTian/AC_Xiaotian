(function(global, factory){
  typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory() : typeof define === 'function' && define.amd ? define(factory) : (global.Lenis = factory());
})(this, (function() { 'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const lerp = (x, y, t) => x + (y - x) * t;
  const raf = typeof root.requestAnimationFrame === 'function' ? root.requestAnimationFrame.bind(root) : (cb) => setTimeout(() => cb(performance.now()), 16);

  class Lenis {
    constructor(options = {}) {
      this.options = Object.assign({
        wrapper: typeof window !== 'undefined' ? window : null,
        content: typeof document !== 'undefined' ? document.documentElement : null,
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 2,
        infinite: false,
        autoToggle: true,
        prevent: null,
        overscroll: true,
        lerp: null,
        syncTouch: false,
        syncTouchLerp: 0.075,
        touchInertiaMultiplier: 1.5,
        wheelEventTarget: null,
        preventTouch: false,
        anchors: true,
        __experimental__: { nativeLerp: false }
      }, options);

      this.isScrolling = false;
      this.isStopped = false;
      this.isSmooth = false;
      this.animatedScroll = 0;
      this.targetScroll = 0;
      this.lastAnimatedScroll = 0;
      this.velocity = 0;
      this.direction = 0;
      this.time = 0;
      this._rafId = null;
      this._started = false;

      this.root = this.options.wrapper === window ? root : this.options.wrapper;
      this.wrapper = this.options.wrapper;
      this.content = this.options.content;
      this.isWindowWrapper = this.wrapper === window;

      this.onWheel = this.onWheel.bind(this);
      this.onTouchStart = this.onTouchStart.bind(this);
      this.onTouchMove = this.onTouchMove.bind(this);
      this.onTouchEnd = this.onTouchEnd.bind(this);
      this.onKeyDown = this.onKeyDown.bind(this);
      this.raf = this.raf.bind(this);

      this.setup();
    }

    setup() {
      this.addEventListeners();
      this.setScroll(this.getScroll());
      this.targetScroll = this.animatedScroll = this.getScroll();
      if (this.options.autoToggle) this.toggle();
    }

    addEventListeners() {
      this.wrapper.addEventListener('wheel', this.onWheel, { passive: false });
      this.wrapper.addEventListener('touchstart', this.onTouchStart, { passive: true });
      this.wrapper.addEventListener('touchmove', this.onTouchMove, { passive: false });
      this.wrapper.addEventListener('touchend', this.onTouchEnd, { passive: true });
      this.wrapper.addEventListener('keydown', this.onKeyDown);
    }

    removeEventListeners() {
      this.wrapper.removeEventListener('wheel', this.onWheel);
      this.wrapper.removeEventListener('touchstart', this.onTouchStart);
      this.wrapper.removeEventListener('touchmove', this.onTouchMove);
      this.wrapper.removeEventListener('touchend', this.onTouchEnd);
      this.wrapper.removeEventListener('keydown', this.onKeyDown);
    }

    getScroll() {
      if (this.isWindowWrapper) return root.scrollY || root.pageYOffset || 0;
      return this.wrapper.scrollTop;
    }

    getMaxScroll() {
      if (this.isWindowWrapper) return Math.max(0, (this.content?.scrollHeight || root.innerHeight) - root.innerHeight);
      return Math.max(0, this.wrapper.scrollHeight - this.wrapper.clientHeight);
    }

    setScroll(value) {
      const max = this.getMaxScroll();
      this.animatedScroll = clamp(value, 0, max);
      this.targetScroll = this.animatedScroll;
      this.lastAnimatedScroll = this.animatedScroll;
      this.velocity = 0;
      this.direction = 0;
      this.updateScroll();
    }

    scrollTo(target, options = {}) {
      const { immediate = false, duration = this.options.duration, easing = this.options.easing, offset = 0, lock = false, onComplete = null } = options;
      const max = this.getMaxScroll();
      let targetValue;
      if (typeof target === 'number') targetValue = clamp(target + offset, 0, max);
      else if (typeof target === 'string') {
        const el = document.querySelector(target);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        targetValue = clamp(rect.top + this.getScroll() + offset, 0, max);
      } else if (target instanceof Element) {
        const rect = target.getBoundingClientRect();
        targetValue = clamp(rect.top + this.getScroll() + offset, 0, max);
      }
      this.targetScroll = targetValue;
      if (immediate) this.setScroll(targetValue);
      this._onComplete = onComplete;
      this._lock = lock;
      this.start();
    }

    onWheel(e) {
      if (!this.options.smoothWheel || this.isStopped) return;
      e.preventDefault();
      const delta = (e.deltaY || 0) * this.options.wheelMultiplier;
      this.targetScroll = clamp(this.targetScroll + delta, 0, this.getMaxScroll());
      this.start();
    }

    onTouchStart(e) {
      this.touchStartY = e.touches[0].clientY;
      this.touchStartScroll = this.targetScroll;
      this.lastTouchY = this.touchStartY;
      this.touchTime = performance.now();
      this.velocity = 0;
    }

    onTouchMove(e) {
      if (this.isStopped) return;
      const y = e.touches[0].clientY;
      const delta = (this.lastTouchY - y) * this.options.touchMultiplier;
      this.lastTouchY = y;
      this.targetScroll = clamp(this.targetScroll + delta, 0, this.getMaxScroll());
      this.start();
    }

    onTouchEnd() {}

    onKeyDown(e) {
      const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      let delta = 0;
      if (e.key === 'ArrowUp') delta = -80;
      if (e.key === 'ArrowDown') delta = 80;
      if (e.key === 'PageUp') delta = -root.innerHeight * 0.9;
      if (e.key === 'PageDown') delta = root.innerHeight * 0.9;
      if (e.key === 'Home') this.scrollTo(0);
      if (e.key === 'End') this.scrollTo(this.getMaxScroll());
      if (delta) this.targetScroll = clamp(this.targetScroll + delta, 0, this.getMaxScroll());
      this.start();
    }

    start() {
      if (this._started) return;
      this._started = true;
      this._rafId = raf(this.raf);
    }

    stop() {
      this.isStopped = true;
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._rafId = null;
      this._started = false;
    }

    toggle(force) {
      const should = typeof force === 'boolean' ? force : !this.isSmooth;
      this.isSmooth = should;
      if (should) this.setup(); else this.removeEventListeners();
    }

    raf(time) {
      this.time = time || performance.now();
      const now = this.time;
      const dt = Math.min(64, now - (this._lastTime || now));
      this._lastTime = now;

      const diff = this.targetScroll - this.animatedScroll;
      const lerpFactor = this.options.lerp != null ? this.options.lerp : 1 - Math.pow(0.001, dt / 1000 / this.options.duration);
      this.animatedScroll = lerp(this.animatedScroll, this.targetScroll, clamp(lerpFactor, 0, 1));

      if (Math.abs(diff) < 0.05) {
        this.animatedScroll = this.targetScroll;
      }

      this.velocity = (this.animatedScroll - this.lastAnimatedScroll) / (dt / 1000);
      this.direction = this.animatedScroll > this.lastAnimatedScroll ? 1 : this.animatedScroll < this.lastAnimatedScroll ? -1 : 0;
      this.lastAnimatedScroll = this.animatedScroll;

      this.updateScroll();
      this.emit();

      if (Math.abs(this.targetScroll - this.animatedScroll) > 0.05 || this.isScrolling) {
        this._rafId = raf(this.raf);
      } else {
        this._rafId = null;
        this._started = false;
        this.velocity = 0;
        if (this._onComplete) { this._onComplete(); this._onComplete = null; }
      }
    }

    updateScroll() {
      const value = Math.round(this.animatedScroll * 100) / 100;
      if (this.isWindowWrapper) {
        root.scrollTo(0, value);
      } else {
        this.wrapper.scrollTop = value;
      }
    }

    emit() {
      if (typeof this.onScroll === 'function') this.onScroll({ scroll: this.animatedScroll, velocity: this.velocity, direction: this.direction, progress: this.getMaxScroll() ? this.animatedScroll / this.getMaxScroll() : 0 });
    }

    destroy() {
      this.stop();
      this.removeEventListeners();
    }
  }

  return Lenis;
})());