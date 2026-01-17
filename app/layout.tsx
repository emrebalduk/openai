import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hedge Fund PM Cockpit",
  description: "Decision-support cockpit demo for portfolio managers."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
