# Contributing to EngIntuition

Thank you for helping build open-source engineering intuition!

## Ways to Contribute

- **Add a new explainer** in any of our 12 engineering disciplines (especially the 8 roadmap subjects: Engineering Math, Structural Mechanics, Mechanical Vibrations, Fluid Mechanics, Aerodynamics, Flight Mechanics, Thermodynamics, and Robotics).
- **Add textbook verification tests** in `src/physics/__tests__/` to strengthen existing solvers.
- **Improve physical intuition writeups, derivations, or practice questions** in any explainer.
- **Enhance accessibility, mobile ergonomics, or SVG/Canvas clarity.**

## Getting Started

```bash
git clone https://github.com/Theter6800/EngIntuition.git
cd EngIntuition
npm install
npm run dev
```

Read [docs/ADDING_AN_EXPLAINER.md](./docs/ADDING_AN_EXPLAINER.md) and [docs/MATH_STANDARDS.md](./docs/MATH_STANDARDS.md) before starting a new module.

## Pull Request Verification

All PRs run CI checks automatically. Please verify locally before pushing:

```bash
npm run format
npm run typecheck
npm run lint
npm run test:run
npm run build
```
