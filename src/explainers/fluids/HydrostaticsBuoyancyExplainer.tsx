import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveHydrostaticsStability } from '@/physics/fluids/hydrostaticsAndMachines';

interface HydroParams extends Record<string, number | boolean | string> {
  viewMode: 'gate' | 'barge';
  gateTiltDeg: number;
  topDepthM: number;
  bargeBeamM: number;
  bargeDraftM: number;
  kgHeightM: number;
}

const SCHEMA: ParamSchema<HydroParams> = {
  viewMode: { type: 'string', default: 'gate', options: ['gate', 'barge'] },
  gateTiltDeg: { type: 'number', default: 60, min: 25, max: 90, step: 5 },
  topDepthM: { type: 'number', default: 1.0, min: 0.2, max: 4.0, step: 0.2 },
  bargeBeamM: { type: 'number', default: 6.0, min: 2.5, max: 10.0, step: 0.5 },
  bargeDraftM: { type: 'number', default: 2.0, min: 0.8, max: 4.0, step: 0.2 },
  kgHeightM: { type: 'number', default: 1.8, min: 0.5, max: 3.8, step: 0.1 },
};

const PRESETS: ScenarioPreset<HydroParams>[] = [
  {
    id: 'deep-gate',
    label: 'Inclined Dam Gate (60°, Depth 1 m)',
    params: { viewMode: 'gate', gateTiltDeg: 60, topDepthM: 1.0 },
  },
  {
    id: 'stable-barge',
    label: 'Stable Floating Barge (GM > 0)',
    params: { viewMode: 'barge', bargeBeamM: 6.0, bargeDraftM: 2.0, kgHeightM: 1.8 },
  },
  {
    id: 'top-heavy-capsize',
    label: 'Top-Heavy Ship (GM < 0 Capsizing!)',
    params: { viewMode: 'barge', bargeBeamM: 3.5, bargeDraftM: 2.5, kgHeightM: 2.6 },
  },
];

export function HydrostaticsBuoyancyExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const hyd = useMemo(
    () =>
      solveHydrostaticsStability(
        2.0,
        params.gateTiltDeg,
        params.topDepthM,
        params.bargeBeamM,
        params.bargeDraftM,
        params.kgHeightM,
      ),
    [params.bargeBeamM, params.bargeDraftM, params.gateTiltDeg, params.kgHeightM, params.topDepthM],
  );

  const regime =
    params.viewMode === 'gate'
      ? {
          label: `Submerged Gate F = ${hyd.hydrostaticForceKn.toFixed(1)} kN (y_cp = ${hyd.yCpM.toFixed(3)} m > ȳ = ${hyd.yBarM.toFixed(3)} m)`,
          tone: 'signal' as const,
        }
      : hyd.isStableBarge
        ? {
            label: `Metacentrically Stable Hull (GM = +${hyd.gmHeightM.toFixed(2)} m — Righting Moment Active)`,
            tone: 'expansion' as const,
          }
        : {
            label: `CAPSIZING RISK: Metacenter M Below G (GM = ${hyd.gmHeightM.toFixed(2)} m < 0!)`,
            tone: 'shock' as const,
          };

  // SVG gate coordinates
  const thRad = (params.gateTiltDeg * Math.PI) / 180;
  const xTop = 210;
  const yTop = 55 + params.topDepthM * 24;
  const gatePx = 92;
  const xBot = xTop + gatePx * Math.cos(thRad);
  const yBot = yTop + gatePx * Math.sin(thRad);
  const cpFrac = 0.5 + (hyd.yCpM - hyd.yBarM) / 2.0;

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics"
      title="Hydrostatic Gates (Center of Pressure) & Metacentric Stability"
      tagline="See why hydrostatic resultant force always acts below the gate centroid (y_cp > ȳ)—and why floating stability demands Metacenter M above Center of Gravity G (GM > 0)."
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
            label="Hydrostatics Focus"
            value={params.viewMode}
            options={[
              { value: 'gate', label: 'Inclined Submerged Gate' },
              { value: 'barge', label: 'Floating Metacenter (GM)' },
            ]}
            onChange={(v) => setParam('viewMode', v)}
          />
          {params.viewMode === 'gate' ? (
            <>
              <ParameterSlider
                label="Gate Inclination"
                symbol="θ"
                value={params.gateTiltDeg}
                min={25}
                max={90}
                step={5}
                unit="°"
                onChange={(v) => setParam('gateTiltDeg', v)}
              />
              <ParameterSlider
                label="Top Edge Depth"
                symbol="h_top"
                value={params.topDepthM}
                min={0.2}
                max={4.0}
                step={0.2}
                unit="m"
                precision={1}
                onChange={(v) => setParam('topDepthM', v)}
              />
            </>
          ) : (
            <>
              <ParameterSlider
                label="Barge Beam Width"
                symbol="B"
                value={params.bargeBeamM}
                min={2.5}
                max={10.0}
                step={0.5}
                unit="m"
                precision={1}
                onChange={(v) => setParam('bargeBeamM', v)}
              />
              <ParameterSlider
                label="Draft Depth"
                symbol="d"
                value={params.bargeDraftM}
                min={0.8}
                max={4.0}
                step={0.2}
                unit="m"
                precision={1}
                onChange={(v) => setParam('bargeDraftM', v)}
              />
              <ParameterSlider
                label="CG Height Above Keel"
                symbol="KG"
                value={params.kgHeightM}
                min={0.5}
                max={3.8}
                step={0.1}
                unit="m"
                precision={1}
                onChange={(v) => setParam('kgHeightM', v)}
              />
            </>
          )}
        </>
      }
      primaryViz={
        params.viewMode === 'gate' ? (
          <SvgStage
            viewBox="0 0 600 245"
            ariaLabel="Submerged inclined rectangular gate showing centroid vs center of pressure"
          >
            {/* Water surface */}
            <rect
              x="40"
              y="55"
              width="520"
              height="165"
              fill="var(--phys-signal)"
              fillOpacity="0.1"
            />
            <line x1="40" y1="55" x2="560" y2="55" stroke="var(--phys-signal)" strokeWidth="2.5" />
            <text
              x="55"
              y="45"
              fill="var(--phys-signal)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Free Water Surface (h = 0)
            </text>

            {/* Gate plate */}
            <line
              x1={xTop}
              y1={yTop}
              x2={xBot}
              y2={yBot}
              stroke="var(--text-primary)"
              strokeWidth="7"
              strokeLinecap="round"
            />

            {/* Centroid G and Center of Pressure CP */}
            <circle
              cx={0.5 * (xTop + xBot)}
              cy={0.5 * (yTop + yBot)}
              r="5.5"
              fill="var(--phys-theory)"
            />
            <circle
              cx={xTop + cpFrac * (xBot - xTop)}
              cy={yTop + cpFrac * (yBot - yTop)}
              r="5.5"
              fill="var(--phys-shock)"
            />

            <text
              x={0.5 * (xTop + xBot) + 14}
              y={0.5 * (yTop + yBot) - 4}
              fill="var(--phys-theory)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Centroid ȳ = {hyd.yBarM.toFixed(3)} m
            </text>
            <text
              x={xTop + cpFrac * (xBot - xTop) + 14}
              y={yTop + cpFrac * (yBot - yTop) + 12}
              fill="var(--phys-shock)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              CP y_cp = {hyd.yCpM.toFixed(3)} m (Below G!)
            </text>
          </SvgStage>
        ) : (
          <SvgStage
            viewBox="0 0 600 245"
            ariaLabel="Floating barge cross section showing K, B, G, and Metacenter M"
          >
            {/* Waterline */}
            <rect
              x="40"
              y="135"
              width="520"
              height="90"
              fill="var(--phys-signal)"
              fillOpacity="0.14"
            />
            <line
              x1="40"
              y1="135"
              x2="560"
              y2="135"
              stroke="var(--phys-signal)"
              strokeWidth="2.2"
            />

            {/* Slightly heeled barge hull */}
            <g transform={`rotate(${hyd.isStableBarge ? 6 : 16} 300 135)`}>
              <rect
                x={300 - params.bargeBeamM * 16}
                y={135 + params.bargeDraftM * 18 - 110}
                width={params.bargeBeamM * 32}
                height="110"
                rx="4"
                fill="var(--bg-elevated)"
                stroke="var(--text-primary)"
                strokeWidth="2.2"
              />
              {/* Points K, B, G, M along centerline */}
              <circle
                cx="300"
                cy={135 + params.bargeDraftM * 18 - hyd.kbHeightM * 26}
                r="5"
                fill="var(--phys-signal)"
              />
              <text
                x="310"
                y={135 + params.bargeDraftM * 18 - hyd.kbHeightM * 26 + 4}
                fill="var(--phys-signal)"
                fontSize="10"
                fontFamily="monospace"
              >
                B ({hyd.kbHeightM.toFixed(2)}m)
              </text>
              <circle
                cx="300"
                cy={135 + params.bargeDraftM * 18 - params.kgHeightM * 26}
                r="5.5"
                fill="var(--phys-shock)"
              />
              <text
                x="310"
                y={135 + params.bargeDraftM * 18 - params.kgHeightM * 26 + 4}
                fill="var(--phys-shock)"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                G ({params.kgHeightM.toFixed(2)}m)
              </text>
              <circle
                cx="300"
                cy={135 + params.bargeDraftM * 18 - (hyd.kbHeightM + hyd.bmRadiusM) * 26}
                r="5.5"
                fill="var(--phys-expansion)"
              />
              <text
                x="310"
                y={135 + params.bargeDraftM * 18 - (hyd.kbHeightM + hyd.bmRadiusM) * 26 + 4}
                fill="var(--phys-expansion)"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                M ({(hyd.kbHeightM + hyd.bmRadiusM).toFixed(2)}m)
              </text>
            </g>
            <text
              x="16"
              y="24"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              GM = KB + BM − KG = {hyd.gmHeightM.toFixed(3)} m (
              {hyd.isStableBarge ? 'Righting Stability' : 'Capsizing Moment!'})
            </text>
          </SvgStage>
        )
      }
      secondaryViz={undefined}
      telemetry={
        params.viewMode === 'gate'
          ? [
              {
                label: 'Total Force',
                symbol: 'F_H',
                value: hyd.hydrostaticForceKn.toFixed(1),
                unit: 'kN',
                tone: 'signal',
              },
              {
                label: 'Centroid ȳ',
                symbol: 'ȳ',
                value: hyd.yBarM.toFixed(3),
                unit: 'm',
                tone: 'theory',
              },
              {
                label: 'Center Press.',
                symbol: 'y_cp',
                value: hyd.yCpM.toFixed(3),
                unit: 'm',
                tone: 'shock',
              },
              {
                label: 'Offset',
                symbol: 'Δy',
                value: ((hyd.yCpM - hyd.yBarM) * 1000).toFixed(1),
                unit: 'mm',
                tone: 'critical',
              },
            ]
          : [
              {
                label: 'Metacentric Ht',
                symbol: 'GM',
                value: hyd.gmHeightM.toFixed(3),
                unit: 'm',
                tone: hyd.isStableBarge ? 'expansion' : 'shock',
              },
              {
                label: 'BM = I/∀',
                symbol: 'BM',
                value: hyd.bmRadiusM.toFixed(3),
                unit: 'm',
                tone: 'theory',
              },
              {
                label: 'Center Buoy. KB',
                symbol: 'KB',
                value: hyd.kbHeightM.toFixed(2),
                unit: 'm',
                tone: 'signal',
              },
              {
                label: 'CG Height',
                symbol: 'KG',
                value: params.kgHeightM.toFixed(2),
                unit: 'm',
                tone: 'critical',
              },
            ]
      }
      intuition={
        <>
          <p>
            Because fluid pressure p = ρgh grows linearly with depth, the bottom half of any
            submerged gate pushes harder than the top half—forcing the resultant{' '}
            <strong>Center of Pressure y_cp</strong> deeper than centroid <strong>ȳ</strong>. As
            depth increases, I_G/(A ȳ) shrinks and y_cp creeps upward toward ȳ!
          </p>
          <p>
            For floating bodies, tilting shifts underwater volume outward—pushing Buoyancy outward
            so its upward line of action crosses centerline at <strong>Metacenter M</strong>. Only
            if <strong>M sits above CG (GM = KB + B²/(12d) − KG &gt; 0)</strong> does buoyancy
            restore the hull upright!
          </p>
        </>
      }
      equations={[
        {
          title: 'Inclined Gate Center of Pressure & Barge Metacentric Height',
          symbolicLatex:
            'y_{cp} = \\bar{y} + \\frac{I_{G}}{A\\,\\bar{y}}, \\qquad \\text{GM} = \\text{KB} + \\frac{I_{\\text{wl}}}{\\forall} - \\text{KG}',
          liveLatex:
            params.viewMode === 'gate'
              ? `y_{cp} = ${hyd.yBarM.toFixed(3)} + ${(hyd.yCpM - hyd.yBarM).toFixed(3)} = ${hyd.yCpM.toFixed(3)}\\text{ m}`
              : `\\text{GM} = ${hyd.kbHeightM.toFixed(2)} + ${hyd.bmRadiusM.toFixed(2)} - ${params.kgHeightM.toFixed(2)} = ${hyd.gmHeightM.toFixed(2)}\\text{ m}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Wide Beam B Stabilizes Ships Dramatically',
          explanation:
            'Waterplane second moment I_wl scales with B³, so BM = I_wl/∀ = B²/(12d) grows quadratically with hull width B.',
          latex: '\\text{BM} = \\frac{L B^3 / 12}{L B d} = \\frac{B^2}{12 d}',
        },
      ]}
      assumptions={[
        {
          title: 'Static Incompressible Water & Small-Angle Heel',
          detail:
            'Uses constant water density 1000 kg/m³ and small-angle metacentric approximation.',
          breaksWhen:
            'Deck-edge immersion or free-surface sloshing in cargo tanks reduces effective BM.',
        },
      ]}
      applications={[
        {
          title: 'Lock Gates & Offshore Barge Ballasting',
          domain: 'Hydraulic & Marine Engineering',
          description:
            'Lowering heavy ballast tanks reduces KG while wide twin catamaran hulls multiply BM = I_wl/∀.',
        },
      ]}
      questions={[
        {
          id: 'hb-q1',
          prompt:
            'GATE NAT: A rectangular barge is B = 6.0 m wide with draft d = 2.0 m and center of gravity KG = 1.8 m above keel. Compute its metacentric height GM (in m).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 0.7, toleranceAbs: 0.02, unit: 'm' },
          explanation:
            'KB = d/2 = 1.0 m; BM = B²/(12d) = 36 / 24 = 1.5 m. Thus GM = KB + BM − KG = 1.0 + 1.5 − 1.8 = +0.70 m.',
          scenarioLabel: 'Load Stable Floating Barge',
          scenarioParams: { viewMode: 'barge', bargeBeamM: 6.0, bargeDraftM: 2.0, kgHeightM: 1.8 },
        },
      ]}
      references={[
        {
          citation: 'R. K. Bansal; Frank M. White, Fluid Mechanics',
          detail: 'Chapters 2 & 3: Hydrostatic Forces on Surfaces & Buoyancy Stability.',
        },
      ]}
      validationSummary="Verified inclined gate y_cp > ȳ and exact rectangular barge GM = d/2 + B²/(12d) − KG in Vitest."
    />
  );
}
