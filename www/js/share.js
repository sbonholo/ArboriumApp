// Sharing: opens the phone's own share sheet (share-kit.js). A shared card shows the photo,
// species, rarity and size only. Never the place, position, date, steward name or token:
// the token would lead to the tree's position once the shared registry is on.
import { RARITY } from './carbon.js';
import { photoUrl } from './card.js';
import { sigilSVG } from './fx.js';
import { fmtEst, fmtAge, fmtInt, toast } from './ui.js';
import { sized } from './game.js';

const Kit = window.ShareKit;
Kit.init({ title: 'Arborium', url: 'https://sbonholo.github.io/ArboriumApp/get/arborium/', lang: 'en', toast, family: 'Manrope, system-ui, sans-serif' });
export const SHARE_ICON = Kit.ICON;

export const shareApp = () => Kit.share({ text: 'Every tree is a treasure. Find real trees near you, collect their Tree Cards and grow a grove with me in Arborium.' });

const loadImage = (src) => new Promise((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = no;
  im.src = src;
});

function cover(g, im, x, y, w, h) {
  const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / k, sh = h / k;
  g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

function lines(g, text, max) {
  const out = [];
  for (const w of text.split(' ')) {
    const t = out.length ? `${out[out.length - 1]} ${w}` : w;
    if (out.length && g.measureText(t).width <= max) out[out.length - 1] = t;
    else out.push(w);
  }
  return out;
}

// The front of the Tree Card, redrawn on a 4:5 picture. Drawing the photo to a canvas also drops its metadata.
async function cardPicture(t) {
  const r = RARITY[t.rarity];
  const [photo, sigil] = await Promise.all([
    photoUrl(t).then(loadImage),
    loadImage(`data:image/svg+xml,${encodeURIComponent(sigilSVG(t.token, Math.sqrt(t.age || 30) * 2.2, r.color).replace('<svg ', '<svg width="480" height="480" '))}`),
    ...['500 80px Fraunces', 'italic 400 40px Fraunces', '800 30px Manrope'].map((f) => document.fonts.load(f)),
  ]);
  return Kit.card({
    bg: ['#0f4230', '#020806'], muted: '#93b9a7', family: 'Manrope, system-ui, sans-serif',
    draw(g, W) {
      const x = 150, y = 60, w = 780, h = 1092, pad = 44;
      const glow = g.createRadialGradient(W / 2, 560, 80, W / 2, 560, 820);
      glow.addColorStop(0, `${r.color}55`);
      glow.addColorStop(1, `${r.color}00`);
      g.fillStyle = glow;
      g.fillRect(0, 0, W, 1350);
      g.beginPath();
      g.roundRect(x, y, w, h, 50);
      g.save();
      g.shadowColor = r.color;
      g.shadowBlur = 60;
      g.fillStyle = '#0a1f17';
      g.fill();
      g.restore();
      g.save();
      g.clip();
      cover(g, photo, x, y, w, h);
      const shade = g.createLinearGradient(0, y, 0, y + h);
      for (const [at, a] of [[0, 0.55], [0.22, 0], [0.46, 0], [0.78, 0.8], [1, 0.96]]) shade.addColorStop(at, `rgba(2, 12, 8, ${a})`);
      g.fillStyle = shade;
      g.fillRect(x, y, w, h);
      g.restore();
      g.strokeStyle = r.color;
      g.lineWidth = 5;
      g.stroke();

      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.font = '800 30px Manrope, sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = '4px';
      const tag = r.name.toUpperCase(), tw = g.measureText(tag).width;
      g.fillStyle = r.color;
      g.beginPath();
      g.roundRect(x + pad - 6, y + pad - 6, tw + 52, 62, 31);
      g.fill();
      g.fillStyle = '#03130c';
      g.fillText(tag, x + pad + 22, y + pad + 36);
      if ('letterSpacing' in g) g.letterSpacing = '0px';

      const base = y + h - pad;
      (sized(t) ? [[fmtEst(t.co2Year), 'CO₂ A YEAR'], [`~${fmtInt(t.height)} m`, 'TALL'], t.age ? [fmtAge(t.age), 'YEARS OLD'] : [fmtEst(t.co2Stored), 'CO₂ HELD']] : []).forEach(([v, k], i) => {
        const sx = x + pad + i * ((w - pad * 2) / 3);
        g.fillStyle = '#eafff4';
        g.font = '800 40px Manrope, sans-serif';
        g.fillText(v, sx, base - 40);
        g.fillStyle = '#93b9a7';
        g.font = '600 26px Manrope, sans-serif';
        g.fillText(k, sx, base);
      });
      g.fillStyle = 'rgba(255, 255, 255, .16)';
      g.fillRect(x + pad, base - 104, w - pad * 2, 2);
      g.fillStyle = '#a9cbbb';
      g.font = 'italic 400 38px Fraunces, serif';
      g.fillText(t.sci, x + pad, base - 136);
      let size = 84, name;
      do { g.font = `500 ${size}px Fraunces, serif`; name = lines(g, t.common, w - pad * 2 - 230); size -= 4; } while ((name.length > 2 || name.some((l) => g.measureText(l).width > w - pad * 2 - 230)) && size > 40);
      g.fillStyle = '#ffffff';
      name.reverse().forEach((l, i) => g.fillText(l, x + pad, base - 196 - i * (size + 4)));
      g.globalAlpha = 0.95;
      g.drawImage(sigil, x + w - pad - 214, base - 360, 230, 230);
      g.globalAlpha = 1;

      g.textAlign = 'center';
      const gold = g.createLinearGradient(0, 1170, 0, 1245);
      gold.addColorStop(0.2, '#f2fff8');
      gold.addColorStop(1, '#7dffb9');
      g.fillStyle = gold;
      g.font = '400 72px Fraunces, serif';
      g.fillText('Arborium', W / 2, 1238);
    },
  });
}

let busy = false;
export async function shareTree(t, { firstOfSpecies = false, levelUp = null } = {}) {
  if (busy) return;
  busy = true;
  try {
    const image = await cardPicture(t).catch((err) => { console.warn('card picture', err); return null; });
    const tree = `${t.common}, ${RARITY[t.rarity].name}`;
    const text = levelUp ? `I reached ${levelUp.name === 'Arborium' ? 'the highest rank' : `the rank of ${levelUp.name}`} in Arborium! My latest Tree Card: ${tree}.`
      : firstOfSpecies && !t.speciesId.startsWith('unknown-') ? `A new species for my grove in Arborium: ${tree}. Which trees grow on your street?`
      : `One of my Tree Cards in Arborium: ${tree}. Which trees grow on your street?`;
    await Kit.share({ text, image, name: 'arborium-tree-card' });
  } finally { busy = false; }
}
