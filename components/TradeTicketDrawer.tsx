"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TradeTicket } from "@/lib/types";

export function TradeTicketDrawer({
  instrument,
  suggestedSize
}: {
  instrument: string;
  suggestedSize: number;
}) {
  const [open, setOpen] = useState(false);
  const [ticket, setTicket] = useState<TradeTicket>({
    instrument,
    action: "",
    sizeUSD: suggestedSize,
    entryCondition: "",
    stopRule: "",
    takeProfit: "",
    notes: ""
  });

  const downloadTicket = () => {
    const blob = new Blob([JSON.stringify(ticket, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${ticket.instrument}-ticket.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen((prev) => !prev)}>
        Create Trade Ticket
      </Button>
      {open ? (
        <Card className="mt-3">
          <CardHeader>
            <CardTitle className="text-sm">Trade Ticket</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-xs">
            <Input
              value={ticket.instrument}
              onChange={(event) => setTicket((prev) => ({ ...prev, instrument: event.target.value }))}
              placeholder="Instrument"
            />
            <Input
              value={ticket.action}
              onChange={(event) => setTicket((prev) => ({ ...prev, action: event.target.value }))}
              placeholder="Action"
            />
            <Input
              value={ticket.sizeUSD}
              onChange={(event) =>
                setTicket((prev) => ({ ...prev, sizeUSD: Number(event.target.value) }))
              }
              placeholder="Size USD"
              type="number"
            />
            <Input
              value={ticket.entryCondition}
              onChange={(event) =>
                setTicket((prev) => ({ ...prev, entryCondition: event.target.value }))
              }
              placeholder="Entry condition"
            />
            <Input
              value={ticket.stopRule}
              onChange={(event) => setTicket((prev) => ({ ...prev, stopRule: event.target.value }))}
              placeholder="Stop rule"
            />
            <Input
              value={ticket.takeProfit}
              onChange={(event) => setTicket((prev) => ({ ...prev, takeProfit: event.target.value }))}
              placeholder="Take profit"
            />
            <Input
              value={ticket.notes}
              onChange={(event) => setTicket((prev) => ({ ...prev, notes: event.target.value }))}
              placeholder="Notes"
            />
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={downloadTicket}>
                Export Ticket JSON
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
