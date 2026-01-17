"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type CsvImportConfig = {
  label: string;
  requiredColumns: string[];
  onData: (rows: Record<string, string>[]) => void;
};

function parseCsv(text: string) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0]?.split(",").map((h) => h.trim()) ?? [];
  const rows = lines.slice(1).map((line) => {
    const values = line.split(",");
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx]?.trim() ?? "";
    });
    return row;
  });
  return { headers, rows };
}

export function CsvImport({ label, requiredColumns, onData }: CsvImportConfig) {
  const [status, setStatus] = useState<string>("");

  const handleFile = async (file: File) => {
    const text = await file.text();
    const { headers, rows } = parseCsv(text);
    const missing = requiredColumns.filter((col) => !headers.includes(col));
    if (missing.length) {
      setStatus(`Missing columns: ${missing.join(", ")}`);
      return;
    }
    onData(rows);
    setStatus(`${rows.length} rows imported`);
  };

  return (
    <div className="flex items-center gap-2">
      <Input
        type="file"
        accept=".csv"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            handleFile(file);
          }
        }}
      />
      <Button type="button" variant="outline">
        {label}
      </Button>
      {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
    </div>
  );
}
