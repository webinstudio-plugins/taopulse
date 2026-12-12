import { readFile, writeFile } from 'node:fs/promises';

// Pages serves only /docs. Keep the published modules byte-identical to their sources.
const modules = ['metrics', 'epoch', 'topology', 'yuma-engine', 'integrity', 'formats', 'ci-gate', 'rpc-client'];
for (const name of modules) {
  const src = new URL(`../src/${name}.mjs`, import.meta.url);
  const dest = new URL(`../docs/lib/${name}.mjs`, import.meta.url);
  const bytes = await readFile(src);
  if (process.argv.includes('--check')) {
    if (!bytes.equals(await readFile(dest))) throw new Error(`Outdated ${name}. Run npm run sync`);
  } else {
    await writeFile(dest, bytes);
  }
}
