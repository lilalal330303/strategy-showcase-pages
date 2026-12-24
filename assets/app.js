"use strict";

const { strategies, databaseUpdatedAt, paperYear } = window.strategyLibrary;
const profiles = window.strategyProfiles;
const base = document.body.dataset.base;
const strategyId = document.body.dataset.strategy;
const correlationView = document.body.dataset.view === "correlation";
const combinationView = document.body.dataset.view === "combinations";
const libraryView = document.body.dataset.view === "library";
const simulationView = document.body.dataset.view === "simulation";
const lookup = Object.fromEntries(strategies.map(strategy => [strategy.id, strategy]));
const pathTo = id => base + "strategies/" + id + "/index.html";
const correlationURL = base + "correlation/index.html";
const collectionURL = group => group === "combo" ? base + "combinations/index.html" : base + "index.html";
const libraryURL = strategy => base + "library/index.html" + (strategy ? "?strategy=" + encodeURIComponent(strategy) : "");
const simulationURL = (group, strategy) => base + "simulation/index.html" +
  (strategy ? "?strategy=" + encodeURIComponent(strategy) : group === "combo" ? "?group=combo" : "");
const currentGroup = combinationView || lookup[strategyId]?.group === "combo" ? "combo" : "pool";
const liveDatabaseClock = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)
  && location.protocol.startsWith("http");
const app = document.getElementById("app");
const GROUPS = { pool: "全家桶", combo: "组合策略" };
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const icons = {
  arrow: '<path d="M4 11h13m-5-5 5 5-5 5"/>',
  chevron: '<path d="m8 5 6 6-6 6"/>',
  diagonal: '<path d="M6 15 15 6M7 6h8v8"/>',
  back: '<path d="M17 11H4m5-5-5 5 5 5"/>',
  search: '<circle cx="9.5" cy="9.5" r="5.5"/><path d="m14 14 4 4"/>',
  chart: '<path d="M3 16h16M4 13l4-4 3 2 6-6"/><path d="M14 5h3v3"/>',
  layer: '<path d="m11 4 8 4-8 4-8-4 8-4Zm-8 7 8 4 8-4M3 14l8 4 8-4"/>',
  list: '<path d="M8 6h11M8 11h11M8 16h11M3 6h1M3 11h1M3 16h1"/>',
  clock: '<circle cx="11" cy="11" r="7.5"/><path d="M11 6v5l3 2"/>',
  database: '<ellipse cx="11" cy="5.5" rx="6.6" ry="2.8"/><path d="M4.4 5.5v10.8c0 1.55 3 2.8 6.6 2.8s6.6-1.25 6.6-2.8V5.5M4.4 10.8c0 1.55 3 2.8 6.6 2.8s6.6-1.25 6.6-2.8"/>',
  download: '<path d="M11 3v11m-4-4 4 4 4-4M4 15v4h14v-4"/>',
  empty: '<path d="M4 6h14v11H4zM8 6V4h6v2m-7 7h8"/>',
  moon: '<path d="M18.8 13.4A8 8 0 0 1 8.6 3.2 8 8 0 1 0 18.8 13.4Z"/>',
  sun: '<circle cx="11" cy="11" r="4"/><path d="M11 1.8v2M11 18.2v2M1.8 11h2m14.4 0h2M4.5 4.5 6 6m10 10 1.5 1.5m0-13L16 6M6 16l-1.5 1.5"/>',
};
const icon = (name, size = 20) => '<svg aria-hidden="true" width="' + size + '" height="' + size +
  '" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
  icons[name] + '</svg>';
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const pct = (value, plus = false, digits = 2) => value == null ? "—" :
  (plus && value > 0 ? "+" : "") + (value * 100).toFixed(digits) + "%";
const money = value => value == null ? "—" : new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(value);
const signClass = value => value > 0 ? "positive" : value < 0 ? "negative" : "";
const dbDate = time => time ? time.slice(0, 10) + " " + time.slice(11, 19) : "暂不可读";
const searchKey = value => value.normalize("NFKC").toLocaleLowerCase().replace(/[\s·._-]+/g, "");
const dot = '<span class="status-dot" aria-hidden="true"></span>';
const skins = [["ink", "墨金", "moon"], ["mist", "雾白", "sun"]];

function shell(content, detail) {
  return `
    <header class="topbar">
      <div class="wrap topbar-inner">
        <a class="brand" href="${base}index.html"><img alt="" width="39" height="39" src="${base}assets/mark.svg">
          <span>策略全家桶<small>策略研究档案</small></span></a>
        <nav aria-label="主导航">
          <a href="${collectionURL("pool")}" ${detail || correlationView || combinationView || simulationView || libraryView ? "" : 'aria-current="page"'}>总览</a>
          <a href="${libraryURL()}" ${libraryView ? 'aria-current="page"' : detail && currentGroup === "pool" ? 'aria-current="location"' : ""}>全家桶</a>
          <a href="${collectionURL("combo")}" ${combinationView ? 'aria-current="page"' : detail && currentGroup === "combo" ? 'aria-current="location"' : ""}>组合策略</a>
          <a href="${simulationURL(currentGroup)}" ${simulationView ? 'aria-current="page"' : ""}>模拟盘</a>
          <a href="${correlationURL}" ${correlationView ? 'aria-current="page"' : ""}>相关性</a>
        </nav>
        <div class="topbar-actions">
          <div class="sync" title="数据更新时间，北京时间">
            ${icon("clock", 18)}<div><span>数据更新</span>
            <time data-db-time datetime="${escapeHTML(databaseUpdatedAt || "")}">${dbDate(databaseUpdatedAt)}</time></div>
          </div>
          <div class="skin-switch" role="group" aria-label="网页皮肤">
            ${skins.map(([key, label, symbol]) => `<button type="button" data-skin-choice="${key}" aria-pressed="${window.researchSkin.current() === key}">${icon(symbol, 16)}<span>${label}</span></button>`).join("")}
          </div>
        </div>
      </div>
    </header>
    <div class="mobile-sync wrap"><span>数据更新</span>
      <time data-db-time datetime="${escapeHTML(databaseUpdatedAt || "")}">${dbDate(databaseUpdatedAt)}</time></div>
    ${content}
    <footer class="footer wrap"><a class="brand footer-brand" href="${base}index.html"><img alt="" width="27" height="27" src="${base}assets/mark.svg">策略全家桶</a>
      <span>数据更新 ${dot} <time data-db-time datetime="${escapeHTML(databaseUpdatedAt || "")}">${dbDate(databaseUpdatedAt)}</time> 北京时间</span></footer>`;
}

function updateDatabaseTimestamp() {
  if (!liveDatabaseClock) return;
  async function refresh() {
    try {
      const response = await fetch(base + "api/status", { cache: "no-store" });
      if (!response.ok) return;
      const status = await response.json();
      document.querySelectorAll("[data-db-time]").forEach(time => {
        time.dateTime = status.databaseUpdatedAt || "";
        time.textContent = dbDate(status.databaseUpdatedAt);
      });
    } catch { /* The bundled timestamp remains available in the static edition. */ }
  }
  refresh();
  window.addEventListener("focus", refresh);
  window.setInterval(refresh, 60000);
}

