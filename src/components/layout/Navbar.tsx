import { Compass, Github, Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTheme } from '@/app/store/useTheme';
import { EXPLAINERS } from '@/explainers/registry';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/catalog', label: 'Subjects & Visualizers' },
  { to: '/quiz', label: 'GATE Quiz' },
  { to: '/validation', label: 'Math & Validation' },
];

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const liveCount = EXPLAINERS.filter((e) => e.status === 'live').length;

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg border transition-transform group-hover:scale-105"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <Compass className="h-5 w-5" style={{ color: 'var(--phys-signal)' }} />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight">EngIntuition</span>
            <span
              className="hidden text-[11px] font-mono uppercase tracking-wider sm:block"
              style={{ color: 'var(--text-muted)' }}
            >
              Interactive Engineering Lab
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                    : 'hover:bg-slate-500/10'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/validation"
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-mono sm:inline-flex"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--phys-expansion)',
              backgroundColor: 'var(--bg-elevated)',
            }}
            title="Verified against NACA 1135, Anderson, Ogata & Sutton"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {liveCount} / {EXPLAINERS.length} Live
            </span>
          </Link>

          <a
            href="https://github.com/Theter6800/EngIntuition"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:bg-slate-500/10"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            aria-label="GitHub repository"
            title="View on GitHub"
          >
            <Github className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:bg-slate-500/10 cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border md:hidden cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className="border-t px-4 py-3 md:hidden"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : ''
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
