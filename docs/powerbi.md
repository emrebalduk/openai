# Power BI Build Specification — Hedge Fund PM Cockpit

## 1) Dataset schema (star schema)

### Tables
- DimDate
  - Date (date)
  - Year (whole number)
  - Month (whole number)
  - MonthName (text)
  - Week (whole number)
- DimInstrument
  - Instrument (text)
  - AssetClass (text)
  - DisplayName (text)
  - Currency (text)
  - ContractMultiplier (whole number)
  - Sector (text)
- FactPricesDaily
  - Date (date)
  - Instrument (text)
  - Close (decimal)
- FactReturnsDaily
  - Date (date)
  - Instrument (text)
  - Return (decimal)
- FactVolDaily
  - Date (date)
  - Instrument (text)
  - Vol (decimal)
- FactWeightsDaily
  - Date (date)
  - Instrument (text)
  - Weight (decimal)
- FactPnLDaily
  - Date (date)
  - Instrument (text)
  - DailyPnL (decimal)
- FactPositionsEOD
  - Date (date)
  - Instrument (text)
  - AssetClass (text)
  - Direction (text)
  - Weight (decimal)
  - NotionalUSD (decimal)
  - EstMarginUSD (decimal)

### Relationships
- DimDate[Date] 1-* to each Fact[Date]
- DimInstrument[Instrument] 1-* to each Fact[Instrument]

## 2) Power Query (M) steps

Create a parameter:
- StartEquity (decimal, default 1000000)

Example CSV import steps for a fact table (repeat for each CSV source):

```m
let
    Source = Csv.Document(File.Contents("C:\\data\\FactPricesDaily.csv"),[Delimiter=",", Columns=3, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Types = Table.TransformColumnTypes(Headers,{{"Date", type date}, {"Instrument", type text}, {"Close", type number}})
in
    Types
```

DimDate generation (using existing fact dates):

```m
let
    Dates = List.Distinct(FactPricesDaily[Date]),
    DateTable = Table.FromList(Dates, Splitter.SplitByNothing(), {"Date"}),
    AddYear = Table.AddColumn(DateTable, "Year", each Date.Year([Date]), Int64.Type),
    AddMonth = Table.AddColumn(AddYear, "Month", each Date.Month([Date]), Int64.Type),
    AddMonthName = Table.AddColumn(AddMonth, "MonthName", each Date.ToText([Date], "MMM"), type text),
    AddWeek = Table.AddColumn(AddMonthName, "Week", each Date.WeekOfYear([Date]), Int64.Type)
in
    AddWeek
```

DimInstrument mapping table (static):

```m
let
    Source = #table(
        type table [Instrument = text, AssetClass = text, DisplayName = text, Currency = text, ContractMultiplier = number, Sector = text],
        {
            {"SPX", "Index", "S&P 500", "USD", 50, "Equity Index"},
            {"EURUSD", "FX", "EUR/USD", "USD_per_FX", 100000, "G10"},
            {"GBPUSD", "FX", "GBP/USD", "USD_per_FX", 100000, "G10"},
            {"COTTON_NO2", "Commodity", "Cotton No.2", "USD", 50000, "Softs"},
            {"GOLD", "Commodity", "Gold", "USD", 100, "Metals"},
            {"SILVER", "Commodity", "Silver", "USD", 5000, "Metals"},
            {"COPPER", "Commodity", "Copper", "USD", 25000, "Metals"},
            {"NATGAS", "Commodity", "Natural Gas", "USD", 10000, "Energy"},
            {"CASH", "Cash", "USD Cash", "USD", 1, "Cash"},
            {"VIX", "Volatility", "VIX", "USD", 1000, "Volatility"}
        }
    )
in
    Source
```

Optional returns generation if only prices exist:

