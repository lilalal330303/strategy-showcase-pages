"use strict";

(() => {
  const MIN_DAYS = 20;
  const qs = (selector, root = document) => root.querySelector(selector);
  const text = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const coefficient = value => value == null ? "—" : (Math.abs(value) < .005 ? 0 : value).toFixed(2).replace(/^-/, "−");
  const percentage = (value, digits = 1) => (100 * value).toFixed(digits).replace(/^-/, "−") + "%";
  const count = value => value.toLocaleString("zh-CN");

  function returns(points = []) {
    const series = new Map();
    for (let index = 1; index < points.length; index++) {
      const [previous, before] = points[index - 1];
      const [date, after] = points[index];
      if (previous >= date || !Number.isFinite(before) || !Number.isFinite(after) || before <= 0 || after <= 0) continue;
      series.set(date, { previous, value: after / before - 1 });
    }
    return series;
  }

  function align(a, b) {
    const samples = [];
    for (const [date, row] of a) {
      const match = b.get(date);
      if (match?.previous === row.previous) samples.push({ date, a: row.value, b: match.value });
    }
    return samples;
  }

  function ranks(values) {
    const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    const ranked = new Array(values.length);
    for (let left = 0; left < order.length;) {
      let right = left + 1;
      while (right < order.length && order[right].value === order[left].value) right++;
      const average = (left + right - 1) / 2;
      for (let pos = left; pos < right; pos++) ranked[order[pos].index] = average;
      left = right;
    }
    return ranked;
  }

  function correlate(samples, method) {
    if (samples.length < MIN_DAYS) return null;
    let a = samples.map(row => row.a), b = samples.map(row => row.b);
    if (method === "spearman") { a = ranks(a); b = ranks(b); }
    if (a.every(value => value === a[0]) || b.every(value => value === b[0])) return null;
    const meanA = a.reduce((total, item) => total + item, 0) / a.length;
    const meanB = b.reduce((total, item) => total + item, 0) / b.length;
    let cross = 0, spreadA = 0, spreadB = 0;
    for (let index = 0; index < a.length; index++) {
      const x = a[index] - meanA, y = b[index] - meanB;
      cross += x * y;
      spreadA += x * x;
      spreadB += y * y;
    }
    return Math.max(-1, Math.min(1, cross / Math.sqrt(spreadA * spreadB)));
  }

  function matrixColor(value) {
    if (value == null) return "";
    return `--corr-tone:var(--corr-${value < 0 ? "inverse" : "direct"}-bg);--corr-weight:${Math.round(Math.abs(value) * 83)}%`;
  }

  function markup() {
    return `<main id="main" class="wrap correlation">
      <section class="corr-intro">
        <div class="corr-intro-copy"><div class="eyebrow intro-label"><span></span>单策略联动分析</div>
          <h1>策略相关性</h1><p>用日收益率观察单策略何时同涨同跌，比较历史回测与模拟盘中的联动变化。</p></div>
        <a class="button-secondary" href="#pair-analysis">查看策略对分析 <span aria-hidden="true">↘</span></a>
      </section>
      <section class="corr-controls" aria-label="分析条件">
        <label>分析区间<select id="corr-period"></select></label>
        <label>相关系数<select id="corr-method"><option value="pearson">Pearson 线性</option><option value="spearman">Spearman 秩</option></select></label>
        <button type="button" id="corr-export">下载策略对系数 <span aria-hidden="true">↓</span></button>
      </section>
      <section class="corr-stats" id="corr-stats" aria-label="矩阵统计"></section>
      <section class="panel corr-panel corr-matrix" aria-labelledby="corr-matrix-title">
        <header class="corr-head"><div><h2 id="corr-matrix-title">相关性热力矩阵</h2>
          <p>选择任一非对角单元格，查看该策略对的共同日收益样本和图表。</p></div>
          <div class="corr-key" aria-label="色阶从负相关到正相关"><span>−1</span><i></i><span>0</span><i></i><span>+1</span></div>
        </header>
        <div class="corr-matrix-scroll" tabindex="0" aria-label="策略矩阵，可横向滚动"><div id="corr-matrix"></div></div>
        <p class="corr-footnote"><span class="corr-swipe-hint">横滑查看更多策略。 </span>— 表示共同样本少于 20 个或其中一条收益序列恒定。浅色接近零。</p>
      </section>
      <section id="pair-analysis" class="corr-pair-section" aria-labelledby="corr-pair-title" tabindex="-1">
        <div class="corr-head corr-pair-head"><div><h2 id="corr-pair-title">策略对分析</h2><p>对照整体水平、分段变化和共同下跌频率。</p></div>
          <button type="button" class="corr-download" id="corr-pair-export">下载共同日收益 <span aria-hidden="true">↓</span></button></div>
        <div class="corr-pair-controls" aria-label="选择策略对">
          <label>策略 A<select id="corr-a"></select></label>
          <label>策略 B<select id="corr-b"></select></label>
          <div id="corr-pair-links" class="corr-pair-links"></div>
        </div>
        <div class="corr-stats corr-pair-stats" id="corr-pair-stats" aria-live="polite"></div>
        <div class="corr-chart-grid">
          <section class="panel corr-panel corr-wide" aria-labelledby="corr-roll-title">
            <header class="corr-head"><div><h3 id="corr-roll-title">滚动相关</h3><p>沿时间观察相关性。窗口内须有指定数量的共同样本。</p></div>
              <label class="corr-window-label">窗口<select id="corr-window"><option value="20">20 个交易日</option><option value="60" selected>60 个交易日</option><option value="120">120 个交易日</option></select></label></header>
            <div class="corr-plot corr-plot-wide" id="corr-rolling"></div>
            <p class="corr-footnote" id="corr-roll-note"></p>
          </section>
          <section class="panel corr-panel" aria-labelledby="corr-scatter-title">
            <header class="corr-head"><div><h3 id="corr-scatter-title">日收益散点图</h3><p>每一点代表一组匹配收益，横轴为 A，纵轴为 B。</p></div></header>
            <div class="corr-plot" id="corr-scatter"></div><p class="corr-footnote" id="corr-scatter-note"></p>
          </section>
          <section class="panel corr-panel" aria-labelledby="corr-segments-title">
            <header class="corr-head"><div><h3 id="corr-segments-title">分段相关</h3><p id="corr-segments-caption"></p></div></header>
            <div id="corr-segments" class="corr-segments"></div>
          </section>
          <section class="panel corr-panel" aria-labelledby="corr-quadrants-title">
            <header class="corr-head"><div><h3 id="corr-quadrants-title">涨跌同向分布</h3><p>按日收益是否小于零归类，零收益计为未跌。</p></div></header>
            <div id="corr-quadrants" class="corr-quadrants"></div>
          </section>
          <section class="panel corr-panel" aria-labelledby="corr-peers-title">
            <header class="corr-head"><div><h3 id="corr-peers-title">策略 A 的同类对比</h3><p>其余单策略按系数从高到低排列，点选可切换策略 B。</p></div></header>
            <div id="corr-peers" class="corr-peer-list"></div>
          </section>
        </div>
      </section>
      <details class="provenance corr-provenance">
        <summary>计算口径与数据来源</summary>
        <dl><dt>样本</dt><dd>本站历史回测及模拟盘的日终净值。相邻两笔净值计算简单收益率，两条策略的起止日期须同时一致，收益日期取区间结束日。各数据源首个净值日因缺少前值而跳过。</dd>
          <dt>系数</dt><dd>Pearson 衡量线性相关。Spearman 对收益排序后计算 Pearson，同值取平均名次。少于 20 组样本或任一序列恒定时，系数留空。</dd>
          <dt>滚动窗口</dt><dd>以每个样本日向前取指定数量的共同样本，只使用所选区间内的收益。分段图取同一数据源，历史按年、模拟盘按自然季度。</dd>
          <dt>读图</dt><dd>系数跟随样本区间和市场环境变化，模拟盘区间较短。共同下跌率的分母是全部匹配样本。</dd>
        </dl>
      </details>
    </main>`;
  }

  function barMarkup(value, index) {
    if (value == null) return '<span class="corr-bar" aria-hidden="true"></span>';
    return `<span class="corr-bar" aria-hidden="true"><i class="chart-grow ${value < 0 ? "inverse grow-left" : "direct grow-right"}"
      style="--bar:${Math.abs(value) * 50}%;--draw-delay:${index * 26}ms"></i></span>`;
  }

  function dateRange(rows) {
    return rows.length ? `${rows[0].date} 至 ${rows.at(-1).date}` : "无匹配交易日";
  }

  function download(name, lines) {
    const csv = lines.map(row => row.map(value => '"' + String(value ?? "").replaceAll('"', '""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function createPlot(container, name) {
    container.innerHTML = `<canvas tabindex="0" role="img" aria-label="${name}，可用左右方向键查看样本"></canvas>
      <output class="corr-tooltip" aria-live="polite" hidden></output><p class="corr-empty" hidden></p>`;
    const canvas = qs("canvas", container), tip = qs("output", container), empty = qs("p", container);
    const ctx = canvas.getContext("2d");
    const axisFont = "11px " + getComputedStyle(canvas).fontFamily;
    let data, geometry, active = -1;

    function paint(progress) {
      if (!data || data.empty) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const dpi = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * dpi), pixelHeight = Math.round(height * dpi);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const css = getComputedStyle(container);
      const palette = Object.fromEntries(["ink", "grid", "direct", "inverse", "point", "point-down"].map(key =>
        [key, css.getPropertyValue("--corr-" + key).trim()]));
      const isRolling = data.kind === "rolling";
      const left = width < 500 ? 45 : 55, top = 17, right = width - 21, bottom = height - (isRolling ? 32 : 51);
      const rows = data.rows;
      const times = isRolling ? rows.map(row => Date.parse(row.date)) : [];
      const maximum = isRolling ? 1 : Math.max(.005, ...rows.flatMap(row => [Math.abs(row.a), Math.abs(row.b)])) * 1.04;
      const magnitude = 10 ** Math.floor(Math.log10(maximum));
      const limit = isRolling ? 1 : Math.ceil(maximum / magnitude * 2) * magnitude / 2;
      const scaledX = value => left + (value + limit) / (2 * limit) * (right - left);
      const scaledY = value => bottom - (value + limit) / (2 * limit) * (bottom - top);
      const timeWidth = times.at(-1) - times[0];
      const dateX = value => timeWidth ? left + (value - times[0]) / timeWidth * (right - left) : (left + right) / 2;
      const dots = rows.map((row, index) => isRolling
        ? row.value == null ? null : [dateX(times[index]), scaledY(row.value)]
        : [scaledX(row.a), scaledY(row.b)]);
      geometry = { dots, rows };

      function line(x1, y1, x2, y2, color, weight = 1) {
        ctx.strokeStyle = color; ctx.lineWidth = weight;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }

      function mark(x, y, color, radius) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.fill();
      }

      const digits = limit < .06 ? 1 : 0;
      ctx.font = '11px "Cascadia Mono", Consolas, monospace';
      for (const step of [-1, -.5, 0, .5, 1]) {
        const value = step * limit, y = scaledY(value);
        line(left, y, right, y, step === 0 ? palette.ink : palette.grid);
        ctx.fillStyle = palette.ink; ctx.textAlign = "right"; ctx.textBaseline = "middle";
        ctx.fillText(isRolling ? (step ? coefficient(step) : "0") : percentage(value, digits), left - 7, y);
        if (!isRolling) {
          const x = scaledX(value);
          line(x, top, x, bottom, step === 0 ? palette.ink : palette.grid);
          ctx.textAlign = "center"; ctx.textBaseline = "top";
          ctx.fillText(percentage(value, digits), x, bottom + 8);
        }
      }

      if (isRolling) {
        const ticks = !timeWidth ? 1 : width < 440 ? 3 : width < 780 ? 4 : 6;
        const span = timeWidth || 0;
        for (let index = 0; index < ticks; index++) {
          const epoch = times[0] + span * index / Math.max(1, ticks - 1);
          const x = dateX(epoch);
          line(x, top, x, bottom, palette.grid);
          ctx.fillStyle = palette.ink; ctx.textAlign = ticks === 1 ? "center" : index === 0 ? "left" : index === ticks - 1 ? "right" : "center"; ctx.textBaseline = "top";
          ctx.fillText(new Date(epoch).toISOString().slice(0, 10), x, bottom + 9);
        }
        ctx.strokeStyle = palette.direct; ctx.lineWidth = 2;
        const frontier = left + (right - left) * progress;
        ctx.save();
        ctx.beginPath();
        ctx.rect(left - 2, 0, frontier - left + (progress === 1 ? 6 : 2), height);
        ctx.clip();
        ctx.beginPath();
        let previous = false;
        for (const point of dots) {
          if (point) {
            if (previous) ctx.lineTo(...point);
            else ctx.moveTo(...point);
          }
          previous = Boolean(point);
        }
        ctx.stroke();
        ctx.restore();
        const current = dots.findLast(point => point && point[0] <= frontier);
        if (current && progress > 0) mark(...current, palette.direct, progress < 1 ? 4 : 2.5);
      } else {
        ctx.font = axisFont;
        ctx.fillStyle = palette.ink; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillText("策略 A 日收益率", (left + right) / 2, bottom + 29);
        const visible = Math.ceil(dots.length * progress);
        for (let i = 0; i < visible; i++) {
          mark(...dots[i], rows[i].a < 0 && rows[i].b < 0 ? palette["point-down"] : palette.point, rows.length > 500 ? 2.2 : 3);
        }
      }

      const selected = dots[active];
      if (!selected) { tip.hidden = true; return; }
      const [x, y] = selected;
      if (isRolling) line(x, top, x, bottom, palette.ink);
      mark(x, y, palette.inverse, 4);
      const row = rows[active];
      tip.textContent = isRolling ? `${row.date} · ${coefficient(row.value)}`
        : `${row.date} · A ${percentage(row.a, 2)} · B ${percentage(row.b, 2)}`;
      tip.hidden = false;
      tip.style.left = Math.max(4, Math.min(width - tip.offsetWidth - 4, x + 10)) + "px";
      tip.style.top = Math.max(3, y - 37) + "px";
    }

    const motion = window.chartMotion.create(container, paint, 920);
    document.fonts.ready.then(motion.redraw);
    function clear() { active = -1; motion.redraw(); }

    function showNearest(event) {
      if (!geometry) return;
      const bounds = canvas.getBoundingClientRect(), x = event.clientX - bounds.left, y = event.clientY - bounds.top;
      let nearest = -1, best = Infinity;
      geometry.dots.forEach((point, index) => {
        if (!point) return;
        const distance = data.kind === "rolling" ? Math.abs(point[0] - x) : (point[0] - x) ** 2 + (point[1] - y) ** 2;
        if (distance < best) { nearest = index; best = distance; }
      });
      if (data.kind === "scatter" && best > (event.pointerType === "touch" ? 576 : 144)) nearest = -1;
      if (nearest !== active) { active = nearest; if (active >= 0) motion.finish(); else motion.redraw(); }
    }
    canvas.addEventListener("pointermove", showNearest);
    canvas.addEventListener("pointerdown", event => { if (event.pointerType !== "mouse") showNearest(event); });
    canvas.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") clear(); });
    canvas.addEventListener("pointercancel", clear);
    canvas.addEventListener("blur", clear);
    canvas.addEventListener("keydown", event => {
      if (event.key === "Escape") { clear(); return; }
      if (!geometry || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const points = geometry.dots;
      const direction = ["ArrowLeft", "End"].includes(event.key) ? -1 : 1;
      const start = event.key === "Home" || event.key === "End" || active === -1
        ? direction > 0 ? 0 : points.length - 1 : active + direction;
      for (let index = start; index >= 0 && index < points.length; index += direction) {
        if (points[index]) { active = index; motion.finish(); break; }
      }
    });
    new ResizeObserver(motion.redraw).observe(container);
    window.addEventListener("research-skin-change", motion.redraw);
    return {
      update(next) {
        data = next; active = -1; geometry = undefined;
        const unavailable = Boolean(data.empty);
        empty.textContent = data.empty || "";
        empty.hidden = !unavailable; canvas.hidden = unavailable; tip.hidden = true;
        if (unavailable) { motion.finish(); return; }
        motion.replay();
      }
    };
  }

  function mount({ strategies: library, paperYear, base }) {
    const strategies = library.filter(strategy => strategy.group === "pool");
    const all = Object.fromEntries(strategies.map(strategy => [strategy.id, strategy]));
    const ids = strategies.map(strategy => strategy.id);
    const period = qs("#corr-period"), method = qs("#corr-method"), windowSelect = qs("#corr-window");
    const aSelect = qs("#corr-a"), bSelect = qs("#corr-b");
    const params = new URLSearchParams(location.search);
    const historical = [...new Set(strategies.flatMap(strategy => (strategy.history?.points ?? []).map(row => row[0].slice(0, 4))))].sort();
    const periods = [["history", historical.length ? `${historical[0]}—${historical.at(-1)} 回测` : "历史回测"],
      ["paper", paperYear + " 模拟盘"], ...historical.map(year => [year, year + " 历史回测"])];
    period.innerHTML = periods.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
    aSelect.innerHTML = bSelect.innerHTML = strategies.map(strategy =>
      `<option value="${strategy.id}">${text(strategy.name)}</option>`).join("");
    const aValue = all[params.get("a")]?.id || ids[0];
    const bValue = all[params.get("b")]?.id;
    aSelect.value = aValue;
    bSelect.value = bValue && bValue !== aValue ? bValue : ids.find(id => id !== aValue) || aValue;
    if (periods.some(([value]) => value === params.get("period"))) period.value = params.get("period");
    if (params.get("method") === "spearman") method.value = "spearman";
    if (["20", "60", "120"].includes(params.get("window"))) windowSelect.value = params.get("window");

    const sources = {};
    const pairs = new Map();
    const summaries = new Map();
    let currentMatrix = [];
    let currentSamples = [];
    let lastA = aSelect.value, lastB = bSelect.value;
    const rolling = createPlot(qs("#corr-rolling"), "滚动相关系数");
    const scatter = createPlot(qs("#corr-scatter"), "策略 A 与策略 B 的日收益率");
    const dataset = () => period.value === "paper" ? "paper" : "history";
    const selectedMethod = () => method.options[method.selectedIndex].textContent.split(" ")[0];

    function samplesFor(idA, idB, selection = period.value) {
      const data = selection === "paper" ? "paper" : "history";
      sources[data] ??= Object.fromEntries(strategies.map(strategy => [strategy.id, returns(strategy[data]?.points)]));
      return align(sources[data][idA], sources[data][idB]).filter(row => selection === data || row.date.startsWith(selection + "-"));
    }

    function summary(idA, idB) {
      const key = [period.value, method.value, ...[idA, idB].sort()].join(":");
      if (!summaries.has(key)) {
        const samples = samplesFor(idA, idB);
        summaries.set(key, { value: correlate(samples, method.value), size: samples.length, start: samples[0]?.date, end: samples.at(-1)?.date });
      }
      return summaries.get(key);
    }

    function pairButton(idA, idB, content, className = "", title = "") {
      return `<button type="button" class="${className}" data-pair-a="${idA}" data-pair-b="${idB}"${title ? ` aria-label="${text(title)}" title="${text(title)}"` : ""}>${content}</button>`;
    }

    function metric(label, value, note) {
      return `<div class="corr-stat"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
    }

    function renderMatrix() {
      const visible = strategies;
      const name = id => text(all[id].name);
      currentMatrix = [];
      const headers = visible.map(s => `<th scope="col" class="corr-column-heading"><span>${name(s.id)}</span></th>`).join("");
      const rows = visible.map((a, row) => `<tr><th scope="row"><a href="${base}strategies/${a.id}/index.html" title="${name(a.id)}">${name(a.id)}</a></th>
        ${visible.map((b, column) => {
          const result = summary(a.id, b.id);
          if (column > row) currentMatrix.push({ a: a.id, b: b.id, ...result });
          const title = `${a.name} × ${b.name}，系数 ${coefficient(result.value)}，${count(result.size)} 个共同日样本`;
          const value = coefficient(result.value);
          return `<td class="corr-cell chart-tile${a.id === b.id ? " corr-diagonal" : ""}" style="${matrixColor(result.value)};--draw-delay:${(row + column) * 16}ms">
            ${a.id === b.id ? `<span aria-label="${text(title)}" title="${text(title)}">${value}</span>` : pairButton(a.id, b.id, value, "", title)}</td>`;
        }).join("")}</tr>`).join("");
      qs("#corr-matrix").innerHTML = `<table class="corr-table" data-chart-motion><caption class="sr-only">单策略 ${selectedMethod()} 相关矩阵</caption><thead><tr><th scope="col">策略</th>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
      window.chartMotion.observeMarks(qs("#corr-matrix"));
      updateSelected();
      const valid = currentMatrix.filter(pair => pair.value != null).sort((a, b) => a.value - b.value);
      const low = valid[0], high = valid.at(-1);
      const extrema = (label, pair) => metric(label,
        pair ? pairButton(pair.a, pair.b, coefficient(pair.value), "corr-stat-button") : "—",
        pair ? `${name(pair.a)} × ${name(pair.b)}` : "没有可计算的策略对");
      qs("#corr-stats").innerHTML = [
        metric("有效策略对", `${count(valid.length)} / ${count(currentMatrix.length)}`, `${visible.length} 个策略 · 仅计不同策略`),
        extrema("最高相关", high), extrema("最低相关", low),
        metric("负相关策略对", count(valid.filter(pair => pair.value < 0).length), `${selectedMethod()} 系数低于 0`)
      ].join("");
    }

    function updateSelected() {
      qs("#corr-matrix").querySelectorAll("[data-pair-a]").forEach(button => {
        const { pairA, pairB } = button.dataset;
        button.setAttribute("aria-pressed", (pairA === aSelect.value && pairB === bSelect.value) || (pairA === bSelect.value && pairB === aSelect.value));
      });
    }

    function renderRolling() {
      const size = Number(windowSelect.value);
      const values = currentSamples.slice(size - 1).map((row, index) => ({
        date: row.date, value: correlate(currentSamples.slice(index, index + size), method.value)
      }));
      const valid = values.filter(row => row.value != null);
      rolling.update(valid.length ? { kind: "rolling", rows: values } : { empty: `区间内没有可计算的 ${size} 日滚动窗口` });
      const bounds = valid.reduce((range, row) => [Math.min(range[0], row.value), Math.max(range[1], row.value)], [1, -1]);
      qs("#corr-roll-note").textContent = valid.length
        ? `${count(valid.length)} 个有效窗口 · 最低 ${coefficient(bounds[0])} · 最高 ${coefficient(bounds[1])} · 最近 ${coefficient(valid.at(-1).value)}（${valid.at(-1).date}）`
        : `当前共有 ${count(currentSamples.length)} 组匹配样本。`;
    }

    function renderSegments(a, b) {
      const paper = dataset() === "paper";
      const segments = paper ? [1, 2, 3, 4].map(q => `${paperYear} Q${q}`) : historical;
      const buckets = new Map(segments.map(label => [label, []]));
      for (const row of samplesFor(a, b, dataset())) {
        const label = paper ? `${row.date.slice(0, 4)} Q${Math.ceil(Number(row.date.slice(5, 7)) / 3)}` : row.date.slice(0, 4);
        buckets.get(label)?.push(row);
      }
      qs("#corr-segments-caption").textContent = paper
        ? `${paperYear} 模拟盘按自然季度比较，各段至少 20 个匹配样本。`
        : `历史回测按年比较，标记表示当前筛选的年份。`;
      const segmentRows = segments.map((label, index) => {
        const rows = buckets.get(label), value = correlate(rows, method.value), active = label === period.value;
        return `<div class="corr-bar-row${active ? " current" : ""}"${active ? ' aria-current="true"' : ""}><span>${label}</span>
          ${barMarkup(value, index)}<strong>${coefficient(value)}</strong><small>${count(rows.length)} 日</small></div>`;
      }).join("");
      qs("#corr-segments").innerHTML = `<div data-chart-motion>${segmentRows}</div>`;
    }

    function renderQuadrants(parts) {
      const labels = ["两者未跌", "A 未跌，B 下跌", "A 下跌，B 未跌", "两者下跌"];
      const total = currentSamples.length;
      qs("#corr-quadrants").innerHTML = total ? `<div class="corr-quadrant-grid" data-chart-motion>${parts.map((size, index) => `<div class="corr-quadrant">
        <div><span>${labels[index]}</span><strong>${percentage(size / total)}</strong></div>
        <span class="corr-share ${index === 3 ? "inverse" : ""}" aria-hidden="true"><i class="chart-grow grow-right" style="--share:${size / total * 100}%;--draw-delay:${index * 40}ms"></i></span>
        <small>${count(size)} 日</small></div>`).join("")}</div>` : '<p class="corr-empty">当前策略对没有匹配收益。</p>';
    }

    function renderPeers(a, b) {
      const peers = strategies.filter(peer => peer.id !== a).map(peer => ({ ...peer, ...summary(a, peer.id) }))
        .sort((first, second) => (second.value ?? -Infinity) - (first.value ?? -Infinity));
      const peerRows = peers.map((peer, index) => pairButton(a, peer.id, `<span>${text(peer.name)}</span>
        ${barMarkup(peer.value, index)}<strong>${coefficient(peer.value)}</strong><small>${count(peer.size)} 日</small>`,
        `corr-bar-row${peer.id === b ? " current" : ""}`, `与 ${peer.name} 比较：${coefficient(peer.value)}，${count(peer.size)} 日`)).join("");
      qs("#corr-peers").innerHTML = `<div data-chart-motion>${peerRows}</div>`;
    }

    function renderPair() {
      const a = aSelect.value, b = bSelect.value;
      const key = [period.value, a, b].join(":");
      if (!pairs.has(key)) pairs.set(key, samplesFor(a, b));
      currentSamples = pairs.get(key);
      const result = summary(a, b);
      const quadrants = [0, 0, 0, 0];
      for (const row of currentSamples) quadrants[2 * Number(row.a < 0) + Number(row.b < 0)]++;
      qs("#corr-pair-links").innerHTML = [a, b].map((id, index) =>
        `<a href="${base}strategies/${id}/index.html" aria-label="查看策略 ${index === 0 ? "A" : "B"} 的详情">${index === 0 ? "A" : "B"} 详情 ↗</a>`).join("");
      const sampleCount = currentSamples.length;
      const pairedPercent = value => sampleCount ? percentage(value / sampleCount) : "—";
      qs("#corr-pair-stats").innerHTML = [
        metric(selectedMethod() + " 系数", coefficient(result.value), result.value == null ? "样本不足或收益恒定" : "选定区间"),
        metric("匹配样本", count(sampleCount), dateRange(currentSamples)),
        metric("同向天数比例", pairedPercent(quadrants[0] + quadrants[3]), `${count(quadrants[0])} 日都未跌 · ${count(quadrants[3])} 日都跌`),
        metric("共同下跌率", pairedPercent(quadrants[3]), `${count(quadrants[3])} 个共同下跌日`)
      ].join("");
      renderRolling();
      scatter.update(currentSamples.length ? { kind: "scatter", rows: currentSamples } : { empty: "当前策略对没有匹配收益" });
      qs("#corr-scatter-note").textContent = `A · ${all[a].name}　 B · ${all[b].name}　 |　 ${count(sampleCount)} 点`;
      renderSegments(a, b);
      renderQuadrants(quadrants);
      renderPeers(a, b);
      window.chartMotion.observeMarks(qs("#pair-analysis"));
      updateSelected();
    }

    function saveSelection() {
      const next = new URL(location.href);
      next.searchParams.delete("scope");
      for (const [name, element] of [["period", period], ["method", method], ["window", windowSelect], ["a", aSelect], ["b", bSelect]]) next.searchParams.set(name, element.value);
      if (next.href !== location.href && location.protocol !== "file:") history.replaceState(null, "", next);
    }

    function choosePair(a, b) {
      aSelect.value = lastA = a;
      bSelect.value = lastB = b;
      renderPair();
      saveSelection();
    }

    for (const input of [period, method]) input.addEventListener("change", () => { renderMatrix(); renderPair(); saveSelection(); });
    windowSelect.addEventListener("change", () => { renderRolling(); saveSelection(); });
    aSelect.addEventListener("change", () => choosePair(aSelect.value, aSelect.value === bSelect.value ? lastA : bSelect.value));
    bSelect.addEventListener("change", () => choosePair(aSelect.value === bSelect.value ? lastB : aSelect.value, bSelect.value));
    qs(".correlation").addEventListener("click", event => {
      const button = event.target.closest("[data-pair-a]");
      if (!button) return;
      choosePair(button.dataset.pairA, button.dataset.pairB);
      if (button.closest(".corr-peer-list")) {
        qs(".corr-peer-list .current")?.focus();
        return;
      }
      const analysis = qs("#pair-analysis");
      analysis.focus({ preventScroll: true });
      analysis.scrollIntoView({ block: "start" });
    });
    qs("#corr-export").addEventListener("click", () => download(`strategy-correlation-${period.value}-${method.value}.csv`, [
      ["策略A", "策略B", "区间", "方法", "相关系数", "匹配样本数", "首个样本日", "末个样本日"],
      ...currentMatrix.map(row => [all[row.a].name, all[row.b].name, period.selectedOptions[0].textContent, selectedMethod(), row.value, row.size, row.start, row.end])
    ]));
    qs("#corr-pair-export").addEventListener("click", () => download(`returns-${aSelect.value}-${bSelect.value}-${period.value}.csv`, [
      ["收益结束日", all[aSelect.value].name + " 日收益率（小数）", all[bSelect.value].name + " 日收益率（小数）"],
      ...currentSamples.map(row => [row.date, row.a, row.b])
    ]));
    renderMatrix();
    renderPair();
  }

  window.strategyCorrelation = { markup, mount };
})();
