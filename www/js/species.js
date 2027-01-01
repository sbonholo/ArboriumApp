// Species reference table.
// d  = wood density (g/cm3, genus-level averages, Global Wood Density Database ballpark)
// g  = typical trunk-diameter growth of an open-grown tree (cm per year)
// md = diameter (cm) at which growth has mostly levelled off, mh = typical max height (m)
// t  = bd broadleaf deciduous · be broadleaf evergreen · co conifer · pa palm
// r  = how notable the species is to find (0 everyday street tree … 3 iconic)
// k  = extra names used to match AI / OpenStreetMap species text

const S = (id, c, s, t, d, g, md, mh, r, k = '') => ({ id, c, s, t, d, g, md, mh, r, k });

export const SPECIES = [
  // — temperate broadleaves —
  S('oak', 'Oak', 'Quercus', 'bd', 0.60, 0.60, 200, 35, 1, 'english oak,red oak,pin oak,white oak,carvalho,roble,chêne,eiche'),
  S('live-oak', 'Live oak', 'Quercus virginiana', 'be', 0.80, 0.70, 220, 22, 2, 'holm oak,quercus ilex,cork oak,quercus suber'),
  S('maple', 'Maple', 'Acer', 'bd', 0.52, 0.75, 120, 28, 0, 'norway maple,red maple,sugar maple,silver maple,sycamore maple,bordo,érable,ahorn,arce'),
  S('japanese-maple', 'Japanese maple', 'Acer palmatum', 'bd', 0.55, 0.35, 40, 9, 1),
  S('plane', 'London plane', 'Platanus × acerifolia', 'bd', 0.50, 1.00, 200, 35, 0, 'platanus,sycamore,plátano,platane,platanus occidentalis,platanus hispanica'),
  S('linden', 'Linden', 'Tilia', 'bd', 0.42, 0.70, 150, 30, 0, 'lime tree,basswood,tília,tilo,tilleul,linde'),
  S('birch', 'Birch', 'Betula', 'bd', 0.53, 0.70, 60, 24, 0, 'silver birch,paper birch,river birch,bétula,abedul,bouleau,birke'),
  S('beech', 'Beech', 'Fagus', 'bd', 0.59, 0.55, 180, 38, 1, 'faia,haya,hêtre,buche'),
  S('ash', 'Ash', 'Fraxinus', 'bd', 0.56, 0.80, 130, 32, 0, 'green ash,white ash,freixo,fresno,frêne,esche'),
  S('elm', 'Elm', 'Ulmus', 'bd', 0.52, 0.85, 150, 32, 1, 'olmo,ulmeiro,orme,ulme'),
  S('zelkova', 'Zelkova', 'Zelkova serrata', 'bd', 0.62, 0.80, 120, 25, 1),
  S('horse-chestnut', 'Horse chestnut', 'Aesculus hippocastanum', 'bd', 0.45, 0.75, 150, 28, 0, 'aesculus,buckeye,castanheiro-da-índia,marronnier'),
  S('chestnut', 'Sweet chestnut', 'Castanea sativa', 'bd', 0.44, 0.70, 250, 30, 2, 'castanea,castanheiro,castaño'),
  S('poplar', 'Poplar', 'Populus', 'bd', 0.37, 1.30, 150, 35, 0, 'cottonwood,aspen,álamo,choupo,peuplier,pappel'),
  S('willow', 'Willow', 'Salix', 'bd', 0.36, 1.20, 120, 20, 0, 'weeping willow,salgueiro,chorão,sauce,saule,weide'),
  S('cherry', 'Cherry', 'Prunus', 'bd', 0.50, 0.65, 70, 14, 0, 'sakura,plum,cherry plum,cerejeira,cerezo,cerisier,kirsche,prunus serrulata,prunus avium'),
  S('apple', 'Apple / crabapple', 'Malus', 'bd', 0.61, 0.45, 60, 10, 0, 'macieira,manzano,pommier'),
  S('pear', 'Pear', 'Pyrus', 'bd', 0.60, 0.70, 70, 15, 0, 'callery pear,bradford pear,pereira,peral'),
  S('hawthorn', 'Hawthorn', 'Crataegus', 'bd', 0.68, 0.35, 50, 9, 0),
  S('rowan', 'Rowan', 'Sorbus', 'bd', 0.60, 0.45, 45, 14, 0, 'mountain ash,whitebeam'),
  S('hornbeam', 'Hornbeam', 'Carpinus', 'bd', 0.70, 0.50, 100, 25, 0),
  S('alder', 'Alder', 'Alnus', 'bd', 0.45, 0.85, 80, 25, 0),
  S('walnut', 'Walnut', 'Juglans', 'bd', 0.56, 0.70, 150, 30, 1, 'nogueira,nogal,noyer'),
  S('hickory', 'Hickory / pecan', 'Carya', 'bd', 0.64, 0.55, 130, 35, 1, 'pecan'),
  S('ginkgo', 'Ginkgo', 'Ginkgo biloba', 'bd', 0.45, 0.50, 150, 30, 2, 'maidenhair'),
  S('honey-locust', 'Honey locust', 'Gleditsia triacanthos', 'bd', 0.60, 0.90, 100, 25, 0, 'gleditsia'),
  S('black-locust', 'Black locust', 'Robinia pseudoacacia', 'bd', 0.66, 0.90, 100, 25, 0, 'robinia,false acacia'),
  S('sweetgum', 'Sweetgum', 'Liquidambar styraciflua', 'bd', 0.46, 0.85, 120, 30, 0, 'liquidambar,liquidâmbar'),
  S('tulip-tree', 'Tulip tree', 'Liriodendron tulipifera', 'bd', 0.42, 1.00, 180, 40, 1, 'liriodendron,yellow poplar'),
  S('magnolia', 'Magnolia', 'Magnolia', 'be', 0.46, 0.60, 100, 22, 1, 'southern magnolia,magnólia'),
  S('catalpa', 'Catalpa', 'Catalpa', 'bd', 0.38, 0.90, 100, 18, 1),
  S('dogwood', 'Dogwood', 'Cornus', 'bd', 0.64, 0.30, 35, 9, 0),
  S('redbud', 'Redbud / Judas tree', 'Cercis', 'bd', 0.58, 0.40, 35, 9, 0, 'judas tree,olaia'),
  S('crape-myrtle', 'Crape myrtle', 'Lagerstroemia indica', 'bd', 0.60, 0.45, 40, 8, 0, 'lagerstroemia,resedá,extremosa'),
  S('pagoda', 'Pagoda tree', 'Styphnolobium japonicum', 'bd', 0.62, 0.80, 100, 22, 1, 'sophora'),
  S('golden-rain', 'Golden rain tree', 'Koelreuteria paniculata', 'bd', 0.55, 0.60, 60, 12, 1, 'koelreuteria'),
  S('holly', 'Holly', 'Ilex', 'be', 0.55, 0.30, 50, 12, 0, 'azevinho,acebo'),
  S('olive', 'Olive', 'Olea europaea', 'be', 0.85, 0.30, 200, 12, 2, 'olea,oliveira,olivo'),
  S('citrus', 'Citrus', 'Citrus', 'be', 0.70, 0.35, 40, 8, 0, 'orange,lemon,laranjeira,limoeiro,naranjo'),
  S('camphor', 'Camphor tree', 'Cinnamomum camphora', 'be', 0.50, 0.90, 200, 28, 1, 'cinnamomum,canforeira'),
  S('eucalyptus', 'Eucalyptus', 'Eucalyptus', 'be', 0.65, 1.40, 200, 50, 0, 'gum tree,corymbia,eucalipto'),
  S('acacia', 'Acacia / wattle', 'Acacia', 'be', 0.70, 0.80, 80, 18, 0, 'wattle,vachellia,senegalia,acácia'),
  S('fig', 'Fig / banyan', 'Ficus', 'be', 0.45, 1.00, 300, 28, 2, 'banyan,ficus benjamina,ficus microcarpa,rubber tree,figueira,higuera,strangler fig'),
  // — tropical & subtropical —
  S('ipe', 'Ipê', 'Handroanthus', 'bd', 0.92, 0.55, 120, 28, 2, 'tabebuia,trumpet tree,ipê-amarelo,ipê-roxo,ipê-rosa,lapacho,pink trumpet'),
  S('jacaranda', 'Jacaranda', 'Jacaranda mimosifolia', 'bd', 0.49, 0.90, 100, 18, 1, 'jacarandá'),
  S('flamboyant', 'Flamboyant', 'Delonix regia', 'bd', 0.48, 1.00, 120, 15, 1, 'royal poinciana,flame tree,delonix'),
  S('sibipiruna', 'Sibipiruna', 'Cenostigma pluviosum', 'bd', 0.75, 0.80, 80, 18, 1, 'caesalpinia pluviosa,caesalpinia peltophoroides,poincianella'),
  S('pau-brasil', 'Pau-brasil', 'Paubrasilia echinata', 'be', 0.95, 0.35, 80, 15, 3, 'brazilwood,caesalpinia echinata'),
  S('oiti', 'Oiti', 'Moquilea tomentosa', 'be', 0.80, 0.60, 80, 15, 1, 'licania tomentosa'),
  S('tipu', 'Tipu tree', 'Tipuana tipu', 'bd', 0.60, 1.10, 150, 25, 1, 'tipuana'),
  S('mango', 'Mango', 'Mangifera indica', 'be', 0.55, 0.90, 150, 30, 1, 'mangueira,mangifera'),
  S('avocado', 'Avocado', 'Persea americana', 'be', 0.50, 0.70, 80, 18, 0, 'abacateiro,persea,aguacate'),
  S('rain-tree', 'Rain tree', 'Samanea saman', 'be', 0.52, 1.20, 250, 25, 2, 'albizia saman,monkeypod,saman'),
  S('neem', 'Neem', 'Azadirachta indica', 'be', 0.65, 0.90, 100, 20, 1, 'azadirachta,nim'),
  S('kapok', 'Kapok / Ceiba', 'Ceiba', 'bd', 0.30, 1.50, 300, 55, 3, 'ceiba pentandra,ceiba speciosa,paineira,silk floss,sumaúma'),
  S('baobab', 'Baobab', 'Adansonia', 'bd', 0.30, 0.50, 700, 22, 3, 'adansonia digitata,embondeiro'),
  S('jequitiba', 'Jequitibá', 'Cariniana', 'bd', 0.58, 0.60, 300, 45, 3, 'cariniana legalis,cariniana estrellensis'),
  S('brazil-nut', 'Brazil nut', 'Bertholletia excelsa', 'bd', 0.62, 0.60, 250, 45, 3, 'castanheira,bertholletia'),
  S('mahogany', 'Mahogany', 'Swietenia', 'bd', 0.52, 0.80, 180, 35, 2, 'mogno,caoba,khaya'),
  S('teak', 'Teak', 'Tectona grandis', 'bd', 0.60, 0.90, 150, 35, 2, 'tectona,teca'),
  S('frangipani', 'Frangipani', 'Plumeria', 'bd', 0.50, 0.35, 35, 7, 0, 'plumeria,jasmim-manga'),
  S('tamarind', 'Tamarind', 'Tamarindus indica', 'be', 0.75, 0.50, 200, 25, 2, 'tamarindus,tamarindo'),
  S('almond-tropical', 'Tropical almond', 'Terminalia catappa', 'bd', 0.52, 1.00, 120, 25, 0, 'terminalia,amendoeira,chapéu-de-sol,sete-copas'),
  S('casuarina', 'Casuarina', 'Casuarina', 'be', 0.80, 1.00, 80, 30, 0, 'she-oak,australian pine'),
  S('pohutukawa', 'Pōhutukawa', 'Metrosideros excelsa', 'be', 0.85, 0.50, 200, 20, 2, 'metrosideros'),
  // — conifers —
  S('pine', 'Pine', 'Pinus', 'co', 0.45, 0.80, 120, 35, 0, 'scots pine,stone pine,loblolly,ponderosa,pinheiro,pino,kiefer'),
  S('spruce', 'Spruce', 'Picea', 'co', 0.38, 0.65, 120, 40, 0, 'norway spruce,blue spruce,abeto,fichte,épicéa'),
  S('fir', 'Fir', 'Abies', 'co', 0.37, 0.65, 150, 45, 1, 'abies,tanne,sapin'),
  S('douglas-fir', 'Douglas fir', 'Pseudotsuga menziesii', 'co', 0.45, 0.90, 250, 60, 2, 'pseudotsuga'),
  S('cedar', 'Cedar', 'Cedrus', 'co', 0.45, 0.80, 250, 35, 2, 'atlas cedar,deodar,cedar of lebanon,cedro'),
  S('cypress', 'Cypress', 'Cupressus', 'co', 0.44, 0.75, 150, 30, 0, 'leyland,chamaecyparis,cupressocyparis,cipreste,ciprés,thuja,arborvitae'),
  S('bald-cypress', 'Bald cypress', 'Taxodium distichum', 'co', 0.42, 0.80, 300, 35, 2, 'taxodium,montezuma cypress,ahuehuete'),
  S('redwood', 'Coast redwood', 'Sequoia sempervirens', 'co', 0.36, 1.30, 600, 100, 3, 'sequoia'),
  S('giant-sequoia', 'Giant sequoia', 'Sequoiadendron giganteum', 'co', 0.34, 1.50, 800, 85, 3, 'sequoiadendron,wellingtonia'),
  S('dawn-redwood', 'Dawn redwood', 'Metasequoia glyptostroboides', 'co', 0.30, 1.20, 200, 40, 2, 'metasequoia'),
  S('larch', 'Larch', 'Larix', 'co', 0.47, 0.70, 120, 40, 1, 'lariço,alerce,lärche'),
  S('yew', 'Yew', 'Taxus', 'co', 0.60, 0.25, 300, 18, 2, 'teixo,tejo'),
  S('juniper', 'Juniper', 'Juniperus', 'co', 0.48, 0.30, 80, 15, 0, 'red cedar,zimbro,enebro'),
  S('araucaria', 'Araucaria', 'Araucaria', 'co', 0.48, 0.70, 200, 45, 2, 'monkey puzzle,norfolk island pine,pinheiro-do-paraná,paraná pine,bunya'),
  S('kauri', 'Kauri', 'Agathis', 'co', 0.50, 0.40, 400, 45, 3, 'agathis australis'),
  // — palms —
  S('coconut', 'Coconut palm', 'Cocos nucifera', 'pa', 0.50, 0, 35, 25, 0, 'cocos,coqueiro,cocotero'),
  S('date-palm', 'Date palm', 'Phoenix', 'pa', 0.45, 0, 70, 22, 1, 'canary palm,phoenix canariensis,phoenix dactylifera,tamareira'),
  S('royal-palm', 'Royal palm', 'Roystonea', 'pa', 0.40, 0, 55, 28, 1, 'roystonea regia,roystonea oleracea,palmeira-imperial,palmeira-real'),
  S('queen-palm', 'Queen palm', 'Syagrus romanzoffiana', 'pa', 0.45, 0, 40, 16, 0, 'syagrus,jerivá'),
  S('fan-palm', 'Fan palm', 'Washingtonia', 'pa', 0.40, 0, 60, 25, 0, 'washingtonia,trachycarpus,livistona,sabal,palmetto'),
  S('acai', 'Açaí palm', 'Euterpe', 'pa', 0.40, 0, 18, 20, 1, 'euterpe oleracea,juçara,euterpe edulis'),
  // — fallbacks when the species can't be told —
  // growth and wood figures for 'unknown-tree' are the broadleaf ones: the card says the species is not identified
  S('unknown-tree', 'Unidentified tree', 'Species not identified', 'bd', 0.55, 0.70, 120, 25, 0),
  S('unknown-broadleaf', 'Broadleaf tree', 'Unidentified broadleaf', 'bd', 0.55, 0.70, 120, 25, 0),
  S('unknown-conifer', 'Conifer', 'Unidentified conifer', 'co', 0.42, 0.70, 120, 30, 0),
  S('unknown-palm', 'Palm', 'Unidentified palm', 'pa', 0.45, 0, 40, 18, 0),
];

const BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
export const speciesById = (id) => BY_ID.get(id) || BY_ID.get('unknown-broadleaf');

const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ×x-]/g, ' ').replace(/\s+/g, ' ').trim();

const INDEX = SPECIES.map((s) => ({
  s,
  sci: norm(s.s),
  genus: norm(s.s).split(' ')[0],
  names: [norm(s.c), ...s.k.split(',').map(norm).filter(Boolean)],
}));

// Best match for free text such as "Quercus robur", "tilia" or "red maple". Returns null if nothing fits.
export function matchSpecies(...texts) {
  const qs = texts.map(norm).filter(Boolean);
  if (!qs.length) return null;
  const known = INDEX.filter((e) => !e.s.id.startsWith('unknown-'));
  for (const q of qs) for (const e of known) if (q === e.sci || e.names.includes(q)) return e.s;
  for (const q of qs) for (const e of known) if (e.sci.includes(' ') && q.includes(e.sci)) return e.s;
  for (const q of qs) for (const e of known) if (e.names.some((n) => n.includes(' ') && q.includes(n))) return e.s;
  for (const q of qs) {
    const g = q.split(' ')[0];
    const hit = known.filter((e) => e.genus === g).sort((a, b) => a.sci.length - b.sci.length)[0];
    if (hit) return hit.s;
  }
  for (const q of qs) {
    const words = new Set(q.split(' '));
    for (const e of known) if (e.names.some((n) => !n.includes(' ') && words.has(n))) return e.s;
  }
  return null;
}

export function searchSpecies(q) {
  const n = norm(q);
  if (!n) return SPECIES;
  return INDEX.filter((e) => e.sci.includes(n) || e.names.some((x) => x.includes(n))).map((e) => e.s);
}

export const TYPE_LABEL = { bd: 'Broadleaf · deciduous', be: 'Broadleaf · evergreen', co: 'Conifer', pa: 'Palm' };
