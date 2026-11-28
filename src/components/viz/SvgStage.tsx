import type { ReactNode } from 'react';

export interface SvgStageProps {
  viewBox: string;
  ariaLabel: string;
  children: ReactNode;
  className?: string;
  showGrid?: boolean;
}

export function SvgStage({
  viewBox,
  ariaLabel,
  children,
  className = '',
  showGrid = true,
}: SvgStageProps) {
  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={ariaLabel}
      className={`block w-full rounded-lg border select-none ${className}`}
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-canvas)',
      }}
    >
      <defs>
        <pattern id="eng-svg-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--grid-line)" strokeWidth="1" />
        </pattern>

        <marker
          id="arrow-signal"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--phys-signal)" />
        </marker>
        <marker
          id="arrow-shock"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--phys-shock)" />
        </marker>
        <marker
          id="arrow-expansion"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--phys-expansion)" />
        </marker>
        <marker
          id="arrow-critical"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--phys-critical)" />
        </marker>
      </defs>

      {showGrid && <rect width="100%" height="100%" fill="url(#eng-svg-grid)" />}
      {children}
    </svg>
  );
}
