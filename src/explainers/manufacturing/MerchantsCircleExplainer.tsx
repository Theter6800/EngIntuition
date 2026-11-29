import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveMerchantCutting } from '@/physics/manufacturing/materialsAndCutting';

interface CutParams extends Record<string, number | boolean | string> {
  rakeDeg: number;
  frictionDeg: number;
  chipRatioR: number;
  cuttingVelocityMMin: number;
  taylorExponentN: number;
}

const SCHEMA: ParamSchema<CutParams> = {
  rakeDeg: { type: 'number', default: 10, min: -10, max: 25, step: 5 },
  frictionDeg: { type: 'number', default: 25, min: 15, max: 40, step: 2.5 },
  chipRatioR: { type: 'number', default: 0.5, min: 0.25, max: 0.75, step: 0.05 },
  cuttingVelocityMMin: { type: 'number', default: 90, min: 30, max: 180, step: 10 },
  taylorExponentN: { type: 'number', default: 0.25, min: 0.15, max: 0.45, step: 0.05 },
};

const PRESETS: ScenarioPreset<CutParams>[] = [
  {
    id: 'carbide-turning',
    label: 'Positive-Rake Carbide (α = 10°, V = 90 m/min)',
    params: {
      rakeDeg: 10,
      frictionDeg: 25,
      chipRatioR: 0.5,
      cuttingVelocityMMin: 90,
      taylorExponentN: 0.25,
    },
  },
  {
    id: 'zero-rake-heavy',
    label: 'Zero-Rake Roughing (Lower Shear Angle φ)',
    params: {
      rakeDeg: 0,
      frictionDeg: 32.5,
      chipRatioR: 0.35,
      cuttingVelocityMMin: 70,
      taylorExponentN: 0.25,
    },
  },
  {
    id: 'high-speed-burn',
    label: 'High-Speed Carbide Burn (V = 180 → Short Life)',
    params: {
      rakeDeg: 15,
      frictionDeg: 22.5,
      chipRatioR: 0.55,
      cuttingVelocityMMin: 180,
      taylorExponentN: 0.25,
    },
  },
];

