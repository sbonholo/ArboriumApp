// Copies the map library and fonts from node_modules into www/ (run after `npm install`).
import { copyFileSync, mkdirSync } from 'node:fs';
const cp = (from, to) => { copyFileSync(new URL(`../node_modules/${from}`, import.meta.url), new URL(`../www/${to}`, import.meta.url)); console.log('→ www/' + to); };
mkdirSync(new URL('../www/vendor', import.meta.url), { recursive: true });
mkdirSync(new URL('../www/fonts', import.meta.url), { recursive: true });
cp('maplibre-gl/dist/maplibre-gl.js', 'vendor/maplibre-gl.js');
cp('maplibre-gl/dist/maplibre-gl.css', 'vendor/maplibre-gl.css');
cp('maplibre-gl/LICENSE.txt', 'vendor/maplibre-LICENSE.txt');
cp('@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2', 'fonts/fraunces.woff2');
cp('@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2', 'fonts/fraunces-italic.woff2');
cp('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'fonts/manrope.woff2');
