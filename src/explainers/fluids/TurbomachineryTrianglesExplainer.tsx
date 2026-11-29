import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveEulerTurbomachine } from '@/physics/fluids/hydrostaticsAndMachines';

interface PumpParams extends Record<string, number | boolean | string> {
  beta2Deg: number;
  rpm: number;
  flowM3S: number;
  r2M: number;
}

const SCHEMA: ParamSchema<PumpParams> = {
  beta2Deg: { type: 'number', default: 35, min: 20, max: 140, step: 5 },
  rpm: { type: 'number', default: 1450, min: 800, max: 2400, step: 50 },
  flowM3S: { type: 'number', default: 0.04, min: 0.01, max: 0.1, step: 0.005 },
  r2M: { type: 'number', default: 0.15, min: 0.1, max: 0.25, step: 0.01 },
};

const PRESETS: ScenarioPreset<PumpParams>[] = [
  {
    id: 'backward-stable',
    label: 'Backward-Curved Pump (β₂ = 35°, Drooping H–Q)',
    params: { beta2Deg: 35, rpm: 1450, flowM3S: 0.04, r2M: 0.15 },
  },
  {
    id: 'radial-flat',
    label: 'Radial Vanes (β₂ = 90°, Constant Head)',
    params: { beta2Deg: 90, rpm: 1450, flowM3S: 0.04, r2M: 0.15 },
  },
  {
    id: 'forward-rising',
    label: 'Forward-Curved Blades (β₂ = 125°, Overload Risk)',
    params: { beta2Deg: 125, rpm: 1450, flowM3S: 0.04, r2M: 0.15 },
  },
];

