import { Wrench } from 'lucide-react';
import type { ApplicationItem } from './types';

export function ApplicationsCard({ items }: { items: readonly ApplicationItem[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.title}
          className="rounded-xl border p-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Wrench className="h-4 w-4 shrink-0" style={{ color: 'var(--phys-expansion)' }} />
              <span>{item.title}</span>
            </span>
            <span
              className="rounded px-2 py-0.5 font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-muted)',
              }}
            >
              {item.domain}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {item.description}
          </p>
        </div>
      ))}
    </div>
  );
}
