// World map: a night-forest globe (MapLibre + OpenFreeMap vector tiles, OpenStreetMap data).
// No API key and no per-load billing. Mapped-but-unclaimed "wild" trees come from OpenStreetMap.
import { RARITY } from './carbon.js';
import { distanceM } from './game.js';

const TILES = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

const lang = (navigator.language || 'en').slice(0, 2);
const NAME = ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']];
const FONT = ['Noto Sans Regular'];
const FONT_B = ['Noto Sans Bold'];

const C = {
  land: '#0b1c16', water: '#04101b', wood: '#11412d', grass: '#0e2a1e', park: '#124a33',
  sand: '#1d2a20', ice: '#2a4a48', road: '#1b382d', roadMid: '#25493b', roadBig: '#31604d',
  path: '#28503f', rail: '#1c3029', bld: '#12261e', bldLine: '#1d3a2e', border: '#3b7460',
  label: '#cdf3df', labelDim: '#93c7ae', halo: '#06120e', waterLabel: '#5f95ad',
};

const line = (id, filter, color, width, extra = {}) => ({
  id, type: 'line', source: 'ofm', 'source-layer': 'transportation', filter,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': width, ...extra.paint },
  ...(extra.minzoom ? { minzoom: extra.minzoom } : {}),
});
const cls = (...c) => ['in', ['get', 'class'], ['literal', c]];
const zoomW = (...stops) => ['interpolate', ['exponential', 1.6], ['zoom'], ...stops];

const STYLE = {
  version: 8,
  name: 'Arborium Night Forest',
  glyphs: GLYPHS,
  projection: { type: 'globe' },
  sky: {
    'sky-color': '#03100b', 'horizon-color': '#1f7a57', 'fog-color': '#06140f',
    'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 0.6,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.9, 7, 0],
  },
  sources: { ofm: { type: 'vector', url: TILES } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': ['interpolate', ['linear'], ['zoom'], 0, '#17503a', 5, '#123a2a', 11, C.land] } },
    { id: 'grass', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('grass', 'farmland', 'wetland'), paint: { 'fill-color': C.grass, 'fill-opacity': 0.8 } },
    { id: 'sand', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('sand', 'rock'), paint: { 'fill-color': C.sand, 'fill-opacity': 0.6 } },
    { id: 'ice', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('ice'), paint: { 'fill-color': C.ice, 'fill-opacity': 0.7 } },
    { id: 'park', type: 'fill', source: 'ofm', 'source-layer': 'park', paint: { 'fill-color': C.park, 'fill-opacity': 0.35 } },
    { id: 'wood', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('wood'), paint: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 0, '#1f7a52', 6, '#17593d', 11, C.wood], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 12, 0.7, 16, 0.5] } },
    { id: 'urban-park', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: ['==', ['get', 'subclass'], 'park'], paint: { 'fill-color': C.park, 'fill-opacity': 0.75 } },
    { id: 'waterway', type: 'line', source: 'ofm', 'source-layer': 'waterway', paint: { 'line-color': C.water, 'line-width': zoomW(8, 0.6, 16, 5) } },
    { id: 'water', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': C.water } },
    { id: 'building', type: 'fill', source: 'ofm', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': C.bld, 'fill-outline-color': C.bldLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, 1] } },
    line('path', cls('path', 'track'), C.path, zoomW(14, 0.5, 19, 3), { minzoom: 14, paint: { 'line-dasharray': [1.5, 1.5] } }),
    line('rail', cls('rail', 'transit'), C.rail, zoomW(10, 0.5, 18, 2.5), { minzoom: 10 }),
    line('road-minor', cls('minor', 'service'), C.road, zoomW(12, 0.5, 15, 3, 19, 22), { minzoom: 12 }),
    line('road-mid', cls('secondary', 'tertiary'), C.roadMid, zoomW(8, 0.4, 13, 2.2, 19, 30), { minzoom: 8 }),
    line('road-big', cls('motorway', 'trunk', 'primary'), C.roadBig, zoomW(5, 0.4, 12, 2.6, 19, 36), { minzoom: 5 }),
    { id: 'border', type: 'line', source: 'ofm', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': C.border, 'line-opacity': 0.55, 'line-width': zoomW(1, 0.5, 8, 1.6) } },
    { id: 'border-state', type: 'line', source: 'ofm', 'source-layer': 'boundary', minzoom: 4, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': C.border, 'line-opacity': 0.25, 'line-dasharray': [2, 2], 'line-width': 0.8 } },
    { id: 'street-name', type: 'symbol', source: 'ofm', 'source-layer': 'transportation_name', minzoom: 14.5, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14], 'text-letter-spacing': 0.04 }, paint: { 'text-color': C.labelDim, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } },
    { id: 'water-name', type: 'symbol', source: 'ofm', 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': NAME, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.18, 'text-max-width': 6 }, paint: { 'text-color': C.waterLabel, 'text-halo-color': C.water, 'text-halo-width': 1 } },
    { id: 'place-small', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 10, filter: cls('village', 'suburb', 'quarter', 'neighbourhood', 'hamlet'), layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 11.5, 'text-transform': 'uppercase', 'text-letter-spacing': 0.1, 'text-max-width': 7 }, paint: { 'text-color': C.labelDim, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } },
    { id: 'place-town', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 6, filter: cls('town'), layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10, 12, 14], 'text-max-width': 7 }, paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.5 } },
    { id: 'place-city', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 3, filter: cls('city'), layout: { 'text-field': NAME, 'text-font': FONT_B, 'symbol-sort-key': ['get', 'rank'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 10, 17], 'text-max-width': 7 }, paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.6 } },
    { id: 'place-country', type: 'symbol', source: 'ofm', 'source-layer': 'place', maxzoom: 7, filter: cls('country'), layout: { 'text-field': NAME, 'text-font': FONT_B, 'symbol-sort-key': ['get', 'rank'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 5, 15], 'text-transform': 'uppercase', 'text-letter-spacing': 0.14, 'text-max-width': 7 }, paint: { 'text-color': C.label, 'text-opacity': 0.8, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } },
  ],
};

