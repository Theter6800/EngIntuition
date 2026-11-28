import { AlertTriangle } from 'lucide-react';
import type { AssumptionItem } from './types';

export function AssumptionsCard({ items }: { items: readonly AssumptionItem[] }) {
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
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--phys-shock)' }} />
            <span>{item.title}</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {item.detail}
          </p>
          {item.breaksWhen && (
            <p
              className="mt-2 rounded-md border px-2.5 py-1.5 text-xs"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-muted)',
              }}
            >
              <strong style={{ color: 'var(--phys-shock)' }}>Breaks when:</strong> {item.breaksWhen}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
