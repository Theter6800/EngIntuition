import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solvePotentialFlow, type PotentialFlowMode } from '@/physics/aerodynamics/potentialFlow';

interface KuttaParams extends Record<string, number | boolean | string> {
  mode: PotentialFlowMode;
  vInfMs: number;
  alphaDeg: number;
  camberPct: number;
  gammaRatio: number;
}

const SCHEMA: ParamSchema<KuttaParams> = {
  mode: { type: 'string', default: 'airfoil', options: ['airfoil', 'cylinder'] },
  vInfMs: { type: 'number', default: 25, min: 5, max: 60, step: 5 },
  alphaDeg: { type: 'number', default: 6, min: -6, max: 15, step: 1 },
  camberPct: { type: 'number', default: 2.5, min: 0, max: 6, step: 0.5 },
  gammaRatio: { type: 'number', default: 1.0, min: 0, max: 1.4, step: 0.05 },
};

const PRESETS: ScenarioPreset<KuttaParams>[] = [
  {
    id: 'kutta-locked',
    label: 'Airfoil Kutta Enforced (Γ/Γ_K = 1.0)',
    params: { mode: 'airfoil', vInfMs: 25, alphaDeg: 6, camberPct: 2.5, gammaRatio: 1.0 },
  },
  {
    id: 'kutta-violated',
    label: 'Zero Circulation (Kutta Violated)',
    params: { mode: 'airfoil', vInfMs: 25, alphaDeg: 8, camberPct: 2.5, gammaRatio: 0.0 },
  },
  {
    id: 'magnus-coalesced',
    label: 'Cylinder Critical Spin (Γ* = 1.0)',
    params: { mode: 'cylinder', vInfMs: 25, alphaDeg: 0, camberPct: 0, gammaRatio: 1.0 },
  },
];

