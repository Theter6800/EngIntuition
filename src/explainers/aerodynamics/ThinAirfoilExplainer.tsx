import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveThinAirfoil } from '@/physics/aerodynamics/thinAirfoil';

interface ThinAirfoilParams extends Record<string, number | boolean | string> {
  camberPct: number;
  camberPosTenths: number;
  thicknessPct: number;
  alphaDeg: number;
  mach: number;
  plotMode: 'clAlpha' | 'deltaCp';
}

const SCHEMA: ParamSchema<ThinAirfoilParams> = {
  camberPct: { type: 'number', default: 2.0, min: 0, max: 7.0, step: 0.5 },
  camberPosTenths: { type: 'number', default: 4.0, min: 2.0, max: 6.0, step: 0.5 },
  thicknessPct: { type: 'number', default: 12, min: 6, max: 20, step: 1 },
  alphaDeg: { type: 'number', default: 4.0, min: -6.0, max: 14.0, step: 0.5 },
  mach: { type: 'number', default: 0.0, min: 0, max: 0.7, step: 0.05 },
  plotMode: { type: 'string', default: 'deltaCp', options: ['deltaCp', 'clAlpha'] },
};

const PRESETS: ScenarioPreset<ThinAirfoilParams>[] = [
  {
    id: 'naca2412',
    label: 'NACA 2412 (α = 4°)',
    params: { camberPct: 2.0, camberPosTenths: 4.0, thicknessPct: 12, alphaDeg: 4.0, mach: 0 },
  },
  {
    id: 'naca0012-zero',
    label: 'Symmetric NACA 0012 (α = 6°)',
    params: { camberPct: 0, camberPosTenths: 4.0, thicknessPct: 12, alphaDeg: 6.0, mach: 0 },
  },
  {
    id: 'high-camber-subsonic',
    label: 'Cambered High-Subsonic (M = 0.6)',
    params: { camberPct: 4.5, camberPosTenths: 4.0, thicknessPct: 12, alphaDeg: 3.0, mach: 0.6 },
  },
];

