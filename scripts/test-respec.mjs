// Headless integration with the adjacent game checkout. No game code is shipped in the mod.
import { runtimeBuildOptions } from '../node_modules/afnm-types/dist/cli/scripts/extract-mod-translations/runtime.js';
import { build } from 'esbuild';
import { unlink } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const outfile = resolve(
  '../Cultivation/output/respec-test-' + process.pid + '.mjs',
);
await build({
  ...runtimeBuildOptions,
  loader: { ...runtimeBuildOptions.loader, '.bin': 'dataurl' },
  entryPoints: ['scripts/respec.test.mjs'],
  banner: { js: 'import.meta.glob=()=>({});' },
  external: [
    'html-react-parser',
    'react',
    'react-dom',
    '@mui/*',
    '@emotion/*',
    '@reduxjs/*',
    'react-redux',
  ],
  outfile,
});
try {
  await import(pathToFileURL(outfile).href);
} finally {
  await unlink(outfile);
}
