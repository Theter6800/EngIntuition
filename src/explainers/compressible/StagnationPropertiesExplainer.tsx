import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { analyzeStagnation, stagnationPressureRatio } from '@/physics/compressible/gasDynamics';
import { solveNormalShock } from '@/physics/compressible/normalShock';

interface StagnationParams extends Record<string, number | boolean | string> {
  mach: number;
  staticTempK: number;
  staticPressureKpa: number;
  gamma: number;
  showIncompressible: boolean;
}

const SCHEMA: ParamSchema<StagnationParams> = {
  mach: { type: 'number', default: 0.85, min: 0.05, max: 3.5, step: 0.05 },
  staticTempK: { type: 'number', default: 220, min: 180, max: 400, step: 5 },
  staticPressureKpa: { type: 'number', default: 25, min: 5, max: 150, step: 1 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
  showIncompressible: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<StagnationParams>[] = [
  {
    id: 'low-speed',
    label: 'Low Speed (M = 0.25)',
    params: { mach: 0.25, staticTempK: 288, staticPressureKpa: 101, gamma: 1.4 },
  },
  {
    id: 'airliner',
    label: 'Airliner Cruise (M = 0.85)',
    params: { mach: 0.85, staticTempK: 220, staticPressureKpa: 25, gamma: 1.4 },
  },
  {
    id: 'concorde',
    label: 'Concorde Nose (M = 2.0)',
    params: { mach: 2.0, staticTempK: 217, staticPressureKpa: 12, gamma: 1.4 },
  },
  {
    id: 'sr71',
    label: 'SR-71 Thermal Heating (M = 3.2)',
    params: { mach: 3.2, staticTempK: 220, staticPressureKpa: 5, gamma: 1.4 },
  },
];

export function StagnationPropertiesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const physics = useMemo(() => {
    const stag = analyzeStagnation(
      params.mach,
      params.staticTempK,
      params.staticPressureKpa * 1000,
      params.gamma,
    );
    const shockPitot =
      params.mach > 1
        ? solveNormalShock(
            params.mach,
            params.gamma,
            params.staticPressureKpa * 1000,
            params.staticTempK,
          )
        : null;
    return { stag, shockPitot };
  }, [params.gamma, params.mach, params.staticPressureKpa, params.staticTempK]);

  const curves = useMemo(() => {
    const compRatio = [];
    const incompRatio = [];
    for (let i = 0; i <= 100; i += 1) {
      const m = (i / 100) * 2.5;
      const p0OverP = stagnationPressureRatio(m, params.gamma);
      compRatio.push({ x: m, y: p0OverP - 1 });
      incompRatio.push({ x: m, y: 0.5 * params.gamma * m * m });
    }
    return { compRatio, incompRatio };
  }, [params.gamma]);

  const isSupersonic = params.mach > 1;
  const regime = isSupersonic
    ? {
        label: `Supersonic (M = ${params.mach.toFixed(2)} — Pitot Bow Shock Forms)`,
        tone: 'shock' as const,
      }
    : params.mach >= 0.3
      ? { label: `Compressible Subsonic (M = ${params.mach.toFixed(2)})`, tone: 'signal' as const }
      : {
          label: `Nearly Incompressible (Error ${physics.stag.incompressibleErrorPct.toFixed(1)}%)`,
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Stagnation Temperature & Pressure"
      tagline="See how kinetic energy converts into thermal energy during adiabatic deceleration—and why incompressible q = ½ρV² fails past M = 0.3."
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
            label="Freestream Mach Number"
            symbol="M"
            value={params.mach}
            min={0.05}
            max={3.5}
            step={0.05}
            onChange={(v) => setParam('mach', v)}
          />
          <ParameterSlider
            label="Static Temperature"
            symbol="T"
            value={params.staticTempK}
            min={180}
            max={400}
            step={5}
            unit="K"
            precision={0}
            onChange={(v) => setParam('staticTempK', v)}
          />
          <ParameterSlider
            label="Static Pressure"
            symbol="P"
            value={params.staticPressureKpa}
            min={5}
            max={150}
            step={1}
            unit="kPa"
            precision={0}
            onChange={(v) => setParam('staticPressureKpa', v)}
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
          <ToggleControl
            label="Compare Incompressible Bernoulli (½ρV²)"
            checked={params.showIncompressible}
            onChange={(v) => setParam('showIncompressible', v)}
            badge="Break Assumption"
            tone="shock"
            description="Overlays the low-speed dynamic pressure approximation to expose compressibility error above M = 0.3."
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 220" ariaLabel="Stagnation streamline entering Pitot probe">
          <text x="20" y="24" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            Adiabatic Deceleration: V → 0 at Stagnation Nose
          </text>

          {/* Streamlines */}
          <path
            d="M 35 65 C 160 65, 220 55, 360 45"
            fill="none"
            stroke="var(--phys-signal)"
            strokeWidth="2"
            markerEnd="url(#arrow-signal)"
          />
          <path
            d="M 35 155 C 160 155, 220 165, 360 175"
            fill="none"
            stroke="var(--phys-signal)"
            strokeWidth="2"
            markerEnd="url(#arrow-signal)"
          />
          {/* Stagnation streamline */}
          <line
            x1="35"
            y1="110"
            x2="262"
            y2="110"
            stroke="var(--phys-shock)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-shock)"
          />

          {/* Detached Pitot bow shock if M > 1 */}
          {isSupersonic && (
            <path
              d="M 248 56 Q 225 110 248 164"
              fill="none"
              stroke="var(--phys-critical)"
              strokeWidth="3"
            />
          )}

          {/* Pitot probe body */}
          <path
            d="M 272 92 L 490 92 L 490 128 L 272 128 Q 256 110 272 92 Z"
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <circle cx="266" cy="110" r="6" fill="var(--phys-shock)" />

          {/* Labels */}
          <text x="24" y="96" fill="var(--text-primary)" fontSize="12" fontFamily="monospace">
            T = {params.staticTempK.toFixed(0)} K | P = {params.staticPressureKpa.toFixed(0)} kPa
          </text>
          <text
            x="295"
            y="108"
            fill="var(--phys-shock)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            T₀ = {physics.stag.T0K.toFixed(1)} K ({(physics.stag.T0K - 273.15).toFixed(0)} °C)
          </text>
          <text x="295" y="123" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            P₀,isen = {(physics.stag.P0Pa / 1000).toFixed(1)} kPa
          </text>

          {isSupersonic && physics.shockPitot && (
            <text x="200" y="198" fill="var(--phys-critical)" fontSize="11" fontFamily="monospace">
              Detached Bow Shock: Measured Pitot P₀₂ ={' '}
              {(physics.shockPitot.p02Pa / 1000).toFixed(1)} kPa (Loss{' '}
              {((1 - physics.shockPitot.p02OverP01) * 100).toFixed(1)}%)
            </text>
          )}
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Normalized Impact Pressure (P₀ − P) / P vs. Mach Number"
          xLabel="Mach Number M [-]"
          yLabel="(P₀ − P) / P [-]"
          series={[
            {
              id: 'comp',
              label: 'Compressible Isentropic',
              points: curves.compRatio,
              color: 'var(--phys-signal)',
            },
            ...(params.showIncompressible
              ? [
                  {
                    id: 'incomp',
                    label: 'Incompressible ½γM²',
                    points: curves.incompRatio,
                    color: 'var(--phys-shock)',
                    dashed: true,
                  },
                ]
              : []),
          ]}
          referenceLines={[
            { axis: 'x', value: 0.3, label: 'M = 0.3 limit', color: 'var(--phys-expansion)' },
          ]}
          markers={[
            {
              x: Math.min(2.5, params.mach),
              y: physics.stag.P0OverP - 1,
              label: `M=${params.mach.toFixed(2)}`,
              color: 'var(--phys-signal)',
            },
          ]}
          xDomain={[0, 2.5]}
        />
      }
      telemetry={[
        {
          label: 'Stagnation Temp',
          symbol: 'T₀',
          value: physics.stag.T0K.toFixed(1),
          unit: 'K',
          tone: physics.stag.T0K > 450 ? 'critical' : 'shock',
          sublabel: `T₀/T = ${physics.stag.T0OverT.toFixed(3)}`,
        },
        {
          label: 'Isentropic Stagnation P',
          symbol: 'P₀',
          value: (physics.stag.P0Pa / 1000).toFixed(2),
          unit: 'kPa',
          tone: 'signal',
          sublabel: `P₀/P = ${physics.stag.P0OverP.toFixed(3)}`,
        },
        {
          label: 'Density Ratio',
          symbol: 'ρ₀/ρ',
          value: physics.stag.rho0OverRho.toFixed(3),
          tone: 'theory',
        },
        {
          label: 'Incomp. q Error',
          symbol: 'Δq/q',
          value: physics.stag.incompressibleErrorPct.toFixed(2),
          unit: '%',
          tone: physics.stag.incompressibleErrorPct > 5 ? 'shock' : 'expansion',
          sublabel: 'vs. ½ρV²',
        },
      ]}
      intuition={
        <>
          <p>
            When fluid smoothly slows to rest (stagnates) at a nose cone or Pitot tube inlet with no
            heat transfer, its bulk kinetic energy does not vanish—it converts into{' '}
            <strong>internal thermal energy + flow work (enthalpy)</strong>, raising static
            temperature to T₀ and pressure to P₀.
          </p>
          <p>
            At M = 3.2 (like the SR-71 Blackbird cruising in −53 °C air), stagnation temperature T₀
            exceeds <strong>670 K (~400 °C)</strong> purely from aerodynamic compression, requiring
            titanium airframes!
          </p>
        </>
      }
      equations={[
        {
          title: 'Stagnation Temperature Ratio (Adiabatic Energy Conservation)',
          symbolicLatex: '\\frac{T_0}{T} = 1 + \\frac{\\gamma - 1}{2} M^2',
          liveLatex: `\\frac{T_0}{T} = 1 + \\frac{${(params.gamma - 1).toFixed(2)}}{2}(${params.mach.toFixed(2)})^2 = ${physics.stag.T0OverT.toFixed(4)}`,
        },
        {
          title: 'Isentropic Stagnation Pressure Ratio',
          symbolicLatex:
            '\\frac{P_0}{P} = \\left(1 + \\frac{\\gamma - 1}{2} M^2\\right)^{\\frac{\\gamma}{\\gamma - 1}}',
          liveLatex: `\\frac{P_0}{P} = (${physics.stag.T0OverT.toFixed(4)})^{${(params.gamma / (params.gamma - 1)).toFixed(2)}} = ${physics.stag.P0OverP.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Steady Adiabatic Energy Equation → T₀/T',
          explanation:
            'From h₀ = h + V²/2 = c_p T + V²/2, divide through by c_p T and substitute c_p = γR/(γ−1) and a² = γRT.',
          latex:
            '\\frac{T_0}{T} = 1 + \\frac{V^2}{2 c_p T} = 1 + \\frac{(\\gamma - 1)V^2}{2\\gamma R T} = 1 + \\frac{\\gamma - 1}{2}M^2',
        },
        {
          title: 'Isentropic Relation → P₀/P and Binomial Low-M Limit',
          explanation:
            'For reversible adiabatic deceleration, P₀/P = (T₀/T)^(γ/(γ−1)). Expanding via the binomial theorem for M ≪ 1 recovers Bernoulli P₀ ≈ P + ½ρV².',
          latex:
            'P_0 - P = P\\left[\\left(1 + \\frac{\\gamma-1}{2}M^2\\right)^{\\frac{\\gamma}{\\gamma-1}} - 1\\right] \\approx \\frac{1}{2}\\gamma P M^2 = \\frac{1}{2}\\rho V^2',
        },
      ]}
      assumptions={[
        {
          title: 'Adiabatic Deceleration (T₀ = const)',
          detail: 'Valid when no heat is added/removed along the streamline.',
          breaksWhen: 'Boundary-layer wall cooling or combustion adds/removes heat.',
        },
        {
          title: 'Isentropic Flow (P₀ = const)',
          detail: 'P₀/P assumes zero viscous friction and zero shock waves.',
          breaksWhen:
            'For M > 1, a Pitot probe forms a detached bow shock, measuring P₀₂ < P₀₁ (Rayleigh Pitot formula).',
        },
      ]}
      applications={[
        {
          title: 'Calibrated Airspeed & Pitot-Static Systems',
          domain: 'Avionics',
          description:
            'Airspeed computers invert the compressible Pitot impact pressure formula (and Rayleigh Pitot above M = 1) to report true Mach and equivalent airspeed.',
        },
        {
          title: 'Aerothermal Heating on Supersonic Leading Edges',
          domain: 'Thermal Protection',
          description:
            'Stagnation temperature sets the upper bound for nose-tip and turbine-inlet thermal loads.',
        },
      ]}
      questions={[
        {
          id: 'stag-q1',
          prompt:
            'At M = 0.5, is the incompressible dynamic pressure ½ρV² larger or smaller than the exact compressible impact pressure (P₀ − P)?',
          options: [
            'Larger by ~6%',
            'Smaller by ~6%',
            'Identical until M = 1.0',
            'Smaller by ~50%',
          ],
          correctIndex: 1,
          explanation:
            'Compressibility squeezes more pressure rise into deceleration: (P₀ − P)/P ≈ ½γM²(1 + M²/4 + ...), so ½ρV² underpredicts impact pressure by ~6% at M = 0.5.',
          scenarioLabel: 'Test M = 0.5',
          scenarioParams: { mach: 0.5, showIncompressible: true },
        },
        {
          id: 'stag-q2',
          prompt:
            'Across a steady adiabatic normal shock wave, what happens to stagnation temperature T₀ and stagnation pressure P₀?',
          options: [
            'Both T₀ and P₀ increase',
            'T₀ stays constant while P₀ drops due to entropy generation',
            'P₀ stays constant while T₀ drops',
            'Both T₀ and P₀ drop',
          ],
          correctIndex: 1,
          explanation:
            'A stationary shock does no work and exchanges no external heat (T₀₂ = T₀₁), but irreversible entropy production lowers P₀₂ < P₀₁.',
          scenarioLabel: 'Load M = 2.0',
          scenarioParams: { mach: 2.0 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 3: Isentropic stagnation properties and total conditions.',
        },
        {
          citation: 'NACA Report 1135 — Equations, Tables, and Charts for Compressible Flow',
          detail: 'Standard compressible Pitot and stagnation tables.',
        },
      ]}
      validationSummary="Isentropic T₀/T, P₀/P, ρ₀/ρ and compressibility error verified against NACA 1135 in Vitest."
    />
  );
}