let map, meMarker, nearMarker, openWild = [], cb = {};
let userTouched = false, spinning = false;
let treeData = [];
const wildCache = new Map(); // id → {id, lat, lng, tags}
let wildTimer = 0, wildSeen = new Set();
const worldCache = new Map(); // token → tree registered by any steward
let worldTimer = 0, worldFetch = null;

const rarityColor = ['match', ['get', 'rarity'], 0, RARITY[0].color, 1, RARITY[1].color, 2, RARITY[2].color, 3, RARITY[3].color, 4, RARITY[4].color, RARITY[0].color];
const fc = (features) => ({ type: 'FeatureCollection', features });

export function initMap(el, callbacks = {}) {
  cb = callbacks;
  if (!window.maplibregl) return null;
  // size the globe to the screen: about 86% of the width, never taller than 60% of the height
  const globeZoom = Math.log2((Math.min(el.clientWidth * 0.86, el.clientHeight * 0.6) * Math.PI) / 512);
  map = new maplibregl.Map({
    container: el, style: STYLE, center: [-30, 18], zoom: Math.max(0.4, globeZoom), minZoom: 0.3, maxZoom: 20,
    attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 150,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Trees © OpenStreetMap contributors' }), 'top-left');

  map.on('load', () => {
    map.addSource('wild', { type: 'geojson', data: fc([]) });
    map.addSource('trees', { type: 'geojson', data: fc([]), cluster: true, clusterRadius: 42, clusterMaxZoom: 13 });
    map.addSource('world', { type: 'geojson', data: fc([]) });

    map.addLayer({ id: 'wild-dot', type: 'circle', source: 'wild', minzoom: 15, paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2, 19, 6],
      'circle-color': '#d9f5e6', 'circle-opacity': 0.28, 'circle-stroke-color': '#d9f5e6', 'circle-stroke-opacity': 0.6, 'circle-stroke-width': 1,
    } });
    // trees other stewards look after: softer, so your own grove stands out
    map.addLayer({ id: 'world-glow', type: 'circle', source: 'world', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 10, 10, 18, 30], 'circle-color': rarityColor, 'circle-blur': 0.9, 'circle-opacity': 0.35,
    } });
    map.addLayer({ id: 'world-core', type: 'circle', source: 'world', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 10, 3.5, 18, 8], 'circle-color': rarityColor, 'circle-opacity': 0.8,
      'circle-stroke-color': '#06140f', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 18, 1.5],
    } });
    map.addLayer({ id: 'cluster-glow', type: 'circle', source: 'trees', filter: ['has', 'point_count'], paint: {
      'circle-radius': ['step', ['get', 'point_count'], 26, 10, 34, 50, 44, 250, 56], 'circle-color': '#58ffa6', 'circle-blur': 1, 'circle-opacity': 0.5,
    } });
    map.addLayer({ id: 'cluster', type: 'circle', source: 'trees', filter: ['has', 'point_count'], paint: {
      'circle-radius': ['step', ['get', 'point_count'], 13, 10, 17, 50, 22, 250, 28], 'circle-color': '#0e3a28', 'circle-stroke-color': '#7dffb9', 'circle-stroke-width': 1.5,
    } });
    map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'trees', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': FONT_B, 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#d9ffe9' } });
    map.addLayer({ id: 'tree-glow', type: 'circle', source: 'trees', filter: ['!', ['has', 'point_count']], paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 10, 10, 18, 18, 46], 'circle-color': rarityColor, 'circle-blur': 0.85, 'circle-opacity': 0.6,
    } });
    map.addLayer({ id: 'tree-core', type: 'circle', source: 'trees', filter: ['!', ['has', 'point_count']], paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.6, 10, 5, 18, 11], 'circle-color': rarityColor, 'circle-stroke-color': '#f4fff8', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 18, 2],
    } });

    pushTrees();
    map.on('click', 'tree-core', (e) => cb.onTree?.(e.features[0].properties.id));
    map.on('click', 'tree-glow', (e) => cb.onTree?.(e.features[0].properties.id));
    map.on('click', 'wild-dot', (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ['tree-core', 'tree-glow'] }).length) return;
      const w = wildCache.get(e.features[0].properties.id);
      if (w) cb.onWild?.(w);
    });
    map.on('click', 'cluster', async (e) => {
      const f = e.features[0];
      const z = await map.getSource('trees').getClusterExpansionZoom(f.properties.cluster_id);
      map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.5 });
    });
    map.on('click', 'world-core', (e) => cb.onWorldTree?.(e.features[0].properties.token));
    for (const l of ['tree-core', 'cluster', 'wild-dot', 'world-core']) {
      map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
    }
    map.on('zoom', paintGuide);
    map.on('moveend', scheduleWild);
    map.on('moveend', scheduleWorld);

    // slow breathing glow on registered trees
    let t = 0;
    setInterval(() => {
      if (document.hidden || !map.getLayer('tree-glow')) return;
      t += 0.35;
      map.setPaintProperty('tree-glow', 'circle-opacity', 0.55 + 0.25 * Math.sin(t));
    }, 180);

    // start with the credits folded away; they open on tap
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
    cb.onReady?.();
    scheduleWorld();
    spin();
  });

  const stopSpin = () => { userTouched = true; };
  for (const ev of ['mousedown', 'touchstart', 'wheel', 'dragstart']) map.on(ev, stopSpin);
  map.on('error', (e) => console.debug('[map]', e?.error?.message || e));
  return map;
}

