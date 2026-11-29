import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveVnEnvelope } from '@/physics/flight/vnEnvelope';

interface VnParams extends Record<string, number | boolean | string> {
  wingLoadingNm2: number;
  nLimitPos: number;
  gustSpeedMs: number;
  airspeedMs: number;
  loadFactorN: number;
}

const SCHEMA: ParamSchema<VnParams> = {
  wingLoadingNm2: { type: 'number', default: 3200, min: 1000, max: 6000, step: 200 },
  nLimitPos: { type: 'number', default: 6.0, min: 2.5, max: 9.0, step: 0.5 },
  gustSpeedMs: { type: 'number', default: 15, min: 0, max: 25, step: 2.5 },
  airspeedMs: { type: 'number', default: 145, min: 40, max: 240, step: 5 },
  loadFactorN: { type: 'number', default: 2.0, min: -3.5, max: 9.5, step: 0.25 },
};

const PRESETS: ScenarioPreset<VnParams>[] = [
  {
    id: 'aerobatic-turn',
    label: 'Coordinated 2g Turn (60° Bank)',
    params: {
      wingLoadingNm2: 3200,
      nLimitPos: 6.0,
      gustSpeedMs: 15,
      airspeedMs: 145,
      loadFactorN: 2.0,
    },
  },
  {
    id: 'corner-speed',
    label: 'Max-Performance Corner Speed (V*)',
    params: {
      wingLoadingNm2: 3200,
      nLimitPos: 6.0,
      gustSpeedMs: 15,
      airspeedMs: 140,
      loadFactorN: 6.0,
    },
  },
  {
    id: 'airliner-transport',
    label: 'Transport Category (+2.5g Limit)',
    params: {
      wingLoadingNm2: 5200,
      nLimitPos: 2.5,
      gustSpeedMs: 15,
      airspeedMs: 130,
      loadFactorN: 2.5,
    },
  },
];

