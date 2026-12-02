"use strict";

window.simulationDashboard = (() => {
  const metrics = {
    total: { label: "累计收益", plus: true },
    drawdown: { label: "最大回撤", plus: false },
    exposure: { label: "期末仓位", plus: false }
  };
  const groupLabels = { pool: "全家桶", combo: "组合策略" };

  function markup() {
    return `<main id="main" class="wrap paper-dashboard">
      <section class="paper-masthead" aria-labelledby="paper-title">
        <div><p class="eyebrow intro-label"><span></span>日线估值</p>
          <h1 id="paper-title"><span>${paperYear}</span> 模拟盘</h1>
          <p>按策略查看今年的净值、回撤和期末仓位。</p></div>
        <div class="paper-date"><span>估值截至</span><time id="dashboard-asof">—</time></div>
      </section>
      <div class="paper-toolbar"><div class="paper-groups" role="group" aria-label="策略类别">
        ${Object.entries(groupLabels).map(([key, label]) => `<button type="button" data-dashboard-group="${key}" aria-pressed="false">${label}</button>`).join("")}
      </div><a href="#paper-scoreboard">查看全部模拟结果 ${icon("arrow", 16)}</a></div>
      <section class="paper-kpis" id="dashboard-kpis" aria-label="当前组模拟概况"></section>
      <div class="paper-workspace">
        <section class="panel dash-panel paper-detail" aria-labelledby="paper-workspace-title" data-reveal>
          <header><div><h2 id="paper-workspace-title">模拟净值</h2><p id="dashboard-sample"></p></div>
            <div class="chart-toggle" role="group" aria-label="模拟曲线指标">
              <button type="button" data-paper-mode="nav" aria-pressed="true">净值</button>
              <button type="button" data-paper-mode="dd" aria-pressed="false">回撤</button></div></header>
          <div id="dashboard-tab-host"></div>
          <div id="dashboard-plot-panel" role="tabpanel" tabindex="0">
            <div class="paper-current"><div><h3 id="dashboard-name"></h3><p id="dashboard-signal"></p></div>
              <a id="dashboard-detail">查看策略详情 ${icon("diagonal", 15)}</a></div>
            ${chartMarkup("模拟盘归一净值")}
            <div id="dashboard-metrics" class="paper-selected-kpis"></div>
          </div>
        </section>
        <section class="panel dash-panel paper-ranking" aria-labelledby="paper-ranking-title" data-reveal>
          <header><div><h2 id="paper-ranking-title">策略排行</h2><p>点选策略查看曲线。</p></div>
            <label class="sr-only" for="dashboard-rank-sort">排行排序</label>
            <select id="dashboard-rank-sort">${Object.entries(metrics).map(([key, meta]) =>
              `<option value="${key}">${meta.label}</option>`).join("")}</select></header>
          <div id="dashboard-ranking"></div>
        </section>
      </div>
      <section class="panel dash-panel paper-month-panel" aria-labelledby="paper-month-title" data-reveal>
        <header><div><h2 id="paper-month-title">月度收益</h2><p id="dashboard-month-note"></p></div></header>
        <div id="dashboard-months"></div>
      </section>
      <section class="panel dash-panel paper-score-panel" id="paper-scoreboard" aria-labelledby="paper-score-title" data-reveal>
        <header><div><h2 id="paper-score-title">模拟结果一览</h2><p>每项策略使用各自的模拟账户。</p></div></header>
        <div id="dashboard-score"></div>
      </section>
    </main>`;
  }

  function stat(label, value, note = "", tone = "") {
    return `<div class="dash-stat"><span>${label}</span><strong class="${tone}">${value}</strong>${note ? `<small>${note}</small>` : ""}</div>`;
  }

  function bar(value, maximum, index) {
    const extent = Number.isFinite(value) ? Math.abs(value) / maximum * 50 : 0;
    return `<span class="dash-bar" aria-hidden="true"><i class="chart-grow ${value < 0 ? "grow-left" : "grow-right"}"
      style="--extent:${extent}%;--draw-delay:${Math.min(index, 12) * 26}ms"></i></span>`;
  }

  function mount() {
    const params = new URLSearchParams(location.search);
    const requested = lookup[params.get("strategy")];
    const groups = Object.fromEntries(Object.keys(groupLabels).map(key =>
      [key, strategies.filter(strategy => strategy.group === key && strategy.paper?.points?.length)]));
    let group = requested?.paper ? requested.group : params.get("group") === "combo" ? "combo" : "pool";
    if (!groups[group].length && groups.pool.length + groups.combo.length) group = group === "pool" ? "combo" : "pool";
    const byId = id => document.getElementById(id);
    const groupButtons = [...document.querySelectorAll("[data-dashboard-group]")];
    const modes = [...document.querySelectorAll("[data-paper-mode]")];
    const tabHost = byId("dashboard-tab-host"), panel = byId("dashboard-plot-panel");
    const rankSort = byId("dashboard-rank-sort"), ranking = byId("dashboard-ranking");
    const chart = setupChart(panel.querySelector(".plot"), []);
    let tabs, selected, mode = "nav";
    const selection = {};

    function saveLocation() {
      if (location.protocol === "file:") return;
      const url = new URL(location.href);
      url.searchParams.set("group", group);
      if (selected) url.searchParams.set("strategy", selected.id);
      else url.searchParams.delete("strategy");
      history.replaceState(null, "", url);
    }

    function updateChart() {
      for (const button of modes) button.setAttribute("aria-pressed", button.dataset.paperMode === mode);
      const label = mode === "dd" ? "模拟回撤" : "模拟归一净值";
      panel.querySelector("canvas").setAttribute("aria-label", selected.name + label + "，可用方向键查看交易日");
      chart.change(selected.paper.points, mode);
    }

    function renderMonths() {
      const months = window.strategyAnalysis.monthlyReturns(selected.paper.points);
      const maximum = Math.max(.01, ...months.map(([, value]) => Math.abs(value)));
      byId("dashboard-month-note").textContent = selected.name + " · 以前一月末净值为基准，首月使用期初资金";
      byId("dashboard-months").innerHTML = `<div class="paper-month-grid" data-chart-motion>${months.map(([month, value], index) =>
        `<div class="paper-month-row"><span>${Number(month.slice(5))} 月</span>${bar(value, maximum, index)}<strong class="${signClass(value)}">${pct(value, true)}</strong></div>`).join("")}</div>`;
      window.chartMotion.observeMarks(byId("dashboard-months"));
    }

    function markSelection() {
      for (const button of document.querySelectorAll("[data-select-paper]")) {
        button.setAttribute("aria-pressed", button.dataset.selectPaper === selected.id);
      }
    }

    function renderStrategy(id) {
      selected = lookup[id];
      selection[group] = id;
      const data = selected.paper;
      byId("dashboard-sample").textContent = `${data.start} 至 ${data.asOf} · ${data.days} 个交易日`;
      byId("dashboard-name").textContent = selected.name;
      byId("dashboard-signal").textContent = data.signalMode + " · " + profiles[id].style[0];
      byId("dashboard-detail").href = pathTo(id) + "#simulation";
      byId("dashboard-metrics").innerHTML = [
        stat("累计收益", pct(data.total, true), "", signClass(data.total)),
        stat("最大回撤", pct(data.drawdown), "", signClass(data.drawdown)),
        stat("期末权益", money(data.endValue), "元"),
        stat("期末仓位", pct(data.exposure))
      ].join("");
      markSelection();
      updateChart();
      renderMonths();
    }

    function renderRanking() {
      const key = rankSort.value, meta = metrics[key];
      const value = strategy => strategy.paper[key];
      const rows = groups[group].slice().sort((a, b) => (value(b) ?? -Infinity) - (value(a) ?? -Infinity));
      const maximum = Math.max(.01, ...rows.map(row => Math.abs(value(row) ?? 0)));
      ranking.innerHTML = rows.length ? `<div class="paper-rank-scroll" data-chart-motion>${rows.map((strategy, i) =>
        `<button type="button" class="paper-rank-row" data-select-paper="${strategy.id}" aria-pressed="${strategy === selected}">
          <span class="paper-rank-number">${i + 1}</span><span class="paper-rank-name">${escapeHTML(strategy.name)}</span>
          <strong class="${key === "exposure" ? "" : signClass(value(strategy))}">${pct(value(strategy), meta.plus)}</strong>
          ${bar(value(strategy), maximum, i)}</button>`).join("")}</div>` : '<p class="empty-search">此类别暂无模拟结果。</p>';
      window.chartMotion.observeMarks(ranking);
    }

    function renderGroup(preferred) {
      const entries = groups[group];
      for (const button of groupButtons) button.setAttribute("aria-pressed", button.dataset.dashboardGroup === group);
      const latest = entries.map(s => s.paper.asOf).sort().at(-1);
      const date = byId("dashboard-asof");
      date.textContent = latest || "—";
      date.dateTime = latest || "";
      const outcomes = entries.map(s => s.paper.total).filter(Number.isFinite).sort((a, b) => a - b);
      const mid = Math.floor(outcomes.length / 2);
      const median = !outcomes.length ? null : outcomes.length % 2 ? outcomes[mid] : (outcomes[mid - 1] + outcomes[mid]) / 2;
      const positive = outcomes.filter(value => value > 0).length;
      byId("dashboard-kpis").innerHTML = [
        stat("在册模拟", entries.length, groupLabels[group] + " · 策略数"),
        stat("取得正收益", `${positive} / ${outcomes.length}`, "累计收益大于零"),
        stat("收益中位数", pct(median, true), "各策略累计收益", signClass(median))
      ].join("");
      byId("dashboard-score").innerHTML = `<div class="table-scroll" tabindex="0" aria-label="策略模拟结果，可横向滚动">
        <table class="annual paper-score"><thead><tr><th scope="col">策略</th><th scope="col">累计收益</th>
          <th scope="col">最大回撤</th><th scope="col">期末权益（元）</th><th scope="col">期末仓位</th><th scope="col">信号</th><th scope="col">估值日</th></tr></thead>
        <tbody>${entries.map(s => `<tr><th scope="row"><a href="${pathTo(s.id)}#simulation">${escapeHTML(s.name)}</a></th>
          <td class="${signClass(s.paper.total)}">${pct(s.paper.total, true)}</td><td>${pct(s.paper.drawdown)}</td>
          <td>${money(s.paper.endValue)}</td><td>${pct(s.paper.exposure)}</td><td>${escapeHTML(s.paper.signalMode)}</td><td>${s.paper.asOf}</td></tr>`).join("")}</tbody></table></div>`;
      tabs?.disconnect();
      selected = entries.find(s => s.id === preferred) ?? entries[0];
      panel.hidden = !selected;
      for (const button of modes) button.disabled = !selected;
      if (selected) {
        tabHost.innerHTML = strategyTabs(entries, selected, "dashboard-tabs", "模拟盘策略", "dashboard-plot-panel");
        tabs = bindStrategyTabs(tabHost, id => { renderStrategy(id); saveLocation(); });
        tabs.select(selected.id);
        renderStrategy(selected.id);
      } else {
        tabHost.innerHTML = '<p class="empty-search">此类别暂无模拟结果。</p>';
        byId("dashboard-sample").textContent = "";
        byId("dashboard-month-note").textContent = "";
        byId("dashboard-months").textContent = "";
      }
      renderRanking();
    }

    for (const button of groupButtons) button.addEventListener("click", () => {
      if (group === button.dataset.dashboardGroup) return;
      group = button.dataset.dashboardGroup;
      renderGroup(selection[group]);
      saveLocation();
    });
    for (const button of modes) button.addEventListener("click", () => {
      if (mode === button.dataset.paperMode || !selected) return;
      mode = button.dataset.paperMode;
      updateChart();
    });
    rankSort.addEventListener("change", renderRanking);
    ranking.addEventListener("click", event => {
      const choice = event.target.closest("[data-select-paper]");
      if (choice) {
        tabs.select(choice.dataset.selectPaper);
        if (window.innerWidth < 820) byId("paper-workspace-title").scrollIntoView({ block: "start" });
      }
    });
    renderGroup(requested?.id);
  }

  return { markup, mount };
})();
