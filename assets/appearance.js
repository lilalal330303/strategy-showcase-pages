"use strict";

(() => {
  const KEY = "strategy-site:skin";
  const root = document.documentElement;
  const colors = { ink: "#0b1119", mist: "#f2f2ef" };
  const supports = skin => Object.hasOwn(colors, skin);

  let startingSkin = "ink";
  try {
    const savedSkin = localStorage.getItem(KEY);
    if (supports(savedSkin)) startingSkin = savedSkin;
  } catch { /* A file preview can still change skins for the current page. */ }

  function set(skin, persist = true) {
    if (!supports(skin)) return;
    root.dataset.skin = skin;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors[skin]);
    if (persist) {
      try { localStorage.setItem(KEY, skin); } catch { /* Keep the current page usable. */ }
    }
    window.dispatchEvent(new CustomEvent("research-skin-change", { detail: skin }));
  }

  set(startingSkin, false);
  window.researchSkin = { set, current: () => root.dataset.skin };
  window.addEventListener("storage", event => {
    if (event.key === KEY && supports(event.newValue)) set(event.newValue, false);
  });
})();