function chartMarkup(name, dark = false) {
  return `<div class="plot ${dark ? "plot-dark" : ""}">
    <canvas tabindex="0" role="img" aria-label="${escapeHTML(name)}。可用左右方向键查看数据点。"></canvas>
    <output class="plot-tooltip" aria-live="polite" hidden></output>
  </div>`;
}

function setupChart(container, initial, format = "nav") {
  const canvas = container.querySelector("canvas");
  const tip = container.querySelector("output");
  const ctx = canvas.getContext("2d");
  let points = initial;
  let mode = "nav";
  let active = null;
  let geometry;
  let palette;
  let dataGeometry, paths;
  const ratio = format === "ratio";

  function readPalette() {
    const style = getComputedStyle(container);
    palette = Object.fromEntries(["line", "risk", "grid", "text", "fill", "risk-fill", "fade"].map(key =>
      [key, style.getPropertyValue("--chart-" + key).trim()]));
  }
  readPalette();

  function paint(progress) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !points.length) return;
    const { width, height } = bounds;
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    const pixelsWide = Math.round(width * dpi), pixelsHigh = Math.round(height * dpi);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const left = width < 480 ? 39 : 48, top = 16, right = width - 14, bottom = height - 31;
    if (!dataGeometry) {
      const index = mode === "nav" ? 1 : 2;
      const values = points.map(row => row[index]);
      const reference = mode === "nav" && !ratio ? 1 : 0;
      const rawMin = Math.min(reference, ...values), rawMax = Math.max(reference, ...values);
      const rough = Math.max((rawMax - rawMin) / 4, mode === "nav" ? 0.02 : 0.005);
      const order = 10 ** Math.floor(Math.log10(rough));
      const step = ([1, 2, 2.5, 5, 10].find(value => value * order >= rough) || 10) * order;
      const min = Math.floor((rawMin + 1e-10) / step) * step;
      const max = Math.max(min + step, Math.ceil((rawMax - 1e-10) / step) * step);
      const times = points.map(p => Date.parse(p[0]));
      dataGeometry = { values, times, min, max, step, duration: times.at(-1) - times[0] || 86400000 };
    }
    const { values, times, min, max, step, duration } = dataGeometry;
    const dateX = time => left + (time - times[0]) / duration * (right - left);
    const x = i => dateX(times[i]);
    const y = value => bottom - (value - min) / (max - min) * (bottom - top);
    geometry = { x, y, left, right, width, top, bottom };
    ctx.font = '11px "Cascadia Code", Consolas, monospace';
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    const scaleLabel = n => ratio ? Number(n.toFixed(2)).toString()
      : mode === "nav" ? (Math.abs(n) < 1e-9 ? "0.0" : Number(n.toFixed(2)).toString() + "×") : (Math.round(n * 100) + "%");
    for (let tick = min; tick <= max + step * 0.001; tick += step) {
      const yy = y(tick);
      ctx.strokeStyle = palette.grid;
      ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(right, yy); ctx.stroke();
      ctx.fillStyle = palette.text; ctx.fillText(scaleLabel(tick), left - 9, yy);
    }
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    const first = new Date(times[0]), last = new Date(times.at(-1));
    const firstYear = first.getUTCFullYear(), lastYear = last.getUTCFullYear();
    if (lastYear > firstYear) {
      const every = width < 415 ? 2 : 1;
      for (let yr = firstYear; yr <= lastYear; yr += every) {
        const xx = Math.max(left, dateX(Date.UTC(yr, 0, 1)));
        ctx.fillText(String(yr), xx, bottom + 12);
      }
    } else {
      const ticks = Math.min(points.length, width < 450 ? 3 : 5);
      for (let i = 0; i < ticks; i++) {
        const pos = Math.round(i / Math.max(1, ticks - 1) * (points.length - 1));
        const label = points[pos][0].slice(5);
        const maxCenter = width - ctx.measureText(label).width / 2 - 2;
        ctx.fillText(label, Math.min(x(pos), maxCenter), bottom + 12);
      }
    }

    if (!paths || paths.width !== width || paths.height !== height) {
      const line = new Path2D();
      line.moveTo(x(0), y(values[0]));
      for (let i = 1; i < values.length; i++) line.lineTo(x(i), y(values[i]));
      const area = new Path2D(line);
      const floor = mode === "nav" && !ratio ? bottom : y(0);
      area.lineTo(x(values.length - 1), floor);
      area.lineTo(x(0), floor);
      area.closePath();
      paths = { line, area, width, height };
    }

    ctx.save();
    ctx.beginPath();
    const frontier = left + (right - left) * progress;
    ctx.rect(left - 5, 0, frontier - left + (progress === 1 ? 11 : 5), height - 26);
    ctx.clip();
    const isDrawdown = mode === "dd";
    const line = isDrawdown ? palette.risk : palette.line;
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, isDrawdown ? palette["risk-fill"] : palette.fill);
    fill.addColorStop(1, palette.fade);
    ctx.fillStyle = fill; ctx.fill(paths.area);
    ctx.lineWidth = 2; ctx.strokeStyle = line; ctx.stroke(paths.line);
    ctx.restore();

    const pin = active ?? values.length - 1;
    if (active !== null) {
      ctx.lineWidth = 1; ctx.strokeStyle = palette.text;
      ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x(pin), top); ctx.lineTo(x(pin), bottom); ctx.stroke();
      ctx.setLineDash([]);
      const label = ratio ? values[pin].toFixed(2) : mode === "nav" ? values[pin].toFixed(3) + "×" : pct(values[pin]);
      tip.textContent = points[pin][0] + "  ·  " + label;
      tip.hidden = false;
      tip.style.left = Math.max(2, Math.min(width - tip.offsetWidth - 2, x(pin) + 11)) + "px";
      tip.style.top = Math.max(2, y(values[pin]) - 39) + "px";
    } else {
      tip.hidden = true;
    }
    if (progress === 1) {
      ctx.beginPath(); ctx.arc(x(pin), y(values[pin]), active === null ? 6 : 8, 0, 2 * Math.PI);
      ctx.fillStyle = isDrawdown ? palette["risk-fill"] : palette.fill;
      ctx.fill();
      ctx.beginPath(); ctx.arc(x(pin), y(values[pin]), active === null ? 3 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = line; ctx.fill();
    } else if (progress > 0) {
      const next = pointAt(frontier, x, values.length);
      const before = Math.max(0, next - 1);
      const fraction = (frontier - x(before)) / (x(next) - x(before) || 1);
      const penY = y(values[before] + (values[next] - values[before]) * fraction);
      ctx.beginPath(); ctx.arc(frontier, penY, 4, 0, 2 * Math.PI);
      ctx.fillStyle = line; ctx.fill();
    }
  }

  function pointAt(offset, position, length) {
    let low = 0, high = length - 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (position(mid) < offset) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  const motion = window.chartMotion.create(container, paint);
  const resize = new ResizeObserver(motion.redraw);
  resize.observe(container);
  const syncSkin = () => { readPalette(); motion.redraw(); };
  window.addEventListener("research-skin-change", syncSkin);
  function showNearest(event) {
    if (!geometry) return;
    const offset = event.clientX - canvas.getBoundingClientRect().left;
    const low = pointAt(offset, geometry.x, points.length);
    active = low > 0 && Math.abs(offset - geometry.x(low - 1)) < Math.abs(offset - geometry.x(low)) ? low - 1 : low;
    motion.finish();
  }
  function clear() { active = null; motion.redraw(); }
  canvas.addEventListener("pointermove", showNearest);
  canvas.addEventListener("pointerdown", event => { if (event.pointerType !== "mouse") showNearest(event); });
  canvas.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") clear(); });
  canvas.addEventListener("pointercancel", clear);
  canvas.addEventListener("blur", clear);
  canvas.addEventListener("keydown", event => {
    if (event.key === "Escape") { clear(); return; }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") active = 0;
    else if (event.key === "End") active = points.length - 1;
    else active = Math.min(points.length - 1, Math.max(0, (active ?? points.length - 1) + (event.key === "ArrowRight" ? 1 : -1)));
    motion.finish();
  });
  motion.replay();
  return {
    change(next, metric = "nav") {
      points = next; mode = metric; active = null;
      dataGeometry = paths = null;
      if (!next.length) {
        geometry = undefined;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        tip.hidden = true;
      }
      motion.replay(460);
    },
    dispose() {
      resize.disconnect();
      motion.dispose();
      window.removeEventListener("research-skin-change", syncSkin);
    }
  };
}

