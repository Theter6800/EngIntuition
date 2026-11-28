import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer
      className="border-t py-8 text-sm"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            EngIntuition
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Open-source interactive engineering visualizers — MIT Licensed, zero backend, built for
            physical intuition.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link to="/catalog" className="hover:underline">
            12 Subjects
          </Link>
          <Link to="/validation" className="hover:underline">
            Validation &amp; Standards
          </Link>
          <a
            href="https://github.com/Theter6800/EngIntuition"
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            Contribute on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
