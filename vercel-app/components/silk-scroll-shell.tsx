import type { ReactNode } from "react";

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
      <div className="silk-vessel">
        <div className="silk-aura" aria-hidden="true" />
        <div className="vessel-rod vessel-rod-top" aria-hidden="true">
          <span className="vessel-knob" />
          <span className="vessel-shaft">
            <span className="vessel-glint" />
          </span>
          <span className="vessel-knob" />
        </div>
        <div className="silk-face">
          <div className="silk-weave" aria-hidden="true" />
          <div className="silk-weave silk-weave-cross" aria-hidden="true" />
          <div className="silk-noise" aria-hidden="true" />
          <div className="silk-folds" aria-hidden="true" />
          <div className="silk-curve" aria-hidden="true" />
          <div className="silk-bloom" aria-hidden="true" />
          <div className="silk-rim silk-rim-left" aria-hidden="true" />
          <div className="silk-rim silk-rim-right" aria-hidden="true" />
          <div className="silk-flow" aria-hidden="true" />
          <div className="silk-motes" aria-hidden="true" />
          {nav ? <div className="silk-nav">{nav}</div> : null}
          <div className="silk-content">{children}</div>
        </div>
        <div className="vessel-rod vessel-rod-bottom" aria-hidden="true">
          <span className="vessel-knob" />
          <span className="vessel-shaft">
            <span className="vessel-glint vessel-glint-late" />
          </span>
          <span className="vessel-knob" />
        </div>
      </div>
      <div className="vessel-ground" aria-hidden="true" />
    </main>
  );
}