function sparkline(history) {
  if (!history) return '<span class="spark-none" aria-hidden="true">—</span>';
  const values = history.points.filter((_, index) => index % 11 === 0 || index === history.points.length - 1).map(row => row[1]);
  const min = Math.min(...values), span = Math.max(...values) - min || 1;
  const points = values.map((value, index) => (2 + index / Math.max(1, values.length - 1) * 128).toFixed(1) + "," +
    (35 - (value - min) / span * 29).toFixed(1)).join(" ");
  return `<svg class="sparkline" data-chart-motion viewBox="0 0 132 39" aria-hidden="true"><path d="M2 36h128" stroke="var(--line)" fill="none"/>
    <polyline class="chart-stroke" pathLength="1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" points="${points}"/></svg>`;
}

function card(strategy, index) {
  const d = strategy.history;
  const label = GROUPS[strategy.group];
  return `<a class="strategy-card" href="${pathTo(strategy.id)}" data-reveal data-stagger="${index % 3}">
    <div class="card-top"><span class="card-icon">${icon(strategy.group === "pool" ? "chart" : "layer", 19)}</span>
      <span class="card-meta">${escapeHTML(profiles[strategy.id].style[0])}</span><span class="card-arrow">${icon("diagonal", 22)}</span></div>
    <h3>${escapeHTML(strategy.name)}</h3><p>${escapeHTML(strategy.summary)}</p>
    <div class="card-data"><div><span>${d ? "区间累计收益" : "历史回测"}</span>
      <strong class="${signClass(d?.total)}">${d ? pct(d.total, true) : "待回测"}</strong></div>${sparkline(d)}</div>
    <div class="card-foot"><span>${escapeHTML(label)}</span><span>${strategy.paper ? "模拟盘 · " + escapeHTML(strategy.paper.signalMode) : "模拟盘待接入"}</span></div>
  </a>`;
}

function strategyTabs(entries, selected, id, label, panel) {
  return `<div class="strategy-tab-rail">
    <div class="feature-switch chart-tabs" role="tablist" aria-label="${label}" id="${id}">${entries.map(strategy =>
      `<button type="button" role="tab" id="${id}-${strategy.id}" data-tab-strategy="${strategy.id}" aria-controls="${panel}"
        aria-selected="${strategy === selected}" tabindex="${strategy === selected ? 0 : -1}">${escapeHTML(strategy.name)}</button>`).join("")}</div>
    <div class="tab-rail-actions"><button type="button" class="step-button step-back" data-tab-scroll="back" aria-label="向左查看更多策略">${icon("chevron", 17)}</button>
      <button type="button" class="step-button" data-tab-scroll="next" aria-label="向右查看更多策略">${icon("chevron", 17)}</button></div></div>`;
}