```m
let
    Sorted = Table.Sort(FactPricesDaily,{{"Instrument", Order.Ascending},{"Date", Order.Ascending}}),
    Grouped = Table.Group(Sorted, {"Instrument"}, {
        {"Data", each Table.AddIndexColumn(_, "Idx", 0, 1, Int64.Type)}
    }),
    Expanded = Table.ExpandTableColumn(Grouped, "Data", {"Date", "Close", "Idx"}, {"Date", "Close", "Idx"}),
    Joined = Table.Join(Expanded, {"Instrument", "Idx"}, Expanded, {"Instrument", "Idx"}, JoinKind.LeftOuter),
    Prev = Table.AddColumn(Joined, "PrevClose", each try Expanded{[Idx]-1}[Close] otherwise null, type number),
    Return = Table.AddColumn(Prev, "Return", each if [PrevClose] = null then 0 else [Close]/[PrevClose] - 1, type number),
    Select = Table.SelectColumns(Return, {"Date", "Instrument", "Return"})
in
    Select
```

Optional rolling vol from returns:

```m
let
    Sorted = Table.Sort(FactReturnsDaily,{{"Instrument", Order.Ascending},{"Date", Order.Ascending}}),
    Grouped = Table.Group(Sorted, {"Instrument"}, {
        {"Data", each Table.AddIndexColumn(_, "Idx", 0, 1, Int64.Type)}
    }),
    Expanded = Table.ExpandTableColumn(Grouped, "Data", {"Date", "Return", "Idx"}, {"Date", "Return", "Idx"}),
    Vol = Table.AddColumn(Expanded, "Vol", each
        let
            rows = Table.SelectRows(Expanded, (r) => r[Instrument] = [Instrument] and r[Idx] >= [Idx]-19 and r[Idx] <= [Idx]),
            mean = List.Average(rows[Return]),
            variance = List.Average(List.Transform(rows[Return], (x) => Number.Power(x - mean, 2))),
            vol = Number.Sqrt(variance) * Number.Sqrt(252)
        in vol, type number
    ),
    Select = Table.SelectColumns(Vol, {"Date", "Instrument", "Vol"})
in
    Select
```

## 3) DAX measures (copy/paste)

```DAX
Equity :=
VAR StartEquity = SELECTEDVALUE(Parameters[StartEquity], 1000000)
VAR CumPnL = CALCULATE(SUM(FactPnLDaily[DailyPnL]), FILTER(ALL(DimDate), DimDate[Date] <= MAX(DimDate[Date])))
RETURN StartEquity + CumPnL

Daily PnL := SUM(FactPnLDaily[DailyPnL])

MTD PnL :=
CALCULATE([Daily PnL], DATESMTD(DimDate[Date]))

YTD PnL :=
CALCULATE([Daily PnL], DATESYTD(DimDate[Date]))

Drawdown :=
VAR EquityNow = [Equity]
VAR Peak = CALCULATE(MAXX(ALL(DimDate), [Equity]))
RETURN DIVIDE(EquityNow - Peak, Peak, 0)

Max Drawdown :=
MINX(ALL(DimDate), [Drawdown])

Gross Exposure USD :=
SUMX(FactPositionsEOD, ABS(FactPositionsEOD[NotionalUSD]))

Net Exposure USD :=
SUM(FactPositionsEOD[NotionalUSD])

Margin Used USD :=
SUM(FactPositionsEOD[EstMarginUSD])

Margin Utilization % :=
DIVIDE([Margin Used USD], [Equity], 0)

Instrument Concentration % :=
DIVIDE(ABS(SUM(FactPositionsEOD[NotionalUSD])), [Equity], 0)

PortfolioVol (60d) :=
VAR Weights = SUMMARIZE(FactWeightsDaily, DimInstrument[Instrument], "W", AVERAGE(FactWeightsDaily[Weight]))
VAR Vols = SUMMARIZE(FactVolDaily, DimInstrument[Instrument], "V", AVERAGE(FactVolDaily[Vol]))
VAR Joined = NATURALLEFTOUTERJOIN(Weights, Vols)
RETURN SQRT(SUMX(Joined, [W] * [W] * [V] * [V]))

VaR 1d 95% :=
1.65 * [Equity] * [PortfolioVol (60d)]

Risk Budget 1d :=
0.02 * [Equity]

Risk Utilization :=
DIVIDE([VaR 1d 95%], [Risk Budget 1d], 0)

PnL by Instrument :=
SUM(FactPnLDaily[DailyPnL])

PnL by Asset Class :=
SUM(FactPnLDaily[DailyPnL])

Profit Factor :=
VAR Wins = CALCULATE(SUM(FactPnLDaily[DailyPnL]), FactPnLDaily[DailyPnL] > 0)
VAR Losses = CALCULATE(ABS(SUM(FactPnLDaily[DailyPnL])), FactPnLDaily[DailyPnL] < 0)
RETURN DIVIDE(Wins, Losses, 0)

Win Rate :=
VAR WinDays = CALCULATE(COUNTROWS(FactPnLDaily), FactPnLDaily[DailyPnL] > 0)
VAR Total = COUNTROWS(FactPnLDaily)
RETURN DIVIDE(WinDays, Total, 0)

Avg Win :=
AVERAGEX(FILTER(FactPnLDaily, FactPnLDaily[DailyPnL] > 0), FactPnLDaily[DailyPnL])

Avg Loss :=
AVERAGEX(FILTER(FactPnLDaily, FactPnLDaily[DailyPnL] < 0), FactPnLDaily[DailyPnL])
```

