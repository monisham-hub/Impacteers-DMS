import { cp, mkdir, rm } from 'node:fs/promises';

const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(new URL('src/js/', output), { recursive: true });
for (const entry of ['index.html', 'assets', 'src/css', 'src/js']) {
  await cp(new URL(`../${entry}`, import.meta.url), new URL(entry, output), {
    recursive: true,
    filter: source => !source.endsWith('.bak')
  });
}
