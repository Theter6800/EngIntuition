import { useCallback, useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { InteractiveCanvas, type CanvasDrawContext } from '@/components/viz/InteractiveCanvas';
import { Plot2D } from '@/components/viz/Plot2D';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { applyMatrix2x2, solveEigen2D } from '@/physics/math/eigen2d';

interface EigenParams extends Record<string, number | boolean | string> {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  vecAngleDeg: number;
}

const SCHEMA: ParamSchema<EigenParams> = {
  a11: { type: 'number', default: 2.0, min: -3.0, max: 3.0, step: 0.1 },
  a12: { type: 'number', default: 1.0, min: -3.0, max: 3.0, step: 0.1 },
  a21: { type: 'number', default: 0.5, min: -3.0, max: 3.0, step: 0.1 },
  a22: { type: 'number', default: 1.5, min: -3.0, max: 3.0, step: 0.1 },
  vecAngleDeg: { type: 'number', default: 30, min: 0, max: 360, step: 5 },
};

const PRESETS: ScenarioPreset<EigenParams>[] = [
  {
    id: 'stretch',
    label: 'Asymmetric Stretch',
    params: { a11: 2.0, a12: 1.0, a21: 0.5, a22: 1.5, vecAngleDeg: 35 },
  },
  {
    id: 'symmetric',
    label: 'Symmetric (Orthogonal Modes)',
    params: { a11: 2.0, a12: 1.0, a21: 1.0, a22: 2.0, vecAngleDeg: 45 },
  },
  {
    id: 'shear',
    label: 'Pure Shear (Repeated λ=1)',
    params: { a11: 1.0, a12: 1.5, a21: 0.0, a22: 1.0, vecAngleDeg: 0 },
  },
  {
    id: 'rotation',
    label: '90° Rotation (Complex ±j)',
    params: { a11: 0.0, a12: -1.0, a21: 1.0, a22: 0.0, vecAngleDeg: 30 },
  },
  {
    id: 'saddle',
    label: 'Saddle (det < 0)',
    params: { a11: 1.5, a12: 0.5, a21: 0.5, a22: -1.2, vecAngleDeg: 20 },
  },
];

export function EigenvaluesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const matrix = useMemo(
    () => ({ a11: params.a11, a12: params.a12, a21: params.a21, a22: params.a22 }),
    [params.a11, params.a12, params.a21, params.a22],
  );

  const eig = useMemo(() => solveEigen2D(matrix), [matrix]);

  const testVec = useMemo(() => {
    const rad = (params.vecAngleDeg * Math.PI) / 180;
    return { x: Math.cos(rad), y: Math.sin(rad) };
  }, [params.vecAngleDeg]);

  const avVec = useMemo(() => applyMatrix2x2(matrix, testVec), [matrix, testVec]);

  const drawPlane = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const scale = Math.min(width, height) / 7.2;
      const toPx = (x: number, y: number) => ({ x: cx + x * scale, y: cy - y * scale });

      // Transformed faint grid
      ctx.strokeStyle = palette.borderSubtle;
      ctx.lineWidth = 1;
      for (let g = -3; g <= 3; g += 1) {
        const p1 = applyMatrix2x2(matrix, { x: g, y: -3.5 });
        const p2 = applyMatrix2x2(matrix, { x: g, y: 3.5 });
        const q1 = toPx(p1.x, p1.y);
        const q2 = toPx(p2.x, p2.y);
        ctx.beginPath();
        ctx.moveTo(q1.x, q1.y);
        ctx.lineTo(q2.x, q2.y);
        ctx.stroke();

        const r1 = applyMatrix2x2(matrix, { x: -3.5, y: g });
        const r2 = applyMatrix2x2(matrix, { x: 3.5, y: g });
        const s1 = toPx(r1.x, r1.y);
        const s2 = toPx(r2.x, r2.y);
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.stroke();
      }

      // Standard axes
      ctx.strokeStyle = palette.borderStrong;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(width - 12, cy);
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, height - 12);
      ctx.stroke();

      // Unit circle (dashed)
      ctx.strokeStyle = palette.textMuted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, scale, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Transformed unit ellipse
      ctx.strokeStyle = palette.theory;
      ctx.lineWidth = 2;
      ctx.beginPath();
      eig.transformedUnitCircle.forEach((pt, idx) => {
        const px = toPx(pt.x, pt.y);
        if (idx === 0) ctx.moveTo(px.x, px.y);
        else ctx.lineTo(px.x, px.y);
      });
      ctx.closePath();
      ctx.stroke();

      // Real eigen-lines
      if (eig.hasRealEigenvalues && eig.eigenvector1 && eig.eigenvector2) {
        const drawSpanLine = (v: { x: number; y: number }, color: string) => {
          const a = toPx(-v.x * 4, -v.y * 4);
          const b = toPx(v.x * 4, v.y * 4);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        drawSpanLine(eig.eigenvector1, palette.expansion);
        drawSpanLine(eig.eigenvector2, palette.shock);
      }

      // Draw vector helper
      const drawArrow = (v: { x: number; y: number }, color: string, label: string) => {
        const end = toPx(v.x, v.y);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(end.x, end.y, 4.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(label, end.x + 7, end.y - 5);
      };

      drawArrow(testVec, palette.signal, 'v');
      drawArrow(avVec, palette.shock, 'Av');

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(
        eig.hasRealEigenvalues
          ? 'Dashed lines = Real Eigenspaces (Av stays collinear with v)'
          : 'No real eigen-lines: Complex eigenvalues rotate space!',
        12,
        18,
      );
    },
    [
      avVec,
      eig.eigenvector1,
      eig.eigenvector2,
      eig.hasRealEigenvalues,
      eig.transformedUnitCircle,
      matrix,
      testVec,
    ],
  );

  const crossProd = Math.abs(testVec.x * avVec.y - testVec.y * avVec.x);
  const isCollinear = crossProd < 0.08 && Math.hypot(avVec.x, avVec.y) > 0.05;

  const regime = isCollinear
    ? { label: 'TEST VECTOR ALIGNED WITH EIGENVECTOR (Av ∥ v)!', tone: 'expansion' as const }
    : eig.hasRealEigenvalues
      ? {
          label: `Real Eigenvalues: λ₁ = ${eig.lambda1Re.toFixed(2)}, λ₂ = ${eig.lambda2Re.toFixed(2)}`,
          tone: 'signal' as const,
        }
      : {
          label: `Complex Rotation: λ = ${eig.lambda1Re.toFixed(2)} ± j${eig.lambda1Im.toFixed(2)}`,
          tone: 'theory' as const,
        };

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Eigenvalues, Eigenvectors & Matrix Geometry"
      tagline="Watch a 2×2 matrix warp the coordinate grid and unit circle—and spin test vector v until Av snaps collinear along an invariant eigen-line."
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
            label="Test Vector Angle"
            symbol="θ_v"
            value={params.vecAngleDeg}
            min={0}
            max={360}
            step={5}
            unit="deg"
            precision={0}
            description="Spin v around the unit circle to see where Av aligns with v."
            onChange={(v) => setParam('vecAngleDeg', v)}
          />
          <ParameterSlider
            label="Matrix Entry a₁₁"
            symbol="a₁₁"
            value={params.a11}
            min={-3}
            max={3}
            step={0.1}
            onChange={(v) => setParam('a11', v)}
          />
          <ParameterSlider
            label="Matrix Entry a₁₂"
            symbol="a₁₂"
            value={params.a12}
            min={-3}
            max={3}
            step={0.1}
            onChange={(v) => setParam('a12', v)}
          />
          <ParameterSlider
            label="Matrix Entry a₂₁"
            symbol="a₂₁"
            value={params.a21}
            min={-3}
            max={3}
            step={0.1}
            onChange={(v) => setParam('a21', v)}
          />
          <ParameterSlider
            label="Matrix Entry a₂₂"
            symbol="a₂₂"
            value={params.a22}
            min={-3}
            max={3}
            step={0.1}
            onChange={(v) => setParam('a22', v)}
          />
        </>
      }
      primaryViz={
        <InteractiveCanvas
          height={290}
          ariaLabel="2D linear transformation grid, unit ellipse, eigenvectors, and Av"
          draw={drawPlane}
        />
      }
      secondaryViz={
        <Plot2D
          title="Characteristic Polynomial p(λ) = λ² − tr(A)λ + det(A)"
          xLabel="λ"
          yLabel="det(A − λI)"
          series={[
            {
              id: 'poly',
              label: 'p(λ)',
              points: eig.charPolyCurve.map((p) => ({ x: p.lambda, y: p.pValue })),
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[
            { axis: 'y', value: 0, label: 'Roots = Eigenvalues', color: 'var(--phys-expansion)' },
          ]}
          markers={
            eig.hasRealEigenvalues
              ? [
                  {
                    x: eig.lambda1Re,
                    y: 0,
                    label: `λ₁=${eig.lambda1Re.toFixed(2)}`,
                    color: 'var(--phys-expansion)',
                  },
                  {
                    x: eig.lambda2Re,
                    y: 0,
                    label: `λ₂=${eig.lambda2Re.toFixed(2)}`,
                    color: 'var(--phys-shock)',
                  },
                ]
              : []
          }
        />
      }
      telemetry={[
        {
          label: 'Eigenvalue λ₁',
          symbol: 'λ₁',
          value: eig.hasRealEigenvalues
            ? eig.lambda1Re.toFixed(3)
            : `${eig.lambda1Re.toFixed(2)}+j${eig.lambda1Im.toFixed(2)}`,
          tone: 'expansion',
        },
        {
          label: 'Eigenvalue λ₂',
          symbol: 'λ₂',
          value: eig.hasRealEigenvalues
            ? eig.lambda2Re.toFixed(3)
            : `${eig.lambda2Re.toFixed(2)}−j${eig.lambda1Im.toFixed(2)}`,
          tone: 'shock',
        },
        {
          label: 'Determinant (Area)',
          symbol: 'det(A)',
          value: eig.determinant.toFixed(3),
          tone: eig.determinant < 0 ? 'critical' : 'signal',
          sublabel: eig.determinant < 0 ? 'Flips orientation' : 'Area scale factor',
        },
        {
          label: 'Trace (λ₁ + λ₂)',
          symbol: 'tr(A)',
          value: eig.trace.toFixed(3),
        },
      ]}
      intuition={
        <>
          <p>
            A linear transformation A rotates and stretches almost every vector off its original
            span—except for its <strong>eigenvectors</strong>, which stay pinned along their own
            lines and merely scale by <strong>λ</strong>.
          </p>
          <p>
            Whenever <strong>det(A) &lt; 0</strong>, orientation flips inside-out; whenever{' '}
            <strong>tr(A)² &lt; 4 det(A)</strong>, the characteristic parabola lifts off the
            horizontal axis and eigenvalues become complex—meaning space undergoes a pure rotation
            with zero real invariant lines!
          </p>
        </>
      }
      equations={[
        {
          title: 'Eigenvalue Equation & Characteristic Polynomial',
          symbolicLatex:
            'A\\mathbf{v} = \\lambda\\mathbf{v}, \\qquad \\lambda^2 - \\operatorname{tr}(A)\\lambda + \\det(A) = 0',
          liveLatex: `A = \\begin{bmatrix} ${params.a11.toFixed(1)} & ${params.a12.toFixed(1)} \\\\ ${params.a21.toFixed(1)} & ${params.a22.toFixed(1)} \\end{bmatrix}, \\quad \\operatorname{tr} = ${eig.trace.toFixed(2)}, \\; \\det = ${eig.determinant.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Determinant Nullspace Condition',
          explanation:
            'Rewriting Av = λv as (A − λI)v = 0 shows nontrivial vectors exist only when A − λI squashes space onto a lower dimension, i.e., det(A − λI) = 0.',
          latex: '\\det(A - \\lambda I) = (a_{11}-\\lambda)(a_{22}-\\lambda) - a_{12}a_{21} = 0',
        },
      ]}
      assumptions={[
        {
          title: '2×2 Real Linear Operator',
          detail: 'Exact closed-form quadratic eigenvalues over ℝ².',
          breaksWhen:
            'Non-diagonalizable defective shear matrices have only 1 linearly independent eigenvector.',
        },
      ]}
      applications={[
        {
          title: 'Principal Stresses, Normal Modes & State-Space Poles',
          domain: 'All Engineering',
          description:
            'Mohr’s circle principal stresses (eigenvectors of stress tensor), 2-DOF vibration modes, and LTI state-space stability (Re(λ) < 0) are all eigenvalue problems!',
        },
      ]}
      questions={[
        {
          id: 'eig-q1',
          prompt:
            'Why does a pure 90° rotation matrix have complex eigenvalues ±j instead of real eigenvalues?',
          options: [
            'Its determinant is zero',
            'Every nonzero real vector is rotated by 90°, so no real vector remains parallel to itself',
            'Its trace is infinite',
            'Rotation matrices are nonlinear',
          ],
          correctIndex: 1,
          explanation:
            'A real eigenvector must keep its direction (Av = λv); rotating every vector by 90° leaves zero nonzero vectors on their original lines.',
          scenarioLabel: 'Load 90° Rotation',
          scenarioParams: { a11: 0, a12: -1, a21: 1, a22: 0 },
        },
      ]}
      references={[
        {
          citation: 'Gilbert Strang, Introduction to Linear Algebra (5th ed.)',
          detail: 'Chapter 6: Eigenvalues and Eigenvectors.',
        },
      ]}
      validationSummary="Verified Av = λv, trace/determinant sums, and complex rotation roots in Vitest."
    />
  );
}
