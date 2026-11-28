import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { prandtlMeyerNuRad, solveExpansionFan } from '@/physics/compressible/prandtlMeyer';

interface PrandtlParams extends Record<string, number | boolean | string> {
  m1: number;
  turnAngleDeg: number;
  gamma: number;
}

const SCHEMA: ParamSchema<PrandtlParams> = {
  m1: { type: 'number', default: 1.5, min: 1.0, max: 4.5, step: 0.05 },
  turnAngleDeg: { type: 'number', default: 15, min: 1, max: 45, step: 0.5 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
};

const PRESETS: ScenarioPreset<PrandtlParams>[] = [
  {
    id: 'gentle',
    label: 'Mild Corner (M₁ = 1.5, θ = 10°)',
    params: { m1: 1.5, turnAngleDeg: 10, gamma: 1.4 },
  },
  {
    id: 'classic',
    label: 'Classic Fan (M₁ = 1.5, θ = 15°)',
    params: { m1: 1.5, turnAngleDeg: 15, gamma: 1.4 },
  },
  {
    id: 'sonic-start',
    label: 'Sonic Start (M₁ = 1.0, θ = 26.4°)',
    params: { m1: 1.0, turnAngleDeg: 26.4, gamma: 1.4 },
  },
  {
    id: 'strong-turn',
    label: 'Deep Expansion (M₁ = 2.0, θ = 35°)',
    params: { m1: 2.0, turnAngleDeg: 35, gamma: 1.4 },
  },
];

export function PrandtlMeyerExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fan = useMemo(
    () => solveExpansionFan(params.m1, params.turnAngleDeg, params.gamma),
    [params.gamma, params.m1, params.turnAngleDeg],
  );

  const nuCurve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 120; i += 1) {
      const m = 1 + (i / 120) * 7;
      pts.push({ x: m, y: (prandtlMeyerNuRad(m, params.gamma) * 180) / Math.PI });
    }
    return pts;
  }, [params.gamma]);

  // SVG corner at (200, 115)
  const cx = 200;
  const cy = 115;
  const thetaRad = (params.turnAngleDeg * Math.PI) / 180;
  const wallEndX = cx + 360 * Math.cos(thetaRad);
  const wallEndY = cy + 360 * Math.sin(thetaRad);

  // Fan rays from forwardRayDeg to rearRayDeg
  const rayCount = 7;
  const startDeg = fan.forwardRayDeg;
  const endDeg = fan.rearRayDeg ?? -params.turnAngleDeg;
  const rays = Array.from({ length: rayCount }, (_, idx) => {
    const t = idx / (rayCount - 1);
    const angleDeg = startDeg + t * (endDeg - startDeg);
    const rad = (angleDeg * Math.PI) / 180;
    const len = 185;
    return {
      x2: cx + len * Math.cos(rad),
      y2: cy - len * Math.sin(rad),
      isBoundary: idx === 0 || idx === rayCount - 1,
    };
  });

  const regime = fan.reachedVacuumLimit
    ? { label: 'Vacuum Expansion Limit (M₂ → ∞)', tone: 'critical' as const }
    : {
        label: `Isentropic Acceleration: M₁ = ${params.m1.toFixed(2)} → M₂ = ${fan.M2?.toFixed(2)}`,
        tone: 'expansion' as const,
      };

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Prandtl–Meyer Expansion Fan"
      tagline="Turn supersonic flow away from itself around a convex corner and watch Mach waves spread the expansion smoothly and isentropically."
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
            min={1.0}
            max={4.5}
            step={0.05}
            onChange={(v) => setParam('m1', v)}
          />
          <ParameterSlider
            label="Convex Turn Angle"
            symbol="θ"
            value={params.turnAngleDeg}
            min={1}
            max={45}
            step={0.5}
            unit="deg"
            precision={1}
            onChange={(v) => setParam('turnAngleDeg', v)}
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
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Prandtl-Meyer expansion fan around convex corner"
        >
          {/* Wall polygon */}
          <polygon
            points={`20,${cy} ${cx},${cy} ${wallEndX},${wallEndY} ${wallEndX},240 20,240`}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* Fan Mach rays */}
          {rays.map((ray, i) => (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={ray.x2}
              y2={ray.y2}
              stroke={ray.isBoundary ? 'var(--phys-expansion)' : 'var(--phys-signal)'}
              strokeWidth={ray.isBoundary ? 2.2 : 1.2}
              strokeDasharray={ray.isBoundary ? undefined : '4 3'}
            />
          ))}

          {/* Incoming streamline */}
          <line
            x1="35"
            y1={cy - 44}
            x2={cx - 10}
            y2={cy - 44}
            stroke="var(--phys-signal)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-signal)"
          />
          {/* Downstream deflected streamline */}
          <line
            x1={cx + 95}
            y1={cy - 22}
            x2={cx + 95 + 115 * Math.cos(thetaRad)}
            y2={cy - 22 + 115 * Math.sin(thetaRad)}
            stroke="var(--phys-expansion)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-expansion)"
          />

          <text
            x="28"
            y="34"
            fill="var(--phys-signal)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            M₁ = {params.m1.toFixed(2)} (ν₁ = {fan.nu1Deg.toFixed(1)}°)
          </text>
          <text x="28" y="52" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            Forward Mach ray μ₁ = {fan.mu1Deg.toFixed(1)}°
          </text>
          <text
            x="340"
            y="40"
            fill="var(--phys-expansion)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            {fan.M2 !== null
              ? `M₂ = ${fan.M2.toFixed(2)} (ν₂ = ${fan.nu2Deg.toFixed(1)}°)`
              : 'M₂ → ∞ (Vacuum)'}
          </text>
          <text
            x={cx + 30}
            y={cy + 36}
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="monospace"
          >
            θ = {params.turnAngleDeg.toFixed(1)}°
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Prandtl–Meyer Function ν(M) = ∫ √(M²−1) / (1 + ½(γ−1)M²) dM/M"
          xLabel="Mach Number M [-]"
          yLabel="Prandtl–Meyer Angle ν(M) [deg]"
          series={[{ id: 'nu', label: 'ν(M)', points: nuCurve, color: 'var(--phys-signal)' }]}
          referenceLines={[
            {
              axis: 'y',
              value: fan.nuMaxDeg,
              label: `ν_max = ${fan.nuMaxDeg.toFixed(1)}°`,
              color: 'var(--phys-theory)',
            },
          ]}
          markers={[
            {
              x: params.m1,
              y: fan.nu1Deg,
              label: `State 1 (M₁=${params.m1.toFixed(2)})`,
              color: 'var(--phys-signal)',
            },
            ...(fan.M2 !== null && fan.M2 <= 8
              ? [
                  {
                    x: fan.M2,
                    y: fan.nu2Deg,
                    label: `State 2 (M₂=${fan.M2.toFixed(2)})`,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
          ]}
          xDomain={[1, 8]}
        />
      }
      telemetry={[
        {
          label: 'Downstream Mach',
          symbol: 'M₂',
          value: fan.M2 !== null ? fan.M2.toFixed(3) : '∞',
          tone: 'expansion',
          sublabel: 'Accelerates (M₂ > M₁)',
        },
        {
          label: 'Pressure Ratio',
          symbol: 'P₂/P₁',
          value: fan.p2OverP1 !== null ? fan.p2OverP1.toFixed(4) : '0',
          tone: 'signal',
          sublabel: 'Static P drops',
        },
        {
          label: 'Temp Ratio',
          symbol: 'T₂/T₁',
          value: fan.T2OverT1 !== null ? fan.T2OverT1.toFixed(4) : '0',
        },
        {
          label: 'Total P Ratio',
          symbol: 'P₀₂/P₀₁',
          value: '1.0000',
          tone: 'expansion',
          sublabel: 'Strictly isentropic!',
        },
      ]}
      intuition={
        <>
          <p>
            Unlike compression—which steepens waves into a sudden shock—expansion spreads Mach waves
            apart as downstream flow speeds up. Because each infinitesimal turn dθ across a Mach
            wave is reversible and adiabatic, the entire fan is{' '}
            <strong>strictly isentropic (Δs = 0, P₀₂ = P₀₁)</strong>.
          </p>
          <p>
            Notice how clean the math becomes: turning a supersonic flow by θ simply adds θ to the
            Prandtl–Meyer angle: <strong>ν(M₂) = ν(M₁) + θ</strong>.
          </p>
        </>
      }
      equations={[
        {
          title: 'Prandtl–Meyer Turning Law',
          symbolicLatex: '\\nu(M_2) = \\nu(M_1) + \\theta',
          liveLatex: `\\nu(M_2) = ${fan.nu1Deg.toFixed(2)}^\\circ + ${params.turnAngleDeg.toFixed(1)}^\\circ = ${fan.nu2Deg.toFixed(2)}^\\circ \\implies M_2 = ${fan.M2 !== null ? fan.M2.toFixed(3) : '\\infty'}`,
        },
        {
          title: 'Prandtl–Meyer Function',
          symbolicLatex:
            '\\nu(M) = \\sqrt{\\frac{\\gamma+1}{\\gamma-1}}\\arctan\\sqrt{\\frac{\\gamma-1}{\\gamma+1}(M^2-1)} - \\arctan\\sqrt{M^2-1}',
        },
      ]}
      derivations={[
        {
          title: 'Infinitesimal Mach Wave Turning Differential',
          explanation:
            'Across an infinitesimal Mach wave at angle μ = arcsin(1/M), geometry relates turning dθ to speed change dV/V via dθ = √(M² − 1) dV/V. Substituting adiabatic dV/V in terms of dM/M and integrating from M = 1 gives ν(M).',
          latex:
            'd\\theta = \\frac{\\sqrt{M^2 - 1}}{1 + \\frac{\\gamma-1}{2}M^2}\\,\\frac{dM}{M} \\implies \\theta = \\nu(M_2) - \\nu(M_1)',
        },
      ]}
      assumptions={[
        {
          title: 'Supersonic Inviscid Steady Flow (M₁ ≥ 1)',
          detail: 'Requires real Mach waves (M ≥ 1).',
          breaksWhen: 'Boundary-layer separation can occur on very sharp corners at low pressure.',
        },
      ]}
      applications={[
        {
          title: 'Supersonic Diamond Airfoil Lift & Drag',
          domain: 'Aerodynamics',
          description:
            'Shock-expansion theory pairs oblique shocks on compression faces with Prandtl–Meyer expansion fans on leeward faces to compute exact supersonic lift and wave drag.',
        },
        {
          title: 'Underexpanded Rocket Plumes',
          domain: 'Propulsion',
          description:
            'When nozzle exit pressure exceeds ambient pressure (Pₑ > P_a), a Prandtl–Meyer fan forms at the nozzle lip, flaring the exhaust plume outward.',
        },
      ]}
      questions={[
        {
          id: 'pm-q1',
          prompt:
            'As supersonic flow passes through a Prandtl–Meyer expansion fan, what happens to total pressure P₀ and static pressure P?',
          options: [
            'Both P₀ and P drop',
            'P₀ remains constant while static P drops and Mach increases',
            'P₀ drops while static P rises',
            'Both P₀ and static P rise',
          ],
          correctIndex: 1,
          explanation:
            'Expansion fans are continuous and isentropic (P₀₂ = P₀₁), converting enthalpy/static pressure into higher kinetic energy (M₂ > M₁).',
          scenarioLabel: 'Load Classic Fan',
          scenarioParams: { m1: 1.5, turnAngleDeg: 15 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 4: Prandtl–Meyer expansion waves.',
        },
      ]}
      validationSummary="Verified ν(2.0) = 26.3798° and ν_max = 130.454° (γ=1.4) against NACA 1135 in Vitest."
    />
  );
}
