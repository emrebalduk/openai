import {
  FactPnLDaily,
  FactPositionsEOD,
  FactReturnsDaily,
  FactVolDaily,
  FactWeightsDaily
} from "@/lib/types";

export type EquityPoint = { Date: string; Equity: number };
export type DrawdownPoint = { Date: string; Drawdown: number };

export function computeEquityCurve(startEquity: number, pnl: FactPnLDaily[]): EquityPoint[] {
  const grouped = pnl.reduce<Record<string, number>>((acc, row) => {
    acc[row.Date] = (acc[row.Date] ?? 0) + row.DailyPnL;
    return acc;
  }, {});
  const dates = Object.keys(grouped).sort();
  let equity = startEquity;
  return dates.map((date) => {
    equity += grouped[date];
    return { Date: date, Equity: Number(equity.toFixed(2)) };
  });
}

export function computeDrawdown(equity: EquityPoint[]): DrawdownPoint[] {
  let peak = -Infinity;
  return equity.map((point) => {
    peak = Math.max(peak, point.Equity);
    const dd = peak === 0 ? 0 : (point.Equity - peak) / peak;
    return { Date: point.Date, Drawdown: Number(dd.toFixed(4)) };
  });
}

export function maxDrawdown(drawdown: DrawdownPoint[]): number {
  return drawdown.reduce((min, point) => Math.min(min, point.Drawdown), 0);
}

export function dailyPnLSeries(pnl: FactPnLDaily[]) {
  return pnl.reduce<Record<string, number>>((acc, row) => {
    acc[row.Date] = (acc[row.Date] ?? 0) + row.DailyPnL;
    return acc;
  }, {});
}

export function latestValue<T extends { Date: string }>(items: T[]): T | undefined {
  return items.sort((a, b) => (a.Date > b.Date ? 1 : -1)).at(-1);
}

export function computeMarginUtilization(positions: FactPositionsEOD[], equity: number) {
  const margin = positions.reduce((sum, row) => sum + row.EstMarginUSD, 0);
  return { margin, utilization: equity === 0 ? 0 : margin / equity };
}

export function computeExposure(positions: FactPositionsEOD[]) {
  const gross = positions.reduce((sum, row) => sum + Math.abs(row.NotionalUSD), 0);
  const net = positions.reduce((sum, row) => sum + row.NotionalUSD, 0);
  return { gross, net };
}

export function computeConcentration(positions: FactPositionsEOD[], equity: number) {
  return positions.map((row) => ({
    Instrument: row.Instrument,
    Concentration: equity === 0 ? 0 : Math.abs(row.NotionalUSD) / equity
  }));
}

export function computeVarProxy(
  weights: FactWeightsDaily[],
  vols: FactVolDaily[],
  equity: number
) {
  const volMap = vols.reduce<Record<string, number>>((acc, row) => {
    acc[row.Instrument] = row.Vol;
    return acc;
  }, {});
  const variance = weights.reduce((sum, row) => {
    const vol = volMap[row.Instrument] ?? 0;
    return sum + Math.pow(row.Weight, 2) * Math.pow(vol, 2);
  }, 0);
  const portfolioVol = Math.sqrt(variance);
  const varValue = 1.65 * equity * portfolioVol;
  const riskBudget = 0.02 * equity;
  return {
    portfolioVol,
    varValue,
    riskBudget,
    utilization: riskBudget === 0 ? 0 : varValue / riskBudget
  };
}

export function computeSharpe(dailyPnL: number[]) {
  const mean = dailyPnL.reduce((sum, v) => sum + v, 0) / dailyPnL.length;
  const variance =
    dailyPnL.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / dailyPnL.length;
  const std = Math.sqrt(variance);
  const annualized = std === 0 ? 0 : (mean / std) * Math.sqrt(252);
  return Number(annualized.toFixed(2));
}

export function computeWinLossStats(dailyPnL: number[]) {
  const wins = dailyPnL.filter((v) => v > 0);
  const losses = dailyPnL.filter((v) => v < 0);
  const winRate = dailyPnL.length ? wins.length / dailyPnL.length : 0;
  const avgWin = wins.length ? wins.reduce((sum, v) => sum + v, 0) / wins.length : 0;
  const avgLoss = losses.length ? losses.reduce((sum, v) => sum + v, 0) / losses.length : 0;
  const profitFactor = Math.abs(avgLoss) === 0 ? 0 : Math.abs(avgWin / avgLoss);
  return {
    winRate,
    avgWin,
    avgLoss,
    profitFactor
  };
}

