"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabs() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) {
    throw new Error("Tabs components must be used within <Tabs>");
  }
  return ctx;
}

const Tabs = ({
  value,
  onValueChange,
  children
}: {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
}) => {
  return <TabsContext.Provider value={{ value, onValueChange }}>{children}</TabsContext.Provider>;
};

const TabsList = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("inline-flex rounded-md border bg-muted p-1 text-muted-foreground", className)}
    {...props}
  />
);

const TabsTrigger = ({
  value,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) => {
  const { value: activeValue, onValueChange } = useTabs();
  const isActive = activeValue === value;
  return (
    <button
      type="button"
      onClick={() => onValueChange(value)}
      className={cn(
        "rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
        isActive ? "bg-background text-foreground shadow" : "text-muted-foreground",
        className
      )}
      {...props}
    />
  );
};

const TabsContent = ({
  value,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { value: string }) => {
  const { value: activeValue } = useTabs();
  if (activeValue !== value) return null;
  return <div className={cn("mt-4", className)} {...props} />;
};

export { Tabs, TabsList, TabsTrigger, TabsContent };
