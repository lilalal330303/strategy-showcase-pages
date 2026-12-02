"use strict";

(() => {
  const tradingYear = 252;
  const annualScale = Math.sqrt(tradingYear);
  const rollingWindow = 63;
  const average = values => values.reduce((total, value) => total + value, 0) / values.length;
  const dispersion = (values, mean) => values.length < 2 ? 0
    : Math.sqrt(values.reduce((total, value) => total + (value - mean) ** 2, 0) / (values.length - 1));

  function monthlyReturns(points) {
    const monthEnds = new Map();
    for (const [date, nav] of points) {
      if (Number.isFinite(nav) && nav > 0) monthEnds.set(date.slice(0, 7), nav);
    }
    let lastMonth = 1;
    return [...monthEnds].map(([month, nav]) => {
      const value = nav / lastMonth - 1;
      lastMonth = nav;
      return [month, value];
    });
  }

  function historyResearch(data) {
    if (!data?.points?.length) return null;
    const points = data.points;
    const daily = [];
    let previous = 1;
    let high = 1, highIndex = -1, deepest = null;
    for (const [index, [date, nav]] of points.entries()) {
      if (!Number.isFinite(nav) || nav <= 0) { previous = null; continue; }
      if (previous != null) daily.push([date, nav / previous - 1]);
      previous = nav;
      if (nav >= high) { high = nav; highIndex = index; }
      const decline = nav / high - 1;
      if (decline < (deepest?.decline ?? 0)) deepest = { decline, high, peakIndex: highIndex, troughIndex: index };
    }

    const months = monthlyReturns(points);
    const changes = daily.map(row => row[1]);
    const mean = average(changes);
    const vol = dispersion(changes, mean);
    const downside = Math.sqrt(average(changes.map(value => Math.min(value, 0) ** 2)));
    const rolling = daily.flatMap(([date], index) => {
      if (index + 1 < rollingWindow) return [];
      const window = changes.slice(index - rollingWindow + 1, index + 1);
      const windowMean = average(window), windowVol = dispersion(window, windowMean);
      return windowVol ? [[date, windowMean / windowVol * annualScale]] : [];
    });
    let drawdown = null;
    if (deepest) {
      const recovery = points.findIndex(([, nav], index) => index > deepest.troughIndex && nav >= deepest.high);
      drawdown = {
        from: points[deepest.peakIndex]?.[0] ?? "期初资金",
        trough: points[deepest.troughIndex][0],
        recovery: recovery < 0 ? null : points[recovery][0],
        length: (recovery < 0 ? points.length - 1 : recovery) - deepest.peakIndex
      };
    }
    const monthsByReturn = months.slice().sort((a, b) => a[1] - b[1]);
    const yearsByReturn = (data.annual ?? []).slice().sort((a, b) => a[1] - b[1]);
    return {
      vol: changes.length > 1 ? vol * annualScale : null,
      sortino: downside > 0 ? mean / downside * annualScale : null,
      calmar: Number.isFinite(data.cagr) && data.drawdown < 0 ? data.cagr / -data.drawdown : null,
      positiveDay: changes.length ? changes.filter(value => value > 0).length / changes.length : null,
      positiveMonth: months.length ? months.filter(row => row[1] > 0).length / months.length : null,
      months,
      worstMonth: monthsByReturn[0],
      bestMonth: monthsByReturn.at(-1),
      worstYear: yearsByReturn[0],
      bestYear: yearsByReturn.at(-1),
      positiveYears: yearsByReturn.filter(row => row[1] > 0).length,
      rolling,
      drawdown
    };
  }

  window.strategyAnalysis = { historyResearch, monthlyReturns };
})();
