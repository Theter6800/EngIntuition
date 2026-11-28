# EngIntuition

> **See the equations move. Build engineering intuition.**

**EngIntuition** is an open-source, zero-backend interactive engineering education platform inspired by _3Blue1Brown_, _PhET_, and _Brilliant_, pairing real-time physics simulations with rigorous university-level engineering mathematics.

## Key Features

- **Coupled 4-Pane Synchronization:** Adjust physical sliders and watch SVG/Canvas/3D schematics, live tabular telemetry, governing LaTeX equations, and operating points on 2D plots respond together in real time.
- **Break-the-Assumption Toggles:** Compare textbook idealizations against physical reality (e.g., incompressible $\frac{1}{2}\rho V^2$ vs. compressible Pitot pressure, ideal PID vs. actuator saturation windup).
- **URL-Encoded Scenario Sharing:** Every simulation state serializes directly into shareable query parameters.
- **Interactive Practice & Conceptual Checks:** Built-in exam-style questions with _"Load in Visualizer"_ scenario links.
- **Light & Dark Precision Themes:** Drafting-paper light mode and cockpit dark mode with colorblind-safe physics tokens.
- **Strict Pure-Physics Validation:** Zero UI dependencies inside `src/physics/**`, unit-tested against NACA Report 1135, Anderson, Ogata, Sutton & Biblarz, and Bate–Mueller–White.

## Initial 15 Live MVP Visualizers

| #   | Visualizer                                           | Subject           |
| :-- | :--------------------------------------------------- | :---------------- |
| 1   | Mach Number & Flow Regimes                           | Compressible Flow |
| 2   | Speed of Sound vs. Temperature                       | Compressible Flow |
| 3   | Stagnation Temperature & Pressure                    | Compressible Flow |
| 4   | Normal Shock Wave Calculator                         | Compressible Flow |
| 5   | Oblique Shock Visualization                          | Compressible Flow |
| 6   | Prandtl–Meyer Expansion Fan                          | Compressible Flow |
| 7   | Choked Flow & Mass Flow Rate                         | Compressible Flow |
| 8   | Area–Mach Number Relationship                        | Compressible Flow |
| 9   | Convergent–Divergent Nozzle Expansion                | Compressible Flow |
| 10  | Rocket Thrust & Specific Impulse                     | Rocket Propulsion |
| 11  | Second-Order System Response & Damping               | Control Systems   |
| 12  | PID Controller Behavior                              | Control Systems   |
| 13  | Bode Plots & Stability Margins                       | Control Systems   |
| 14  | Nyquist Stability Criterion                          | Control Systems   |
| 15  | Orbital Mechanics Visualization (2D + lazy 3D WebGL) | Orbital Mechanics |

## Architecture

```mermaid
flowchart LR
  U["User Sliders & URL Params"] --> S["useExplainerState"]
  S --> P["Pure TS Physics Kernels (src/physics/**)"]
  P --> V1["SvgStage / InteractiveCanvas / Lazy Three.js"]
  P --> V2["Plot2D & TelemetryGrid"]
  P --> K["KaTeX Live Equations & Derivations"]
  T["Vitest Textbook & Invariant Suites"] --> P
```

## Local Development

```bash
npm install
npm run dev
```

### Verification & Scaffolding Commands

```bash
npm run format:check   # Prettier check
npm run typecheck      # TypeScript strict mode check
npm run lint           # ESLint + pure-physics isolation check
npm run test:run       # Vitest unit & benchmark suites
npm run build          # Production Vite build for GitHub Pages
npm run test:e2e       # Playwright desktop & mobile smoke tests
npm run new:explainer -- --subject structural-mechanics --slug mohrs-circle --title "Mohr's Circle"
```

## Contributing

Contributions across all 12 engineering disciplines are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md), [docs/ADDING_AN_EXPLAINER.md](./docs/ADDING_AN_EXPLAINER.md), and [docs/MATH_STANDARDS.md](./docs/MATH_STANDARDS.md).

## License

[MIT](./LICENSE)
