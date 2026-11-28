import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveNormalShock } from '@/physics/compressible/normalShock';

interface NormalShockParams extends Record<string, number | boolean | string> {
  m1: number;
  gamma: number;
  p1Kpa: number;
  t1K: number;
  showPressureRatio: boolean;
}

const SCHEMA: ParamSchema<NormalShockParams> = {
  m1: { type: 'number', default: 2.0, min: 0.5, max: 6.0, step: 0.05 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
  p1Kpa: { type: 'number', default: 50, min: 5, max: 200, step: 5 },
  t1K: { type: 'number', default: 250, min: 150, max: 400, step: 5 },
  showPressureRatio: { type: 'boolean', default: false },
};

const PRESETS: ScenarioPreset<NormalShockParams>[] = [
  {
    id: 'subsonic-invalid',
    label: 'Subsonic M₁ = 0.8 (No Shock)',
    params: { m1: 0.8, gamma: 1.4, p1Kpa: 101, t1K: 288 },
  },
  {
    id: 'canonical-m2',
    label: 'Classic M₁ = 2.0',
    params: { m1: 2.0, gamma: 1.4, p1Kpa: 50, t1K: 250 },
  },
  {
    id: 'strong-m35',
    label: 'Strong Inlet Shock (M₁ = 3.5)',
    params: { m1: 3.5, gamma: 1.4, p1Kpa: 20, t1K: 220 },
  },
  {
    id: 'reentry',
    label: 'High-Mach Shock (M₁ = 5.5)',
    params: { m1: 5.5, gamma: 1.3, p1Kpa: 10, t1K: 220 },
  },
];

export function NormalShockExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const shock = useMemo(
    () => solveNormalShock(params.m1, params.gamma, params.p1Kpa * 1000, params.t1K),
    [params.gamma, params.m1, params.p1Kpa, params.t1K],
  );

  const curves = useMemo(() => {
    const m2Pts = [];
    const p0RatioPts = [];
    const pRatioPts = [];
    for (let i = 0; i <= 100; i += 1) {
      const m = 1.0 + (i / 100) * 5.0;
      const r = solveNormalShock(m, params.gamma);
      m2Pts.push({ x: m, y: r.M2 });
      p0RatioPts.push({ x: m, y: r.p02OverP01 });
      pRatioPts.push({ x: m, y: r.p2OverP1 });
    }
    return { m2Pts, p0RatioPts, pRatioPts };
  }, [params.gamma]);

  const regime = shock.hasShock
    ? {
        label: `Normal Shock Active: M₁=${shock.M1.toFixed(2)} → M₂=${shock.M2.toFixed(2)}`,
        tone: shock.p02OverP01 < 0.5 ? ('critical' as const) : ('shock' as const),
      }
    : {
        label: 'No Shock Possible (M₁ ≤ 1 violates 2nd Law)',
        tone: 'neutral' as const,
      };

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Normal Shock Wave Calculator"
      tagline="Explore instantaneous Rankine–Hugoniot compression across a perpendicular shock—where static pressure jumps and total pressure drops."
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
            label="Upstream Mach Number"
            symbol="M₁"
            value={params.m1}
            min={0.5}
            max={6.0}
            step={0.05}
            description="Drag below M₁ = 1.0 to see why expansion shocks violate the Second Law of Thermodynamics."
            onChange={(v) => setParam('m1', v)}
          />
          <ParameterSlider
            label="Heat Capacity Ratio"
            symbol="γ"
            value={params.gamma}
            min={1.2}
            max={1.67}
            step={0.01}
            onChange={(v) => setParam('gamma', v)}
          />
          <ParameterSlider
            label="Upstream Static Pressure"
            symbol="P₁"
            value={params.p1Kpa}
            min={5}
            max={200}
            step={5}
            unit="kPa"
            precision={0}
            onChange={(v) => setParam('p1Kpa', v)}
          />
          <ParameterSlider
            label="Upstream Static Temperature"
            symbol="T₁"
            value={params.t1K}
            min={150}
            max={400}
            step={5}
            unit="K"
            precision={0}
            onChange={(v) => setParam('t1K', v)}
          />
          <ToggleControl
            label="Plot Static Pressure Jump (P₂/P₁)"
            checked={params.showPressureRatio}
            onChange={(v) => setParam('showPressureRatio', v)}
            description="Switch secondary plot to static pressure ratio P₂/P₁ instead of M₂ & P₀₂/P₀₁."
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 220" ariaLabel="1D Normal Shock Duct Visualization">
          {/* Constant-area duct walls */}
          <rect
            x="30"
            y="42"
            width="540"
            height="120"
            fill="var(--bg-elevated)"
            fillOpacity="0.35"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* Downstream compressed fill tint */}
          {shock.hasShock && (
            <rect
              x="300"
              y="43"
              width="269"
              height="118"
              fill="var(--phys-shock)"
              fillOpacity={Math.min(0.28, 0.06 + (shock.p2OverP1 - 1) * 0.012)}
            />
          )}

          {/* Normal shock discontinuity */}
          {shock.hasShock ? (
            <>
              <line
                x1="300"
                y1="36"
                x2="300"
                y2="168"
                stroke="var(--phys-critical)"
                strokeWidth="4"
              />
              <text
                x="300"
                y="26"
                textAnchor="middle"
                fill="var(--phys-critical)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                NORMAL SHOCK (Δs/R = +{shock.deltaSOverR.toFixed(3)})
              </text>
            </>
          ) : (
            <text
              x="300"
              y="26"
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="11"
              fontFamily="monospace"
            >
              SUBSONIC FLOW (M₁ ≤ 1) — NO NORMAL SHOCK
            </text>
          )}

          {/* Upstream arrows */}
          {[74, 102, 130].map((y) => (
            <line
              key={`u-${y}`}
              x1="55"
              y1={y}
              x2="265"
              y2={y}
              stroke="var(--phys-signal)"
              strokeWidth="2.5"
              markerEnd="url(#arrow-signal)"
            />
          ))}

          {/* Downstream arrows (shorter to depict deceleration) */}
          {[74, 102, 130].map((y) => (
            <line
              key={`d-${y}`}
              x1="325"
              y1={y}
              x2={325 + Math.max(45, (shock.M2 / Math.max(1, shock.M1)) * 180)}
              y2={y}
              stroke={shock.hasShock ? 'var(--phys-shock)' : 'var(--phys-signal)'}
              strokeWidth="2.5"
              markerEnd={shock.hasShock ? 'url(#arrow-shock)' : 'url(#arrow-signal)'}
            />
          ))}

          <text
            x="55"
            y="190"
            fill="var(--phys-signal)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            M₁ = {shock.M1.toFixed(2)} | P₁ = {params.p1Kpa.toFixed(0)} kPa | T₁ ={' '}
            {params.t1K.toFixed(0)} K
          </text>
          <text
            x="325"
            y="190"
            fill={shock.hasShock ? 'var(--phys-shock)' : 'var(--text-secondary)'}
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            M₂ = {shock.M2.toFixed(3)} | P₂ = {(shock.p2Pa / 1000).toFixed(1)} kPa | T₂ ={' '}
            {shock.T2K.toFixed(0)} K
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.showPressureRatio ? (
          <Plot2D
            title="Static Pressure Jump P₂/P₁ vs. Upstream Mach M₁"
            xLabel="Upstream Mach M₁ [-]"
            yLabel="Pressure Ratio P₂/P₁ [-]"
            series={[
              { id: 'p2p1', label: 'P₂/P₁', points: curves.pRatioPts, color: 'var(--phys-shock)' },
            ]}
            markers={
              shock.hasShock
                ? [
                    {
                      x: shock.M1,
                      y: shock.p2OverP1,
                      label: `P₂/P₁=${shock.p2OverP1.toFixed(2)}`,
                      color: 'var(--phys-critical)',
                    },
                  ]
                : []
            }
            xDomain={[1, 6]}
          />
        ) : (
          <Plot2D
            title="Downstream Mach M₂ & Total Pressure Recovery P₀₂/P₀₁ vs. M₁"
            xLabel="Upstream Mach M₁ [-]"
            yLabel="Dimensionless Ratio [-]"
            series={[
              {
                id: 'm2',
                label: 'Downstream Mach M₂',
                points: curves.m2Pts,
                color: 'var(--phys-signal)',
              },
              {
                id: 'p02p01',
                label: 'Total Pressure Recovery P₀₂/P₀₁',
                points: curves.p0RatioPts,
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            markers={
              shock.hasShock
                ? [
                    {
                      x: shock.M1,
                      y: shock.M2,
                      label: `M₂=${shock.M2.toFixed(2)}`,
                      color: 'var(--phys-signal)',
                    },
                    {
                      x: shock.M1,
                      y: shock.p02OverP01,
                      label: `P₀₂/P₀₁=${shock.p02OverP01.toFixed(2)}`,
                      color: 'var(--phys-critical)',
                    },
                  ]
                : []
            }
            xDomain={[1, 6]}
            yDomain={[0, 1.05]}
          />
        )
      }
      telemetry={[
        {
          label: 'Downstream Mach',
          symbol: 'M₂',
          value: shock.M2.toFixed(4),
          tone: shock.hasShock ? 'signal' : 'neutral',
          sublabel: shock.hasShock ? 'Always < 1' : 'No shock',
        },
        {
          label: 'Pressure Ratio',
          symbol: 'P₂/P₁',
          value: shock.p2OverP1.toFixed(3),
          tone: 'shock',
          sublabel: `${(shock.p2Pa / 1000).toFixed(1)} kPa`,
        },
        {
          label: 'Temp Ratio',
          symbol: 'T₂/T₁',
          value: shock.T2OverT1.toFixed(3),
          sublabel: `${shock.T2K.toFixed(1)} K`,
        },
        {
          label: 'Total P Recovery',
          symbol: 'P₀₂/P₀₁',
          value: shock.p02OverP01.toFixed(4),
          tone: shock.p02OverP01 < 0.5 ? 'critical' : 'expansion',
          sublabel: `T₀₂/T₀₁ = ${shock.T02OverT01.toFixed(3)}`,
        },
      ]}
      intuition={
        <>
          <p>
            A normal shock is a razor-thin (~few mean free paths thick) irreversible compression
            wave standing perpendicular to supersonic flow. Inside it, viscosity and thermal
            conduction rapidly dissipate directed kinetic energy into random thermal motion,
            decelerating the flow abruptly from{' '}
            <strong>supersonic M₁ &gt; 1 to subsonic M₂ &lt; 1</strong>.
          </p>
          <p>
            Notice the classic exam takeaway: <strong>T₀ stays strictly conserved</strong> because
            the shock does zero work and exchanges no external heat, yet <strong>P₀ drops</strong>{' '}
            steeply as M₁ climbs because entropy increases (Δs = −R ln(P₀₂/P₀₁) &gt; 0).
          </p>
        </>
      }
      equations={[
        {
          title: 'Downstream Mach Number',
          symbolicLatex:
            'M_2^2 = \\frac{1 + \\frac{\\gamma - 1}{2}M_1^2}{\\gamma M_1^2 - \\frac{\\gamma - 1}{2}}',
          liveLatex: shock.hasShock
            ? `M_2 = ${shock.M2.toFixed(4)}`
            : '\\text{No shock for } M_1 \\le 1',
        },
        {
          title: 'Static Pressure Jump & Total Pressure Loss',
          symbolicLatex:
            '\\frac{P_2}{P_1} = 1 + \\frac{2\\gamma}{\\gamma + 1}(M_1^2 - 1), \\quad \\frac{P_{02}}{P_{01}} = e^{-\\Delta s / R}',
          liveLatex: shock.hasShock
            ? `\\frac{P_2}{P_1} = ${shock.p2OverP1.toFixed(3)}, \\quad \\frac{P_{02}}{P_{01}} = ${shock.p02OverP01.toFixed(4)}`
            : '\\frac{P_2}{P_1} = 1, \\quad \\frac{P_{02}}{P_{01}} = 1',
        },
      ]}
      derivations={[
        {
          title: '1D Rankine–Hugoniot Conservation Equations',
          explanation:
            'Apply steady 1D continuity (ρ₁u₁ = ρ₂u₂), momentum (P₁ + ρ₁u₁² = P₂ + ρ₂u₂²), and adiabatic energy (h₁ + u₁²/2 = h₂ + u₂²/2) across a control volume bounding the shock.',
          latex:
            '\\rho_1 u_1 = \\rho_2 u_2, \\quad P_1 + \\rho_1 u_1^2 = P_2 + \\rho_2 u_2^2, \\quad h_{01} = h_{02}',
        },
        {
          title: 'Prandtl Relation & Entropy Constraint',
          explanation:
            'Combining the conservation laws yields u₁u₂ = a*², confirming M₁ > 1 maps strictly to M₂ < 1. Evaluating Δs = c_p ln(T₂/T₁) − R ln(P₂/P₁) proves Δs ≥ 0 only for M₁ ≥ 1.',
          latex: 'M_1^* M_2^* = 1 \\implies \\Delta s \\ge 0 \\iff M_1 \\ge 1',
        },
      ]}
      assumptions={[
        {
          title: 'Calorically Perfect Ideal Gas',
          detail: 'Constant γ and R across the shock.',
          breaksWhen:
            'Above M₁ ≈ 5, high post-shock temperatures excite vibration and dissociate O₂/N₂, lowering effective γ and boosting density ratio above (γ+1)/(γ−1) = 6.',
        },
        {
          title: 'Infinitesimally Thin 1D Adiabatic Control Volume',
          detail: 'Neglects wall boundary-layer separation induced by the adverse pressure jump.',
          breaksWhen:
            'In real ducts, shock–boundary-layer interaction creates lambda-shock trains.',
        },
      ]}
      applications={[
        {
          title: 'Supersonic Jet Engine Inlets',
          domain: 'Propulsion',
          description:
            'Because normal shocks at high Mach waste huge total pressure (e.g., > 70% lost at M₁ = 3.5!), inlets use oblique shock ramps first to slow flow before a weak terminal normal shock.',
        },
        {
          title: 'Rayleigh Pitot Probe Calibration',
          domain: 'Flight Test',
          description:
            'Supersonic Pitot probes measure P₀₂ behind a detached normal shock, allowing flight computers to infer M₁ via the Rayleigh Pitot equation.',
        },
      ]}
      questions={[
        {
          id: 'ns-q1',
          prompt:
            'As upstream Mach M₁ → ∞ (with γ = 1.4), what happens to the density ratio ρ₂/ρ₁ and downstream Mach M₂?',
          options: [
            'Both ρ₂/ρ₁ → ∞ and M₂ → 0',
            'ρ₂/ρ₁ approaches 6 while M₂ approaches √((γ−1)/(2γ)) ≈ 0.378',
            'ρ₂/ρ₁ approaches 1.4 and M₂ approaches 0.5',
            'M₂ approaches 1.0',
          ],
          correctIndex: 1,
          explanation:
            'Unlike pressure ratio P₂/P₁ (which grows quadratically without bound), density ratio saturates at (γ+1)/(γ−1) = 6 and M₂ plateaus around 0.378 for γ = 1.4!',
          scenarioLabel: 'Test High M₁ = 5.5',
          scenarioParams: { m1: 5.5, gamma: 1.4 },
        },
        {
          id: 'ns-q2',
          prompt:
            'Why is a steady normal expansion shock (M₁ < 1 jumping to M₂ > 1) physically impossible?',
          options: [
            'It violates conservation of mass',
            'It requires negative entropy generation (Δs < 0), violating the Second Law',
            'It violates conservation of stagnation temperature',
            'Speed of sound becomes imaginary',
          ],
          correctIndex: 1,
          explanation:
            'Conservation of mass, momentum, and energy mathematically permit the subsonic-to-supersonic branch, but evaluating Δs shows it decreases entropy, which the Second Law forbids.',
          scenarioLabel: 'Test M₁ = 0.8',
          scenarioParams: { m1: 0.8 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 3: Normal shock waves and Rankine–Hugoniot relations.',
        },
        {
          citation: 'NACA Report 1135',
          detail: 'Equations (91)–(102): Normal shock property tables.',
        },
      ]}
      validationSummary="Verified exact rational values at M₁ = 2.0 (M₂ = 1/√3, P₂/P₁ = 4.5, ρ₂/ρ₁ = 8/3, T₂/T₁ = 27/16) and thermodynamic invariants across M₁ ∈ (1, 10]."
    />
  );
}
