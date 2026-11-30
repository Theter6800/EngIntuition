import { ArrowRight, BookOpen, Compass, Cpu, Layers, Rocket, Sliders, Wind } from 'lucide-react';
import { Link } from 'react-router-dom';
import { KaTeXInline } from '@/components/ui/KaTeXInline';
import {
  EXPLAINERS,
  SUBJECTS,
  getExplainersBySubject,
  getSubjectById,
} from '@/explainers/registry';

const DIFFERENTIATORS = [
  {
    icon: Sliders,
    title: 'Coupled Equation & Geometry Sync',
    description:
      'Every slider simultaneously moves the SVG/Canvas geometry, updates live telemetry, substitutes into governing LaTeX equations, and shifts the operating point on the curve.',
  },
  {
    icon: Cpu,
    title: 'Break-the-Assumption Toggles',
    description:
      'Compare textbook idealizations directly against physical reality—incompressible vs. compressible Pitot pressure, ideal PID vs. actuator saturation windup, or isentropic vs. shock losses.',
  },
  {
    icon: BookOpen,
    title: 'Verified Against Canon',
    description:
      'Pure TypeScript physics kernels isolated from the UI and unit-tested against NACA Report 1135, Anderson, Ogata, Sutton & Biblarz, and Bate–Mueller–White.',
  },
];

const LEARNING_TRACKS = [
  {
    title: 'Aerospace Compressible Flow Track',
    icon: Wind,
    accent: 'var(--phys-shock)',
    description:
      'From acoustic Mach cones and stagnation Pitot error through normal/oblique shocks, Prandtl–Meyer fans, choking, and all 6 CD nozzle regimes.',
    slugs: [
      'mach-number-flow-regimes',
      'normal-shock-wave',
      'oblique-shock-visualization',
      'convergent-divergent-nozzle',
    ],
  },
  {
    title: 'Control Systems Intuition Track',
    icon: Sliders,
    accent: 'var(--phys-signal)',
    description:
      'Drag s-plane poles live, trigger PID actuator saturation windup, inspect Bode margins under pure time delay, and verify Nyquist Z = N + P.',
    slugs: [
      'second-order-system-response',
      'pid-controller-behavior',
      'bode-plots-stability-margins',
      'nyquist-stability-criterion',
    ],
  },
  {
    title: 'Rocket Propulsion & Orbital Track',
    icon: Rocket,
    accent: 'var(--phys-expansion)',
    description:
      'Decompose sea-level vs. vacuum thrust and Isp, then fire tangential Δv burns to reshape Keplerian conics in 2D and lazy-loaded 3D WebGL.',
    slugs: ['rocket-thrust-specific-impulse', 'orbital-mechanics-visualization'],
  },
];