## 4) Report pages (Power BI layout)

### Executive Cockpit
- Cards: Equity, Daily PnL, MTD PnL, YTD PnL, Max Drawdown, Margin Utilization, Risk Utilization
- Line chart: Equity over Date
- Area chart: Drawdown over Date
- Clustered column: Daily PnL by Date
- Histogram proxy: bin Daily PnL (use a calculated table or Power Query binning)
- Alerts panel: conditional formatting
  - Margin Utilization > 60% red, 40–60% amber
  - Risk Utilization > 1.0 red, 0.7–1.0 amber
  - Instrument Concentration > 25% amber, > 35% red

### Portfolio Exposure
- Cards: Gross Exposure USD, Net Exposure USD
- Bar chart: Net and gross by AssetClass
- Table: Top 10 VaR contributors (Weight * Vol)
- Matrix: Correlation table (use precomputed correlations or a matrix with measures)

### Performance & Attribution
- Cards: Sharpe proxy, Win Rate, Avg Win, Avg Loss, Profit Factor
- Heatmap: Month vs Instrument using conditional formatting with PnL
- Waterfall: PnL by Instrument

### Risk & Stress
- Buttons (bookmarks) for stress scenarios
- Card: Scenario impact
- Table: Top losers for selected scenario

### Opportunity Radar
- Table visual with regime classification, suggested vehicle, suggested size, and risk flags
- Filters: Date range, AssetClass, Instrument

## 5) Opportunity Radar (Power BI)

Create calculated columns/measures:

```DAX
Return 20d :=
CALCULATE(SUM(FactReturnsDaily[Return]), DATESINPERIOD(DimDate[Date], MAX(DimDate[Date]), -20, DAY))

Vol 20d :=
AVERAGEX(DATESINPERIOD(DimDate[Date], MAX(DimDate[Date]), -20, DAY), ABS(FactReturnsDaily[Return]))

Vol Percentile :=
VAR CurrentVol = MAX(FactVolDaily[Vol])
VAR AllVols = CALCULATE(VALUES(FactVolDaily[Vol]), ALL(DimDate))
RETURN DIVIDE(COUNTROWS(FILTER(AllVols, FactVolDaily[Vol] <= CurrentVol)), COUNTROWS(AllVols), 0)

Regime :=
VAR Ret = [Return 20d]
VAR Vol = [Vol 20d]
VAR Pctl = [Vol Percentile]
RETURN
IF(ABS(Ret) > 1.5 * Vol, "Trend", IF(ABS(Ret) < 0.5 * Vol && Pctl < 0.5, "Range", "Vol Spike"))

Suggested Vehicle :=
IF([Regime] = "Trend", "Futures/Spot Proxy Directional", IF([Regime] = "Range", "Credit Spread (Proxy)", "Calendar (Proxy)"))

Suggested DTE :=
IF([Regime] = "Range",
    IF(SELECTEDVALUE(DimInstrument[AssetClass]) IN {"FX", "Index"}, "30-45", "60-90"),
    "-"
)

Suggested Size USD :=
VAR Remaining = [Risk Budget 1d] - [VaR 1d 95%]
RETURN IF(Remaining > 0, Remaining * 0.6, 0.01 * [Equity])
```

## CSV templates

See `data/templates/*.csv` for headers and sample rows.