export function ThinAirfoilExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const aero = useMemo(
    () =>
      solveThinAirfoil(
        params.camberPct,
        params.camberPosTenths,
        params.thicknessPct,
        params.alphaDeg,
        params.mach,
      ),
    [params.alphaDeg, params.camberPct, params.camberPosTenths, params.mach, params.thicknessPct],
  );

  // Airfoil visualization geometry centered at quarter-chord (230, 128), chord = 320 px
  const chordPx = 320;
  const cxQuarter = 230;
  const cyQuarter = 132;
  const rotDeg = -params.alphaDeg;

  const toLocal = (xFrac: number, yFrac: number) => ({
    x: cxQuarter + (xFrac - 0.25) * chordPx,
    y: cyQuarter - yFrac * chordPx,
  });

  const upperPts = aero.samples.map((s) => toLocal(s.xUpper, s.yUpper));
  const lowerPts = [...aero.samples].reverse().map((s) => toLocal(s.xLower, s.yLower));
  const airfoilPolygon = [...upperPts, ...lowerPts]
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const camberLine = aero.samples
    .map((s) => {
      const p = toLocal(s.xFrac, s.yCamber);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const acPt = toLocal(0.25, 0);
  const cpFracClamped =
    aero.xCpFrac !== null ? Math.max(-0.15, Math.min(1.15, aero.xCpFrac)) : null;
  const cpPt = cpFracClamped !== null ? toLocal(cpFracClamped, 0) : null;

  const regime =
    Math.abs(aero.cl) < 0.05
      ? {
          label: `Near Zero-Lift Angle (α_L=0 = ${aero.alphaZeroLiftDeg.toFixed(2)}°)`,
          tone: 'neutral' as const,
        }
      : params.mach >= 0.35
        ? {
            label: `Prandtl–Glauert Subsonic Lift (+${((1 / aero.betaPG - 1) * 100).toFixed(0)}%, C_l = ${aero.cl.toFixed(3)})`,
            tone: 'critical' as const,
          }
        : {
            label:
              aero.cl >= 0
                ? `Positive Lift Regime (C_l = ${aero.cl.toFixed(3)})`
                : `Inverted / Negative Lift (C_l = ${aero.cl.toFixed(3)})`,
            tone: aero.cl >= 0 ? ('signal' as const) : ('shock' as const),
          };

  const nacaCode = `NACA ${Math.round(params.camberPct)}${Math.round(params.camberPosTenths)}${String(Math.round(params.thicknessPct)).padStart(2, '0')}`;

  return (
    <ExplainerShell
      subjectId="aerodynamics"
      subjectTitle="Aerodynamics"
      title="Thin Airfoil Theory, Camber & Center of Pressure"
      tagline="See how Glauert's Fourier vortex sheet generates a 2π/rad lift slope, shifts zero-lift AoA with camber, and pins the aerodynamic center at c/4."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Angle of Attack"
            symbol="α"
            value={params.alphaDeg}
            min={-6.0}
            max={14.0}
            step={0.5}
            unit="°"
            precision={1}
            onChange={(v) => setParam('alphaDeg', v)}
          />
          <ParameterSlider
            label="Max Camber"
            symbol="m"
            value={params.camberPct}
            min={0}
            max={7.0}
            step={0.5}
            unit="%c"
            precision={1}
            onChange={(v) => setParam('camberPct', v)}
          />
          <ParameterSlider
            label="Camber Location"
            symbol="p"
            value={params.camberPosTenths}
            min={2.0}
            max={6.0}
            step={0.5}
            unit="×0.1c"
            precision={1}
            onChange={(v) => setParam('camberPosTenths', v)}
          />
          <ParameterSlider
            label="Thickness Ratio"
            symbol="t/c"
            value={params.thicknessPct}
            min={6}
            max={20}
            step={1}
            unit="%"
            onChange={(v) => setParam('thicknessPct', v)}
          />
          <ParameterSlider
            label="Freestream Mach (PG)"
            symbol="M∞"
            value={params.mach}
            min={0}
            max={0.7}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('mach', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'deltaCp', label: 'Loading ΔCp(x/c)' },
              { value: 'clAlpha', label: 'Lift Curve Cl(α)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Thin airfoil camber, chordwise loading, and aerodynamic center"
        >
          {/* Horizontal freestream flow arrows */}
          {[48, 86, 132, 178, 212].map((y) => (
            <line
              key={y}
              x1="20"
              y1={y}
              x2="92"
              y2={y}
              stroke="var(--text-muted)"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              markerEnd="url(#arrow-signal)"
            />
          ))}
          <text x="22" y="34" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            V∞ ({nacaCode}, M={params.mach.toFixed(2)})
          </text>

          {/* Reference freestream horizontal line through quarter-chord */}
          <line
            x1="125"
            y1={cyQuarter}
            x2="515"
            y2={cyQuarter}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* Rotated airfoil group */}
          <g transform={`rotate(${rotDeg} ${cxQuarter} ${cyQuarter})`}>
            {/* Chord line */}
            <line
              x1={cxQuarter - 0.25 * chordPx}
              y1={cyQuarter}
              x2={cxQuarter + 0.75 * chordPx}
              y2={cyQuarter}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />

            {/* Airfoil section */}
            <polygon
              points={airfoilPolygon}
              fill="var(--phys-signal)"
              fillOpacity="0.18"
              stroke="var(--phys-signal)"
              strokeWidth="2.2"
            />

            {/* Mean camber line */}
            <polyline
              points={camberLine}
              fill="none"
              stroke="var(--phys-critical)"
              strokeWidth="1.6"
              strokeDasharray="4 2"
            />

            {/* Vortex sheet / pressure loading arrows along chord */}
            {[4, 10, 18, 28, 40, 52].map((idx) => {
              const s = aero.samples[idx];
              if (!s) return null;
              const p = toLocal(s.xFrac, s.yCamber);
              const mag = Math.max(-44, Math.min(54, s.deltaCp * 16));
              if (Math.abs(mag) < 3) return null;
              return (
                <line
                  key={idx}
                  x1={p.x}
                  y1={p.y}
                  x2={p.x}
                  y2={p.y - mag}
                  stroke={mag >= 0 ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
                  strokeWidth="1.8"
                  markerEnd={mag >= 0 ? 'url(#arrow-expansion)' : 'url(#arrow-shock)'}
                />
              );
            })}

            {/* Aerodynamic Center c/4 marker (fixed at 0.25c) */}
            <circle cx={acPt.x} cy={acPt.y} r="4.5" fill="var(--phys-theory)" />
            <text
              x={acPt.x}
              y={acPt.y + 18}
              textAnchor="middle"
              fill="var(--phys-theory)"
              fontSize="10"
              fontFamily="monospace"
            >
              AC (c/4)
            </text>

            {/* Center of Pressure marker */}
            {cpPt && (
              <>
                <circle
                  cx={cpPt.x}
                  cy={cpPt.y}
                  r="4.5"
                  fill="none"
                  stroke="var(--phys-critical)"
                  strokeWidth="2"
                />
                <text
                  x={cpPt.x}
                  y={cpPt.y - 12}
                  textAnchor="middle"
                  fill="var(--phys-critical)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  CP ({(aero.xCpFrac! * 100).toFixed(0)}%c)
                </text>
              </>
            )}
          </g>

          {/* Lift vector */}
          {Math.abs(aero.cl) > 0.04 && (
            <>
              <line
                x1={cxQuarter}
                y1={cyQuarter}
                x2={cxQuarter}
                y2={cyQuarter - Math.max(-55, Math.min(65, aero.cl * 42))}
                stroke="var(--phys-expansion)"
                strokeWidth="2.8"
                markerEnd="url(#arrow-expansion)"
              />
              <text
                x={cxQuarter + 8}
                y={cyQuarter - Math.max(-50, Math.min(58, aero.cl * 38))}
                fill="var(--phys-expansion)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                L (Cl = {aero.cl.toFixed(2)})
              </text>
            </>
          )}
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'deltaCp' ? (
          <Plot2D
            title="Chordwise Pressure Loading ΔCp(x/c) — Leading-Edge Suction & Kutta Zero TE"
            xLabel="Normalized Chord x/c [-]"
            yLabel="ΔCp = (p_l − p_u) / q∞"
            series={[
              {
                id: 'dcp',
                label: `ΔCp (${nacaCode})`,
                points: aero.samples.map((s) => ({ x: s.xFrac, y: s.deltaCp })),
                color: 'var(--phys-expansion)',
              },
            ]}
            referenceLines={[
              { axis: 'y', value: 0, label: 'ΔCp = 0', color: 'var(--border-strong)' },
            ]}
            xDomain={[0, 1]}
          />
        ) : (
          <Plot2D
            title="Section Lift Coefficient Cl vs. Angle of Attack α"
            xLabel="Angle of Attack α [deg]"
            yLabel="Lift Coefficient Cl [-]"
            series={[
              {
                id: 'cl',
                label: 'Cambered / Compressed Cl(α)',
                points: aero.clAlphaCurve.map((pt) => ({ x: pt.alphaDeg, y: pt.cl })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'sym-ref',
                label: 'Symmetric Incompressible 2πα',
                points: aero.clAlphaCurve.map((pt) => ({
                  x: pt.alphaDeg,
                  y: 2 * Math.PI * ((pt.alphaDeg * Math.PI) / 180),
                })),
                color: 'var(--phys-theory)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: params.alphaDeg,
                y: aero.cl,
                label: `(${params.alphaDeg.toFixed(1)}°, ${aero.cl.toFixed(2)})`,
                color: 'var(--phys-critical)',
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: aero.alphaZeroLiftDeg,
                label: 'α_L=0',
                color: 'var(--phys-shock)',
              },
            ]}
            xDomain={[-8, 14]}
          />
        )
      }
      telemetry={[
        { label: 'Lift Coeff', symbol: 'Cl', value: aero.cl.toFixed(3), tone: 'expansion' },
        {
          label: 'Zero-Lift AoA',
          symbol: 'α_L=0',
          value: aero.alphaZeroLiftDeg.toFixed(2),
          unit: 'deg',
          tone: 'critical',
        },
        {
          label: 'Moment @ c/4',
          symbol: 'Cm,c/4',
          value: aero.cmQuarterChord.toFixed(4),
          tone: 'theory',
        },
        {
          label: 'Center of Press.',
          symbol: 'x_cp/c',
          value: aero.xCpFrac !== null ? `${(aero.xCpFrac * 100).toFixed(1)}%` : '∞ (couple)',
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            Thin airfoil theory replaces the airfoil camber line with a continuous sheet of{' '}
            <strong>bound vorticity γ(x)</strong> chosen so flow runs tangent to the camber line and
            leaves smoothly at the sharp trailing edge (<strong>Kutta condition γ(c) = 0</strong>).
          </p>
          <p>
            Every thin airfoil shares the same incompressible lift slope{' '}
            <strong>dCl/dα = 2π rad⁻¹</strong> (~0.1097/deg), while adding camber shifts the lift
            curve upward so <strong>α_L=0 turns negative</strong>—letting cambered wings produce
            lift even at zero geometric angle of attack. Notice also that{' '}
            <strong>Cm,c/4 is independent of α</strong>, pinning the aerodynamic center squarely at{' '}
            <strong>c/4</strong> even as the center of pressure marches toward c/4 as α increases.
          </p>
        </>
      }
      equations={[
        {
          title: 'Thin Airfoil Lift & Quarter-Chord Moment (with Prandtl–Glauert)',
          symbolicLatex:
            'C_l = \\frac{2\\pi(\\alpha - \\alpha_{L=0})}{\\sqrt{1 - M_\\infty^2}}, \\qquad C_{m,c/4} = -\\frac{\\pi}{4\\sqrt{1-M_\\infty^2}}(A_1 - A_2)',
          liveLatex: `C_l = ${aero.cl.toFixed(3)}, \\quad \\alpha_{L=0} = ${aero.alphaZeroLiftDeg.toFixed(2)}^\\circ, \\quad C_{m,c/4} = ${aero.cmQuarterChord.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Glauert Fourier Modes A₀, A₁, A₂',
          explanation:
            'Expanding γ(θ) = 2V∞[A₀(1+cosθ)/sinθ + Σ A_n sin(nθ)] enforces the Kutta condition γ(π)=0 automatically and maps camber slope dz/dx linearly into Fourier modes.',
          latex: `A_0 = ${aero.a0.toFixed(4)}, \\quad A_1 = ${aero.a1.toFixed(4)}, \\quad A_2 = ${aero.a2.toFixed(4)}`,
        },
      ]}
      assumptions={[
        {
          title: 'Small Disturbances, Attached Inviscid Flow',
          detail:
            'Assumes small camber/thickness (m, t ≪ c), small α, and attached boundary layers.',
          breaksWhen:
            'High α (> 12–15°) causes leading-edge or trailing-edge viscous stall where real Cl drops sharply.',
        },
      ]}
      applications={[
        {
          title: 'Flap Deflection & Aerodynamic Center Trim',
          domain: 'Aircraft Wing Design',
          description:
            'Deploying trailing-edge flaps effectively increases rear camber—pushing α_L=0 more negative (higher landing Cl) while adding nose-down Cm,c/4.',
        },
      ]}
      questions={[
        {
          id: 'ta-q1',
          prompt:
            'When a symmetric NACA 0012 airfoil pitches from α = 2° to α = 10° (below stall), how does its Center of Pressure x_cp move?',
          options: [
            'Stays fixed at 25% chord because Cm,c/4 = 0',
            'Moves forward from 50% chord to the leading edge',
            'Moves aft toward 50% chord',
            'Jumps to infinity at α = 5°',
          ],
          correctIndex: 0,
          explanation:
            'For symmetric airfoils, A₁ = A₂ = 0 so Cm,c/4 = 0 at all angles of attack, pinning x_cp = c/4 regardless of α.',
          scenarioLabel: 'Load Symmetric NACA 0012',
          scenarioParams: {
            camberPct: 0,
            camberPosTenths: 4,
            thicknessPct: 12,
            alphaDeg: 6,
            mach: 0,
          },
        },
        {
          id: 'ta-q2',
          prompt:
            'Compared to incompressible flow (M = 0), what does raising freestream Mach to M = 0.6 do to the lift slope according to Prandtl–Glauert?',
          options: [
            'Divides lift slope by √(1 − M²) = 0.8 (+25% boost)',
            'Multiplies lift slope by (1 − M²)',
            'Leaves lift slope unchanged until Mach 1',
            'Shifts α_L=0 to 0°',
          ],
          correctIndex: 0,
          explanation:
            'Subsonic compressibility amplifies pressure disturbances by 1/β = 1/√(1−M²), steepening dCl/dα by 25% at M = 0.6.',
          scenarioLabel: 'Load High-Subsonic M = 0.6',
          scenarioParams: {
            camberPct: 4.5,
            camberPosTenths: 4,
            thicknessPct: 12,
            alphaDeg: 3,
            mach: 0.6,
          },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson Jr., Fundamentals of Aerodynamics (6th ed.)',
          detail: 'Chapter 4: Incompressible Flow over Airfoils (Glauert Thin Airfoil Theory).',
        },
      ]}
      validationSummary="Verified NACA 0012 2π slope, NACA 2412 zero-lift AoA (−2.08°) & Cm,c/4, and Prandtl–Glauert scaling in Vitest."
    />
  );
}