export function VnEnvelopeExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const vn = useMemo(
    () =>
      solveVnEnvelope(
        params.wingLoadingNm2,
        1.6,
        -1.0,
        params.nLimitPos,
        -Math.max(1.0, params.nLimitPos * 0.45),
        220,
        params.gustSpeedMs,
        params.airspeedMs,
        params.loadFactorN,
      ),
    [
      params.airspeedMs,
      params.gustSpeedMs,
      params.loadFactorN,
      params.nLimitPos,
      params.wingLoadingNm2,
    ],
  );

  const bankVisual = params.loadFactorN >= 1 ? vn.bankAngleDeg : 180;
  const gScale = 48 / Math.max(2, params.nLimitPos);
  const liftVecPx = Math.min(82, Math.max(12, Math.abs(params.loadFactorN) * gScale));

  const regime =
    vn.status === 'safe'
      ? {
          label: `Inside Structural V-n Envelope (φ = ${vn.bankAngleDeg.toFixed(0)}°, Turn ${vn.turnRateDegS.toFixed(1)}°/s)`,
          tone: 'expansion' as const,
        }
      : vn.status === 'stall'
        ? {
            label: `AERODYNAMIC STALL BOUNDARY EXCEEDED (Speed Too Low for ${params.loadFactorN.toFixed(1)}g)`,
            tone: 'critical' as const,
          }
        : {
            label:
              vn.status === 'overspeed'
                ? 'STRUCTURAL DIVE FLUTTER OVERSPEED (V > V_D)'
                : 'STRUCTURAL LIMIT LOAD EXCEEDED (OVER-G)',
            tone: 'shock' as const,
          };

  return (
    <ExplainerShell
      subjectId="flight-mechanics"
      subjectTitle="Flight Mechanics"
      title="Structural V–n Flight Envelope & Corner Speed"
      tagline="Balance aerodynamic CL,max stall limits against structural G limits—and locate the Corner Velocity V* where turn rate reaches its physical peak."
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
            label="Equivalent Airspeed"
            symbol="V_EAS"
            value={params.airspeedMs}
            min={40}
            max={240}
            step={5}
            unit="m/s"
            onChange={(v) => setParam('airspeedMs', v)}
          />
          <ParameterSlider
            label="Load Factor"
            symbol="n = L/W"
            value={params.loadFactorN}
            min={-3.5}
            max={9.5}
            step={0.25}
            unit="g"
            precision={2}
            onChange={(v) => setParam('loadFactorN', v)}
          />
          <ParameterSlider
            label="Positive G Limit"
            symbol="n_max"
            value={params.nLimitPos}
            min={2.5}
            max={9.0}
            step={0.5}
            unit="g"
            precision={1}
            onChange={(v) => setParam('nLimitPos', v)}
          />
          <ParameterSlider
            label="Wing Loading"
            symbol="W/S"
            value={params.wingLoadingNm2}
            min={1000}
            max={6000}
            step={200}
            unit="N/m²"
            onChange={(v) => setParam('wingLoadingNm2', v)}
          />
          <ParameterSlider
            label="Vertical Gust Velocity"
            symbol="U_de"
            value={params.gustSpeedMs}
            min={0}
            max={25}
            step={2.5}
            unit="m/s"
            precision={1}
            onChange={(v) => setParam('gustSpeedMs', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Banked aircraft turn forces and corner velocity diagram"
        >
          {/* Rear view banked aircraft centered at (220, 128) */}
          <g transform={`rotate(${bankVisual} 220 128)`}>
            {/* Wings + tail + fuselage circle */}
            <line
              x1="130"
              y1="128"
              x2="310"
              y2="128"
              stroke="var(--text-primary)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1="220"
              y1="128"
              x2="220"
              y2="100"
              stroke="var(--text-primary)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle
              cx="220"
              cy="128"
              r="10"
              fill="var(--bg-elevated)"
              stroke="var(--text-primary)"
              strokeWidth="2"
            />

            {/* Lift nW normal to wings */}
            <line
              x1="220"
              y1="118"
              x2="220"
              y2={118 - liftVecPx}
              stroke="var(--phys-expansion)"
              strokeWidth="2.8"
              markerEnd="url(#arrow-expansion)"
            />
            <text
              x="228"
              y={114 - liftVecPx}
              fill="var(--phys-expansion)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              L = {params.loadFactorN.toFixed(2)}W
            </text>
          </g>

          {/* Vertical Weight W */}
          <line
            x1="220"
            y1="138"
            x2="220"
            y2="205"
            stroke="var(--phys-shock)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-shock)"
          />
          <text x="228" y="202" fill="var(--phys-shock)" fontSize="11" fontFamily="monospace">
            W (1g)
          </text>

          {/* Right-hand Corner Speed & Turn Performance summary panel */}
          <rect
            x="385"
            y="42"
            width="190"
            height="162"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="400"
            y="66"
            fill="var(--phys-theory)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            V–n Key Thresholds
          </text>
          <text x="400" y="92" fill="var(--text-primary)" fontSize="11" fontFamily="monospace">
            1g Stall V_s : {vn.vStall1gMs.toFixed(1)} m/s
          </text>
          <text
            x="400"
            y="116"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Corner V* : {vn.vCornerMs.toFixed(1)} m/s
          </text>
          <text x="400" y="140" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Bank φ : {vn.bankAngleDeg.toFixed(1)}°
          </text>
          <text x="400" y="164" fill="var(--phys-critical)" fontSize="11" fontFamily="monospace">
            Turn Rate : {vn.turnRateDegS.toFixed(1)} °/s
          </text>
          <text x="400" y="188" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            Radius R :{' '}
            {Number.isFinite(vn.turnRadiusM) ? `${vn.turnRadiusM.toFixed(0)} m` : '∞ (straight)'}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="V–n Maneuvering & Gust Diagram (Safe Structural vs. Stall Boundaries)"
          xLabel="Equivalent Airspeed V_EAS [m/s]"
          yLabel="Load Factor n = L / W [g]"
          series={[
            {
              id: 'npos',
              label: 'Positive Stall / Structural Limit',
              points: vn.curve.map((p) => ({ x: p.vMs, y: p.nPos })),
              color: 'var(--phys-expansion)',
            },
            {
              id: 'nneg',
              label: 'Negative Stall / Structural Limit',
              points: vn.curve.map((p) => ({ x: p.vMs, y: p.nNeg })),
              color: 'var(--phys-shock)',
            },
            ...(params.gustSpeedMs > 0
              ? [
                  {
                    id: 'gust-pos',
                    label: `+Gust (+${params.gustSpeedMs.toFixed(0)} m/s)`,
                    points: vn.curve.map((p) => ({ x: p.vMs, y: p.nGustPos })),
                    color: 'var(--phys-critical)',
                    dashed: true,
                  },
                  {
                    id: 'gust-neg',
                    label: `−Gust (−${params.gustSpeedMs.toFixed(0)} m/s)`,
                    points: vn.curve.map((p) => ({ x: p.vMs, y: p.nGustNeg })),
                    color: 'var(--phys-critical)',
                    dashed: true,
                  },
                ]
              : []),
          ]}
          markers={[
            {
              x: params.airspeedMs,
              y: params.loadFactorN,
              label: `(${params.airspeedMs}m/s, ${params.loadFactorN.toFixed(1)}g)`,
              color: vn.status === 'safe' ? 'var(--phys-signal)' : 'var(--phys-shock)',
            },
            {
              x: vn.vCornerMs,
              y: params.nLimitPos,
              label: `V*=${vn.vCornerMs.toFixed(0)}`,
              color: 'var(--phys-theory)',
            },
          ]}
          referenceLines={[
            { axis: 'x', value: vn.vDiveMs, label: 'V_D', color: 'var(--phys-shock)' },
            { axis: 'y', value: 1, label: '1g', color: 'var(--border-strong)' },
          ]}
          xDomain={[0, 250]}
        />
      }
      telemetry={[
        {
          label: 'Corner Speed',
          symbol: 'V*',
          value: vn.vCornerMs.toFixed(1),
          unit: 'm/s',
          tone: 'theory',
        },
        {
          label: '1g Stall',
          symbol: 'V_s',
          value: vn.vStall1gMs.toFixed(1),
          unit: 'm/s',
          tone: 'critical',
        },
        {
          label: 'Level Turn Bank',
          symbol: 'φ',
          value: vn.bankAngleDeg.toFixed(1),
          unit: 'deg',
          tone: 'signal',
        },
        {
          label: 'Turn Rate',
          symbol: 'ψ̇',
          value: vn.turnRateDegS.toFixed(1),
          unit: '°/s',
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            Below the <strong>Corner Velocity V*</strong>, pulling too hard hits the curved{' '}
            <strong>CL,max stall boundary</strong> before bending any spars. Above V*, the wing can
            easily generate more lift than the structure can survive—hitting the flat{' '}
            <strong>n_max structural ceiling</strong>.
          </p>
          <p>
            Right at the sharp corner intersection <strong>V* = V_s √n_max</strong>, the aircraft
            pulls full limit G at minimum airspeed, delivering both the{' '}
            <strong>fastest instantaneous turn rate</strong> and{' '}
            <strong>tightest possible turn radius</strong>! Meanwhile, flying fast through rough air
            makes gust load spikes climb linearly with airspeed.
          </p>
        </>
      }
      equations={[
        {
          title: 'Stall Boundary, Corner Speed & Level Coordinated Turn',
          symbolicLatex:
            'n_{\\text{stall}} = \\frac{\\frac{1}{2}\\rho_0 V^2 C_{L,\\max}}{W/S}, \\qquad V^* = V_{s,1g}\\sqrt{n_{\\max}}, \\qquad \\cos\\phi = \\frac{1}{n}',
          liveLatex: `V^* = ${vn.vStall1gMs.toFixed(1)}\\sqrt{${params.nLimitPos.toFixed(1)}} = ${vn.vCornerMs.toFixed(1)}\\text{ m/s}`,
        },
      ]}
      derivations={[
        {
          title: 'Instantaneous Turn Rate Peak at Corner Velocity',
          explanation:
            'In a level turn, centripetal acceleration is g√(n²−1), so turn rate ψ̇ = g√(n²−1)/V increases up to n = n_max as fast as possible, then falls off ∝ 1/V above V*.',
          latex:
            '\\dot{\\psi} = \\frac{g\\sqrt{n^2 - 1}}{V}, \\qquad R = \\frac{V^2}{g\\sqrt{n^2 - 1}}',
        },
      ]}
      assumptions={[
        {
          title: 'Subsonic Rigid-Body Pratt Gust Model',
          detail:
            'Uses sea-level equivalent airspeed V_EAS and 1 − cos sharp-edged Pratt gust factor.',
          breaksWhen:
            'Aeroelastic wing bending relieves gust peaks, while transonic buffet lowers usable CL,max at high Mach.',
        },
      ]}
      applications={[
        {
          title: 'Turbulence Penetration Speed (Va / Vb)',
          domain: 'Flight Operations & Fighter EM',
          description:
            'In severe turbulence, pilots slow below maneuvering speed Va ≈ V* so any sudden upward gust stalls the wing cleanly instead of overloading the spar.',
        },
      ]}
      questions={[
        {
          id: 'vn-q1',
          prompt:
            'How many G’s must a wing generate to hold a level coordinated 60° banked turn without losing altitude?',
          options: ['1.15 g', '1.50 g', '2.00 g (n = 1 / cos 60°)', '4.00 g'],
          correctIndex: 2,
          explanation:
            'Vertical lift balance requires L cos(60°) = W, so load factor n = L/W = 1 / 0.5 = 2.00 g, raising stall speed by √2 (+41%).',
          scenarioLabel: 'Load 2g 60° Bank Turn',
          scenarioParams: {
            wingLoadingNm2: 3200,
            nLimitPos: 6,
            gustSpeedMs: 15,
            airspeedMs: 145,
            loadFactorN: 2,
          },
        },
      ]}
      references={[
        {
          citation: 'Barnes W. McCormick, Aerodynamics, Aeronautics, and Flight Mechanics',
          detail: 'Chapters 8–9: Structural V–n Diagrams, Gust Loads, and Turning Flight.',
        },
      ]}
      validationSummary="Verified V* = V_s√n_max corner intersection, cos(φ) = 1/n turn geometry, and stall vs. over-G boundaries in Vitest."
    />
  );
}
