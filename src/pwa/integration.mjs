// Astro integration: after the build, writes dist/sw.js (src/pwa/sw.js with the build id in front)
// and dist/offline-assets.json (every hashed file in dist/_astro, for "Save for offline").
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export default function pwa() {
  return {
    name: 'papacode-pwa',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const out = fileURLToPath(dir);
        const assets = readdirSync(out + '_astro').sort().filter((f) => !f.startsWith('pdf')).map((f) => '/_astro/' + f); // pdf.js (resume checker) is online-only
        const src = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
        const version = createHash('sha256').update(assets.join('\n') + src).digest('hex').slice(0, 12);
        writeFileSync(out + 'sw.js', `self.__PC = ${JSON.stringify({ version })};\n` + src);
        writeFileSync(out + 'offline-assets.json', JSON.stringify({ version, assets }));
      },
    },
  };
}
