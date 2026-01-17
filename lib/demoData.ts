import {
  DemoDataset,
  DimDate,
  DimInstrument,
  FactPnLDaily,
  FactPositionsEOD,
  FactPricesDaily,
  FactReturnsDaily,
  FactVolDaily,
  FactWeightsDaily
} from "@/lib/types";

const INSTRUMENTS: DimInstrument[] = [
  {
    Instrument: "SPX",
    AssetClass: "Index",
    DisplayName: "S&P 500",
    Currency: "USD",
    ContractMultiplier: 50,
    Sector: "Equity Index"
  },
  {
    Instrument: "EURUSD",
    AssetClass: "FX",
    DisplayName: "EUR/USD",
    Currency: "USD_per_FX",
    ContractMultiplier: 100000,
    Sector: "G10"
  },
  {
    Instrument: "GBPUSD",
    AssetClass: "FX",
    DisplayName: "GBP/USD",
    Currency: "USD_per_FX",
    ContractMultiplier: 100000,
    Sector: "G10"
  },
  {
    Instrument: "COTTON_NO2",
    AssetClass: "Commodity",
    DisplayName: "Cotton No.2",
    Currency: "USD",
    ContractMultiplier: 50000,
    Sector: "Softs"
  },
  {
    Instrument: "GOLD",
    AssetClass: "Commodity",
    DisplayName: "Gold",
    Currency: "USD",
    ContractMultiplier: 100,
    Sector: "Metals"
  },
  {
    Instrument: "SILVER",
    AssetClass: "Commodity",
    DisplayName: "Silver",
    Currency: "USD",
    ContractMultiplier: 5000,
    Sector: "Metals"
  },
  {
    Instrument: "COPPER",
    AssetClass: "Commodity",
    DisplayName: "Copper",
    Currency: "USD",
    ContractMultiplier: 25000,
    Sector: "Metals"
  },
  {
    Instrument: "NATGAS",
    AssetClass: "Commodity",
    DisplayName: "Natural Gas",
    Currency: "USD",
    ContractMultiplier: 10000,
    Sector: "Energy"
  },
  {
    Instrument: "CASH",
    AssetClass: "Cash",
    DisplayName: "USD Cash",
    Currency: "USD",
    ContractMultiplier: 1,
    Sector: "Cash"
  },
  {
    Instrument: "VIX",
    AssetClass: "Volatility",
    DisplayName: "VIX",
    Currency: "USD",
    ContractMultiplier: 1000,
    Sector: "Volatility"
  }
];

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateDates(start: string, days: number): DimDate[] {
  const result: DimDate[] = [];
  const startDate = new Date(start + "T00:00:00Z");
  let current = new Date(startDate);
  while (result.length < days) {
    const day = current.getUTCDay();
    if (day !== 0 && day !== 6) {
      const year = current.getUTCFullYear();
      const month = current.getUTCMonth();
      const date = current.toISOString().slice(0, 10);
      const week = Math.ceil(((current.getTime() - startDate.getTime()) / 86400000 + 1) / 7);
      result.push({
        Date: date,
        Year: year,
        Month: month + 1,
        MonthName: monthNames[month],
        Week: week
      });
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return result;
}

function buildSeries(
  dates: DimDate[],
  base: number,
  drift: number,
  vol: number,
  seed: number,
  meanRevert = 0,
  seasonality = 0,
  spikes = 0
): number[] {
  const random = mulberry32(seed);
  const values: number[] = [];
  let level = base;
  for (let i = 0; i < dates.length; i += 1) {
    const shock = (random() - 0.5) * 2;
    const revert = meanRevert * (base - level);
    const seasonal = seasonality * Math.sin((2 * Math.PI * i) / 60);
    const spike = spikes > 0 && random() < 0.05 ? shock * spikes : 0;
    const dailyMove = drift + vol * shock + revert + seasonal + spike;
    level = Math.max(0.1, level * (1 + dailyMove));
    values.push(Number(level.toFixed(4)));
  }
  return values;
}

function toReturns(prices: number[]): number[] {
  const returns = [0];
  for (let i = 1; i < prices.length; i += 1) {
    returns.push(prices[i] / prices[i - 1] - 1);
  }
  return returns;
}

function rollingVol(returns: number[], window = 20): number[] {
  const vols: number[] = [];
  for (let i = 0; i < returns.length; i += 1) {
    const start = Math.max(0, i - window + 1);
    const slice = returns.slice(start, i + 1);
    const mean = slice.reduce((sum, r) => sum + r, 0) / slice.length;
    const variance = slice.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / slice.length;
    const vol = Math.sqrt(variance) * Math.sqrt(252);
    vols.push(vol);
  }
  return vols;
}

function generateWeights(dates: DimDate[], seed = 11): FactWeightsDaily[] {
  const random = mulberry32(seed);
  const instruments = INSTRUMENTS.filter((item) => item.Instrument !== "CASH");
  return dates.flatMap((date, idx) => {
    const baseWeights = instruments.map((instrument, index) => {
      const cycle = Math.sin((idx + index * 5) / 12);
      const jitter = (random() - 0.5) * 0.04;
      const raw = 0.05 * cycle + jitter;
      return { instrument: instrument.Instrument, weight: raw };
    });
    const gross = baseWeights.reduce((sum, item) => sum + Math.abs(item.weight), 0) || 1;
    return baseWeights.map((item) => ({
      Date: date.Date,
      Instrument: item.instrument,
      Weight: Number((item.weight / gross).toFixed(4))
    }));
  });
}

export function generateDemoDataset(): DemoDataset {
  const dimDate = generateDates("2023-01-02", 260);
  const prices: FactPricesDaily[] = [];
  const returns: FactReturnsDaily[] = [];
  const vols: FactVolDaily[] = [];

  const seriesMap: Record<string, number[]> = {
    SPX: buildSeries(dimDate, 4100, 0.0003, 0.01, 1),
    EURUSD: buildSeries(dimDate, 1.08, 0, 0.003, 2, 0.02),
    GBPUSD: buildSeries(dimDate, 1.23, 0, 0.0035, 3, 0.025),
    GOLD: buildSeries(dimDate, 1900, 0.0002, 0.012, 4, 0.01, 0, 0.02),
    SILVER: buildSeries(dimDate, 24, 0.0001, 0.02, 5, 0.01, 0, 0.04),
    COPPER: buildSeries(dimDate, 3.8, 0.0001, 0.018, 6, 0.015, 0.01),
    NATGAS: buildSeries(dimDate, 2.6, 0.00005, 0.05, 7, 0.02, 0, 0.08),
    COTTON_NO2: buildSeries(dimDate, 0.85, 0.0001, 0.025, 8, 0.01, 0.02, 0.03),
    CASH: Array(dimDate.length).fill(1),
    VIX: buildSeries(dimDate, 18, 0, 0.03, 9, 0.05, 0, 0.15)
  };

  Object.entries(seriesMap).forEach(([instrument, series]) => {
    const retSeries = toReturns(series);
    const volSeries = rollingVol(retSeries, 20);
    series.forEach((price, index) => {
      const date = dimDate[index].Date;
      prices.push({ Date: date, Instrument: instrument, Close: Number(price.toFixed(4)) });
      returns.push({ Date: date, Instrument: instrument, Return: Number(retSeries[index].toFixed(6)) });
      vols.push({ Date: date, Instrument: instrument, Vol: Number(volSeries[index].toFixed(6)) });
    });
  });

  const weights = generateWeights(dimDate);
  const pnl: FactPnLDaily[] = [];
  const positions: FactPositionsEOD[] = [];
  let equity = 1_000_000;
  const startEquity = equity;

  dimDate.forEach((date) => {
    const dateReturns = returns.filter((item) => item.Date === date.Date);
    const dateWeights = weights.filter((item) => item.Date === date.Date);
    let dailyPnLTotal = 0;
    dateWeights.forEach((weightRow) => {
      const ret = dateReturns.find((item) => item.Instrument === weightRow.Instrument)?.Return ?? 0;
      const dailyPnL = weightRow.Weight * equity * ret;
      dailyPnLTotal += dailyPnL;
      pnl.push({ Date: date.Date, Instrument: weightRow.Instrument, DailyPnL: Number(dailyPnL.toFixed(2)) });
      const instrumentMeta = INSTRUMENTS.find((item) => item.Instrument === weightRow.Instrument);
      if (!instrumentMeta) return;
      const notional = weightRow.Weight * equity;
      const marginRate =
        instrumentMeta.AssetClass === "FX"
          ? 0.05
          : instrumentMeta.AssetClass === "Index"
          ? 0.1
          : instrumentMeta.AssetClass === "Commodity"
          ? 0.12
          : 0;
      positions.push({
        Date: date.Date,
        Instrument: weightRow.Instrument,
        AssetClass: instrumentMeta.AssetClass,
        Direction: notional >= 0 ? "Long" : "Short",
        Weight: weightRow.Weight,
        NotionalUSD: Number(notional.toFixed(2)),
        EstMarginUSD: Number(Math.abs(notional) * marginRate)
      });
    });
    equity += dailyPnLTotal;
  });

  return {
    dimDate,
    dimInstrument: INSTRUMENTS,
    prices,
    returns,
    vols,
    weights,
    pnl,
    positions,
    startEquity
  };
}
