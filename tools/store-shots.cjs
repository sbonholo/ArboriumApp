// Store screenshots: drives the app with a fake camera, then frames five screens with captions.
// Usage: python3 -m http.server 8777 -d www &  node tools/store-shots.cjs <fake-camera.mjpeg>
// Output: store/screenshots/0N-*.png at 1290 x 2796 (App Store 6.7", also accepted by Google Play).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const CAM = process.argv[2];
const OUT = path.join(__dirname, '..', 'store', 'screenshots');
const RAW = path.join(OUT, 'raw');
const LAT = 48.85735, LNG = 2.35152;
const BASE = 'http://localhost:8777/';
fs.mkdirSync(RAW, { recursive: true });

const SHOTS = [
  ['01-catch', 'Catch a real tree', 'Point your camera at any tree on your street.'],
  ['02-unique', 'Every tree is one of a kind', 'Find it first and its card is yours.'],
  ['03-leaves', 'Watch it grow Leaves', 'Every kilogram of CO₂ it captures becomes a Leaf.'],
  ['04-world', "See the world's trees", 'A living map of every tree near you.'],
  ['05-grove', 'Grow your grove', 'Collect species from oaks to ancient giants.'],
];

(async () => {
  const browser = await chromium.launch({
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${CAM}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, geolocation: { latitude: LAT, longitude: LNG, accuracy: 6 }, permissions: ['geolocation', 'camera'], hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  // mapped street trees around the spot (the live lookup service is optional)
  const wild = [];
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, r = 0.00025 + (i % 7) * 0.00011;
    wild.push({ type: 'node', id: 9100 + i, lat: LAT + Math.sin(a) * r, lon: LNG + Math.cos(a) * r * 1.5, tags: { natural: 'tree', genus: ['Platanus', 'Tilia', 'Acer', 'Aesculus'][i % 4] } });
  }
  wild[0] = { type: 'node', id: 9001, lat: LAT + 0.00004, lon: LNG + 0.00003, tags: { natural: 'tree', species: 'Castanea sativa', circumference: '1.9', height: '21' } };
  await page.route('**/api/interpreter', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ elements: wild }) }));
  const raw = (n) => page.screenshot({ path: path.join(RAW, n + '.png') });

  await page.goto(BASE);
  await page.waitForTimeout(2500);
  await page.fill('#steward-name', 'Maya');
  await page.click('#onboard button');
  await page.waitForTimeout(8000);

  // 1 camera
  await page.click('#capture-btn');
  await page.waitForTimeout(3000);
  await raw('01-catch');
  // 2 mint ceremony
  await page.click('.shutter');
  await page.waitForSelector('[data-mint]', { timeout: 30000 });
  await page.click('[data-species]');
  await page.fill('.sp-head input', 'chestnut');
  await page.waitForTimeout(300);
  await page.click('.sp-list [data-id="chestnut"]');
  await page.waitForTimeout(300);
  await page.click('[data-mint]');
  await page.waitForTimeout(3600);
  await raw('02-unique');
  await page.click('[data-map]');
  await page.waitForTimeout(1200);

  // a small grove, a few days old
  await page.evaluate(async ([lat, lng]) => {
    const g = await import('./js/game.js');
    const { store } = await import('./js/store.js');
    const { RARITY } = await import('./js/carbon.js');
    const base = g.state.trees[0];
    const photo = await store.getPhoto(base.id);
    const more = [
      ['oak', 'Oak', 'Quercus', 2, 840, 31, -0.00031, 0.00042],
      ['linden', 'Linden', 'Tilia', 0, 260, 12, 0.00038, -0.00022],
      ['ginkgo', 'Ginkgo', 'Ginkgo biloba', 3, 1290, 46, -0.00052, -0.00035],
      ['cherry', 'Cherry', 'Prunus', 0, 120, 6, 0.00021, 0.00061],
      ['plane', 'London plane', 'Platanus × acerifolia', 1, 3480, 115, 0.00058, 0.00015],
    ];
    const day = 864e5;
    for (const [i, [id, common, sci, rarity, stored, year, dLat, dLng]] of more.entries()) {
      const t = { ...base, id: crypto.randomUUID(), token: `ARB-${(0x4a3b + i * 977).toString(16).toUpperCase()}-${(0x2c7d + i * 1531).toString(36).toUpperCase().slice(0, 4)}`,
        speciesId: id, common, sci, rarity, co2Stored: stored, co2Year: year, lat: lat + dLat, lng: lng + dLng,
        mintedAt: base.mintedAt - (9 - i) * day, lastCollected: base.mintedAt - (5 - i % 3) * day, photoHash: crypto.randomUUID() };
      await store.putTree(t, photo);
      await store.addLedger({ at: t.mintedAt, kind: 'discovery', amount: RARITY[rarity].bonus, treeId: t.id, note: `Discovered ${common} · ${RARITY[rarity].name}` });
      g.state.profile.balance += RARITY[rarity].bonus;
    }
    base.lastCollected -= 4 * day; base.mintedAt -= 4 * day;
    await store.putTree(base);
    await store.addLedger({ at: Date.now() - 2 * day, kind: 'gather', amount: 38.4, note: 'Gathered from 4 trees' });
    g.state.profile.balance += 38.4;
    await store.saveProfile(g.state.profile);
  }, [LAT, LNG]);
  await page.reload();
  await page.waitForTimeout(9000);

  // 3 wallet
  await page.click('[data-go="wallet"]');
  await page.waitForTimeout(1500);
  await raw('03-leaves');
  // 4 world map
  await page.click('[data-go="map"]');
  await page.evaluate(() => document.querySelector('#map-hint')?.setAttribute('hidden', ''));
  await page.waitForTimeout(2500);
  await raw('04-world');
  // 5 grove
  await page.click('[data-go="grove"]');
  await page.waitForTimeout(1500);
  await raw('05-grove');

  // frame each one
  const W = 1290, H = 2796;
  const frame = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (const [n, title, sub] of SHOTS) {
    const img = 'data:image/png;base64,' + fs.readFileSync(path.join(RAW, n + '.png')).toString('base64');
    await frame.setContent(`<!doctype html><html><head><style>
      @font-face { font-family: Fraunces; src: url(${BASE}fonts/fraunces.woff2) format('woff2'); font-weight: 100 900; }
      @font-face { font-family: Manrope; src: url(${BASE}fonts/manrope.woff2) format('woff2'); font-weight: 200 800; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; }
      body { background: radial-gradient(120% 55% at 50% 0%, #11402c 0%, #07160f 55%, #04100b 100%); color: #eafff4; font-family: Manrope, sans-serif; text-align: center; }
      h1 { font-family: Fraunces, serif; font-weight: 500; font-size: 100px; line-height: 1.04; letter-spacing: -.02em; margin: 150px 50px 0; white-space: nowrap; font-variation-settings: 'SOFT' 100, 'WONK' 1;
        background: linear-gradient(180deg, #f6fffa 30%, #8dffc2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
      p { font-size: 44px; color: #a5c9b8; margin: 28px 90px 0; line-height: 1.3; font-weight: 500; }
      .phone { position: absolute; left: 50%; top: 600px; width: 960px; transform: translateX(-50%); border-radius: 92px; padding: 22px; background: linear-gradient(160deg, #2b4a3d, #0d1f17 40%, #1c3329); box-shadow: 0 0 0 3px rgba(150, 255, 205, .18), 0 60px 140px rgba(0, 0, 0, .65), 0 0 180px -20px rgba(125, 255, 185, .35); }
      .phone img { display: block; width: 100%; border-radius: 72px; }
    </style></head><body><h1>${title}</h1><p>${sub}</p><div class="phone"><img src="${img}"></div></body></html>`);
    await frame.waitForTimeout(500);
    await frame.screenshot({ path: path.join(OUT, n + '.png') });
  }
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'ok, no page errors');
  await browser.close();
})();