export function MerchantsCircleExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const cut = useMemo(
    () =>
      solveMerchantCutting(
        params.rakeDeg,
        params.frictionDeg,
        params.chipRatioR,
        params.cuttingVelocityMMin,
        params.taylorExponentN,
      ),
    [
      params.chipRatioR,
      params.cuttingVelocityMMin,
      params.frictionDeg,
      params.rakeDeg,
      params.taylorExponentN,
    ],
  );

  const regime = {
    label: `Shear φ = ${cut.shearAngleDeg.toFixed(1)}° (Merchant Opt ${cut.merchantOptimalPhiDeg.toFixed(1)}°) • F_c = ${cut.cuttingForceFcN.toFixed(0)} N`,
    tone:
      Math.abs(cut.shearAngleDeg - cut.merchantOptimalPhiDeg) < 5
        ? ('expansion' as const)
        : ('signal' as const),
  };

  // Merchant Circle centered midway from (0,0) to (Fc, Ft) mapped nicely into SVG
  const ox = 340;
  const oy = 96;
  const fScale = 180 / Math.max(800, cut.resultantForceN);
  const rxEnd = ox - cut.cuttingForceFcN * fScale;
  const ryEnd = oy + cut.thrustForceFtN * fScale;
  const cx = 0.5 * (ox + rxEnd);
  const cy = 0.5 * (oy + ryEnd);
  const radPx = 0.5 * cut.resultantForceN * fScale;

  return (
    <ExplainerShell
      subjectId="manufacturing-materials"
      subjectTitle="Manufacturing & Engineering Materials"
      title="Metal Cutting (Merchant’s Circle) & Taylor Tool Life"
      tagline="Inscribe cutting force F_c, thrust F_t, shear force F_s, and rake friction F inside Merchant’s resultant circle R—and watch cutting speed V collapse tool life via V T^n = C."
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
            label="Tool Rake Angle"
            symbol="α"
            value={params.rakeDeg}
            min={-10}
            max={25}
            step={5}
            unit="°"
            onChange={(v) => setParam('rakeDeg', v)}
          />
          <ParameterSlider
            label="Chip Thickness Ratio"
            symbol="r = t/t_c"
            value={params.chipRatioR}
            min={0.25}
            max={0.75}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('chipRatioR', v)}
          />
          <ParameterSlider
            label="Friction Angle"
            symbol="β = atan μ"
            value={params.frictionDeg}
            min={15}
            max={40}
            step={2.5}
            unit="°"
            precision={1}
            onChange={(v) => setParam('frictionDeg', v)}
          />
          <ParameterSlider
            label="Cutting Speed (VT^n=220)"
            symbol="V"
            value={params.cuttingVelocityMMin}
            min={30}
            max={180}
            step={10}
            unit="m/min"
            onChange={(v) => setParam('cuttingVelocityMMin', v)}
          />
          <ParameterSlider
            label="Taylor Exponent"
            symbol="n"
            value={params.taylorExponentN}
            min={0.15}
            max={0.45}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('taylorExponentN', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Merchant force circle showing R diameter, cutting force Fc, and thrust force Ft"
        >
          <circle
            cx={cx}
            cy={cy}
            r={radPx}
            fill="var(--phys-signal)"
            fillOpacity="0.1"
            stroke="var(--phys-signal)"
            strokeDasharray="4 4"
            strokeWidth="1.6"
          />
          {/* Fc horizontal */}
          <line
            x1={ox}
            y1={oy}
            x2={rxEnd}
            y2={oy}
            stroke="var(--phys-expansion)"
            strokeWidth="2.8"
            markerEnd="url(#arrow-expansion)"
          />
          <text
            x={cx}
            y={oy - 8}
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            F_c = {cut.cuttingForceFcN.toFixed(0)} N
          </text>
          {/* Ft vertical */}
          <line
            x1={rxEnd}
            y1={oy}
            x2={rxEnd}
            y2={ryEnd}
            stroke="var(--phys-critical)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-critical)"
          />
          <text
            x={rxEnd - 10}
            y={cy + 8}
            textAnchor="end"
            fill="var(--phys-critical)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            F_t = {cut.thrustForceFtN.toFixed(0)} N
          </text>
          {/* Resultant R diameter */}
          <line
            x1={ox}
            y1={oy}
            x2={rxEnd}
            y2={ryEnd}
            stroke="var(--phys-shock)"
            strokeWidth="2.6"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x={cx + 8}
            y={cy + 14}
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            R = {cut.resultantForceN.toFixed(0)} N
          </text>

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Shear Plane φ = {cut.shearAngleDeg.toFixed(1)}° • F_s = {cut.shearForceN.toFixed(0)} N •
            Taylor Life T = {cut.taylorToolLifeMin.toFixed(1)} min
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Minimum-Energy Principle: Cutting Force F_c vs. Shear Plane Angle φ"
          xLabel="Shear Angle φ [deg]"
          yLabel="Main Cutting Force F_c [N]"
          series={[
            {
              id: 'fc-phi',
              label: 'F_c(φ)',
              points: cut.phiCurve.map((p) => ({ x: p.phiDeg, y: p.fcN })),
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: cut.shearAngleDeg,
              y: cut.cuttingForceFcN,
              label: `φ=${cut.shearAngleDeg.toFixed(1)}°`,
              color: 'var(--phys-shock)',
            },
          ]}
          referenceLines={[
            {
              axis: 'x',
              value: cut.merchantOptimalPhiDeg,
              label: `Merchant φ*=${cut.merchantOptimalPhiDeg.toFixed(1)}°`,
              color: 'var(--phys-theory)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Cutting Force',
          symbol: 'F_c',
          value: cut.cuttingForceFcN.toFixed(0),
          unit: 'N',
          tone: 'expansion',
        },
        {
          label: 'Thrust Force',
          symbol: 'F_t',
          value: cut.thrustForceFtN.toFixed(0),
          unit: 'N',
          tone: 'critical',
        },
        {
          label: 'Shear Angle',
          symbol: 'φ',
          value: cut.shearAngleDeg.toFixed(1),
          unit: 'deg',
          tone: 'signal',
        },
        {
          label: 'Taylor Life T',
          symbol: 'T',
          value: cut.taylorToolLifeMin.toFixed(1),
          unit: 'min',
          tone: 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            By Thales’s theorem, every orthogonal force pair—dynamometer (F_c, F_t), shear plane
            (F_s, F_n), and tool rake face (F, N)—shares the{' '}
            <strong>same resultant vector R as its circle diameter</strong>! Raising rake angle α or
            cutting lubricant (smaller β) increases shear angle φ, thinning the shear zone and
            slashing cutting power F_c V.
          </p>
          <p>
            Meanwhile, Taylor’s law <strong>V T^n = C</strong> is extraordinarily sensitive to
            velocity: doubling cutting speed with carbide (n = 0.25) shrinks tool life by{' '}
            <strong>2⁴ = 16×</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Shear Angle, Merchant Minimum-Energy & Taylor Tool Life',
          symbolicLatex:
            '\\tan\\phi = \\frac{r\\cos\\alpha}{1 - r\\sin\\alpha}, \\qquad 2\\phi + \\beta - \\alpha = 90^\\circ, \\qquad V T^n = C',
          liveLatex: `\\phi = ${cut.shearAngleDeg.toFixed(1)}^\\circ, \\quad F_c = ${cut.cuttingForceFcN.toFixed(0)}\\text{ N}, \\quad T = ${cut.taylorToolLifeMin.toFixed(1)}\\text{ min}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Merchant Predicts φ = 45° + α/2 − β/2',
          explanation:
            'Minimizing cutting force F_c = τ_s b t cos(β−α) / [sinφ cos(φ+β−α)] with respect to φ sets sin(2φ + β − α) = 1 ⇒ 2φ + β − α = 90°.',
          latex: '\\frac{dF_c}{d\\phi} = 0 \\implies 2\\phi + \\beta - \\alpha = 90^\\circ',
        },
      ]}
      assumptions={[
        {
          title: 'Continuous Type-2 Chip Without Built-Up Edge (BUE)',
          detail: 'Uses pure plane-strain orthogonal cutting with constant shear strength τ_s.',
          breaksWhen: 'Brittle cast iron forms discontinuous chips or slow speeds form BUE.',
        },
      ]}
      applications={[
        {
          title: 'CNC Turning Speed Optimization & Dynamometer Force Balancing',
          domain: 'Machining & Production',
          description:
            'Shops balance cutting speed against tool-change time using Taylor optimal life T_opt = (1/n − 1)(t_change + cost_tool/cost_mach).',
        },
      ]}
      questions={[
        {
          id: 'mc-q1',
          prompt:
            'GATE NAT: In an orthogonal cut, rake angle α = 10° and friction angle β = 30°. According to Merchant’s minimum-energy theory, compute shear plane angle φ (in deg).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 35, toleranceAbs: 0.5, unit: 'deg' },
          explanation:
            'Merchant relation: 2φ + β − α = 90° ⇒ 2φ = 90° + 10° − 30° = 70° ⇒ φ = 35.0°.',
          scenarioLabel: 'Load Carbide Preset',
          scenarioParams: {
            rakeDeg: 10,
            frictionDeg: 25,
            chipRatioR: 0.5,
            cuttingVelocityMMin: 90,
            taylorExponentN: 0.25,
          },
        },
      ]}
      references={[
        {
          citation: 'Amitabha Ghosh & Asok Kumar Mallik, Manufacturing Science (GATE Standard)',
          detail: 'Chapter 4: Mechanics of Metal Cutting & Tool Wear.',
        },
      ]}
      validationSummary="Verified Merchant orthogonal vector triangle identity R² = Fc² + Ft² = F² + N² in Vitest."
    />
  );
}
