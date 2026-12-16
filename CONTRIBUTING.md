# Contributing

Thanks for wanting to contribute. This is a security-focused project, so a
couple of expectations up front.

## Ground rules

- **Security invariants first.** The ordering in the agent loop (input
  guardrail → model → tool gate → output guardrail) is the security model. A
  PR that weakens it — e.g. lets a blocked input reach the model, or a
  non-allowlisted tool execute — won't merge without a documented reason.
- **Layers, not guarantees.** The regex detectors are explicitly heuristic;
  don't claim they are exhaustive. If you strengthen a detector, state what it
  does *and* what it still misses.
- **Default-deny.** New trust/allowlist behavior must refuse by default.

## Getting started

```bash
npm install
npm test        # 23 tests, offline
npm run build   # tsc → dist/
```

## Conventions

- TypeScript, Node ESM. Relative imports use the `.js` extension
  (`import { x } from "./foo.js"`).
- `strict` mode is on; `npm run typecheck` must be clean.
- Add a test alongside any new detector or policy — a new regex gets a test
  that shows both a hit and a false-positive boundary where practical.

## PR checklist

- [ ] `npm test` passes
- [ ] `npm run typecheck` passes
- [ ] new behavior has a test
- [ ] if it touches the agent loop, the README's *How the loop works* section
      still matches the code

## Reporting security issues

See [SECURITY.md](SECURITY.md) — do not open a public issue for a
vulnerability.