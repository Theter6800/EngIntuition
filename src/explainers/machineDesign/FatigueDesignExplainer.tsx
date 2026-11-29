import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFatigueDesign } from '@/physics/machineDesign/fatigueAndJoints';

interface FatParams extends Record<string, number | boolean | string> {
  sigmaMeanMpa: number;
  sigmaAltMpa: number;
  kf: number;
  seMpa: number;
}

const SCHEMA: ParamSchema<FatParams> = {
  sigmaMeanMpa: { type: 'number', default: 120, min: 0, max: 350, step: 15 },
  sigmaAltMpa: { type: 'number', default: 90, min: 10, max: 250, step: 10 },
  kf: { type: 'number', default: 1.2, min: 1.0, max: 2.4, step: 0.1 },
  seMpa: { type: 'number', default: 220, min: 120, max: 320, step: 20 },
};

const PRESETS: ScenarioPreset<FatParams>[] = [
  {
    id: 'safe-infinite-life',
    label: 'Safe Infinite Fatigue Life (N > 1.3)',
    params: { sigmaMeanMpa: 105, sigmaAltMpa: 70, kf: 1.2, seMpa: 220 },
  },
  {
    id: 'goodman-vs-soderberg',
    label: 'Goodman Passes Yet Soderberg Fails',
    params: { sigmaMeanMpa: 195, sigmaAltMpa: 95, kf: 1.2, seMpa: 220 },
  },
  {
    id: 'fully-reversed',
    label: 'Fully Reversed R = −1 (σ_m = 0)',
    params: { sigmaMeanMpa: 0, sigmaAltMpa: 150, kf: 1.3, seMpa: 220 },
  },
];

