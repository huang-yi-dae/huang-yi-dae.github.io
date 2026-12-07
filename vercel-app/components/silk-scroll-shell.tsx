"use client";

import type { ReactNode } from "react";
import FlowingSilk from "@/components/flowing-silk";

type SilkVariant = "halo" | "article" | "index";

export default function SilkScrollShell({
  variant,
  children,
  nav
}: {
  variant: SilkVariant;
  children: ReactNode;
  nav?: ReactNode;
}) {
  return (
    <main className={`silk-realm silk-${variant}`}>
      <div className="void-field" aria-hidden="true">
        <div className="divine-core" />
        <div className="divine-halo-ring" />
        <div className="divine-rays" />
        <div className="void-dust" />
      </div>
      <FlowingSilk variant={variant} nav={nav}>
        {children}
      </FlowingSilk>
      <div className="vessel-ground" aria-hidden="true" />
    </main>
  );
}
