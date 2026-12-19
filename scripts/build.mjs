import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import JSZip from 'jszip';

const manifest = (await readFile('manifest.json', 'utf8')).replaceAll('\r\n', '\n');
const { id, version, entrypoint } = JSON.parse(manifest);
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
if (id !== 'folder-aliases' || version !== pkg.version || entrypoint !== 'index.js') {
  throw new Error('Unexpected plugin ID, version or entrypoint');
}

// Keep esbuild's source paths identical to the Bulwark plugin collection,
// even when this repository is checked out under a different name.
async function bundle() {
  const root = await mkdtemp(join(tmpdir(), 'aliases-'));
  try {
    await cp('src', join(root, id, 'src'), { recursive: true });
    await writeFile(join(root, id, 'manifest.json'), manifest);
    const result = await build({
      absWorkingDir: root,
      entryPoints: [id + '/src/index.js'],
      external: ['@plugin-host', 'react', 'react-dom'],
      platform: 'browser',
      format: 'cjs',
      jsx: 'automatic',
      charset: 'utf8',
      target: 'es2020',
      bundle: true,
      write: false,
    });
    return result.outputFiles[0].text.replaceAll('\r\n', '\n');
  } finally {
    await rm(root, { force: true, recursive: true });
  }
}

const files = { 'manifest.json': manifest, [entrypoint]: await bundle() };
const archive = new JSZip();
await mkdir('dist', { recursive: true });
for (const [file, contents] of Object.entries(files)) {
  await writeFile(join('dist', file), contents);
  archive.file(file, contents, { date: new Date('2026-01-01T00:00:00Z') });
}
const zip = await archive.generateAsync({
  type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 },
});
const name = `Folder-Aliases-${version}.zip`;
const checksum = createHash('sha256').update(zip).digest('hex') + '  ' + name;
await mkdir('artifacts', { recursive: true });
await writeFile(join('artifacts', name), zip);
await writeFile('artifacts/SHA256SUMS.txt', checksum + '\n');
console.log(checksum);