export function CirculationKuttaExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const flow = useMemo(
    () =>
      solvePotentialFlow(
        params.mode,
        params.vInfMs,
        params.alphaDeg,
        params.camberPct,
        13,
        params.gammaRatio,
      ),
    [params.alphaDeg, params.camberPct, params.gammaRatio, params.mode, params.vInfMs],
  );

  // Map physics coordinates x in [-2.6, 2.6], y in [-1.8, 1.8] into 600x250 SVG
  const mapX = (x: number) => 300 + x * 92;
  const mapY = (y: number) => 126 - y * 68;

  const bodyPath =
    flow.bodyContour
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
      .join(' ') + ' Z';

  const isKuttaLocked = params.mode === 'airfoil' && Math.abs(params.gammaRatio - 1.0) < 0.03;

  const regime =
    params.mode === 'cylinder'
      ? Math.abs(params.gammaRatio) > 1.01
        ? {
            label: 'Magnus Supercritical: Stagnation Detached Below Cylinder',
            tone: 'shock' as const,
          }
        : {
            label:
              Math.abs(params.gammaRatio) < 0.04
                ? 'Potential Cylinder (Γ = 0): Zero Lift (d’Alembert Paradox)'
                : `Magnus Cylinder Lift (L′ = ${flow.liftPerSpanNpm.toFixed(0)} N/m)`,
            tone: Math.abs(params.gammaRatio) < 0.04 ? ('neutral' as const) : ('signal' as const),
          }
      : isKuttaLocked
        ? {
            label: 'Kutta Condition Satisfied: Smooth Trailing-Edge Exit',
            tone: 'expansion' as const,
          }
        : {
            label: `Kutta Violated (Γ/Γ_K = ${params.gammaRatio.toFixed(2)}): Rear Stagnation Misaligned`,
            tone: 'shock' as const,
          };

  return (
    <ExplainerShell
      subjectId="aerodynamics"
      subjectTitle="Aerodynamics"
      title="Circulation, Kutta Condition & Kutta–Joukowsky Lift"
      tagline="Watch streamlines bend and stagnation points migrate as bound circulation Γ transforms symmetric potential flow into lift L′ = ρV∞Γ."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Body Geometry"
            value={params.mode}
            options={[
              { value: 'airfoil', label: 'Joukowsky Airfoil' },
              { value: 'cylinder', label: 'Spinning Cylinder' },
            ]}
            onChange={(v) => setParam('mode', v)}
          />
          <ParameterSlider
            label={
              params.mode === 'airfoil' ? 'Circulation Ratio Γ / Γ_Kutta' : 'Spin Ratio Γ / 4πV∞R'
            }
            symbol={params.mode === 'airfoil' ? 'Γ/Γ_K' : 'Γ*'}
            value={params.gammaRatio}
            min={0}
            max={1.4}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('gammaRatio', v)}
          />
          <ParameterSlider
            label="Freestream Velocity"
            symbol="V∞"
            value={params.vInfMs}
            min={5}
            max={60}
            step={5}
            unit="m/s"
            onChange={(v) => setParam('vInfMs', v)}
          />
          {params.mode === 'airfoil' && (
            <>
              <ParameterSlider
                label="Angle of Attack"
                symbol="α"
                value={params.alphaDeg}
                min={-6}
                max={15}
                step={1}
                unit="°"
                onChange={(v) => setParam('alphaDeg', v)}
              />
              <ParameterSlider
                label="Airfoil Camber"
                symbol="m"
                value={params.camberPct}
                min={0}
                max={6}
                step={0.5}
                unit="%"
                precision={1}
                onChange={(v) => setParam('camberPct', v)}
              />
            </>
          )}
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 250"
          ariaLabel="Potential flow streamlines and stagnation points"
        >
          {/* Streamlines */}
          {flow.streamlines.map((line, idx) => (
            <polyline
              key={idx}
              points={line.map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="var(--phys-signal)"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
          ))}

          {/* Solid body */}
          <path
            d={bodyPath}
            fill="var(--bg-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="2.2"
          />

          {/* Circulation direction arc when Gamma != 0 */}
          {Math.abs(flow.gammaActual) > 0.5 && (
            <path
              d="M 278 96 A 28 28 0 0 1 322 96"
              fill="none"
              stroke="var(--phys-critical)"
              strokeWidth="2.2"
              markerEnd="url(#arrow-critical)"
            />
          )}

          {/* Stagnation points */}
          {flow.stagnationPoints.map((sp, i) => (
            <g key={i}>
              <circle
                cx={mapX(sp.x)}
                cy={mapY(sp.y)}
                r="5.5"
                fill="var(--phys-shock)"
                stroke="var(--bg-surface)"
                strokeWidth="1.5"
              />
              <text
                x={mapX(sp.x) + 8}
                y={mapY(sp.y) + 4}
                fill="var(--phys-shock)"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                Stag {i + 1}
              </text>
            </g>
          ))}

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Γ = {flow.gammaActual.toFixed(1)} m²/s • L′ = ρV∞Γ = {flow.liftPerSpanNpm.toFixed(0)}{' '}
            N/m
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Surface Pressure Coefficient Cp (Inverted Suction Axis Note: Negative Cp = Faster Flow)"
          xLabel="Normalized Arc LE (0) → TE (1)"
          yLabel="Surface Pressure Cp [-]"
          series={[
            {
              id: 'cp-upper',
              label: 'Upper Surface Cp',
              points: flow.cpPlot.map((p) => ({ x: p.sFrac, y: p.cpUpper })),
              color: 'var(--phys-expansion)',
            },
            {
              id: 'cp-lower',
              label: 'Lower Surface Cp',
              points: flow.cpPlot.map((p) => ({ x: p.sFrac, y: p.cpLower })),
              color: 'var(--phys-shock)',
            },
          ]}
          referenceLines={[{ axis: 'y', value: 0, label: 'Cp = 0', color: 'var(--border-strong)' }]}
          xDomain={[0, 1]}
        />
      }
      telemetry={[
        {
          label: 'Circulation',
          symbol: 'Γ',
          value: flow.gammaActual.toFixed(1),
          unit: 'm²/s',
          tone: 'critical',
        },
        {
          label: 'Lift per Span',
          symbol: 'L′',
          value: flow.liftPerSpanNpm.toFixed(0),
          unit: 'N/m',
          tone: 'expansion',
        },
        { label: 'Section Cl', symbol: 'Cl', value: flow.cl.toFixed(3), tone: 'signal' },
        {
          label: 'Stagnation Pts',
          symbol: 'N_stag',
          value: String(flow.stagnationCount),
          tone: 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            In pure potential flow without circulation (<strong>Γ = 0</strong>), pressure symmetry
            around a cylinder produces zero net force (<strong>d’Alembert’s paradox</strong>). On an
            airfoil at positive α, zero circulation puts the rear stagnation point on the{' '}
            <strong>upper surface</strong>—forcing fluid to whip infinitely fast around the sharp
            trailing edge.
          </p>
          <p>
            Real fluid viscosity cannot sustain that infinite corner velocity; it sheds a starting
            vortex and establishes the exact bound circulation <strong>Γ_Kutta</strong> that pins
            the rear stagnation point cleanly onto the trailing edge. By Kutta–Joukowsky, lift per
            unit span immediately equals <strong>L′ = ρ V∞ Γ</strong>.
          </p>
        </>
      }
      equations={[
        {
          title: 'Kutta–Joukowsky Theorem & Joukowsky Circulation Condition',
          symbolicLatex:
            "L' = \\rho\\,V_\\infty\\,\\Gamma, \\qquad \\Gamma_{\\text{Kutta}} = 4\\pi V_\\infty R \\sin(\\alpha + \\beta)",
          liveLatex: `L' = 1.225 \\times ${flow.vInfMs.toFixed(0)} \\times ${flow.gammaActual.toFixed(1)} = ${flow.liftPerSpanNpm.toFixed(0)}\\text{ N/m}`,
        },
      ]}
      derivations={[
        {
          title: 'Cylinder Stagnation Point Migration',
          explanation:
            'Setting tangential surface velocity u_θ = −2V∞ sinθ − Γ/(2πR) = 0 shows both stagnation points migrate downward until Γ = 4πV∞R coalesces them at θ = −90°.',
          latex: '\\sin\\theta_s = -\\frac{\\Gamma}{4\\pi V_\\infty R}',
        },
      ]}
      assumptions={[
        {
          title: '2D Steady Incompressible Potential Flow',
          detail: 'Neglects viscous form drag, separation, and 3D wingtip trailing vortices.',
          breaksWhen:
            'At high α near stall, boundary-layer separation prevents the flow from maintaining Γ_Kutta.',
        },
      ]}
      applications={[
        {
          title: 'Flettner Rotor Ships & Curveballs (Magnus Effect)',
          domain: 'Marine & Sports Aerodynamics',
          description:
            'Spinning vertical Flettner rotors on cargo vessels exploit cylinder circulation L′ = ρV∞Γ to convert crosswinds into auxiliary forward thrust.',
        },
      ]}
      questions={[
        {
          id: 'kj-q1',
          prompt:
            'In Potential Flow around an airfoil at α = 8°, what physically forces nature to pick Γ = Γ_Kutta rather than Γ = 0?',
          options: [
            'Shear stress at the sharp trailing edge sheds a starting vortex until rear stagnation reaches the TE',
            'Compressibility shocks clamp the trailing-edge pressure',
            'Air density increases near the lower surface',
            'Coriolis acceleration curves the streamlines downward',
          ],
          correctIndex: 0,
          explanation:
            'Real viscous fluid cannot round a sharp trailing edge at infinite velocity; Kelvin’s circulation theorem leaves an equal-and-opposite bound Γ once the starting vortex washes downstream.',
          scenarioLabel: 'See Kutta Violated vs Locked',
          scenarioParams: {
            mode: 'airfoil',
            vInfMs: 25,
            alphaDeg: 8,
            camberPct: 2.5,
            gammaRatio: 0,
          },
        },
      ]}
      references={[
        {
          citation: 'A. M. Kuethe & C.-Y. Chow, Foundations of Aerodynamics',
          detail: 'Chapters 4–5: Complex Potential, Joukowsky Transformation, and Kutta Condition.',
        },
      ]}
      validationSummary="Verified cylinder stagnation coalescence at Γ* = 1, Kutta TE pressure recovery, and L′ = ρV∞Γ in Vitest."
    />
  );
}