export function TurbomachineryTrianglesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const pm = useMemo(
    () => solveEulerTurbomachine(params.r2M, 0.025, params.rpm, params.flowM3S, params.beta2Deg),
    [params.beta2Deg, params.flowM3S, params.r2M, params.rpm],
  );

  // Velocity triangle SVG scaled to u2 baseline
  const ox = 110;
  const oy = 175;
  const maxV = Math.max(pm.u2Ms, pm.vw2Ms, pm.v2Ms, 15);
  const vScale = 230 / maxV;
  const uEndX = ox + pm.u2Ms * vScale;
  const apexX = ox + pm.vw2Ms * vScale;
  const apexY = oy - pm.vf2Ms * vScale;

  const regime =
    pm.bladeType === 'backward'
      ? {
          label: `Backward-Curved (β₂ = ${pm.beta2Deg}° < 90°): Drooping H–Q & High Reaction R = ${pm.degreeOfReaction.toFixed(2)}`,
          tone: 'expansion' as const,
        }
      : pm.bladeType === 'radial'
        ? {
            label: 'Radial Impeller (β₂ = 90°): Flat H–Q Curve (V_w2 = u₂)',
            tone: 'signal' as const,
          }
        : {
            label: `Forward-Curved (β₂ = ${pm.beta2Deg}° > 90°): Rising H–Q Overload Risk & Lower R = ${pm.degreeOfReaction.toFixed(2)}`,
            tone: 'shock' as const,
          };

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics"
      title="Turbomachinery Velocity Triangles & Euler Head"
      tagline="Watch blade exit angle β₂ tilt the relative vector V_r2—directly controlling tangential whirl V_w2, Euler Head H_e = u₂V_w2/g, and whether H–Q curves droop safely or overload."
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
            label="Blade Exit Angle"
            symbol="β₂"
            value={params.beta2Deg}
            min={20}
            max={140}
            step={5}
            unit="°"
            onChange={(v) => setParam('beta2Deg', v)}
          />
          <ParameterSlider
            label="Impeller Speed"
            symbol="N"
            value={params.rpm}
            min={800}
            max={2400}
            step={50}
            unit="rpm"
            onChange={(v) => setParam('rpm', v)}
          />
          <ParameterSlider
            label="Volumetric Flow Rate"
            symbol="Q"
            value={params.flowM3S}
            min={0.01}
            max={0.1}
            step={0.005}
            unit="m³/s"
            precision={3}
            onChange={(v) => setParam('flowM3S', v)}
          />
          <ParameterSlider
            label="Impeller Outer Radius"
            symbol="r₂"
            value={params.r2M}
            min={0.1}
            max={0.25}
            step={0.01}
            unit="m"
            precision={2}
            onChange={(v) => setParam('r2M', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Outlet velocity triangle u2, Vr2, V2, Vw2, and Vf2"
        >
          {/* Baseline whirl axis */}
          <line
            x1="60"
            y1={oy}
            x2="540"
            y2={oy}
            stroke="var(--border-subtle)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* u2 vector */}
          <line
            x1={ox}
            y1={oy}
            x2={uEndX}
            y2={oy}
            stroke="var(--phys-theory)"
            strokeWidth="3"
            markerEnd="url(#arrow-theory)"
          />
          <text
            x={0.5 * (ox + uEndX)}
            y={oy + 18}
            textAnchor="middle"
            fill="var(--phys-theory)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            u₂ = {pm.u2Ms.toFixed(1)} m/s
          </text>

          {/* Absolute velocity V2 */}
          <line
            x1={ox}
            y1={oy}
            x2={apexX}
            y2={apexY}
            stroke="var(--phys-expansion)"
            strokeWidth="2.8"
            markerEnd="url(#arrow-expansion)"
          />
          <text
            x={0.5 * (ox + apexX) - 18}
            y={0.5 * (oy + apexY) - 6}
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            V₂ = {pm.v2Ms.toFixed(1)}
          </text>

          {/* Relative velocity Vr2 */}
          <line
            x1={uEndX}
            y1={oy}
            x2={apexX}
            y2={apexY}
            stroke="var(--phys-shock)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x={0.5 * (uEndX + apexX) + 14}
            y={0.5 * (oy + apexY) - 4}
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            V_r2 (β₂={pm.beta2Deg}°)
          </text>

          {/* Radial flow component Vf2 */}
          <line
            x1={apexX}
            y1={oy}
            x2={apexX}
            y2={apexY}
            stroke="var(--phys-signal)"
            strokeDasharray="4 3"
            strokeWidth="1.8"
          />
          <text
            x={apexX + 6}
            y={oy - 8}
            fill="var(--phys-signal)"
            fontSize="10"
            fontFamily="monospace"
          >
            V_f2={pm.vf2Ms.toFixed(1)} | V_w2={pm.vw2Ms.toFixed(1)}
          </text>

          <text
            x="16"
            y="24"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Euler Exit Triangle: V⃗₂ = u⃗₂ + V⃗_r2 • Euler Head H_e = {pm.eulerHeadM.toFixed(1)} m •
            Shaft Power = {pm.powerKw.toFixed(1)} kW
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Ideal Head–Flow Characteristic H_e(Q/Q₀) by Blade Exit Angle β₂"
          xLabel="Flow Ratio Q / Q_design [-]"
          yLabel="Euler Head H_e [m]"
          series={[
            {
              id: 'hq',
              label: `${pm.bladeType.toUpperCase()} Impeller (β₂ = ${pm.beta2Deg}°)`,
              points: pm.hqCurve.map((p) => ({ x: p.flowRatio, y: p.headM })),
              color:
                pm.bladeType === 'backward'
                  ? 'var(--phys-expansion)'
                  : pm.bladeType === 'radial'
                    ? 'var(--phys-signal)'
                    : 'var(--phys-shock)',
            },
          ]}
          markers={[
            {
              x: 1.0,
              y: pm.eulerHeadM,
              label: `H_e=${pm.eulerHeadM.toFixed(1)}m`,
              color: 'var(--phys-critical)',
            },
          ]}
          xDomain={[0, 1.8]}
        />
      }
      telemetry={[
        {
          label: 'Euler Head',
          symbol: 'H_e',
          value: pm.eulerHeadM.toFixed(2),
          unit: 'm',
          tone: 'expansion',
        },
        {
          label: 'Tip Speed u₂',
          symbol: 'u₂',
          value: pm.u2Ms.toFixed(1),
          unit: 'm/s',
          tone: 'theory',
        },
        {
          label: 'Whirl V_w2',
          symbol: 'V_w2',
          value: pm.vw2Ms.toFixed(1),
          unit: 'm/s',
          tone: 'signal',
        },
        {
          label: 'Reaction R',
          symbol: 'R',
          value: pm.degreeOfReaction.toFixed(3),
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Ideal pump head comes directly from angular momentum change across the impeller:{' '}
            <strong>H_e = (u₂ V_w2 − u₁ V_w1) / g</strong>. Because tangential whirl equals{' '}
            <strong>V_w2 = u₂ − V_f2 cot(β₂)</strong>, blade angle β₂ dictates the entire H–Q slope!
          </p>
          <p>
            Standard industrial pumps use <strong>backward-curved blades (β₂ &lt; 45°)</strong>:{' '}
            cot(β₂) &gt; 0 causes Head to droop cleanly with flow, keeping power bounded and static
            pressure conversion (Degree of Reaction R &gt; 0.5) high without diffuser losses!
          </p>
        </>
      }
      equations={[
        {
          title: 'Euler Turbomachine Equation (Zero Inlet Whirl)',
          symbolicLatex:
            'H_e = \\frac{u_2 V_{w2}}{g} = \\frac{u_2(u_2 - V_{f2}\\cot\\beta_2)}{g}, \\qquad R = 1 - \\frac{V_{w2}}{2 u_2}',
          liveLatex: `H_e = \\frac{${pm.u2Ms.toFixed(1)} \\times ${pm.vw2Ms.toFixed(1)}}{9.807} = ${pm.eulerHeadM.toFixed(2)}\\text{ m}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Degree of Reaction R > 0.5 Only for Backward-Curved Vanes',
          explanation:
            'When β₂ < 90°, V_w2 < u₂ so V_w2/(2u₂) < 0.5 and R = 1 − V_w2/(2u₂) > 0.5, converting most impeller work directly into static pressure.',
          latex: '\\beta_2 < 90^\\circ \\implies V_{w2} < u_2 \\implies R > 0.5',
        },
      ]}
      assumptions={[
        {
          title: 'Inviscid Infinite-Blade Euler Flow (Zero Slip Factor)',
          detail: 'Assumes fluid exits smoothly at geometric vane angle β₂ with zero inlet swirl.',
          breaksWhen:
            'Finite blade counts cause flow slip (Stodola / Wiesner slip factor σ < 1), lowering true V_w2.',
        },
      ]}
      applications={[
        {
          title: 'Centrifugal Pumps, Fans & Steam/Gas Turbine Stages',
          domain: 'Fluid Machinery',
          description:
            'Backward-curved centrifugal fans & water pumps avoid motor overloading at open discharge valves.',
        },
      ]}
      questions={[
        {
          id: 'tm-q1',
          prompt:
            'GATE NAT: A radial-vaned centrifugal impeller (β₂ = 90°) rotates with tip speed u₂ = 22.0 m/s and zero inlet swirl. Compute ideal Euler head H_e (in m) using g = 9.80665 m/s².',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 49.35, tolerancePct: 2.0, unit: 'm' },
          explanation:
            'At β₂ = 90°, cot(90°) = 0 so V_w2 = u₂ = 22.0 m/s. Therefore H_e = u₂² / g = 484 / 9.80665 = 49.35 m.',
          scenarioLabel: 'Load Radial Vanes β₂ = 90°',
          scenarioParams: { beta2Deg: 90, rpm: 1401, flowM3S: 0.04, r2M: 0.15 },
        },
      ]}
      references={[
        {
          citation: 'S. M. Yahya, Turbines, Compressors and Fans (GATE Standard)',
          detail: 'Chapters 3 & 10: Euler Equation, Velocity Triangles, and Degree of Reaction.',
        },
      ]}
      validationSummary="Verified backward/radial/forward Euler velocity triangle closure and degree of reaction R = 1 − V_w2/(2u₂) in Vitest."
    />
  );
}
