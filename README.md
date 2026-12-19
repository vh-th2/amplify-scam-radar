<<<<<<< HEAD
# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
=======
# Amplify Scam Radar

Cross-border scam playbook radar built for the **AWS Amplify Your Ideas Hackathon** (December 7, 2026 to January 15, 2027), tagged `#social-good`. It normalizes emerging social-engineering and payment-fraud playbooks from non-English public intelligence sources into versioned, cached JSON snapshots so consumers, banks, and partner organizations can spot campaigns early without live-scraping fragility or idle cloud spend.

## Hackathon Compliance Summary

- **Deployment target:** AWS Amplify Hosting (static Vite `dist` bundle, `main` branch only).
- **Live URL policy:** Kept publicly reachable through Gate 3 judging (week of February 8, 2027) and winner announcements (week of February 22, 2027).
- **Originality:** Brand-new repository created specifically for this competition.
- **Agent Toolkit proof:** Redacted Amplify steering-file / skill artifacts stored under `docs/agent-toolkit-proof/`.
- **Cost guardrails:** Monthly AWS Budgets alerts at `$1.00` and `$5.00` pointing to `vhuthufranciscr@gmail.com`, plus static snapshot caching to avoid SSR or provisioned-database costs.

## Seeded Multi-Language Intelligence Sources

- **Chinese (`zh-CN`):** *杀猪盘* (pig-butchering script and funnel breakdowns)
- **Taiwan (`zh-TW`):** *165 打詐儀錶板* (public police dashboard case patterns)
- **Russian (`ru`):** *F6 Fraud Matrix* (ATT&CK-style scheme mapping and chat log indicators)
- **Japanese (`ja`):** *フィッシング対策協議会* (phishing trend and botnet takedown signals)
- **Portuguese (`pt-BR`):** *golpe do Pix* (instant-payment fraud vectors)
- **Korean (`ko`):** *보이스피싱 수법* (voice-phishing call script indicators)
- **Expanded corridors & advisories:** English (`en`), Spanish (`es`), French (`fr`), Arabic (`ar`), and regional consumer brief translations (`zu`, `xh`, `nso`, `ve`, `ts`).

## Project Structure

```text
src/
  components/
    PlaybookCard.tsx
    RadarFilters.tsx
    SnapshotStatusBar.tsx
    TriageSandbox.tsx
  data/
    snapshots/
      latest.json
      snap-2026-12-19T18-00Z.json
  utils/
    piiScrubber.ts
  App.tsx
docs/
  agent-toolkit-proof/
>>>>>>> origin/main