// Gentle idle rotation of the globe until someone touches it.
function spin() {
  if (spinning || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  spinning = true;
  let last = performance.now();
  const step = (now) => {
    if (userTouched || map.getZoom() > 3) { spinning = false; return; }
    const c = map.getCenter();
    c.lng += ((now - last) / 1000) * 3.2;
    last = now;
    map.jumpTo({ center: c });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function pushTrees() {
  const src = map?.getSource('trees');
  if (!src) return;
  src.setData(fc(treeData.map((t) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [t.lng, t.lat] }, properties: { id: t.id, rarity: t.rarity },
  }))));
  pushWild();
  pushWorld();
}

export function setTrees(trees) { treeData = trees; pushTrees(); }

function pushWild() {
  const src = map?.getSource('wild');
  if (!src) return;
  const claimed = new Set(treeData.map((t) => t.osmId).filter(Boolean));
  const regs = [...treeData, ...worldCache.values()];
  const feats = [];
  openWild = [];
  for (const w of wildCache.values()) {
    if (claimed.has(w.id)) continue;
    if (regs.some((t) => Math.abs(t.lat - w.lat) < 1e-4 && distanceM(t.lat, t.lng, w.lat, w.lng) < 5)) continue;
    openWild.push(w);
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [w.lng, w.lat] }, properties: { id: w.id } });
  }
  src.setData(fc(feats));
}

function pushWorld() {
  const src = map?.getSource('world');
  if (!src) return;
  const mine = new Set(treeData.map((t) => t.token));
  src.setData(fc([...worldCache.values()].filter((t) => !mine.has(t.token)).map((t) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [t.lng, t.lat] }, properties: { token: t.token, rarity: t.rarity },
  }))));
}

// Registered trees from every steward in view, from the shared registry (if switched on).
function scheduleWorld() {
  if (!cb.fetchWorld || !map) return;
  clearTimeout(worldTimer);
  worldTimer = setTimeout(async () => {
    const z = map.getZoom(), b = map.getBounds();
    const box = z < 3.5 ? [-85, -180, 85, 180] : [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
    if (box[3] - box[1] >= 360) { box[1] = -180; box[3] = 180; }
    const call = (worldFetch = cb.fetchWorld(...box));
    try {
      const found = await call;
      if (call !== worldFetch) return;
      for (const t of found) worldCache.set(t.token, t);
      pushWorld();
    } catch { /* registry offline: keep what we have */ }
  }, 600);
}
export const refreshWorld = () => scheduleWorld();
export const forgetWorldTree = (token) => { worldCache.delete(token); pushWorld(); };

async function overpass(query) {
  for (const url of OVERPASS) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 12000);
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      return (json.elements || []).filter((e) => e.type === 'node').map((e) => ({ id: e.id, lat: e.lat, lng: e.lon, tags: e.tags || {} }));
    } catch { /* try the next mirror */ }
  }
  return null;
}

