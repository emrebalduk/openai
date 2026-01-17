"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { AlertTriangle, TrendingDown, TrendingUp } from "lucide-react";
import { generateDemoDataset } from "@/lib/demoData";
import {
  computeAttribution,
  computeCorrelationMatrix,
  computeDrawdown,
  computeEquityCurve,
  computeExposure,
  computeMarginUtilization,
  computeMonthlyPnL,
  computeOpportunityRadar,
  computeScenarioImpact,
  computeSharpe,
  computeVarProxy,
  computeWinLossStats,
  dailyPnLSeries,
  maxDrawdown
} from "@/lib/metrics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CsvImport } from "@/components/CsvImport";
import { TradeTicketDrawer } from "@/components/TradeTicketDrawer";
import { DemoDataset } from "@/lib/types";

const demo = generateDemoDataset();

export default function HomePage() {
  const [dataset, setDataset] = useState<DemoDataset>(demo);
  const [tab, setTab] = useState("executive");

  const equityCurve = useMemo(
    () => computeEquityCurve(dataset.startEquity, dataset.pnl),
    [dataset]
  );
  const drawdownCurve = useMemo(() => computeDrawdown(equityCurve), [equityCurve]);
  const dailyPnL = useMemo(() => dailyPnLSeries(dataset.pnl), [dataset]);
  const dailyPnLValues = Object.values(dailyPnL);
  const latestEquity = equityCurve.at(-1)?.Equity ?? dataset.startEquity;
  const latestPositions = dataset.positions.filter(
    (pos) => pos.Date === dataset.dimDate.at(-1)?.Date
  );
  const latestVols = dataset.vols.filter((row) => row.Date === dataset.dimDate.at(-1)?.Date);
  const latestWeights = dataset.weights.filter((row) => row.Date === dataset.dimDate.at(-1)?.Date);
  const marginInfo = computeMarginUtilization(latestPositions, latestEquity);
  const exposure = computeExposure(latestPositions);
  const varInfo = computeVarProxy(latestWeights, latestVols, latestEquity);
  const winLoss = computeWinLossStats(dailyPnLValues);
  const sharpe = computeSharpe(dailyPnLValues);
  const attribution = computeAttribution(dataset.pnl);
  const monthlyPnL = computeMonthlyPnL(dataset.pnl);
  const correlations = computeCorrelationMatrix(dataset.returns);
  const riskBudgetRemaining = varInfo.riskBudget - varInfo.varValue;
  const opportunity = computeOpportunityRadar(
    dataset.returns,
    dataset.vols,
    dataset.weights,
    latestEquity,
    riskBudgetRemaining
  );

  const alerts = {
    margin:
      marginInfo.utilization > 0.6
        ? "red"
        : marginInfo.utilization > 0.4
        ? "amber"
        : "green",
    risk: varInfo.utilization > 1 ? "red" : varInfo.utilization > 0.7 ? "amber" : "green",
    concentration: Math.max(...latestPositions.map((pos) => Math.abs(pos.NotionalUSD / latestEquity)))
  };

  const downloadSnapshot = () => {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pm-cockpit-snapshot.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const updateFromCsv = (rows: Record<string, string>[], type: string) => {
    if (type === "prices") {
      setDataset((prev) => ({
        ...prev,
        prices: rows.map((row) => ({
          Date: row.Date,
          Instrument: row.Instrument,
          Close: Number(row.Close)
        }))
      }));
    }
    if (type === "returns") {
      setDataset((prev) => ({
        ...prev,
        returns: rows.map((row) => ({
          Date: row.Date,
          Instrument: row.Instrument,
          Return: Number(row.Return)
        }))
      }));
    }
    if (type === "vols") {
      setDataset((prev) => ({
        ...prev,
        vols: rows.map((row) => ({
          Date: row.Date,
          Instrument: row.Instrument,
          Vol: Number(row.Vol)
        }))
      }));
    }
    if (type === "weights") {
      setDataset((prev) => ({
        ...prev,
        weights: rows.map((row) => ({
          Date: row.Date,
          Instrument: row.Instrument,
          Weight: Number(row.Weight)
        }))
      }));
    }
    if (type === "pnl") {
      setDataset((prev) => ({
        ...prev,
        pnl: rows.map((row) => ({
          Date: row.Date,
          Instrument: row.Instrument,
          DailyPnL: Number(row.DailyPnL)
        }))
      }));
    }
  };

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Hedge Fund PM Cockpit</h1>
            <p className="text-sm text-muted-foreground">
              Decision-support dashboard with deterministic demo data. No execution.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={downloadSnapshot}>
              Export Snapshot JSON
            </Button>
          </div>
        </header>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="executive">Executive Cockpit</TabsTrigger>
            <TabsTrigger value="exposure">Portfolio Exposure</TabsTrigger>
            <TabsTrigger value="performance">Performance & Attribution</TabsTrigger>
            <TabsTrigger value="risk">Risk & Stress</TabsTrigger>
            <TabsTrigger value="opportunity">Opportunity Radar</TabsTrigger>
          </TabsList>

          <TabsContent value="executive">
            <div className="grid gap-4 md:grid-cols-4">
              <KpiCard label="Equity" value={`$${latestEquity.toLocaleString()}`} />
              <KpiCard
                label="Daily P&L"
                value={`$${(dailyPnLValues.at(-1) ?? 0).toFixed(0)}`}
              />
              <KpiCard
                label="MTD P&L"
                value={`$${monthlyPnL.at(-1)?.PnL.toFixed(0) ?? 0}`}
              />
              <KpiCard
                label="Max Drawdown"
                value={`${(maxDrawdown(drawdownCurve) * 100).toFixed(2)}%`}
              />
              <KpiCard
                label="Margin Utilization"
                value={`${(marginInfo.utilization * 100).toFixed(1)}%`}
              />
              <KpiCard
                label="Risk Utilization"
                value={`${(varInfo.utilization * 100).toFixed(1)}%`}
              />
              <KpiCard label="Gross Exposure" value={`$${exposure.gross.toFixed(0)}`} />
              <KpiCard label="Net Exposure" value={`$${exposure.net.toFixed(0)}`} />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <ChartCard title="Equity Curve">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={equityCurve}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Date" hide />
                    <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Line dataKey="Equity" stroke="#0f172a" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Drawdown Curve">
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={drawdownCurve}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Date" hide />
                    <YAxis tickFormatter={(value) => `${(value * 100).toFixed(0)}%`} />
                    <Tooltip formatter={(value: number) => `${(value * 100).toFixed(2)}%`} />
                    <Area dataKey="Drawdown" fill="#fecaca" stroke="#dc2626" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Daily P&L">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={Object.entries(dailyPnL).map(([Date, PnL]) => ({ Date, PnL }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Date" hide />
                    <YAxis tickFormatter={(value) => `$${value}`} />
                    <Tooltip formatter={(value: number) => `$${value.toFixed(0)}`} />
                    <Bar dataKey="PnL" fill="#1e293b" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="P&L Histogram (60d)">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={dailyPnLValues.slice(-60).map((value, idx) => ({
                      bin: idx,
                      value
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="bin" hide />
                    <YAxis tickFormatter={(value) => `$${value}`} />
                    <Tooltip formatter={(value: number) => `$${value.toFixed(0)}`} />
                    <Bar dataKey="value" fill="#64748b" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Alerts</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm md:grid-cols-3">
                <AlertRow
                  label="Margin Utilization"
                  value={`${(marginInfo.utilization * 100).toFixed(1)}%`}
                  status={alerts.margin}
                />
                <AlertRow
                  label="Risk Utilization"
                  value={`${(varInfo.utilization * 100).toFixed(1)}%`}
                  status={alerts.risk}
                />
                <AlertRow
                  label="Max Concentration"
                  value={`${(alerts.concentration * 100).toFixed(1)}%`}
                  status={
                    alerts.concentration > 0.35 ? "red" : alerts.concentration > 0.25 ? "amber" : "green"
                  }
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="exposure">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Net & Gross Exposure</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>Gross: ${exposure.gross.toFixed(0)}</p>
                  <p>Net: ${exposure.net.toFixed(0)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Top VaR Contributors</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Instrument</TableHead>
                        <TableHead>Weight</TableHead>
                        <TableHead>Vol</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {latestWeights
                        .map((row) => ({
                          ...row,
                          Vol: latestVols.find((vol) => vol.Instrument === row.Instrument)?.Vol ?? 0
                        }))
                        .sort((a, b) => Math.abs(b.Weight * b.Vol) - Math.abs(a.Weight * a.Vol))
                        .slice(0, 10)
                        .map((row) => (
                          <TableRow key={row.Instrument}>
                            <TableCell>{row.Instrument}</TableCell>
                            <TableCell>{row.Weight.toFixed(3)}</TableCell>
                            <TableCell>{row.Vol.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            <Card className="mt-4">
              <CardHeader>
                <CardTitle>Correlation Matrix (60d)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Instrument</TableHead>
                      {correlations.instruments.map((inst) => (
                        <TableHead key={inst}>{inst}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {correlations.instruments.map((inst) => (
                      <TableRow key={inst}>
                        <TableCell>{inst}</TableCell>
                        {correlations.instruments.map((col) => (
                          <TableCell key={`${inst}-${col}`}>{correlations.matrix[inst][col]}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="performance">
            <div className="grid gap-4 md:grid-cols-3">
              <KpiCard label="Sharpe Proxy" value={sharpe.toFixed(2)} />
              <KpiCard label="Win Rate" value={`${(winLoss.winRate * 100).toFixed(1)}%`} />
              <KpiCard label="Profit Factor" value={winLoss.profitFactor.toFixed(2)} />
              <KpiCard label="Avg Win" value={`$${winLoss.avgWin.toFixed(0)}`} />
              <KpiCard label="Avg Loss" value={`$${winLoss.avgLoss.toFixed(0)}`} />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <ChartCard title="Monthly P&L">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={monthlyPnL}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Month" />
                    <YAxis tickFormatter={(value) => `$${value}`} />
                    <Tooltip formatter={(value: number) => `$${value.toFixed(0)}`} />
                    <Bar dataKey="PnL" fill="#0f172a" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="PnL by Instrument">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={attribution} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tickFormatter={(value) => `$${value}`} />
                    <YAxis type="category" dataKey="Instrument" width={80} />
                    <Tooltip formatter={(value: number) => `$${value.toFixed(0)}`} />
                    <Bar dataKey="PnL" fill="#64748b" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </TabsContent>

          <TabsContent value="risk">
            <div className="grid gap-4 md:grid-cols-4">
              <StressButton
                label="SPX -2%"
                description="Index shock"
                onClick={() => alertImpact({ assetClass: "Index", shock: -0.02 })}
              />
              <StressButton
                label="SPX -5%"
                description="Index shock"
                onClick={() => alertImpact({ assetClass: "Index", shock: -0.05 })}
              />
              <StressButton
                label="FX +/-1%"
                description="FX shock"
                onClick={() => alertImpact({ assetClass: "FX", shock: 0.01 })}
              />
              <StressButton
                label="Commodities -3%"
                description="Commodity shock"
                onClick={() => alertImpact({ assetClass: "Commodity", shock: -0.03 })}
              />
            </div>
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Scenario Impact Summary</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Use the stress buttons to see estimated portfolio impact and top losers.
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="opportunity">
            <Card>
              <CardHeader>
                <CardTitle>Opportunity Radar</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Instrument</TableHead>
                      <TableHead>Regime</TableHead>
                      <TableHead>Suggested Vehicle</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Notional USD</TableHead>
                      <TableHead>Rationale</TableHead>
                      <TableHead>Risk Flags</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {opportunity.map((row) => (
                      <TableRow key={row.Instrument}>
                        <TableCell className="font-semibold">{row.Instrument}</TableCell>
                        <TableCell>{row.Regime}</TableCell>
                        <TableCell>{row.SuggestedVehicle}</TableCell>
                        <TableCell>{row.Action}</TableCell>
                        <TableCell>${row.NotionalUSD.toLocaleString()}</TableCell>
                        <TableCell>
                          <ul className="list-disc pl-4">
                            {row.Rationale.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </TableCell>
                        <TableCell>
                          {row.RiskFlags.length ? (
                            <ul className="list-disc pl-4">
                              {row.RiskFlags.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            "-"
                          )}
                          <div className="mt-2">
                            <TradeTicketDrawer
                              instrument={row.Instrument}
                              suggestedSize={row.NotionalUSD}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card>
          <CardHeader>
            <CardTitle>CSV Import (Optional)</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <CsvImport
              label="Prices"
              requiredColumns={["Date", "Instrument", "Close"]}
              onData={(rows) => updateFromCsv(rows, "prices")}
            />
            <CsvImport
              label="Returns"
              requiredColumns={["Date", "Instrument", "Return"]}
              onData={(rows) => updateFromCsv(rows, "returns")}
            />
            <CsvImport
              label="Vol"
              requiredColumns={["Date", "Instrument", "Vol"]}
              onData={(rows) => updateFromCsv(rows, "vols")}
            />
            <CsvImport
              label="Weights"
              requiredColumns={["Date", "Instrument", "Weight"]}
              onData={(rows) => updateFromCsv(rows, "weights")}
            />
            <CsvImport
              label="PnL"
              requiredColumns={["Date", "Instrument", "DailyPnL"]}
              onData={(rows) => updateFromCsv(rows, "pnl")}
            />
          </CardContent>
        </Card>
      </div>
    </main>
  );

  function alertImpact(scenario: { assetClass: string; shock: number }) {
    const impact = computeScenarioImpact(latestPositions, scenario);
    const summary = `Impact: $${impact.impact.toFixed(0)}\nTop losers: ${impact.topLosers
      .map((loser) => `${loser.Instrument} (${loser.Impact.toFixed(0)})`)
      .join(", ")}`;
    window.alert(summary);
  }
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="text-xl font-semibold">{value}</CardContent>
    </Card>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function AlertRow({
  label,
  value,
  status
}: {
  label: string;
  value: string;
  status: "green" | "amber" | "red";
}) {
  const badgeVariant = status === "red" ? "danger" : status === "amber" ? "warning" : "success";
  const icon = status === "red" ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />;
  return (
    <div className="flex items-center justify-between rounded-md border p-3">
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-base font-semibold">{value}</p>
      </div>
      <div className="flex items-center gap-2">
        {status === "amber" ? <AlertTriangle className="h-4 w-4 text-amber-500" /> : icon}
        <Badge variant={badgeVariant}>{status.toUpperCase()}</Badge>
      </div>
    </div>
  );
}

function StressButton({
  label,
  description,
  onClick
}: {
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{label}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">{description}</p>
        <Button type="button" size="sm" onClick={onClick}>
          Run stress
        </Button>
      </CardContent>
    </Card>
  );
}
