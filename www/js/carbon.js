// Carbon model. Everything here is an estimate, shown as one. Leaves are play credits, not certified offsets.
// Every figure has a published source: see SOURCES.md.
//
// 1. Above-ground dry wood: Chave et al. 2014, AGB(kg) = 0.0673 × (ρ · D² · H)^0.976   ρ g/cm³, D trunk cm, H height m
// 2. Trees in the open carry less wood than forest trees of the same girth: × 0.8 (US Forest Service, i-Tree)
// 3. Roots add 26 %, 30 % for palms (i-Tree)
// 4. Carbon is 47 % of dry wood (IPCC), 41 % for palms (i-Tree); 1 kg C = 44/12 kg CO₂
// 5. Yearly capture = CO₂ held after one more year of average growth − CO₂ held today

const OPEN_GROWN = 0.8;
const CO2_PER_C = 44 / 12;
const TRUNK_CM_YEAR = 0.84; // average of measured open-grown street trees (i-Tree)
const TOP_GAIN = 40; // most carbon, in kg, that each cm of new trunk may add (i-Tree's ceiling for large trees, here for all)
const PALM_M_YEAR = 0.125; // palms gain height, not girth
const isPalm = (sp) => sp.t === 'pa';

const carbonKg = (dbhCm, heightM, sp) => 0.0673 * Math.pow(sp.d * dbhCm * dbhCm * heightM, 0.976) * OPEN_GROWN * (isPalm(sp) ? 1.3 * 0.41 : 1.26 * 0.47);
export const co2StoredKg = (dbhCm, heightM, sp) => carbonKg(dbhCm, heightM, sp) * CO2_PER_C;

export function co2PerYearKg(dbh, h, sp) {
  const now = carbonKg(dbh, h, sp);
  if (isPalm(sp)) return (carbonKg(dbh, h + PALM_M_YEAR, sp) - now) * CO2_PER_C;
  return Math.min(carbonKg(dbh + TRUNK_CM_YEAR, h, sp) - now, TOP_GAIN * TRUNK_CM_YEAR) * CO2_PER_C;
}

// Rough age from the trunk. Null for palms: their height does not tell it.
export const ageYears = (dbh, h, sp) => (isPalm(sp) ? null : Math.max(1, Math.round(dbh / TRUNK_CM_YEAR)));

// A size written on a map record, in metres ("3.8", "380 cm", "30 ft", "12'6\""). Null when it is unreadable or impossible, never a guess.
export function metres(text, lo, hi) {
  const m = String(text ?? '').trim().replace(/^[~≈]\s*/, '').replace(/(\d),(\d)/, '$1.$2').match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m|ft|feet|in|'|"|″|′)?(?:\s*(\d+(?:\.\d+)?)\s*(?:"|″|in))?$/i);
  if (!m) return null;
  const unit = { mm: 0.001, cm: 0.01, m: 1, ft: 0.3048, feet: 0.3048, "'": 0.3048, '′': 0.3048, in: 0.0254, '"': 0.0254, '″': 0.0254 }[(m[2] || 'm').toLowerCase()];
  const v = m[1] * unit + (m[3] || 0) * 0.0254;
  return v >= lo && v <= hi ? v : null;
}
// Trunk width in cm from the girth on a map record. A bare number above 30 is taken as centimetres, as some mappers write it.
export function trunkFromGirth(text) {
  const bare = /^\d+([.,]\d+)?$/.test(String(text ?? '').trim()) && parseFloat(text) > 30;
  const girth = metres(bare ? `${text} cm` : text, 0.06, 40);
  return girth ? (girth / Math.PI) * 100 : null;
}

export const RARITY = [
  { key: 'common', name: 'Common', color: '#8fe3b4', bonus: 5, xp: 10 },
  { key: 'uncommon', name: 'Uncommon', color: '#5fd0ff', bonus: 10, xp: 20 },
  { key: 'rare', name: 'Rare', color: '#b79bff', bonus: 25, xp: 40 },
  { key: 'elder', name: 'Elder', color: '#ffc861', bonus: 60, xp: 80 },
  { key: 'ancient', name: 'Ancient', color: '#ff8ad8', bonus: 150, xp: 160 },
];

export function rarityTier(dbh, h, sp) {
  const size = sp.t === 'pa'
    ? (h < 6 ? 0 : h < 12 ? 1 : h < 18 ? 2 : h < 25 ? 3 : 4)
    : (dbh < 20 ? 0 : dbh < 40 ? 1 : dbh < 70 ? 2 : dbh < 110 ? 3 : 4);
  const score = sp.r + size;
  return score <= 1 ? 0 : score === 2 ? 1 : score === 3 ? 2 : score <= 5 ? 3 : 4;
}

// Full estimate for a measured tree.
export function estimate(dbh, h, sp) {
  const year = co2PerYearKg(dbh, h, sp);
  return {
    stored: co2StoredKg(dbh, h, sp),
    year,
    month: year / 12,
    day: year / 365.25,
    age: ageYears(dbh, h, sp),
    rarity: rarityTier(dbh, h, sp),
  };
}

// A general note for the kind of tree, the date and the latitude; null when the species is not known. Credits accrue evenly across
// the year so that trees are comparable in both hemispheres.
export function seasonNote(lat, sp, date = new Date()) {
  if (sp.id.startsWith('unknown-')) return null;
  if (Math.abs(lat) < 23.5) return { icon: 'sun', text: 'In the tropics, trees like this can grow in most months' };
  const doy = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5;
  let s = Math.cos((2 * Math.PI * (doy - 172)) / 365);
  if (lat < 0) s = -s;
  if (sp.t === 'bd') {
    if (s > 0.35) return { icon: 'sun', text: 'Trees like this capture the most CO₂ at this time of year' };
    if (s > -0.35) return { icon: 'fall', text: 'Between seasons: trees like this are slowing down or waking up' };
    return { icon: 'snow', text: 'Trees like this rest in winter and capture most CO₂ in the warm months' };
  }
  if (s > 0) return { icon: 'sun', text: 'Evergreens like this grow the most at this time of year' };
  return { icon: 'snow', text: 'Evergreens like this keep capturing, more slowly in the cold months' };
}

// Everyday comparisons (factual equivalences, not offset claims). Both figures: US EPA, Greenhouse Gas Equivalencies
// Calculator, Calculations and References (epa.gov, read Jan 1, 2027).
export function equivalents(kg) {
  return {
    carKm: kg / 0.2442, // average US petrol car: 0.393 kg per mile
    phoneCharges: kg / 0.0124, // 12.4 g per smartphone charge
  };
}

// What each one-tap answer stands for: trunk diameter in cm, height in m (a storey is about 3 m).
// Used only when the person taps it: a size nobody gave is never filled in.
export const HUG = [
  { key: 'hand', label: 'Both hands fit round it', dbh: 8 },
  { key: 'arm', label: 'One arm goes round', dbh: 20 },
  { key: 'hug', label: 'A full hug, fingers touch', dbh: 45 },
  { key: 'nohug', label: "Can't reach round it", dbh: 75 },
  { key: 'two', label: 'Two people to circle it', dbh: 115 },
  { key: 'giant', label: 'A giant: three or more', dbh: 180 },
];
export const TALL = [
  { h: 2, label: 'About as tall as me' },
  { h: 4, label: 'A single-storey house' },
  { h: 8, label: 'Two or three storeys' },
  { h: 14, label: 'Four or five storeys' },
  { h: 21, label: 'Six to eight storeys' },
  { h: 30, label: 'Taller still' },
];
