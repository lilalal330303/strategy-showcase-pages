"use strict";

(() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const pendingMarks = new Set();
  const markObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (target.isConnected && !isIntersecting) continue;
      markObserver.unobserve(target);
      pendingMarks.delete(target);
      target.classList.remove("chart-waiting");
      if (!preference.matches && isIntersecting) target.classList.add("chart-drawn");
    }
  }, { threshold: 0 }) : null;

  function observeMarks(root) {
    if (!markObserver || preference.matches) return;
    for (const mark of pendingMarks) {
      if (mark.isConnected) continue;
      markObserver.unobserve(mark);
      pendingMarks.delete(mark);
    }
    for (const chart of root.querySelectorAll("[data-chart-motion]:not(.chart-waiting):not(.chart-drawn)")) {
      chart.classList.add("chart-waiting");
      pendingMarks.add(chart);
      markObserver.observe(chart);
    }
  }

  function create(element, draw, duration = 880) {
    const supportsObserver = "IntersectionObserver" in window;
    let visible = !supportsObserver, pending = false, frame = 0, progress = 1, runtime = duration;
    const redraw = () => draw(progress);
    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = false;
      progress = 1;
      redraw();
    }
    function start() {
      const startTime = performance.now();
      pending = false;
      function step(now) {
        const elapsed = Math.min(1, Math.max(0, (now - startTime) / runtime));
        progress = 1 - (1 - elapsed) ** 2.2;
        redraw();
        frame = elapsed < 1 ? requestAnimationFrame(step) : 0;
      }
      frame = requestAnimationFrame(step);
    }
    function replay(milliseconds = duration) {
      if (preference.matches) { finish(); return; }
      cancelAnimationFrame(frame);
      frame = 0;
      runtime = milliseconds;
      progress = 0;
      pending = true;
      redraw();
      if (visible) start();
    }
    let observer;
    if (supportsObserver) {
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && pending) start();
        if (!visible && frame) finish();
      }, { threshold: 0 });
      observer.observe(element);
    }
    const syncPreference = () => { if (preference.matches) finish(); };
    preference.addEventListener("change", syncPreference);
    function dispose() {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      preference.removeEventListener("change", syncPreference);
    }
    return { replay, finish, redraw, dispose };
  }

  window.chartMotion = { create, observeMarks };
})();
