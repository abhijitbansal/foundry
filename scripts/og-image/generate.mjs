// scripts/og-image/generate.mjs
//
// Rasterizes favicon-32.png and favicon-180.png from public/favicon.svg. Run
// by hand after the mark changes and commit the outputs.
// public/og-image.png is not drawn here: it is a capture of the home page
// (node scripts/dev/shoot-og.mjs, after npm run build).
//
//   node scripts/og-image/generate.mjs
//
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

// favicon set — rasterized from the committed favicon.svg (leaf mark,
// fixed colours since favicons don't get data-theme).
const faviconSvgPath = resolve(publicDir, 'favicon.svg');
const faviconSizes = [
  { size: 32, name: 'favicon-32.png' },
  { size: 180, name: 'favicon-180.png' },
];

for (const { size, name } of faviconSizes) {
  const dest = resolve(publicDir, name);
  await sharp(faviconSvgPath).resize(size, size).png().toFile(dest);
  console.log(`[favicon] wrote ${dest}`);
}