export function computeCorrelationMatrix(returns: FactReturnsDaily[]) {
  const instruments = Array.from(new Set(returns.map((r) => r.Instrument)));
  const byInstrument = instruments.reduce<Record<string, number[]>>((acc, inst) => {
    acc[inst] = returns.filter((r) => r.Instrument === inst).map((r) => r.Return);
    return acc;
  }, {});
  const matrix: Record<string, Record<string, number>> = {};
  instruments.forEach((a) => {
    matrix[a] = {};
    instruments.forEach((b) => {
      const seriesA = byInstrument[a];
      const seriesB = byInstrument[b];
      const length = Math.min(seriesA.length, seriesB.length);
      const meanA = seriesA.slice(0, length).reduce((sum, v) => sum + v, 0) / length;
      const meanB = seriesB.slice(0, length).reduce((sum, v) => sum + v, 0) / length;
      let cov = 0;
      let varA = 0;
      let varB = 0;
      for (let i = 0; i < length; i += 1) {
        const da = seriesA[i] - meanA;
        const db = seriesB[i] - meanB;
        cov += da * db;
        varA += da * da;
        varB += db * db;
      }
      const denom = Math.sqrt(varA * varB) || 1;
      matrix[a][b] = Number((cov / denom).toFixed(2));
    });
  });
  return { instruments, matrix };
}

export function computeScenarioImpact(
  positions: FactPositionsEOD[],
  scenario: { assetClass: string; shock: number }
) {
  const impacted = positions.filter((pos) => pos.AssetClass === scenario.assetClass);
  const impact = impacted.reduce((sum, pos) => sum + pos.NotionalUSD * scenario.shock, 0);
  const topLosers = impacted
    .map((pos) => ({
      Instrument: pos.Instrument,
      Impact: pos.NotionalUSD * scenario.shock
    }))
    .sort((a, b) => a.Impact - b.Impact)
    .slice(0, 3);
  return { impact, topLosers };
}

export function computeAttribution(pnl: FactPnLDaily[]) {
  const byInstrument = pnl.reduce<Record<string, number>>((acc, row) => {
    acc[row.Instrument] = (acc[row.Instrument] ?? 0) + row.DailyPnL;
    return acc;
  }, {});
  return Object.entries(byInstrument)
    .map(([Instrument, PnL]) => ({ Instrument, PnL: Number(PnL.toFixed(2)) }))
    .sort((a, b) => b.PnL - a.PnL);
}

export function computeMonthlyPnL(pnl: FactPnLDaily[]) {
  const monthly: Record<string, number> = {};
  pnl.forEach((row) => {
    const monthKey = row.Date.slice(0, 7);
    monthly[monthKey] = (monthly[monthKey] ?? 0) + row.DailyPnL;
  });
  return Object.entries(monthly).map(([Month, PnL]) => ({ Month, PnL: Number(PnL.toFixed(2)) }));
}

export function computeOpportunityRadar(
  returns: FactReturnsDaily[],
  vols: FactVolDaily[],
  weights: FactWeightsDaily[],
  equity: number,
  riskBudgetRemaining: number
) {
  const instruments = Array.from(new Set(returns.map((r) => r.Instrument)));
  return instruments.map((instrument) => {
    const instReturns = returns.filter((r) => r.Instrument === instrument).slice(-20);
    const instVols = vols.filter((v) => v.Instrument === instrument).slice(-60);
    const last20Return = instReturns.reduce((sum, r) => sum + r.Return, 0);
    const last20Vol = instReturns.reduce((sum, r) => sum + Math.abs(r.Return), 0) / Math.max(instReturns.length, 1);
    const volValues = instVols.map((v) => v.Vol).sort((a, b) => a - b);
    const latestVol = instVols.at(-1)?.Vol ?? 0;
    const percentile =
      volValues.length === 0
        ? 0
        : volValues.findIndex((v) => v >= latestVol) / volValues.length;
    let regime = "Range";
    if (Math.abs(last20Return) > 1.5 * last20Vol) {
      regime = "Trend";
    } else if (percentile > 0.8) {
      regime = "Vol Spike";
    }
    const assetClass = weights.find((w) => w.Instrument === instrument)?.Instrument ?? "";
    const suggestedVehicle =
      regime === "Trend"
        ? "Futures/Spot Proxy Directional"
        : regime === "Range"
        ? "Credit Spread (Proxy)"
        : "Calendar (Proxy)";
    const dte =
      regime === "Range"
        ? instrument === "SPX" || instrument.includes("USD")
          ? "30-45"
          : "60-90"
        : "-";
    const suggestedSize = riskBudgetRemaining > 0 ? riskBudgetRemaining * 0.6 : equity * 0.01;
    const action = regime === "Trend" ? (last20Return >= 0 ? "Buy" : "Sell") : "Neutral";
    return {
      Instrument: instrument,
      Regime: regime,
      SuggestedVehicle: suggestedVehicle,
      Action: action,
      NotionalUSD: Number(suggestedSize.toFixed(0)),
      Rationale: [
        `20d return ${(last20Return * 100).toFixed(2)}%`,
        `Vol percentile ${(percentile * 100).toFixed(0)}%`,
        dte !== "-" ? `Target DTE ${dte}` : "Manage risk exposure"
      ],
      RiskFlags: [
        riskBudgetRemaining < 0 ? "Risk budget breached" : null,
        Math.abs(last20Return) > 0.05 ? "Momentum elevated" : null
      ].filter(Boolean)
    };
  });
}