export function HomePage() {
  const liveCount = EXPLAINERS.filter((e) => e.status === 'live').length;
  const featuredExplainers = [
    EXPLAINERS[0],
    EXPLAINERS[4],
    EXPLAINERS[8],
    EXPLAINERS[9],
    EXPLAINERS[10],
    EXPLAINERS[14],
  ].filter(Boolean);

  return (
    <div className="eng-grid-bg">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div
              className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-mono"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--phys-signal)',
              }}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              <span>
                Open-Source Engineering Lab • {liveCount} Live Visualizers • 12 Disciplines
              </span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              See the equations move.{' '}
              <span style={{ color: 'var(--phys-signal)' }}>Build engineering intuition.</span>
            </h1>

            <p
              className="mt-4 max-w-2xl text-base leading-relaxed sm:text-lg"
              style={{ color: 'var(--text-secondary)' }}
            >
              EngIntuition transforms aerospace, controls, propulsion, and mechanics equations into
              real-time interactive visualizers—combining rigorous LaTeX derivations, adjustable
              physical parameters, and conceptual exam checks in your browser.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/catalog"
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--phys-signal)' }}
              >
                <span>Launch All {liveCount} Interactive Labs</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/quiz"
                className="inline-flex items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-slate-500/10"
                style={{
                  borderColor: 'var(--phys-signal)',
                  backgroundColor: 'color-mix(in srgb, var(--phys-signal) 10%, transparent)',
                  color: 'var(--phys-signal)',
                }}
              >
                <span>GATE ME Quiz Hub</span>
              </Link>
              <Link
                to="/validation"
                className="inline-flex items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-slate-500/10"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span>Validation Matrix</span>
              </Link>
            </div>
          </div>

          {/* Precision instrument hero preview card */}
          <div className="lg:col-span-5">
            <Link
              to="/explainer/oblique-shock-visualization"
              className="block rounded-2xl border p-5 shadow-sm transition-colors hover:border-sky-500/60"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="mb-3 flex items-center justify-between text-xs font-mono">
                <span style={{ color: 'var(--text-muted)' }}>LIVE LAB // SUPERSONIC WEDGE</span>
                <span
                  className="rounded px-2 py-0.5 font-semibold"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--phys-shock) 14%, transparent)',
                    color: 'var(--phys-shock)',
                  }}
                >
                  M₁ = 2.40
                </span>
              </div>

              <svg
                viewBox="0 0 360 190"
                className="w-full rounded-lg border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
                role="img"
                aria-label="Illustrative oblique shock wave schematic"
              >
                <defs>
                  <marker
                    id="hero-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--phys-signal)" />
                  </marker>
                </defs>
                <line
                  x1="20"
                  y1="70"
                  x2="135"
                  y2="70"
                  stroke="var(--phys-signal)"
                  strokeWidth="2"
                  markerEnd="url(#hero-arrow)"
                />
                <line
                  x1="20"
                  y1="108"
                  x2="112"
                  y2="108"
                  stroke="var(--phys-signal)"
                  strokeWidth="2"
                  markerEnd="url(#hero-arrow)"
                />
                <polygon
                  points="95,145 330,145 330,86"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                />
                <line
                  x1="95"
                  y1="145"
                  x2="265"
                  y2="25"
                  stroke="var(--phys-shock)"
                  strokeWidth="3"
                />
                <line
                  x1="168"
                  y1="93"
                  x2="310"
                  y2="56"
                  stroke="var(--phys-expansion)"
                  strokeWidth="2"
                />
                <text
                  x="24"
                  y="56"
                  fontSize="11"
                  fill="var(--text-secondary)"
                  fontFamily="monospace"
                >
                  Upstream M₁ &gt; 1
                </text>
                <text x="205" y="42" fontSize="11" fill="var(--phys-shock)" fontFamily="monospace">
                  Shock β
                </text>
                <text
                  x="255"
                  y="135"
                  fontSize="11"
                  fill="var(--text-secondary)"
                  fontFamily="monospace"
                >
                  θ = 14°
                </text>
              </svg>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <KaTeXInline math="\tan\theta = 2\cot\beta\frac{M_1^2\sin^2\beta - 1}{M_1^2(\gamma + \cos 2\beta)+2}" />
                <span className="font-mono font-medium" style={{ color: 'var(--phys-signal)' }}>
                  Open Lab →
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Differentiators */}
      <section
        className="border-y py-12"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          {DIFFERENTIATORS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border p-5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              <item.icon className="mb-3 h-5 w-5" style={{ color: 'var(--phys-signal)' }} />
              <h2 className="text-base font-semibold">{item.title}</h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Curated MVP Learning Tracks */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight">Guided MVP Learning Tracks</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Jump straight into structured interactive tracks built for exam prep and intuitive
            mastery.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {LEARNING_TRACKS.map((track) => (
            <div
              key={track.title}
              className="flex flex-col justify-between rounded-2xl border p-5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div>
                <track.icon className="mb-3 h-5 w-5" style={{ color: track.accent }} />
                <h3 className="text-base font-semibold">{track.title}</h3>
                <p
                  className="mt-1.5 text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {track.description}
                </p>
              </div>
              <div
                className="mt-4 flex flex-col gap-1.5 border-t pt-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {track.slugs.map((slug) => {
                  const exp = EXPLAINERS.find((e) => e.slug === slug);
                  if (!exp) return null;
                  return (
                    <Link
                      key={slug}
                      to={`/explainer/${slug}`}
                      className="flex items-center justify-between rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-sky-500/10"
                      style={{ color: 'var(--phys-signal)' }}
                    >
                      <span>{exp.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 12 Subjects Overview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Layers className="h-5 w-5" style={{ color: 'var(--phys-signal)' }} />
              <span>12 Core Engineering Disciplines</span>
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              4 disciplines active with {liveCount} live labs; 8 additional disciplines open for
              community contributions.
            </p>
          </div>
          <Link
            to="/catalog"
            className="text-sm font-medium hover:underline"
            style={{ color: 'var(--phys-signal)' }}
          >
            View full catalog →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SUBJECTS.map((subject) => {
            const count = getExplainersBySubject(subject.id).filter(
              (e) => e.status === 'live',
            ).length;
            return (
              <Link
                key={subject.id}
                to={`/catalog?subject=${subject.id}`}
                className="group rounded-xl border p-4 transition-colors hover:border-sky-500/50"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-xs font-semibold"
                    style={{ color: subject.accentColorVar }}
                  >
                    {String(subject.order).padStart(2, '0')}
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-mono"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      color: count > 0 ? 'var(--phys-expansion)' : 'var(--text-muted)',
                    }}
                  >
                    {count > 0 ? `${count} Live` : 'Open for PRs'}
                  </span>
                </div>
                <h3 className="mt-2 font-semibold group-hover:text-sky-500">{subject.title}</h3>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {subject.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured MVP Preview */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Compass className="h-5 w-5" style={{ color: 'var(--phys-shock)' }} />
            <span>Featured Live Visualizers</span>
          </h2>
          <Link
            to="/catalog"
            className="text-sm font-medium hover:underline"
            style={{ color: 'var(--phys-signal)' }}
          >
            See all {EXPLAINERS.length} →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featuredExplainers.map((exp) => {
            const subj = getSubjectById(exp.subjectId);
            return (
              <Link
                key={exp.slug}
                to={`/explainer/${exp.slug}`}
                className="rounded-xl border p-4 transition-colors hover:border-sky-500/50"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span style={{ color: subj?.accentColorVar }}>{subj?.shortTitle}</span>
                  <span style={{ color: 'var(--phys-expansion)' }}>Live</span>
                </div>
                <h3 className="mt-2 font-semibold">{exp.title}</h3>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {exp.tagline}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
