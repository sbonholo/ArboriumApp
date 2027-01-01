// Carbon model. Everything here is an estimate from a photo-grade measurement,
// so results are shown as estimates and Leaves are play credits, not certified offsets.
//
// 1. Above-ground dry biomass: Chave et al. 2014 general equation
//      AGB(kg) = 0.0673 × (ρ · D² · H)^0.976      ρ g/cm³, D trunk diameter cm, H height m
// 2. Street and garden trees grow in the open and carry less wood than forest trees
//    of the same girth: × 0.8 (the adjustment i-Tree uses).
// 3. Roots add 26 % (IPCC default root-to-shoot ratio).
// 4. 47 % of dry biomass is carbon (IPCC); 1 kg C = 44/12 kg CO₂.
// 5. Yearly capture = CO₂ stored after one more year of growth − CO₂ stored today.

const OPEN_GROWN = 0.8;
const ROOTS = 1.26;
const CARBON_FRACTION = 0.47;
const CO2_PER_C = 44 / 12;

export function co2StoredKg(dbhCm, heightM, sp) {
  const agb = 0.0673 * Math.pow(sp.d * dbhCm * dbhCm * heightM, 0.976);
  return agb * OPEN_GROWN * ROOTS * CARBON_FRACTION * CO2_PER_C;
}

// One year of growth. Palms gain height, not girth; other trees slow down as they near full size.
function nextYear(dbh, h, sp) {
  if (sp.t === 'pa') {
    const dh = 0.35 * Math.max(0.1, 1 - h / (sp.mh * 1.1));
    return [dbh, h + dh];
  }
  const dd = sp.g * Math.pow(Math.max(0.12, 1 - dbh / sp.md), 0.7);
  const h2 = Math.min(Math.max(h, sp.mh * 1.1), h * Math.pow((dbh + dd) / dbh, 0.6));
  return [dbh + dd, h2];
}

export function co2PerYearKg(dbh, h, sp) {
  const [d2, h2] = nextYear(dbh, h, sp);
  return Math.max(0.05, co2StoredKg(d2, h2, sp) - co2StoredKg(dbh, h, sp));
}

export function ageYears(dbh, h, sp) {
  const a = sp.t === 'pa' ? h / 0.4 + 3 : dbh / Math.max(0.15, sp.g * 0.8) + 2;
  return Math.max(1, Math.round(a));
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
