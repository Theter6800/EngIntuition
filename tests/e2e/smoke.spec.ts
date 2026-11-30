import { expect, test } from '@playwright/test';

const ALL_EXPLAINER_SLUGS = [
  'mach-number-flow-regimes',
  'speed-of-sound-temperature',
  'stagnation-temperature-pressure',
  'normal-shock-wave',
  'oblique-shock-visualization',
  'prandtl-meyer-expansion-fan',
  'choked-flow-mass-flow-rate',
  'area-mach-relationship',
  'convergent-divergent-nozzle',
  'rocket-thrust-specific-impulse',
  'multistage-rocket-staging',
  'second-order-system-response',
  'pid-controller-behavior',
  'bode-plots-stability-margins',
  'nyquist-stability-criterion',
  'orbital-mechanics-visualization',
  'sdof-free-damped-vibration',
  'forced-vibration-resonance',
  'two-dof-normal-modes',
  'mohrs-circle-stress',
  'beam-bending-shear-moment',
  'euler-column-buckling',
  'eigenvalues-eigenvectors-2d',
  'fourier-series-decomposition',
  'numerical-ode-stability',
  'boundary-layer-growth',
  'pipe-flow-moody',
  'bernoulli-venturi-loss',
  'thin-airfoil-theory',
  'circulation-kutta-lift',
  'finite-wing-lifting-line',
  'flight-performance-drag',
  'flight-vn-envelope',
  'longitudinal-stability-modes',
  'ideal-gas-cycles',
  'second-law-exergy',
  'heat-engine-carnot-cop',
  'planar-kinematics-jacobian',
  'kalman-filter-fusion',
  'trajectory-planning-kinematics',
  'conduction-critical-radius',
  'fins-lumped-transient',
  'heat-exchangers-lmtd-ntu',
  'radiation-shields-view-factor',
  'otto-diesel-dual-comparison',
  'rankine-vapor-power-cycle',
  'vcr-ph-psychrometrics',
  'air-compressors-atd',
  'brayton-cycle-modifications',
  'rankine-cycle-modifications',
  'hydrostatics-metacentric-stability',
  'turbomachinery-velocity-triangles',
  'pump-cavitation-npsh',
  'friction-belt-wedge',
  'rolling-icr-impact',
  'grashof-four-bar',
  'epicyclic-gear-trains',
  'flywheel-gyroscope',
  'torsion-pressure-vessels',
  'failure-theories-yield',
  'fatigue-soderberg-goodman',
  'eccentric-bolts-springs',
  'fe-c-phase-diagram',
  'steel-heat-treatment',
  'merchants-cutting-circle',
  'casting-forming-mechanics',
  'metrology-limits-fits',
  'graphical-simplex-lp',
  'pert-cpm-critical-path',
  'eoq-inventory-queueing',
  'vector-calculus-fields',
  'numerical-methods-gate',
  'probability-distributions',
];

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test.describe(`EngIntuition smoke (${viewport.name})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('core routes, search, and theme toggle render without errors', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.goto('/#/');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('See the equations move');

      // Theme toggle works
      const beforeDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );
      await page.getByRole('button', { name: /Switch to .* mode/i }).click();
      const afterDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );
      expect(afterDark).not.toBe(beforeDark);

      await page.goto('/#/catalog');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Subjects & Visualizers');
      await page.getByPlaceholder(/Search shocks/i).fill('nozzle');
      await expect(page.getByText('Convergent–Divergent Nozzle Expansion')).toBeVisible();
      await page.getByPlaceholder(/Search shocks/i).fill('');
      await page.getByRole('button', { name: /GATE ME Syllabus/i }).click();
      await expect(
        page.getByText('Radial Conduction & Critical Radius of Insulation'),
      ).toBeVisible();

      await page.goto('/#/quiz');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'GATE Mechanical Engineering Quiz Hub',
      );
      await page.getByRole('button', { name: /Timed GATE Mock/i }).click();
      await page.getByRole('button', { name: /Start Timed Mock Test/i }).click();
      await expect(page.getByText(/QUESTION PALETTE/i)).toBeVisible();

      await page.goto('/#/validation');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'Mathematical & Physics Validation',
      );
      await expect(
        page.getByRole('heading', { name: /MVP Verification Matrix \(73 \/ 73 Live\)/i }),
      ).toBeVisible();

      expect(errors).toEqual([]);
    });

    test('all 15 MVP explainers render active visualizations with zero console errors', async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      for (const slug of ALL_EXPLAINER_SLUGS) {
        await page.goto(`/#/explainer/${slug}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        // Every explainer must render at least one non-empty SVG or Canvas stage
        const vizCount = await page.locator('main svg, main canvas').count();
        expect(vizCount, `Expected viz elements on ${slug}`).toBeGreaterThan(0);

        // Knowledge tabs present
        await expect(page.getByRole('tab', { name: /Practice Check/i })).toBeVisible();
      }

      expect(errors).toEqual([]);
    });
  });
}
