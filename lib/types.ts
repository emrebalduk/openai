export type AssetClass = "Index" | "FX" | "Commodity" | "Volatility" | "Cash";
export type CurrencyType = "USD" | "USD_per_FX" | "FX_per_USD";

export type DimDate = {
  Date: string;
  Year: number;
  Month: number;
  MonthName: string;
  Week: number;
};

export type DimInstrument = {
  Instrument: string;
  AssetClass: AssetClass;
  DisplayName: string;
  Currency: CurrencyType;
  ContractMultiplier: number;
  Sector: string;
};

export type FactPricesDaily = {
  Date: string;
  Instrument: string;
  Close: number;
};

export type FactReturnsDaily = {
  Date: string;
  Instrument: string;
  Return: number;
};

export type FactVolDaily = {
  Date: string;
  Instrument: string;
  Vol: number;
};

export type FactWeightsDaily = {
  Date: string;
  Instrument: string;
  Weight: number;
};

export type FactPnLDaily = {
  Date: string;
  Instrument: string;
  DailyPnL: number;
};

export type FactPositionsEOD = {
  Date: string;
  Instrument: string;
  AssetClass: AssetClass;
  Direction: "Long" | "Short";
  Weight: number;
  NotionalUSD: number;
  EstMarginUSD: number;
};

export type DemoDataset = {
  dimDate: DimDate[];
  dimInstrument: DimInstrument[];
  prices: FactPricesDaily[];
  returns: FactReturnsDaily[];
  vols: FactVolDaily[];
  weights: FactWeightsDaily[];
  pnl: FactPnLDaily[];
  positions: FactPositionsEOD[];
  startEquity: number;
};

export type TradeTicket = {
  instrument: string;
  action: string;
  sizeUSD: number;
  entryCondition: string;
  stopRule: string;
  takeProfit: string;
  notes: string;
};
