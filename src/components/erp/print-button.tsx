"use client";

import { Printer } from "lucide-react";

export const PrintButton = ({ children, className = "b-ghost" }: { children: React.ReactNode; className?: string }) => (
  <button type="button" onClick={() => window.print()} className={`${className} print:hidden`}><Printer size={14} /> {children}</button>
);
