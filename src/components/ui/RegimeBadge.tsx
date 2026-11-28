export type PhysicsTone = 'signal' | 'shock' | 'critical' | 'expansion' | 'theory' | 'neutral';

const TONE_MAP: Record<PhysicsTone, string> = {
  signal: 'var(--phys-signal)',
  shock: 'var(--phys-shock)',
  critical: 'var(--phys-critical)',
  expansion: 'var(--phys-expansion)',
  theory: 'var(--phys-theory)',
  neutral: 'var(--text-muted)',
};

export interface RegimeBadgeProps {
  label: string;
  tone?: PhysicsTone;
  pulse?: boolean;
}

export function RegimeBadge({ label, tone = 'signal', pulse = false }: RegimeBadgeProps) {
  const color = TONE_MAP[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold"
      style={{
        borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
        color,
      }}
    >
      <span className={`h-2 w-2 rounded-full bg-current ${pulse ? 'animate-pulse' : ''}`} />
      <span>{label}</span>
    </span>
  );
}