export function FatigueDesignExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fat = useMemo(
    () =>
      solveFatigueDesign(
        params.sigmaMeanMpa,
        params.sigmaAltMpa,
        params.kf,
        params.seMpa,
        400,
        580,
      ),
    [params.kf, params.seMpa, params.sigmaAltMpa, params.sigmaMeanMpa],
  );

  // Build Goodman, Soderberg, Gerber & Langer lines on (sigma_m, sigma_a)
  const soderbergLine = [
    { x: 0, y: fat.seMpa },
    { x: fat.syMpa, y: 0 },
  ];
  const goodmanLine = [
    { x: 0, y: fat.seMpa },
    { x: fat.sutMpa, y: 0 },
  ];
  const langerLine = [
    { x: 0, y: fat.syMpa },
    { x: fat.syMpa, y: 0 },
  ];
  const gerberCurve = Array.from({ length: 25 }, (_, i) => {
    const sm = (i / 24) * fat.sutMpa;
    return { x: sm, y: fat.seMpa * (1 - Math.pow(sm / fat.sutMpa, 2)) };
  });

  const regime = fat.passesSoderberg
    ? {
        label: `Infinite Life Under ALL Criteria (N_Sod = ${fat.fosSoderberg.toFixed(2)}, N_Good = ${fat.fosGoodman.toFixed(2)})`,
        tone: 'expansion' as const,
      }
    : fat.passesGoodman
      ? {
          label: `Soderberg Conservative Fail (N_Sod=${fat.fosSoderberg.toFixed(2)}) / Goodman Safe (N_Good=${fat.fosGoodman.toFixed(2)})`,
          tone: 'critical' as const,
        }
      : {
          label: `FINITE-LIFE / FATIGUE FAILURE PREDICTED (N_Goodman = ${fat.fosGoodman.toFixed(2)} < 1)`,
          tone: 'shock' as const,
        };

  return (
    <ExplainerShell
      subjectId="machine-design"
      subjectTitle="Machine Design"
      title="Fluctuating-Load Fatigue: Soderberg, Goodman & Gerber Lines"
      tagline="Plot mean stress σ_m vs. notch-concentrated alternating stress K_f σ_a—and compare conservative Soderberg against Modified Goodman and parabolic Gerber."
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
            label="Mean Stress"
            symbol="σ_m"
            value={params.sigmaMeanMpa}
            min={0}
            max={350}
            step={15}
            unit="MPa"
            onChange={(v) => setParam('sigmaMeanMpa', v)}
          />
          <ParameterSlider
            label="Nominal Alternating Stress"
            symbol="σ_a"
            value={params.sigmaAltMpa}
            min={10}
            max={250}
            step={10}
            unit="MPa"
            onChange={(v) => setParam('sigmaAltMpa', v)}
          />
          <ParameterSlider
            label="Fatigue Notch Factor"
            symbol="K_f"
            value={params.kf}
            min={1.0}
            max={2.4}
            step={0.1}
            precision={1}
            onChange={(v) => setParam('kf', v)}
          />
          <ParameterSlider
            label="Endurance Limit"
            symbol="S_e"
            value={params.seMpa}
            min={120}
            max={320}
            step={20}
            unit="MPa"
            onChange={(v) => setParam('seMpa', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Fatigue factor-of-safety bar chart for Soderberg, Goodman, and Gerber"
        >
          {[
            {
              name: 'Soderberg (Se, Sy)',
              fos: fat.fosSoderberg,
              y: 52,
              color: 'var(--phys-shock)',
            },
            { name: 'Goodman (Se, Sut)', fos: fat.fosGoodman, y: 112, color: 'var(--phys-signal)' },
            {
              name: 'Gerber Parabolic',
              fos: fat.fosGerber,
              y: 172,
              color: 'var(--phys-expansion)',
            },
          ].map((row) => {
            const w = Math.max(12, Math.min(250, row.fos * 78));
            return (
              <g key={row.name}>
                <text
                  x="24"
                  y={row.y + 5}
                  fill={row.color}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {row.name}
                </text>
                <rect
                  x="195"
                  y={row.y - 12}
                  width={w}
                  height="24"
                  rx="5"
                  fill={row.color}
                  fillOpacity="0.82"
                />
                <text
                  x={203 + w}
                  y={row.y + 5}
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  N_f = {row.fos.toFixed(2)}
                </text>
              </g>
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
            Steel S_e = {fat.seMpa} MPa, S_y = 400 MPa, S_ut = 580 MPa • K_f σ_a ={' '}
            {fat.sigmaAltMpa.toFixed(0)} MPa
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Mean–Alternating Fatigue Diagram (Load Line vs. Failure Envelopes)"
          xLabel="Mean Stress σ_m [MPa]"
          yLabel="Alternating Stress K_f σ_a [MPa]"
          series={[
            {
              id: 'gerber',
              label: 'Gerber Parabola',
              points: gerberCurve,
              color: 'var(--phys-expansion)',
            },
            {
              id: 'goodman',
              label: 'Modified Goodman',
              points: goodmanLine,
              color: 'var(--phys-signal)',
            },
            {
              id: 'soderberg',
              label: 'Soderberg Line',
              points: soderbergLine,
              color: 'var(--phys-shock)',
              dashed: true,
            },
            {
              id: 'langer',
              label: 'Langer Yield (σ_m + σ_a = S_y)',
              points: langerLine,
              color: 'var(--phys-critical)',
              dashed: true,
            },
          ]}
          markers={[
            {
              x: fat.sigmaMeanMpa,
              y: fat.sigmaAltMpa,
              label: `(${fat.sigmaMeanMpa.toFixed(0)}, ${fat.sigmaAltMpa.toFixed(0)})`,
              color: 'var(--phys-theory)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Soderberg FoS',
          symbol: 'N_Sod',
          value: fat.fosSoderberg.toFixed(2),
          tone: fat.passesSoderberg ? 'theory' : 'shock',
        },
        {
          label: 'Goodman FoS',
          symbol: 'N_Gd',
          value: fat.fosGoodman.toFixed(2),
          tone: fat.passesGoodman ? 'signal' : 'shock',
        },
        { label: 'Gerber FoS', symbol: 'N_Gb', value: fat.fosGerber.toFixed(2), tone: 'expansion' },
        {
          label: '1st-Cycle Yield',
          symbol: 'N_y',
          value: fat.fosLangerYield.toFixed(2),
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Static tensile mean stress pulls crack faces open, shrinking allowable alternating
            stress. Connecting <strong>S_e</strong> to <strong>S_y</strong> gives{' '}
            <strong>Soderberg</strong> (ultra-safe against both yield and fatigue), while connecting
            S_e to <strong>S_ut</strong> gives <strong>Modified Goodman</strong> (needs the separate
            Langer line check against first-cycle yielding!).
          </p>
          <p>
            Notice <strong>K_f</strong> multiplies alternating stress σ_a directly—never neglect
            notch fillet concentration in rotating shafts!
          </p>
        </>
      }
      equations={[
        {
          title: 'Soderberg, Modified Goodman & Gerber Equations',
          symbolicLatex:
            '\\frac{\\sigma_a}{S_e} + \\frac{\\sigma_m}{S_y} = \\frac{1}{N_{\\text{Sod}}}, \\qquad \\frac{\\sigma_a}{S_e} + \\frac{\\sigma_m}{S_{ut}} = \\frac{1}{N_{\\text{Good}}}',
          liveLatex: `N_{\\text{Sod}} = ${fat.fosSoderberg.toFixed(2)} < N_{\\text{Good}} = ${fat.fosGoodman.toFixed(2)} < N_{\\text{Gerb}} = ${fat.fosGerber.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Fully Reversed Limit (σ_m = 0, R = −1)',
          explanation:
            'When mean stress is zero, all three fatigue lines meet identically at σ_a = S_e / N.',
          latex:
            '\\sigma_m = 0 \\implies N_{\\text{Sod}} = N_{\\text{Good}} = N_{\\text{Gerb}} = \\frac{S_e}{K_f \\sigma_a}',
        },
      ]}
      assumptions={[
        {
          title: 'High-Cycle Infinite-Life Steel Endurance Limit',
          detail:
            'Assumes steel endurance limit S_e (10⁶ cycles) and constant-amplitude sinusoidal load.',
          breaksWhen:
            'Variable overloads require Palmgren–Miner cumulative damage rule Σ(n_i / N_i) = 1.',
        },
      ]}
      applications={[
        {
          title: 'Connecting Rods, Crankshafts & Turbomachinery Disks',
          domain: 'Machine Component Design',
          description:
            'Preloaded bolts carry high static σ_m yet tiny σ_a—staying safely inside Goodman even at high mean tension.',
        },
      ]}
      questions={[
        {
          id: 'fd-q1',
          prompt:
            'GATE NAT: A steel bar (S_e = 200 MPa, S_y = 400 MPa) carries σ_m = 100 MPa and notch-corrected σ_a = 100 MPa. Compute Soderberg Factor of Safety N.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 1.33, tolerancePct: 2.0 },
          explanation:
            '1/N = σ_a/S_e + σ_m/S_y = 100/200 + 100/400 = 0.50 + 0.25 = 0.75 ⇒ N = 1/0.75 = 1.33.',
          scenarioLabel: 'Load Infinite-Life Preset',
          scenarioParams: { sigmaMeanMpa: 105, sigmaAltMpa: 70, kf: 1.2, seMpa: 220 },
        },
      ]}
      references={[
        {
          citation: 'V. B. Bhandari, Design of Machine Elements (GATE Standard)',
          detail: 'Chapter 5: Design Against Fluctuating Load.',
        },
      ]}
      validationSummary="Verified Soderberg < Goodman < Gerber ordering and quadratic Gerber root in Vitest."
    />
  );
}
