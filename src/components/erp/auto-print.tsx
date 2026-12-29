"use client";

import { useEffect } from "react";

/** Opens the print window once, when a "Print Bill" button brought you here. */
export function AutoPrint() {
  useEffect(() => {
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
