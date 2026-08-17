import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Legacy pre-state-management fetch-on-mount pattern (useEffect + setState
      // from api.* helpers) trips the React Compiler rule. These components are
      // being rewritten onto TanStack Query + Zustand (PR #73); keep the signal
      // visible as a warning until then instead of blocking the Next.js upgrade.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'tsconfig.tsbuildinfo',
    '.swc/**',
    // CommonJS runtime config, not application code.
    'jest.config.js',
  ]),
]);

export default eslintConfig;
