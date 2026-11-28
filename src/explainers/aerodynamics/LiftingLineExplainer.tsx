import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveLiftingLine, type WingPlanform } from '@/physics/aerodynamics/liftingLine';

interface WingParams extends Record<string, number | boolean | string> {
  planform: WingPlanform;
  aspectRatio: number;
  taperRatio: number;
  alphaRootDeg: number;
  twistDeg: number;
  cd0: number;
  plotMode: 'spanwise' | 'polar';
}

const SCHEMA: ParamSchema<WingParams> = {
  planform: { type: 'string', default: 'tapered', options: ['elliptic', 'tapered'] },
  aspectRatio: { type: 'number', default: 8.0, min: 3.5, max: 18.0, step: 0.5 },
  taperRatio: { type: 'number', default: 0.5, min: 0.2, max: 1.0, step: 0.05 },
  alphaRootDeg: { type: 'number', default: 6.0, min: 1.0, max: 12.0, step: 0.5 },
  twistDeg: { type: 'number', default: -2.0, min: -6.0, max: 2.0, step: 0.5 },
  cd0: { type: 'number', default: 0.018, min: 0.008, max: 0.04, step: 0.002 },
  plotMode: { type: 'string', default: 'spanwise', options: ['spanwise', 'polar'] },
};

const PRESETS: ScenarioPreset<WingParams>[] = [
  {
    id: 'spitfire-elliptic',
    label: 'Elliptic Spitfire Ideal (e = 1.00)',
    params: {
      planform: 'elliptic',
      aspectRatio: 7.0,
      taperRatio: 1.0,
      alphaRootDeg: 6.0,
      twistDeg: 0,
      cd0: 0.018,
    },
  },
  {
    id: 'sailplane-high-ar',
    label: 'High-AR Sailplane (AR = 18)',
    params: {
      planform: 'tapered',
      aspectRatio: 18.0,
      taperRatio: 0.45,
      alphaRootDeg: 5.0,
      twistDeg: -1.5,
      cd0: 0.012,
    },
  },
  {
    id: 'rect-stubby',
    label: 'Rectangular Fighter (AR = 4.5, λ = 1)',
    params: {
      planform: 'tapered',
      aspectRatio: 4.5,
      taperRatio: 1.0,
      alphaRootDeg: 8.0,
      twistDeg: 0,
      cd0: 0.022,
    },
  },
];

