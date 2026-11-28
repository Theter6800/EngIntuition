import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  NOZZLE_THROAT_X,
  nozzleAreaRatioAtX,
  solveCdNozzle,
  type NozzleRegime,
} from '@/physics/compressible/cdNozzle';

interface CdNozzleParams extends Record<string, number | boolean | string> {
  areaRatioExit: number;
  backPressureRatio: number;
  gamma: number;
  plotMode: 'pressure' | 'mach';
}

const SCHEMA: ParamSchema<CdNozzleParams> = {
  areaRatioExit: { type: 'number', default: 2.0, min: 1.2, max: 4.0, step: 0.05 },
  backPressureRatio: { type: 'number', default: 0.65, min: 0.02, max: 1.0, step: 0.01 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
  plotMode: { type: 'string', default: 'pressure', options: ['pressure', 'mach'] },
};

const PRESETS: ScenarioPreset<CdNozzleParams>[] = [
  {
    id: 'venturi',
    label: 'Subsonic Venturi (0.94)',
    params: { areaRatioExit: 2.0, backPressureRatio: 0.94, gamma: 1.4 },
  },
  {
    id: 'shock-inside',
    label: 'Internal Normal Shock (0.65)',
    params: { areaRatioExit: 2.0, backPressureRatio: 0.65, gamma: 1.4 },
  },
  {
    id: 'overexpanded',
    label: 'Overexpanded Shocks (0.28)',
    params: { areaRatioExit: 2.0, backPressureRatio: 0.28, gamma: 1.4 },
  },
  {
    id: 'design',
    label: 'Design Isentropic (0.09)',
    params: { areaRatioExit: 2.0, backPressureRatio: 0.09, gamma: 1.4 },
  },
  {
    id: 'underexpanded',
    label: 'Underexpanded Plume (0.03)',
    params: { areaRatioExit: 2.0, backPressureRatio: 0.03, gamma: 1.4 },
  },
];

const REGIME_BADGE: Record<NozzleRegime, { label: string; tone: PhysicsTone }> = {
  no_flow: { label: 'No Flow (Pb = P₀)', tone: 'neutral' },
  subsonic_venturi: { label: 'Subsonic Venturi (Unchoked)', tone: 'signal' },
  normal_shock_inside: { label: 'Normal Shock Inside Divergent Section', tone: 'critical' },
  overexpanded_oblique: { label: 'Overexpanded (External Oblique Shocks)', tone: 'shock' },
  design_isentropic: { label: 'Design Point (Perfect Isentropic Expansion)', tone: 'expansion' },
  underexpanded_plume: { label: 'Underexpanded (External Expansion Fan)', tone: 'theory' },
};

export function CdNozzleExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const nozzle = useMemo(
    () => solveCdNozzle(params.areaRatioExit, params.backPressureRatio, params.gamma, 90),
    [params.areaRatioExit, params.backPressureRatio, params.gamma],
  );

  // Build nozzle SVG wall geometry: x in [50, 410], center y = 120
  const nozzleSvg = useMemo(() => {
    const xStart = 50;
    const xEnd = 410;
    const cy = 120;
    const rThroat = 20;
    const samples = 50;

    const topPts: string[] = [];
    const botPts: string[] = [];

    for (let i = 0; i <= samples; i += 1) {
      const xn = i / samples;
      const x = xStart + xn * (xEnd - xStart);
      const areaR = nozzleAreaRatioAtX(xn, params.areaRatioExit);
      const halfH = Math.min(72, rThroat * Math.sqrt(areaR));
      topPts.push(`${x.toFixed(1)},${(cy - halfH).toFixed(1)}`);
      botPts.unshift(`${x.toFixed(1)},${(cy + halfH).toFixed(1)}`);
    }

    const exitHalfH = Math.min(72, rThroat * Math.sqrt(params.areaRatioExit));
    const throatX = xStart + NOZZLE_THROAT_X * (xEnd - xStart);
    const shockX =
      nozzle.shockLocationXNorm !== null
        ? xStart + nozzle.shockLocationXNorm * (xEnd - xStart)
        : null;
    const shockHalfH =
      nozzle.shockLocationXNorm !== null
        ? Math.min(
            72,
            rThroat *
              Math.sqrt(nozzleAreaRatioAtX(nozzle.shockLocationXNorm, params.areaRatioExit)),
          )
        : 0;

    return {
      polygonPoints: [...topPts, ...botPts].join(' '),
      xStart,
      xEnd,
      cy,
      rThroat,
      exitHalfH,
      throatX,
      shockX,
      shockHalfH,
    };
  }, [nozzle.shockLocationXNorm, params.areaRatioExit]);

  const badge = REGIME_BADGE[nozzle.regime];

  const pressureSeries = nozzle.profile.map((p) => ({ x: p.xNorm, y: p.pOverP0 }));
  const machSeries = nozzle.profile.map((p) => ({ x: p.xNorm, y: p.mach }));

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Convergent–Divergent Nozzle Expansion"
      tagline="Sweep back-pressure ratio Pb/P₀ across all six de Laval nozzle regimes—watching shocks walk down the divergent cone and exit into shock diamonds."
      regime={badge}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Back Pressure Ratio"
            symbol="Pb/P₀"
            value={params.backPressureRatio}
            min={0.02}
            max={1.0}
            step={0.01}
            description={`1st Crit=${nozzle.firstCriticalRatio.toFixed(3)} • 2nd=${nozzle.secondCriticalRatio.toFixed(3)} • Design=${nozzle.thirdCriticalRatio.toFixed(3)}`}
            onChange={(v) => setParam('backPressureRatio', v)}
          />
          <ParameterSlider
            label="Exit Area Ratio"
            symbol="Ae/At"
            value={params.areaRatioExit}
            min={1.2}
            max={4.0}
            step={0.05}
            onChange={(v) => setParam('areaRatioExit', v)}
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
          <SegmentedControl
            label="Axial Profile Plot"
            value={params.plotMode}
            options={[
              { value: 'pressure', label: 'Pressure P/P₀' },
              { value: 'mach', label: 'Mach Number M' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 240"
          ariaLabel="Convergent-divergent nozzle cross section and exhaust plume"
        >
          {/* Nozzle interior */}
          <polygon
            points={nozzleSvg.polygonPoints}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
          />

          {/* Throat line */}
          <line
            x1={nozzleSvg.throatX}
            y1={nozzleSvg.cy - nozzleSvg.rThroat}
            x2={nozzleSvg.throatX}
            y2={nozzleSvg.cy + nozzleSvg.rThroat}
            stroke={nozzle.choked ? 'var(--phys-shock)' : 'var(--border-strong)'}
            strokeWidth={nozzle.choked ? 3 : 1.5}
            strokeDasharray={nozzle.choked ? undefined : '4 3'}
          />

          {/* Internal normal shock */}
          {nozzle.regime === 'normal_shock_inside' && nozzleSvg.shockX !== null && (
            <>
              <line
                x1={nozzleSvg.shockX}
                y1={nozzleSvg.cy - nozzleSvg.shockHalfH}
                x2={nozzleSvg.shockX}
                y2={nozzleSvg.cy + nozzleSvg.shockHalfH}
                stroke="var(--phys-critical)"
                strokeWidth="4"
              />
              <text
                x={nozzleSvg.shockX}
                y="28"
                textAnchor="middle"
                fill="var(--phys-critical)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                Shock at M={nozzle.shockUpstreamMach?.toFixed(2)}
              </text>
            </>
          )}

          {/* Exhaust plume patterns outside exit (x = 410 -> 575) */}
          {nozzle.regime === 'design_isentropic' && (
            <polygon
              points={`${nozzleSvg.xEnd},${nozzleSvg.cy - nozzleSvg.exitHalfH} 575,${nozzleSvg.cy - nozzleSvg.exitHalfH} 575,${nozzleSvg.cy + nozzleSvg.exitHalfH} ${nozzleSvg.xEnd},${nozzleSvg.cy + nozzleSvg.exitHalfH}`}
              fill="var(--phys-expansion)"
              fillOpacity="0.16"
              stroke="var(--phys-expansion)"
              strokeDasharray="5 3"
              strokeWidth="1.5"
            />
          )}

          {nozzle.regime === 'overexpanded_oblique' && (
            <g>
              <polygon
                points={`${nozzleSvg.xEnd},${nozzleSvg.cy - nozzleSvg.exitHalfH} 500,${nozzleSvg.cy - nozzleSvg.exitHalfH * 0.52} 575,${nozzleSvg.cy - nozzleSvg.exitHalfH * 0.78} 575,${nozzleSvg.cy + nozzleSvg.exitHalfH * 0.78} 500,${nozzleSvg.cy + nozzleSvg.exitHalfH * 0.52} ${nozzleSvg.xEnd},${nozzleSvg.cy + nozzleSvg.exitHalfH}`}
                fill="var(--phys-shock)"
                fillOpacity="0.14"
              />
              {/* Oblique shock diamond X */}
              <line
                x1={nozzleSvg.xEnd}
                y1={nozzleSvg.cy - nozzleSvg.exitHalfH}
                x2="495"
                y2={nozzleSvg.cy + nozzleSvg.exitHalfH * 0.52}
                stroke="var(--phys-shock)"
                strokeWidth="2"
              />
              <line
                x1={nozzleSvg.xEnd}
                y1={nozzleSvg.cy + nozzleSvg.exitHalfH}
                x2="495"
                y2={nozzleSvg.cy - nozzleSvg.exitHalfH * 0.52}
                stroke="var(--phys-shock)"
                strokeWidth="2"
              />
            </g>
          )}

          {nozzle.regime === 'underexpanded_plume' && (
            <g>
              <polygon
                points={`${nozzleSvg.xEnd},${nozzleSvg.cy - nozzleSvg.exitHalfH} 575,${nozzleSvg.cy - Math.min(95, nozzleSvg.exitHalfH * 1.48)} 575,${nozzleSvg.cy + Math.min(95, nozzleSvg.exitHalfH * 1.48)} ${nozzleSvg.xEnd},${nozzleSvg.cy + nozzleSvg.exitHalfH}`}
                fill="var(--phys-theory)"
                fillOpacity="0.16"
                stroke="var(--phys-theory)"
                strokeDasharray="4 3"
                strokeWidth="1.5"
              />
              {/* Prandtl-Meyer lip expansion rays */}
              <line
                x1={nozzleSvg.xEnd}
                y1={nozzleSvg.cy - nozzleSvg.exitHalfH}
                x2="545"
                y2={nozzleSvg.cy}
                stroke="var(--phys-signal)"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <line
                x1={nozzleSvg.xEnd}
                y1={nozzleSvg.cy + nozzleSvg.exitHalfH}
                x2="545"
                y2={nozzleSvg.cy}
                stroke="var(--phys-signal)"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* Centerline flow arrow */}
          {nozzle.regime !== 'no_flow' && (
            <line
              x1="75"
              y1={nozzleSvg.cy}
              x2="395"
              y2={nozzleSvg.cy}
              stroke="var(--phys-signal)"
              strokeWidth="2"
              markerEnd="url(#arrow-signal)"
            />
          )}

          <text
            x={nozzleSvg.throatX}
            y="218"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            Throat (x/L = 0.35)
          </text>
          <text
            x={nozzleSvg.xEnd}
            y="218"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            Exit (M_e = {nozzle.exitMach.toFixed(2)})
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'pressure' ? (
          <Plot2D
            title="Axial Static Pressure Ratio P(x)/P₀ Along Nozzle"
            xLabel="Normalized Nozzle Position x / L [-]"
            yLabel="Pressure Ratio P / P₀ [-]"
            series={[
              {
                id: 'p',
                label: 'P(x)/P₀',
                points: pressureSeries,
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              {
                axis: 'y',
                value: nozzle.firstCriticalRatio,
                label: `1st Crit (${nozzle.firstCriticalRatio.toFixed(2)})`,
                color: 'var(--phys-theory)',
              },
              {
                axis: 'y',
                value: nozzle.secondCriticalRatio,
                label: `2nd Crit (${nozzle.secondCriticalRatio.toFixed(2)})`,
                color: 'var(--phys-shock)',
              },
              {
                axis: 'y',
                value: nozzle.thirdCriticalRatio,
                label: `Design (${nozzle.thirdCriticalRatio.toFixed(2)})`,
                color: 'var(--phys-expansion)',
              },
            ]}
            xDomain={[0, 1]}
            yDomain={[0, 1.05]}
          />
        ) : (
          <Plot2D
            title="Axial Mach Number Distribution M(x) Along Nozzle"
            xLabel="Normalized Nozzle Position x / L [-]"
            yLabel="Mach Number M [-]"
            series={[
              { id: 'm', label: 'M(x)', points: machSeries, color: 'var(--phys-expansion)' },
            ]}
            referenceLines={[
              { axis: 'y', value: 1, label: 'M = 1 (Sonic)', color: 'var(--phys-shock)' },
              { axis: 'x', value: NOZZLE_THROAT_X, label: 'Throat', color: 'var(--text-muted)' },
            ]}
            xDomain={[0, 1]}
          />
        )
      }
      telemetry={[
        {
          label: 'Exit Mach',
          symbol: 'M_e',
          value: nozzle.exitMach.toFixed(3),
          tone: nozzle.exitMach > 1 ? 'expansion' : 'signal',
        },
        {
          label: 'Exit Pressure Ratio',
          symbol: 'Pe/P₀',
          value: nozzle.exitPressureRatio.toFixed(4),
          tone: 'signal',
        },
        {
          label: '1st / 2nd Crit',
          symbol: 'P₁/P₂',
          value: `${nozzle.firstCriticalRatio.toFixed(2)} / ${nozzle.secondCriticalRatio.toFixed(2)}`,
          tone: 'shock',
        },
        {
          label: 'Design Ratio',
          symbol: 'P₃/P₀',
          value: nozzle.thirdCriticalRatio.toFixed(4),
          tone: 'expansion',
          sublabel: nozzle.shockUpstreamMach
            ? `Shock M_s = ${nozzle.shockUpstreamMach.toFixed(2)}`
            : 'Shock-free internal',
        },
      ]}
      intuition={
        <>
          <p>
            Sweeping Pb/P₀ downward reveals the complete life story of a de Laval nozzle: at high
            back pressure, the throat stays subsonic and the diverging cone acts as a{' '}
            <strong>diffuser</strong> (slowing flow back down). Once Pb/P₀ hits the 1st critical
            ratio, the throat chokes at M = 1.
          </p>
          <p>
            Lowering Pb/P₀ further pulls a <strong>normal shock wave</strong> smoothly down the
            diverging section until it sits right at the exit plane (2nd critical point). Beyond
            that, internal flow is completely supersonic, and adjustments between Pe and Pb occur
            outside the nozzle via <strong>oblique shocks</strong> (overexpanded) or{' '}
            <strong>Prandtl–Meyer expansion fans</strong> (underexpanded).
          </p>
        </>
      }
      equations={[
        {
          title: 'Area–Velocity Law',
          symbolicLatex: '\\frac{dA}{A} = (M^2 - 1)\\frac{dV}{V}',
        },
        {
          title: 'Downstream Sonic Area Shift Across Internal Normal Shock',
          symbolicLatex: '\\frac{A_2^*}{A_1^*} = \\frac{P_{01}}{P_{02}}(M_s) > 1',
          liveLatex:
            nozzle.shockUpstreamMach !== null
              ? `M_s = ${nozzle.shockUpstreamMach.toFixed(3)} \\text{ at } x/L = ${nozzle.shockLocationXNorm?.toFixed(3)}`
              : `M_e = ${nozzle.exitMach.toFixed(3)},\\; P_e/P_0 = ${nozzle.exitPressureRatio.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Determining Internal Normal Shock Location',
          explanation:
            'Between the 1st and 2nd critical back pressures, the exit flow is subsonic so Pe = Pb. A normal shock at area A_s lowers total pressure to P₀₂, enlarging A* downstream to A₂* = A_t · (P₀₁/P₀₂). Brent root-finding solves for the exact shock Mach M_s matching Pe = Pb.',
          latex:
            '\\frac{P_b}{P_{01}} = \\frac{P_{02}}{P_{01}}(M_s) \\cdot \\left.\\frac{P}{P_0}\\right|_{\\text{sub}}\\left(\\frac{A_e}{A_t}\\frac{P_{02}}{P_{01}}(M_s)\\right)',
        },
      ]}
      assumptions={[
        {
          title: 'Quasi-1D Inviscid Adiabatic Flow',
          detail: 'Ignores wall boundary-layer separation inside strongly overexpanded nozzles.',
          breaksWhen:
            'When Pb/Pe exceeds ~2.5–3, real nozzles experience Summerfield flow separation inside the bell.',
        },
      ]}
      applications={[
        {
          title: 'Rocket Engine Altitude Adaptation',
          domain: 'Space Launch',
          description:
            'A sea-level booster nozzle is overexpanded at liftoff (visible shock diamonds!) and transitions through design expansion into an underexpanded plume in high-altitude near-vacuum.',
        },
      ]}
      questions={[
        {
          id: 'cd-q1',
          prompt:
            'When Pb/P₀ is between the 2nd critical ratio and the design (3rd critical) ratio, where do the shocks appear?',
          options: [
            'A normal shock sits inside the converging section',
            'A normal shock sits at the throat',
            'Oblique shocks form outside the nozzle exit (overexpanded plume)',
            'No shocks exist anywhere',
          ],
          correctIndex: 2,
          explanation:
            'Once Pb/P₀ drops below the 2nd critical pressure, the internal normal shock has been blown out of the exit plane; oblique shocks adjust Pe < Pb externally.',
          scenarioLabel: 'Load Overexpanded Case',
          scenarioParams: { areaRatioExit: 2.0, backPressureRatio: 0.28 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 5: All regimes of convergent–divergent nozzle operation.',
        },
      ]}
      validationSummary="Verified 1st/2nd/3rd critical pressures and internal normal shock position continuity across Ae/At ∈ [1.2, 4.0] in Vitest."
    />
  );
}