function bindStrategyTabs(root, onSelect, verticalOnDesktop = false) {
  const rail = root.querySelector('[role="tablist"]');
  const tabs = [...rail.querySelectorAll('[role="tab"]')];
  const back = root.querySelector('[data-tab-scroll="back"]');
  const next = root.querySelector('[data-tab-scroll="next"]');
  const indicator = document.createElement("span");
  indicator.className = "tab-selection";
  indicator.setAttribute("aria-hidden", "true");
  rail.append(indicator);
  let current = rail.querySelector('[aria-selected="true"]');
  const behavior = () => lessMotion.matches ? "instant" : "smooth";
  const vertical = () => verticalOnDesktop && matchMedia("(min-width: 901px)").matches;
  function positionIndicator() {
    if (!current?.offsetWidth) return;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = current;
    indicator.style.transform = `translate3d(${offsetLeft}px, ${offsetTop}px, 0)`;
    indicator.style.width = `${offsetWidth}px`;
    indicator.style.height = `${offsetHeight}px`;
    rail.classList.add("has-tab-selection");
  }
  function syncArrows() {
    const stacked = vertical();
    rail.setAttribute("aria-orientation", stacked ? "vertical" : "horizontal");
    back.setAttribute("aria-label", stacked ? "向上查看更多策略" : "向左查看更多策略");
    next.setAttribute("aria-label", stacked ? "向下查看更多策略" : "向右查看更多策略");
    const offset = stacked ? rail.scrollTop : rail.scrollLeft;
    const span = stacked ? rail.scrollHeight - rail.clientHeight : rail.scrollWidth - rail.clientWidth;
    back.disabled = offset < 2;
    next.disabled = span - offset < 2;
  }
  function select(id, focus = false, notify = true) {
    const selected = tabs.find(tab => tab.dataset.tabStrategy === id);
    if (!selected) return;
    const changed = selected !== current;
    current = selected;
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", tab === current);
      tab.tabIndex = tab === current ? 0 : -1;
    }
    positionIndicator();
    document.getElementById(current.getAttribute("aria-controls")).setAttribute("aria-labelledby", current.id);
    const box = rail.getBoundingClientRect(), item = current.getBoundingClientRect();
    const start = vertical() ? "top" : "left", end = vertical() ? "bottom" : "right";
    const delta = item[start] < box[start] ? item[start] - box[start] - 6 : item[end] > box[end] ? item[end] - box[end] + 6 : 0;
    if (delta) rail.scrollBy({ [start]: delta, behavior: behavior() });
    if (focus) current.focus({ preventScroll: true });
    if (changed && notify) onSelect(id);
  }
  rail.addEventListener("click", event => {
    const tab = event.target.closest("[data-tab-strategy]");
    if (tab) select(tab.dataset.tabStrategy);
  });
  rail.addEventListener("keydown", event => {
    const tab = event.target.closest("[data-tab-strategy]");
    const previousKey = vertical() ? "ArrowUp" : "ArrowLeft", nextKey = vertical() ? "ArrowDown" : "ArrowRight";
    if (!tab || ![previousKey, nextKey, "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === previousKey ? -1 : 1;
    const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (tabs.indexOf(tab) + direction + tabs.length) % tabs.length;
    select(tabs[index].dataset.tabStrategy, true);
  });
  rail.addEventListener("scroll", syncArrows, { passive: true });
  function scroll(direction) {
    const position = vertical() ? "top" : "left";
    const distance = vertical() ? rail.clientHeight : rail.clientWidth;
    rail.scrollBy({ [position]: direction * distance * .76, behavior: behavior() });
  }
  back.addEventListener("click", () => scroll(-1));
  next.addEventListener("click", () => scroll(1));
  const resize = new ResizeObserver(() => {
    syncArrows();
    positionIndicator();
  });
  resize.observe(rail);
  tabs.forEach(tab => resize.observe(tab));
  positionIndicator();
  return { select, disconnect: () => resize.disconnect() };
}

function simulationOverview(coverage, total) {
  const hasValuations = coverage.length > 0;
  return `<section id="simulation" class="paper-overview" data-reveal>
    <div class="paper-summary-title"><span class="paper-icon">${icon("clock", 22)}</span><span class="tag status-tag">${dot} ${hasValuations ? "日线估值" : "待计算"}</span></div>
    <div><h2>${paperYear} 模拟盘</h2>
      ${coverage.length < total ? `<p>${hasValuations ? `${coverage.length} / ${total} 项策略已估值` : "模拟结果待生成。"}</p>` : ""}</div>
    ${hasValuations ? `<div class="paper-list" id="home-paper-list"></div>
      <div class="paper-pager"><div class="paper-pages">
        <button type="button" class="step-button step-back" data-paper-step="-1" aria-controls="home-paper-list" aria-label="模拟盘上一页">${icon("chevron", 17)}</button>
        <span id="paper-page-status" aria-live="polite"></span>
        <button type="button" class="step-button" data-paper-step="1" aria-controls="home-paper-list" aria-label="模拟盘下一页">${icon("chevron", 17)}</button>
      </div><a href="${simulationURL(currentGroup)}">打开看板 ${icon("diagonal", 15)}</a></div>` :
      `<div class="paper-coverage"><strong>0 <span>/ ${total}</span></strong><span>已接入模拟净值的策略</span></div>`}
  </section>`;
}

function setupPaperPager(coverage) {
  if (!coverage.length) return;
  const size = 3, total = Math.ceil(coverage.length / size);
  const panel = document.querySelector("#home-paper-list");
  const status = document.querySelector("#paper-page-status");
  const previous = document.querySelector('[data-paper-step="-1"]');
  const next = document.querySelector('[data-paper-step="1"]');
  let page = 0;
  function render() {
    const offset = page * size;
    panel.innerHTML = coverage.slice(offset, offset + size).map((strategy, index) =>
      `<a class="paper-linked" style="--item-delay:${index * 45}ms" href="${simulationURL(strategy.group, strategy.id)}">
        <span>${escapeHTML(strategy.name)}<small>${escapeHTML(profiles[strategy.id].style[0])}</small></span>
        <strong class="${signClass(strategy.paper.total)}">${pct(strategy.paper.total, true)}</strong>${icon("arrow", 17)}</a>`).join("");
    status.textContent = `${page + 1} / ${total}`;
    previous.disabled = page === 0;
    next.disabled = page === total - 1;
  }
  previous.addEventListener("click", () => { page -= 1; render(); });
  next.addEventListener("click", () => { page += 1; render(); });
  render();
}

function homepage() {
  const entries = strategies.filter(strategy => strategy.group === currentGroup);
  const spotlight = entries.filter(strategy => strategy.history);
  const featured = spotlight[0];
  const coverage = entries.filter(strategy => strategy.paper);
  const latestValuation = coverage.map(strategy => strategy.paper.asOf).sort().at(-1);
  const libraryTitle = combinationView ? "组合策略目录" : "全家桶策略目录";
  app.innerHTML = shell(`
    <main id="main" class="wrap home">
      <section class="intro edition-cover" aria-labelledby="site-title">
        <div class="intro-copy"><div class="eyebrow intro-label"><span></span>${combinationView ? "多策略组合研究" : "量化策略研究"}</div>
          <h1 id="site-title">${combinationView ? "组合<span>策略</span>" : "策略<span>全家桶</span>"}</h1>
          <p>${combinationView ? "比较三套组合的配置思路、风险预算、历史回测与模拟表现。" : "查看策略风格、信号逻辑和六年历史表现，追踪今年的模拟净值。"}</p>
          <div class="intro-actions"><a class="button-primary" href="${combinationView ? "#directory" : libraryURL()}">${combinationView ? "浏览三套组合" : "浏览全家桶"} ${icon("arrow", 18)}</a>
          <a class="button-secondary" href="${simulationURL(currentGroup)}">${paperYear} 模拟盘 ${icon("diagonal", 16)}</a>
          ${combinationView ? "" : `<a class="button-secondary" href="${correlationURL}">策略相关性 ${icon("diagonal", 16)}</a>`}</div></div>
        <div class="intro-stats" aria-label="策略收录统计">
          <div><strong>${entries.length}</strong><span>${combinationView ? "组合策略" : "单策略"}</span></div>
          <div><strong>6<span> 年</span></strong><span>历史回测</span></div>
          ${latestValuation ? `<div><time datetime="${latestValuation}">${latestValuation}</time><span>模拟盘估值日期</span></div>` : ""}
        </div>
      </section>
      <div class="feature-layout">
        <section class="feature" aria-labelledby="feature-title" data-reveal>
          <div class="feature-top"><h2 id="feature-title">历史净值</h2>
            <span class="feature-period">2020—2025</span></div>
          ${featured ? `${strategyTabs(spotlight, featured, "feature-tabs", "历史净值策略", "feature-panel")}
          <div id="feature-panel" role="tabpanel" tabindex="0" aria-labelledby="feature-tabs-${featured.id}">
          <div class="feature-caption"><span id="feature-name">${escapeHTML(featured.name)}</span><span id="feature-style">${escapeHTML(profiles[featured.id].style[0])}</span></div>
          ${chartMarkup(featured.name + "历史净值", true)}
          <div class="feature-bottom"><div class="feature-stats">
            <span><small>累计收益</small><strong id="feature-return" class="${signClass(featured.history.total)}">${pct(featured.history.total, true)}</strong></span>
            <span><small>年化收益</small><strong id="feature-cagr">${pct(featured.history.cagr, true)}</strong></span>
            <span><small>最大回撤</small><strong id="feature-drawdown">${pct(featured.history.drawdown)}</strong></span></div>
            <a id="feature-link" href="${combinationView ? pathTo(featured.id) : libraryURL(featured.id)}">查看策略 ${icon("diagonal", 15)}</a></div></div>` :
            '<p class="empty-search">此目录暂未录入历史净值。</p>'}
        </section>
        ${simulationOverview(coverage, entries.length)}
      </div>
      <section id="directory" class="directory">
        <div class="section-heading" data-reveal><h2>${libraryTitle}</h2>
          <label class="search">${icon("search", 19)}
            <input id="strategy-search" type="search" placeholder="搜索策略、类型或风格" aria-label="搜索策略、类型或风格"></label></div>
        <div class="directory-controls"><p id="result-count" aria-live="polite"></p>
          <label class="sort"><span>排序</span><select id="strategy-sort" aria-label="排序">
            <option value="default">目录顺序</option><option value="total">累计收益</option>
            <option value="cagr">年化收益</option><option value="drawdown">最大回撤从小到大</option></select></label>
        </div>
        <div id="strategy-grid" class="strategy-grid"></div>
      </section>
    </main>`, false);

  if (featured) {
    const homeChart = setupChart(document.querySelector(".feature .plot"), featured.history.points);
    bindStrategyTabs(document.querySelector(".feature .strategy-tab-rail"), id => {
      const strategy = lookup[id];
      document.getElementById("feature-link").href = combinationView ? pathTo(id) : libraryURL(id);
      document.getElementById("feature-name").textContent = strategy.name;
      document.getElementById("feature-style").textContent = profiles[id].style[0];
      const result = document.getElementById("feature-return");
      result.className = signClass(strategy.history.total);
      result.textContent = pct(strategy.history.total, true);
      document.getElementById("feature-cagr").textContent = pct(strategy.history.cagr, true);
      document.getElementById("feature-drawdown").textContent = pct(strategy.history.drawdown);
      document.querySelector(".feature canvas").setAttribute("aria-label", strategy.name + "历史净值，可用左右键选取交易日");
      homeChart.change(strategy.history.points);
    });
  }
  setupPaperPager(coverage);

  const search = document.getElementById("strategy-search"), sort = document.getElementById("strategy-sort");
  function renderDirectory() {
    const query = searchKey(search.value);
    const result = entries.filter(s =>
      [s.name, s.alias || "", s.id, s.kind, s.platform, s.summary, ...profiles[s.id].style].some(value => searchKey(value).includes(query)));
    if (sort.value !== "default") result.sort((a, b) =>
      (b.history?.[sort.value] ?? -Infinity) - (a.history?.[sort.value] ?? -Infinity));
    document.getElementById("result-count").textContent = result.length + " 项策略";
    document.getElementById("strategy-grid").innerHTML = result.length ? result.map(card).join("") :
      '<p class="empty-search">此目录没有匹配的策略。可缩短关键词后再试。</p>';
    observeElements(document.getElementById("strategy-grid"));
  }
  search.addEventListener("input", renderDirectory);
  sort.addEventListener("change", renderDirectory);
  renderDirectory();
}

function metric(label, value, note, className = "") {
  return `<div class="metric"><span>${label}</span><strong class="${className}">${value}</strong><small>${note}</small></div>`;
}

function groupPanel(strategy) {
  const groups = strategy.pools.map(group => `<div class="pool-group">
    <h3>${escapeHTML(group.name)}${group.items.length ? `<span>${group.items.length}</span>` : ""}</h3>
    ${group.description ? `<p>${escapeHTML(group.description)}</p>` : ""}
    <div class="securities">${group.items.map(([code, name]) => `<span class="security"><code>${escapeHTML(code)}</code>
       ${name ? `<span>${escapeHTML(name)}</span>` : ""}</span>`).join("")}</div></div>`).join("");
  const members = (strategy.members || []).map(id => `<a class="member" href="${pathTo(id)}">
    <span><strong>${escapeHTML(lookup[id].name)}</strong><small>${escapeHTML(profiles[id].style[0])}</small></span>${icon("diagonal", 19)}</a>`).join("");
  return groups || `<div class="members">${members}</div>`;
}

const ratioValue = value => Number.isFinite(value) ? value.toFixed(2) : "—";

function monthlyPanel(months) {
  const byMonth = new Map(months);
  const years = [...new Set(months.map(([month]) => month.slice(0, 4)))];
  const max = Math.max(.01, ...months.map(([, change]) => Math.abs(change)));
  return `<div class="annual-head"><h3>月度收益热力图</h3><span class="research-legend"><i></i>上涨 <i></i>下跌</span></div>
    <div class="table-scroll" tabindex="0" aria-label="月度收益表，可横向滚动"><table class="annual research-heatmap" data-chart-motion>
      <caption class="sr-only">年度与月份收益率</caption><thead><tr><th scope="col">年份</th>
        ${Array.from({ length: 12 }, (_, i) => `<th scope="col">${i + 1} 月</th>`).join("")}</tr></thead>
      <tbody>${years.map((year, row) => `<tr><th scope="row">${year}</th>
        ${Array.from({ length: 12 }, (_, i) => {
          const label = year + "-" + String(i + 1).padStart(2, "0");
          const value = byMonth.get(label);
          const strength = value == null ? 0 : Math.round(12 + 64 * Math.abs(value) / max);
          return `<td class="chart-tile ${signClass(value)}" style="--heat:${strength}%;--draw-delay:${(row + i) * 21}ms" title="${label} · ${pct(value, true)}">${pct(value, true)}</td>`;
        }).join("")}</tr>`).join("")}</tbody>
    </table></div><p class="source-note">按上一月末净值计算，首月使用期初资金。色深表示该策略月度涨跌幅的绝对值。</p>`;
}

function historyPanel(strategy, analysis) {
  const data = strategy.history;
  if (!data) return `<div class="empty-panel">${icon("empty", 26)}<strong>暂无历史回测</strong>
    <span>查阅策略思路、参数与组成，回测完成后可更新此处。</span></div>`;
  const years = Object.fromEntries(data.annual.map(row => [row[0], row]));
  const { bestYear, worstYear, bestMonth, worstMonth, drawdown, rolling } = analysis;
  const latestRolling = rolling.at(-1);
  const phase = drawdown ? `${drawdown.from} 达到前高，${drawdown.trough} 触及谷底。${drawdown.recovery ?
    `${drawdown.recovery} 收复前高，用时 ${drawdown.length} 个交易日。` :
    `截至期末尚未收复，此段持续 ${drawdown.length} 个交易日。`}` : "样本内净值没有跌破前高。";
  const annualScale = Math.max(.01, ...data.annual.flatMap(([, value, draw]) => [Math.abs(value), Math.abs(draw)]));
  return `<div class="metrics">
    ${metric("累计收益", pct(data.total, true), "相对初始资金", signClass(data.total))}
    ${metric("年化收益", pct(data.cagr, true), "按实际日历天数", signClass(data.cagr))}
    ${metric("最大回撤", pct(data.drawdown), "日终净值高点至后续低点", "negative")}
    ${metric("夏普比率", ratioValue(data.sharpe), "日频 · 无风险利率取 0")}
    ${metric("年化波动率", pct(analysis.vol), "日收益样本标准差 × √252")}
    ${metric("索提诺比率", ratioValue(analysis.sortino), "目标收益 0 · 下行波动")}
    ${metric("卡玛比率", ratioValue(analysis.calmar), "年化收益 ÷ 最大回撤绝对值")}
    ${metric("上涨交易日占比", pct(analysis.positiveDay), "日收益严格大于 0")}
    </div>
    <div class="research-readout">
      <article><h3>年度分布</h3><p>${bestYear ? `${analysis.positiveYears} / ${data.annual.length} 个年份取得正收益。最佳 ${bestYear[0]} 年 ${pct(bestYear[1], true)}，最低 ${worstYear[0]} 年 ${pct(worstYear[1], true)}。` : "暂无完整年度样本。"}</p></article>
      <article><h3>最大回撤路径</h3><p>${phase}</p></article>
      <article><h3>月度稳定性</h3><p>${bestMonth ? `${analysis.months.length} 个月中，${pct(analysis.positiveMonth, false, 1)} 为正收益。最佳 ${bestMonth[0]} ${pct(bestMonth[1], true)}，最低 ${worstMonth[0]} ${pct(worstMonth[1], true)}。` : "暂无月度样本。"}</p></article>
    </div>
    <div class="detail-chart">
      <div class="detail-chart-head"><div><h3>历史曲线</h3><span>${data.start} 至 ${data.end} · ${data.days.toLocaleString("zh-CN")} 个交易日</span></div>
        <div class="chart-toggle" aria-label="曲线指标"><button type="button" data-mode="nav" aria-pressed="true">归一净值</button>
          <button type="button" data-mode="dd" aria-pressed="false">回撤</button></div></div>
      ${chartMarkup("2020 至 2025 年历史曲线")}
    </div>
    <div class="annual-head"><h3>年度表现</h3>
      <a href="${base}assets/history/${strategy.id}.csv" download>${icon("download", 17)} 下载日净值</a></div>
    <div class="research-annual-bars" data-chart-motion aria-hidden="true">${data.annual.map(([year, value, draw], index) => {
      const bar = (number, key) => `<i class="chart-grow ${key} ${number < 0 ? "from-left grow-left" : "from-right grow-right"}"
        style="--bar-extent:${Math.abs(number) / annualScale * 50}%;--draw-delay:${index * 35}ms"></i>`;
      return `<div><span>${year}</span><span class="research-bar-track">${bar(value, "annual-return")}${bar(draw, "annual-drawdown")}</span></div>`;
    }).join("")}</div><p class="source-note">中线为零。上轨表示年度收益，下轨表示该年度最大回撤，两轨共用刻度。</p>
    <div class="table-scroll"><table class="annual"><thead><tr><th scope="col">年度</th><th scope="col">收益率</th><th scope="col">最大回撤</th><th scope="col">交易日</th></tr></thead>
    <tbody>${Array.from({ length: 6 }, (_, i) => 2020 + i).map(year => {
      const row = years[year];
      return `<tr><th scope="row">${year}</th><td class="${signClass(row?.[1])}">${pct(row?.[1], true)}</td>
        <td>${pct(row?.[2])}</td><td>${row?.[3] ?? "—"}</td></tr>`;
    }).join("")}</tbody></table></div>
    <p class="source-note">分年收益以前一年底净值为基准，2020 年使用初始资金。年度回撤按年度重置高点。</p>
    ${monthlyPanel(analysis.months)}
    ${latestRolling ? `<div class="detail-chart research-rolling">
      <div class="detail-chart-head"><div><h3>63 交易日滚动夏普</h3><span>样本末期 ${ratioValue(latestRolling[1])}（${latestRolling[0]}） · 日频，按 252 日年化</span></div></div>
      ${chartMarkup("历史滚动夏普曲线")}</div>` : ""}
    <details class="provenance research-method"><summary>扩展指标的计算口径</summary><p>指标使用历史日终净值，首日以期初资金为基准。夏普使用样本波动率，索提诺的下行偏差在全体交易日上计算，目标收益与无风险利率均取零。滚动夏普以最近 63 个交易日计算。已记录的基准与成本口径列在指标与参数中。</p></details>`;
}

function paperPanel(strategy) {
  const data = strategy.paper;
  if (!data) return `<div class="empty-panel">${icon("clock", 26)}<strong>暂无已接入的模拟盘净值</strong>
    <span>模拟盘接入后，显示实际覆盖日期和独立净值曲线。</span></div>`;
  const hasCurve = data.points.length > 1;
  const plotTitle = "模拟净值";
  const links = `<a href="${base}assets/paper/${strategy.id}.csv" download>${icon("download", 17)} 下载净值和账本</a>` +
    (data.transfers ? `<a href="${base}assets/paper/${strategy.id}-transfers.csv" download>${icon("download", 17)} 资金划转</a>` : "") +
    `<a href="${base}assets/paper/quote-audit.csv" download>${icon("download", 17)} 行情核对记录</a>`;
  const sources = data.signalSources.map(row => `<tr><th scope="row">${escapeHTML(row.name)}</th><td>${escapeHTML(row.type)}</td><td>${row.asOf}</td></tr>`).join("");
  return `<div class="paper-period"><span class="tag">${escapeHTML(data.signalMode)}</span>
      <span>${data.start} 至 ${data.asOf} · 开盘撮合 / 收盘估值</span></div>
    <div class="metrics paper-metrics">
      ${metric("累计收益", pct(data.total, true), "初始资金 100 万元", signClass(data.total))}
      ${metric("最大回撤", pct(data.drawdown), "模拟盘区间", signClass(data.drawdown))}
      ${metric("账户权益", money(data.endValue) + " 元", "估值日 " + data.asOf)}
      ${metric("现金", money(data.cash) + " 元", "仓位 " + pct(data.exposure))}
      ${metric("模拟成交", money(data.tradeCount) + " 笔", "成交委托记录")}
      ${metric("交易费用", money(data.fees) + " 元", "模拟账本累计费用")}
      ${metric("受限执行", money(data.blocked), "因交易约束未执行的记录")}
      ${metric("沿用报价", money(data.stale), "使用上次已核对收盘价的标的日")}
    </div>${hasCurve ? `<div class="detail-chart paper-chart">
      <div class="detail-chart-head"><div><h3>${plotTitle}</h3><span>${data.points.length} 个交易日</span></div></div>
      ${chartMarkup(paperYear + " " + plotTitle)}</div>` : ""}
    <div class="annual-head"><h3>信号与账本</h3><div class="paper-downloads">${links}</div></div>
    <div class="table-scroll"><table class="annual paper-sources"><thead><tr><th scope="col">策略 / 袖套</th><th scope="col">来源</th><th scope="col">来源截至</th></tr></thead>
    <tbody>${sources}</tbody></table></div>
    <p class="source-note">${escapeHTML(data.note)}</p>
    <p class="source-note">模拟结果受信号覆盖期、撮合约束与成交成本影响。</p>`;
}

function strategyDetailMarkup(strategy, analysis) {
  const profile = profiles[strategy.id];
  const guidance = window.strategyGuidance[strategy.id];
  const titleTag = libraryView ? "h2" : "h1";
  return `<article class="strategy-article">
      ${libraryView ? "" : `<div class="breadcrumb"><a href="${strategy.group === "pool" ? libraryURL(strategy.id) : collectionURL("combo") + "#directory"}">${icon("back", 17)} ${GROUPS[strategy.group]}</a><span> / </span><span>${escapeHTML(strategy.name)}</span></div>`}
      <section class="detail-intro" aria-labelledby="strategy-title">
        <div><div class="detail-label"><span class="tag">${GROUPS[strategy.group]}</span><span class="subtle">${escapeHTML(profile.style[0])}</span></div>
          <${titleTag} id="strategy-title">${escapeHTML(strategy.name)}</${titleTag}><p>${escapeHTML(strategy.summary)}</p></div>
        <div class="detail-meta"><div><span>管理方式</span><strong>${escapeHTML(profile.style[1])}</strong></div>
          <div><span>调仓节奏</span><strong>${escapeHTML(strategy.frequency)}</strong></div>
          ${strategy.group === "pool" ? `<a class="detail-correlation-link" href="${correlationURL}?a=${encodeURIComponent(strategy.id)}#pair-analysis">查看策略相关性 ${icon("diagonal", 15)}</a>` : ""}</div>
      </section>
      <nav class="detail-nav" aria-label="策略详情章节">
        <a href="#thinking">策略风格</a><a href="#parameters">指标与参数</a><a href="#universe">策略池</a>
        <a href="#history">历史分析</a><a href="#simulation">模拟盘</a><a href="#advice">投资建议</a><a href="#summary">总结</a>
      </nav>
      <section class="detail-section panel" id="thinking" data-reveal>
        <header><span class="section-icon">${icon("chart", 20)}</span><h2>策略风格与适用性</h2></header>
        <div class="research-tags">${profile.style.map(tag => `<span class="tag">${escapeHTML(tag)}</span>`).join("")}</div>
        <p class="research-thesis">${escapeHTML(profile.thesis)}</p>
        <div class="research-fit">
          <article><h3>适合的投资风格</h3><p>${escapeHTML(profile.fit)}</p></article>
          <article><h3>主要风险与取舍</h3><p>${escapeHTML(profile.risk)}</p></article>
        </div>
        <div class="research-block"><h3>信号到持仓</h3>
          <ol class="rules">${strategy.rules.map(rule => `<li>${escapeHTML(rule)}</li>`).join("")}</ol></div>
      </section>
      <section class="detail-section panel" id="parameters" data-reveal>
        <header><span class="section-icon">${icon("list", 20)}</span><h2>指标与参数</h2></header>
        <div class="research-config">
          <div><h3>核心指标</h3><dl class="research-signals">${profile.signals.map(([name, note]) =>
            `<div><dt>${escapeHTML(name)}</dt><dd>${escapeHTML(note)}</dd></div>`).join("")}</dl></div>
          <div><h3>参数设置</h3><dl class="parameters">${strategy.parameters.map(([key, value]) =>
            `<div><dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value)}</dd></div>`).join("")}</dl></div>
        </div>
      </section>
      <section class="detail-section panel" id="universe" data-reveal>
        <header><span class="section-icon">${icon("layer", 20)}</span><h2>${strategy.members ? "组合袖套" : "策略池"}</h2></header>
        <div class="pools">${groupPanel(strategy)}</div>
      </section>
      <section class="detail-section panel" id="history" data-reveal>
        <header><span class="section-icon">${icon("chart", 20)}</span><h2>历史回测分析</h2><span class="tag section-tag">2020—2025</span></header>
        ${historyPanel(strategy, analysis)}
      </section>
      <section class="detail-section panel" id="simulation" data-reveal>
        <header><span class="section-icon">${icon("clock", 20)}</span><h2>模拟盘</h2><span class="tag section-tag">${paperYear}</span></header>
        ${paperPanel(strategy)}
      </section>
      <section class="detail-section panel" id="advice" data-reveal>
        <header><span class="section-icon">${icon("layer", 20)}</span><h2>投资建议</h2></header>
        <div class="research-fit">
          <article><h3>配置角色</h3><p>${escapeHTML(guidance.use)}</p></article>
          <article><h3>持续观察</h3><p>${escapeHTML(guidance.review)}</p></article>
        </div>
        <details class="provenance advice-checks"><summary>实施前复核</summary>
          <ul class="research-checks">${profile.checks.map(check => `<li>${escapeHTML(check)}</li>`).join("")}</ul></details>
        <p class="source-note">以上用于策略配置研究。实际配置需结合资金期限、流动性和风险承受能力。</p>
      </section>
      <section class="detail-section panel strategy-summary" id="summary" data-reveal>
        <header><span class="section-icon">${icon("list", 20)}</span><h2>策略总结</h2></header>
        <p>${escapeHTML(guidance.summary)}</p>
        <div class="metrics summary-metrics">
          ${strategy.history ? metric("历史年化收益", pct(strategy.history.cagr, true), "2020—2025 回测", signClass(strategy.history.cagr)) : ""}
          ${strategy.history ? metric("历史最大回撤", pct(strategy.history.drawdown), "2020—2025 回测", signClass(strategy.history.drawdown)) : ""}
          ${strategy.paper ? metric(paperYear + " 模拟收益", pct(strategy.paper.total, true), "估值截至 " + escapeHTML(strategy.paper.asOf), signClass(strategy.paper.total)) : ""}
        </div>
      </section>
      <details class="provenance">
        <summary>${icon("database", 18)} 数据来源与计算口径</summary>
        <dl><dt>策略依据</dt><dd>按策略规则、参数与持仓资料整理。</dd>
          <dt>历史净值</dt><dd>${strategy.history ? "采用原回测账户日终估值，统一归一化。" : "该策略暂无回测导出。"}</dd>
          ${strategy.paper ? `<dt>模拟盘</dt><dd>使用日线行情撮合及收盘估值，信号覆盖期见模拟盘。</dd>` : ""}
        </dl>
      </details>
    </article>`;
}

function mountStrategyDetail(panel, strategy, analysis) {
  const charts = [];
  if (strategy.history) {
    const display = setupChart(panel.querySelector("#history .detail-chart .plot"), strategy.history.points);
    charts.push(display);
    const modes = [...panel.querySelectorAll("[data-mode]")];
    modes.forEach(button => button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      modes.forEach(option => option.setAttribute("aria-pressed", option === button));
      display.change(strategy.history.points, button.dataset.mode);
    }));
    if (analysis.rolling.length) charts.push(setupChart(panel.querySelector(".research-rolling .plot"), analysis.rolling, "ratio"));
  }
  if (strategy.paper?.points.length > 1) charts.push(setupChart(panel.querySelector("#simulation .plot"), strategy.paper.points));
  const releaseNavigation = setupDetailNavigation(panel);
  observeElements(panel);
  return () => {
    for (const chart of charts) chart.dispose();
    releaseNavigation();
    panel.querySelectorAll(".reveal-pending").forEach(element => revealObserver?.unobserve(element));
  };
}

function strategyWorkspace() {
  const group = libraryView ? "pool" : currentGroup;
  const entries = strategies.filter(strategy => strategy.group === group);
  function fromLocation() {
    const id = libraryView ? new URLSearchParams(location.search).get("strategy")
      : location.pathname.match(/\/strategies\/([^/]+)/)?.[1];
    return entries.find(strategy => strategy.id === id) ?? entries[0];
  }
  let selected = fromLocation();
  const picker = strategyTabs(entries, selected, "research-tabs", "切换策略", "strategy-panel");
  app.innerHTML = shell(`<main id="main" class="wrap detail ${libraryView ? "research-library" : "research-detail"}">
    ${libraryView ? `<header class="library-heading"><div><h1>全家桶</h1><p>查看 ${entries.length} 项单策略的研究档案、表现和投资建议。</p></div></header>` : ""}
    <div class="research-workspace">
      <aside class="research-picker" aria-label="${GROUPS[group]}策略切换">
        <div class="research-picker-title"><strong>切换策略</strong><span>${entries.length} 项</span></div>
        ${picker}
      </aside>
      <div id="strategy-panel" class="strategy-panel" role="tabpanel" tabindex="0"></div>
    </div>
    </main>`, !libraryView);
  const panel = document.getElementById("strategy-panel");
  const cache = new Map();
  let cleanup, transition, queuedFrame = 0;
  const tabs = bindStrategyTabs(document.querySelector(".research-picker .strategy-tab-rail"), id => {
    const active = panel.querySelector(".detail-nav a[aria-current]");
    const section = active && panel.querySelector(active.hash);
    const topbar = document.querySelector(".topbar").getBoundingClientRect().bottom;
    const targetId = location.hash === "#template" ? "advice" : location.hash.slice(1);
    const target = document.getElementById(targetId);
    const bounds = target && panel.contains(target) ? target.getBoundingClientRect() : null;
    const anchor = bounds && bounds.top < innerHeight * .8 && bounds.bottom > topbar ? "#" + targetId
      : section && section.getBoundingClientRect().top <= topbar + 70 ? active.hash : "";
    cancelAnimationFrame(queuedFrame);
    queuedFrame = requestAnimationFrame(() => {
      queuedFrame = 0;
      const next = lookup[id];
      if (next === selected) return;
      if (location.protocol !== "file:") {
        const url = new URL(libraryView ? libraryURL(id) : pathTo(id), location.href);
        url.hash = anchor;
        history.pushState(null, "", url);
      }
      display(next, anchor, true);
    });
  }, libraryView);

  function display(strategy, anchor = "", animate = false) {
    cleanup?.();
    transition?.cancel();
    selected = strategy;
    if (!cache.has(strategy.id)) {
      const analysis = window.strategyAnalysis.historyResearch(strategy.history);
      cache.set(strategy.id, { analysis, markup: strategyDetailMarkup(strategy, analysis) });
    }
    const { analysis, markup } = cache.get(strategy.id);
    panel.innerHTML = markup;
    tabs.select(strategy.id, false, false);
    document.title = strategy.name + " · " + GROUPS[group];
    const targetId = anchor === "#template" ? "advice" : anchor.slice(1);
    if (targetId) document.getElementById(targetId)?.scrollIntoView({ behavior: "instant", block: "start" });
    cleanup = mountStrategyDetail(panel, strategy, analysis);
    if (animate && !lessMotion.matches) {
      transition = panel.animate([{ opacity: .60 }, { opacity: 1 }], { duration: 190, easing: "ease-out" });
    }
  }
  window.addEventListener("popstate", () => {
    cancelAnimationFrame(queuedFrame);
    const target = fromLocation();
    if (target !== selected) display(target, location.hash, true);
    else tabs.select(selected.id, false, false);
  });
  display(selected);
  if (location.hash === "#template") requestAnimationFrame(() => document.getElementById("advice").scrollIntoView({ behavior: "instant" }));
}

const revealObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.remove("reveal-pending");
    if (!lessMotion.matches) entry.target.classList.add("revealed");
    revealObserver.unobserve(entry.target);
  }
}, { rootMargin: "0px 0px 28px 0px" }) : null;

function observeElements(scope) {
  window.chartMotion.observeMarks(scope);
  if (!revealObserver || lessMotion.matches) return;
  scope.querySelectorAll("[data-reveal]:not(.reveal-pending):not(.revealed)").forEach(element => {
    element.classList.add("reveal-pending");
    revealObserver.observe(element);
  });
}

function setupSkinSwitch() {
  const buttons = [...document.querySelectorAll("[data-skin-choice]")];
  const store = window.researchSkin;
  let transition;
  function sync() {
    buttons.forEach(button => button.setAttribute("aria-pressed", button.dataset.skinChoice === store.current()));
  }
  buttons.forEach(button => button.addEventListener("click", () => {
    const skin = button.dataset.skinChoice;
    if (skin === store.current() && !transition) return;
    if (!lessMotion.matches && document.startViewTransition) {
      transition?.skipTransition();
      const change = document.startViewTransition(() => store.set(skin));
      transition = change;
      change.finished.catch(() => {}).finally(() => { if (transition === change) transition = null; });
    } else {
      store.set(skin);
      if (!lessMotion.matches) app.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    }
  }));
  window.addEventListener("research-skin-change", sync);
  sync();
}

function setupDetailNavigation(panel) {
  const nav = panel.querySelector(".detail-nav");
  const entries = [...nav.querySelectorAll("a")].map(link => [link, panel.querySelector(link.hash)]);
  let scheduled = 0;
  function update() {
    scheduled = 0;
    const marker = nav.getBoundingClientRect().bottom + 26;
    const active = entries.filter(([, section]) => section.getBoundingClientRect().top <= marker).at(-1) || entries[0];
    for (const entry of entries) {
      if (entry === active) entry[0].setAttribute("aria-current", "location");
      else entry[0].removeAttribute("aria-current");
    }
    if (active && nav.scrollWidth > nav.clientWidth) {
      const link = active[0].getBoundingClientRect(), bounds = nav.getBoundingClientRect();
      if (link.left < bounds.left) nav.scrollLeft += link.left - bounds.left - 7;
      if (link.right > bounds.right) nav.scrollLeft += link.right - bounds.right + 7;
    }
  }
  function onScroll() {
    if (!scheduled) scheduled = requestAnimationFrame(update);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();
  return () => {
    cancelAnimationFrame(scheduled);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
  };
}

if (correlationView) {
  app.innerHTML = shell(window.strategyCorrelation.markup(), false);
  window.strategyCorrelation.mount({ strategies, paperYear, base });
} else if (simulationView) {
  app.innerHTML = shell(window.simulationDashboard.markup(), false);
  window.simulationDashboard.mount();
} else if (libraryView || (strategyId && lookup[strategyId])) strategyWorkspace();
else homepage();

setupSkinSwitch();
observeElements(document);
updateDatabaseTimestamp();
if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }));
