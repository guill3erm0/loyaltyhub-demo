import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...next,
  ...typescript,
  globalIgnores([
    '.next/**',
    'preview/.next/**',
    'preview/out/**',
    'preview/next-env.d.ts',
    'out/**',
    'coverage/**',
    '.local/**',
    'src/generated/**',
    'next-env.d.ts',
  ]),
]);