export function LiftingLineExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const wing = useMemo(
    () =>
      solveLiftingLine(
        params.planform,
        params.aspectRatio,
        params.taperRatio,
        params.alphaRootDeg,
        params.twistDeg,
        params.cd0,
      ),
    [
      params.alphaRootDeg,
      params.aspectRatio,
      params.cd0,
      params.planform,
      params.taperRatio,
      params.twistDeg,
    ],
  );

  // Planform SVG: span centered at x = 300, half-span = 225 px, wing center y = 138
  const halfSpanPx = 225;
  const rootChordPx = 56;
  const wingTopPoints = wing.stations.map((s) => {
    const x = 300 + s.yNorm * halfSpanPx;
    const c = s.chordNorm * rootChordPx * 0.75;
    return `${x.toFixed(1)},${(138 - 0.25 * c).toFixed(1)}`;
  });
  const wingBotPoints = [...wing.stations].reverse().map((s) => {
    const x = 300 + s.yNorm * halfSpanPx;
    const c = s.chordNorm * rootChordPx * 0.75;
    return `${x.toFixed(1)},${(138 + 0.75 * c).toFixed(1)}`;
  });
  const planformPoly = [...wingTopPoints, ...wingBotPoints].join(' ');

  // Spanwise Gamma envelope plotted above wing
  const maxG = Math.max(
    0.05,
    ...wing.stations.map((s) => Math.max(s.gammaNorm, s.gammaEllipticNorm)),
  );
  const gammaCurve = wing.stations
    .map((s) => {
      const x = 300 + s.yNorm * halfSpanPx;
      const y = 104 - (s.gammaNorm / maxG) * 70;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const ellipticCurve = wing.stations
    .map((s) => {
      const x = 300 + s.yNorm * halfSpanPx;
      const y = 104 - (s.gammaEllipticNorm / maxG) * 70;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const inducedPct = (wing.cdInduced / Math.max(1e-6, wing.cdTotal)) * 100;
  const regime =
    wing.oswaldEfficiency > 0.992
      ? {
          label: `Optimal Elliptic Loading (e = ${wing.oswaldEfficiency.toFixed(3)})`,
          tone: 'expansion' as const,
        }
      : wing.tipClRatio > 1.05
        ? {
            label: `Tip-Heavy cl(y) Alert (Tip/Root = ${wing.tipClRatio.toFixed(2)} — Add Washout)`,
            tone: 'shock' as const,
          }
        : {
            label: `Finite 3D Wing (e = ${wing.oswaldEfficiency.toFixed(3)}, ${inducedPct.toFixed(0)}% Induced Drag)`,
            tone: 'signal' as const,
          };

  return (
    <ExplainerShell
      subjectId="aerodynamics"
      subjectTitle="Aerodynamics"
      title="Finite Wing Lifting-Line & Induced Drag"
      tagline="Watch wingtip vortices create downwash α_i across the span—tilting lift backward into induced drag C_Di = C_L²/(π e AR)."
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
            label="Planform Geometry"
            value={params.planform}
            options={[
              { value: 'elliptic', label: 'Elliptic' },
              { value: 'tapered', label: 'Tapered / Rect' },
            ]}
            onChange={(v) => setParam('planform', v)}
          />
          <ParameterSlider
            label="Aspect Ratio"
            symbol="AR"
            value={params.aspectRatio}
            min={3.5}
            max={18}
            step={0.5}
            precision={1}
            onChange={(v) => setParam('aspectRatio', v)}
          />
          {params.planform === 'tapered' && (
            <ParameterSlider
              label="Taper Ratio c_t/c_r"
              symbol="λ"
              value={params.taperRatio}
              min={0.2}
              max={1.0}
              step={0.05}
              precision={2}
              onChange={(v) => setParam('taperRatio', v)}
            />
          )}
          <ParameterSlider
            label="Root Angle of Attack"
            symbol="α_root"
            value={params.alphaRootDeg}
            min={1}
            max={12}
            step={0.5}
            unit="°"
            precision={1}
            onChange={(v) => setParam('alphaRootDeg', v)}
          />
          <ParameterSlider
            label="Geometric Washout"
            symbol="Δα_tip"
            value={params.twistDeg}
            min={-6}
            max={2}
            step={0.5}
            unit="°"
            precision={1}
            onChange={(v) => setParam('twistDeg', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'spanwise', label: 'Spanwise Γ & cl(y)' },
              { value: 'polar', label: 'Wing Drag Polar' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Wing planform, spanwise circulation Γ(y), and downwash"
        >
          {/* Elliptic target curve */}
          <polyline
            points={ellipticCurve}
            fill="none"
            stroke="var(--phys-theory)"
            strokeDasharray="4 4"
            strokeWidth="1.6"
          />
          {/* Actual circulation curve */}
          <polyline
            points={gammaCurve}
            fill="none"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
          />
          <line
            x1={300 - halfSpanPx}
            y1="104"
            x2={300 + halfSpanPx}
            y2="104"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />

          {/* Wing planform */}
          <polygon
            points={planformPoly}
            fill="var(--phys-signal)"
            fillOpacity="0.22"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />

          {/* Trailing wingtip vortices */}
          {[300 - halfSpanPx, 300 + halfSpanPx].map((tx, idx) => (
            <g key={idx}>
              <path
                d={`M ${tx} 152 Q ${tx + (idx === 0 ? -10 : 10)} 195 ${tx + (idx === 0 ? 6 : -6)} 228`}
                fill="none"
                stroke="var(--phys-shock)"
                strokeWidth="2.2"
                strokeDasharray="5 3"
                markerEnd="url(#arrow-shock)"
              />
              <circle cx={tx} cy="152" r="4" fill="var(--phys-shock)" />
            </g>
          ))}

          {/* Downwash arrows behind trailing edge */}
          {[-0.6, -0.3, 0, 0.3, 0.6].map((yN) => {
            const x = 300 + yN * halfSpanPx;
            return (
              <line
                key={yN}
                x1={x}
                y1="176"
                x2={x}
                y2="206"
                stroke="var(--phys-critical)"
                strokeWidth="1.6"
                markerEnd="url(#arrow-critical)"
              />
            );
          })}

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Spanwise Circulation Γ(y) (solid) vs Elliptic Ideal (dashed)
          </text>
          <text
            x="300"
            y="232"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="10"
            fontFamily="monospace"
          >
            Downwash w(y) &amp; Tip Vortices → Induced Drag C_Di = {wing.cdInduced.toFixed(4)}
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'spanwise' ? (
          <Plot2D
            title="Spanwise Local Lift Coefficient cl(y) — Root vs. Tip Stall Tendency"
            xLabel="Normalized Span 2y / b [-]"
            yLabel="Local Section cl(y)"
            series={[
              {
                id: 'cl-local',
                label: 'Local Section cl(y)',
                points: wing.stations.map((s) => ({ x: s.yNorm, y: s.clLocal })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'alpha-i',
                label: 'Induced Downwash α_i [deg × 0.2]',
                points: wing.stations.map((s) => ({ x: s.yNorm, y: s.alphaInducedDeg * 0.2 })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            xDomain={[-1, 1]}
          />
        ) : (
          <Plot2D
            title="Finite Wing Drag Polar: Total CD = CD,0 + CL² / (π e AR)"
            xLabel="Total Drag Coefficient CD [-]"
            yLabel="Wing Lift Coefficient CL [-]"
            series={[
              {
                id: 'polar',
                label: `Active Wing (AR=${params.aspectRatio.toFixed(1)}, e=${wing.oswaldEfficiency.toFixed(2)})`,
                points: wing.dragPolar.map((pt) => ({ x: pt.cdTotal, y: pt.cl })),
                color: 'var(--phys-expansion)',
              },
            ]}
            markers={[
              {
                x: wing.cdTotal,
                y: wing.cl,
                label: `L/D=${wing.lOverD.toFixed(1)}`,
                color: 'var(--phys-shock)',
              },
            ]}
          />
        )
      }
      telemetry={[
        { label: 'Wing CL', symbol: 'C_L', value: wing.cl.toFixed(3), tone: 'expansion' },
        { label: 'Induced Drag', symbol: 'C_Di', value: wing.cdInduced.toFixed(4), tone: 'shock' },
        {
          label: 'Oswald Eff.',
          symbol: 'e',
          value: wing.oswaldEfficiency.toFixed(3),
          tone: 'theory',
        },
        {
          label: 'Lift-to-Drag',
          symbol: 'L/D',
          value: wing.lOverD.toFixed(1),
          unit: `(max ${wing.maxLOverD.toFixed(1)})`,
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            On a finite wing, high pressure underneath spills around the wingtips into low pressure
            above—rolling up into two trailing <strong>wingtip vortices</strong>. Those vortices
            push air downward across the entire span (<strong>downwash α_i</strong>), tilting the
            local lift vector slightly backward and creating{' '}
            <strong>drag due to lift (C_Di)</strong> even in zero-viscosity flow.
          </p>
          <p>
            Because <strong>C_Di = C_L² / (π e AR)</strong>, high-aspect-ratio sailplanes slash
            induced drag dramatically. Notice also how sharp taper without washout makes{' '}
            <strong>cl(y) peak near the wingtips</strong> (risking dangerous aileron tip-stall),
            whereas negative geometric washout pulls loading inboard toward an elliptic ideal.
          </p>
        </>
      }
      equations={[
        {
          title: 'Prandtl Induced Drag & Span Efficiency',
          symbolicLatex:
            'C_{D,i} = \\frac{C_L^2}{\\pi e\\,AR}, \\qquad e = \\frac{1}{1 + \\delta} = \\frac{A_1^2}{\\sum_{n=1}^N n A_n^2}',
          liveLatex: `C_{D,i} = \\frac{${wing.cl.toFixed(3)}^2}{\\pi(${wing.oswaldEfficiency.toFixed(3)})(${params.aspectRatio.toFixed(1)})} = ${wing.cdInduced.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: '3D vs 2D Lift Slope Reduction',
          explanation:
            'For an elliptic wing, uniform downwash α_i = CL/(π AR) reduces the effective angle of attack everywhere, cutting the 2π thin-airfoil slope down to 2π / (1 + 2/AR).',
          latex: `C_{L,\\alpha} = ${wing.liftSlopePerRad.toFixed(2)}\\text{ rad}^{-1} \\;(< 2\\pi = 6.28)`,
        },
      ]}
      assumptions={[
        {
          title: 'Unswept High-Aspect-Ratio Lifting Line',
          detail: 'Concentrates bound vorticity along the quarter-chord line of an unswept wing.',
          breaksWhen:
            'Low-aspect-ratio delta wings (AR < 3) or strongly swept wings require vortex-lattice / panel methods.',
        },
      ]}
      applications={[
        {
          title: 'Winglets & High-Aspect-Ratio Airliner Wings',
          domain: 'Commercial Transport & Sailplanes',
          description:
            'Modern wings use λ ≈ 0.35 taper plus negative washout and winglets to suppress tip-vortex downwash and raise cruise L/D above 20.',
        },
      ]}
      questions={[
        {
          id: 'll-q1',
          prompt:
            'Why does doubling a wing’s Aspect Ratio (at fixed CL and elliptic loading) cut induced drag C_Di in half?',
          options: [
            'Stronger tip vortices increase local camber',
            'Tip vortices sit farther apart relative to chord, halving average downwash angle α_i = CL/(π AR)',
            'Parasitic skin friction CD,0 becomes negative',
            'Air density doubles along the longer span',
          ],
          correctIndex: 1,
          explanation:
            'Larger AR reduces downwash tilt α_i = CL/(π AR), tilting the lift vector only half as far backward.',
          scenarioLabel: 'Load High-AR Sailplane',
          scenarioParams: {
            planform: 'tapered',
            aspectRatio: 18,
            taperRatio: 0.45,
            alphaRootDeg: 5,
            twistDeg: -1.5,
            cd0: 0.012,
          },
        },
      ]}
      references={[
        {
          citation: 'Ludwig Prandtl (1918); John D. Anderson Jr., Fundamentals of Aerodynamics',
          detail: 'Chapter 5: Incompressible Flow over Finite Wings (Prandtl Lifting-Line Theory).',
        },
      ]}
      validationSummary="Verified exact elliptic Oswald efficiency e = 1.000, lift slope 2π/(1 + 2/AR), and rectangular taper loss in Vitest."
    />
  );
}