function scheduleWild() {
  clearTimeout(wildTimer);
  if (!map || map.getZoom() < 15.2) return;
  wildTimer = setTimeout(async () => {
    const b = map.getBounds();
    const key = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((x) => x.toFixed(3)).join(',');
    if (wildSeen.has(key)) return;
    wildSeen.add(key);
    const q = `[out:json][timeout:10];node["natural"="tree"](${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()});out 600;`;
    const found = await overpass(q);
    if (!found) { wildSeen.delete(key); return; }
    for (const w of found) wildCache.set(w.id, w);
    pushWild();
    cb.onWildCount?.(found.length);
  }, 700);
}

// Mapped trees close to a position (used at capture time to snap and pre-fill species).
export async function wildNear(lat, lng, radiusM = 18) {
  const cached = [...wildCache.values()].map((w) => ({ ...w, dist: distanceM(lat, lng, w.lat, w.lng) })).filter((w) => w.dist <= radiusM);
  if (cached.length) return cached.sort((a, b) => a.dist - b.dist);
  const found = await overpass(`[out:json][timeout:8];node["natural"="tree"](around:${radiusM},${lat},${lng});out 20;`);
  if (!found) return null; // not the same as no tree: the lookup itself failed
  for (const w of found) wildCache.set(w.id, w);
  pushWild();
  return found.map((w) => ({ ...w, dist: distanceM(lat, lng, w.lat, w.lng) })).sort((a, b) => a.dist - b.dist);
}

export function setMe(lat, lng) {
  if (!map) return;
  if (!meMarker) {
    const el = document.createElement('div');
    el.className = 'me-dot';
    el.innerHTML = '<i></i>';
    meMarker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
  } else meMarker.setLngLat([lng, lat]);
}

// First-run guide: ring the nearest unregistered mapped tree and point at it from the "me" dot.
export function guideFrom(lat, lng) {
  let best = null;
  for (const w of openWild) {
    const dist = distanceM(lat, lng, w.lat, w.lng);
    if (dist <= 500 && (!best || dist < best.dist)) best = { ...w, dist };
  }
  if (!map || !best) { stopGuide(); return null; }
  if (!nearMarker) {
    const el = document.createElement('div');
    el.className = 'near-ping';
    el.innerHTML = '<u></u><b></b>';
    nearMarker = new maplibregl.Marker({ element: el }).setLngLat([best.lng, best.lat]).addTo(map);
  } else nearMarker.setLngLat([best.lng, best.lat]);
  const here = best.dist < 6;
  nearMarker.getElement().querySelector('b').textContent = here ? 'Right here' : `${Math.round(best.dist)} m`;
  const dot = meMarker?.getElement();
  if (dot) {
    const deg = Math.atan2((best.lng - lng) * Math.cos((lat * Math.PI) / 180), best.lat - lat) * (180 / Math.PI);
    dot.querySelector('i').style.transform = `rotate(${deg.toFixed(1)}deg)`;
    dot.dataset.guide = here ? '' : '1';
  }
  paintGuide();
  return best;
}
export function stopGuide() {
  nearMarker?.remove();
  nearMarker = null;
  meMarker?.getElement().classList.remove('guiding');
}
function paintGuide() {
  if (!nearMarker) return;
  const far = map.getZoom() < 14.5;
  nearMarker.getElement().classList.toggle('far', far);
  const dot = meMarker?.getElement();
  dot?.classList.toggle('guiding', !far && dot.dataset.guide === '1');
}

export function flyTo(lat, lng, zoom = 17, opts = {}) {
  if (!map) return;
  userTouched = true;
  map.flyTo({ center: [lng, lat], zoom, speed: 1.1, curve: 1.6, essential: true, ...opts });
}

export const resizeMap = () => map?.resize();
export const getMap = () => map;

// Street-level place name for a card. One request per minted tree.
export async function placeName(lat, lng) {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lng}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok) return '';
    const a = (await res.json()).address || {};
    const street = a.road || a.pedestrian || a.footway || a.park || a.neighbourhood || '';
    const town = a.city || a.town || a.village || a.municipality || a.county || '';
    return [street, town, a.country_code ? a.country_code.toUpperCase() : ''].filter(Boolean).join(', ');
  } catch { return ''; }
}
