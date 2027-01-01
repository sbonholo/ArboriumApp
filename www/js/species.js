// Species reference table.
// d  = wood density (g/cm3): Global Wood Density Database v2.2, doi.org/10.5281/zenodo.18262736, CC BY 4.0 (see SOURCES.md)
// t  = bd broadleaf deciduous · be broadleaf evergreen · co conifer · pa palm
// r  = how notable the kind of tree is in the game (0 everyday street tree … 3 iconic): our own game ranking, not a fact about the species
// k  = extra names used to match AI / OpenStreetMap species text

const S = (id, c, s, t, d, r, k = '') => ({ id, c, s, t, d, r, k });

export const SPECIES = [
  // — temperate broadleaves —
  S('oak', 'Oak', 'Quercus', 'bd', 0.71, 1, 'english oak,red oak,pin oak,white oak,carvalho,roble,chêne,eiche'),
  S('live-oak', 'Live oak', 'Quercus virginiana', 'be', 0.81, 2, 'holm oak,quercus ilex,cork oak,quercus suber'),
  S('maple', 'Maple', 'Acer', 'bd', 0.55, 0, 'norway maple,red maple,sugar maple,silver maple,sycamore maple,bordo,érable,ahorn,arce'),
  S('japanese-maple', 'Japanese maple', 'Acer palmatum', 'bd', 0.59, 1),
  S('plane', 'London plane', 'Platanus × acerifolia', 'bd', 0.52, 0, 'platanus,sycamore,plátano,platane,platanus occidentalis,platanus hispanica'),
  S('linden', 'Linden', 'Tilia', 'bd', 0.43, 0, 'lime tree,basswood,tília,tilo,tilleul,linde'),
  S('birch', 'Birch', 'Betula', 'bd', 0.57, 0, 'silver birch,paper birch,river birch,bétula,abedul,bouleau,birke'),
  S('beech', 'Beech', 'Fagus', 'bd', 0.61, 1, 'faia,haya,hêtre,buche'),
  S('ash', 'Ash', 'Fraxinus', 'bd', 0.59, 0, 'green ash,white ash,freixo,fresno,frêne,esche'),
  S('elm', 'Elm', 'Ulmus', 'bd', 0.58, 1, 'olmo,ulmeiro,orme,ulme'),
  S('zelkova', 'Zelkova', 'Zelkova serrata', 'bd', 0.64, 1),
  S('horse-chestnut', 'Horse chestnut', 'Aesculus hippocastanum', 'bd', 0.45, 0, 'aesculus,buckeye,castanheiro-da-índia,marronnier'),
  S('chestnut', 'Sweet chestnut', 'Castanea sativa', 'bd', 0.53, 2, 'castanea,castanheiro,castaño'),
  S('poplar', 'Poplar', 'Populus', 'bd', 0.39, 0, 'cottonwood,aspen,álamo,choupo,peuplier,pappel'),
  S('willow', 'Willow', 'Salix', 'bd', 0.46, 0, 'weeping willow,salgueiro,chorão,sauce,saule,weide'),
  S('cherry', 'Cherry', 'Prunus', 'bd', 0.60, 0, 'sakura,plum,cherry plum,cerejeira,cerezo,cerisier,kirsche,prunus serrulata,prunus avium'),
  S('apple', 'Apple / crabapple', 'Malus', 'bd', 0.65, 0, 'macieira,manzano,pommier'),
  S('pear', 'Pear', 'Pyrus', 'bd', 0.63, 0, 'callery pear,bradford pear,pereira,peral'),
  S('hawthorn', 'Hawthorn', 'Crataegus', 'bd', 0.63, 0),
  S('rowan', 'Rowan', 'Sorbus', 'bd', 0.61, 0, 'mountain ash,whitebeam'),
  S('hornbeam', 'Hornbeam', 'Carpinus', 'bd', 0.61, 0),
  S('alder', 'Alder', 'Alnus', 'bd', 0.47, 0),
  S('walnut', 'Walnut', 'Juglans', 'bd', 0.49, 1, 'nogueira,nogal,noyer'),
  S('hickory', 'Hickory / pecan', 'Carya', 'bd', 0.64, 1, 'pecan'),
  S('ginkgo', 'Ginkgo', 'Ginkgo biloba', 'bd', 0.47, 2, 'maidenhair'),
  S('honey-locust', 'Honey locust', 'Gleditsia triacanthos', 'bd', 0.60, 0, 'gleditsia'),
  S('black-locust', 'Black locust', 'Robinia pseudoacacia', 'bd', 0.61, 0, 'robinia,false acacia'),
  S('sweetgum', 'Sweetgum', 'Liquidambar styraciflua', 'bd', 0.50, 0, 'liquidambar,liquidâmbar'),
  S('tulip-tree', 'Tulip tree', 'Liriodendron tulipifera', 'bd', 0.44, 1, 'liriodendron,yellow poplar'),
  S('magnolia', 'Magnolia', 'Magnolia', 'be', 0.48, 1, 'southern magnolia,magnólia'),
  S('catalpa', 'Catalpa', 'Catalpa', 'bd', 0.47, 1),
  S('dogwood', 'Dogwood', 'Cornus', 'bd', 0.62, 0),
  S('redbud', 'Redbud / Judas tree', 'Cercis', 'bd', 0.57, 0, 'judas tree,olaia'),
  S('crape-myrtle', 'Crape myrtle', 'Lagerstroemia indica', 'bd', 0.59, 0, 'lagerstroemia,resedá,extremosa'),
  S('pagoda', 'Pagoda tree', 'Styphnolobium japonicum', 'bd', 0.59, 1, 'sophora'),
  S('golden-rain', 'Golden rain tree', 'Koelreuteria paniculata', 'bd', 0.67, 1, 'koelreuteria'),
  S('holly', 'Holly', 'Ilex', 'be', 0.58, 0, 'azevinho,acebo'),
  S('olive', 'Olive', 'Olea europaea', 'be', 0.83, 2, 'olea,oliveira,olivo'),
  S('citrus', 'Citrus', 'Citrus', 'be', 0.67, 0, 'orange,lemon,laranjeira,limoeiro,naranjo'),
  S('camphor', 'Camphor tree', 'Cinnamomum camphora', 'be', 0.48, 1, 'cinnamomum,canforeira'),
  S('eucalyptus', 'Eucalyptus', 'Eucalyptus', 'be', 0.75, 0, 'gum tree,corymbia,eucalipto'),
  S('acacia', 'Acacia / wattle', 'Acacia', 'be', 0.71, 0, 'wattle,vachellia,senegalia,acácia'),
  S('fig', 'Fig / banyan', 'Ficus', 'be', 0.43, 2, 'banyan,ficus benjamina,ficus microcarpa,rubber tree,figueira,higuera,strangler fig'),
  // — tropical & subtropical —
  S('ipe', 'Ipê', 'Handroanthus', 'bd', 0.76, 2, 'tabebuia,trumpet tree,ipê-amarelo,ipê-roxo,ipê-rosa,lapacho,pink trumpet'),
  S('jacaranda', 'Jacaranda', 'Jacaranda mimosifolia', 'bd', 0.52, 1, 'jacarandá'),
  S('flamboyant', 'Flamboyant', 'Delonix regia', 'bd', 0.42, 1, 'royal poinciana,flame tree,delonix'),
  S('sibipiruna', 'Sibipiruna', 'Cenostigma pluviosum', 'bd', 0.79, 1, 'caesalpinia pluviosa,caesalpinia peltophoroides,poincianella'),
  S('pau-brasil', 'Pau-brasil', 'Paubrasilia echinata', 'be', 0.85, 3, 'brazilwood,caesalpinia echinata'),
  S('oiti', 'Oiti', 'Moquilea tomentosa', 'be', 0.71, 1, 'licania tomentosa'),
  S('tipu', 'Tipu tree', 'Tipuana tipu', 'bd', 0.58, 1, 'tipuana'),
  S('mango', 'Mango', 'Mangifera indica', 'be', 0.53, 1, 'mangueira,mangifera'),
  S('avocado', 'Avocado', 'Persea americana', 'be', 0.46, 0, 'abacateiro,persea,aguacate'),
  S('rain-tree', 'Rain tree', 'Samanea saman', 'be', 0.53, 2, 'albizia saman,monkeypod,saman'),
  S('neem', 'Neem', 'Azadirachta indica', 'be', 0.66, 1, 'azadirachta,nim'),
  S('kapok', 'Kapok / Ceiba', 'Ceiba', 'bd', 0.35, 3, 'ceiba pentandra,ceiba speciosa,paineira,silk floss,sumaúma'),
  S('baobab', 'Baobab', 'Adansonia', 'bd', 0.27, 3, 'adansonia digitata,embondeiro'),
  S('jequitiba', 'Jequitibá', 'Cariniana', 'bd', 0.53, 3, 'cariniana legalis,cariniana estrellensis'),
  S('brazil-nut', 'Brazil nut', 'Bertholletia excelsa', 'bd', 0.60, 3, 'castanheira,bertholletia'),
  S('mahogany', 'Mahogany', 'Swietenia', 'bd', 0.55, 2, 'mogno,caoba,khaya'),
  S('teak', 'Teak', 'Tectona grandis', 'bd', 0.57, 2, 'tectona,teca'),
  S('frangipani', 'Frangipani', 'Plumeria', 'bd', 0.53, 0, 'plumeria,jasmim-manga'),
  S('tamarind', 'Tamarind', 'Tamarindus indica', 'be', 0.77, 2, 'tamarindus,tamarindo'),
  S('almond-tropical', 'Tropical almond', 'Terminalia catappa', 'bd', 0.50, 0, 'terminalia,amendoeira,chapéu-de-sol,sete-copas'),
  S('casuarina', 'Casuarina', 'Casuarina', 'be', 0.78, 0, 'she-oak,australian pine'),
  S('pohutukawa', 'Pohutukawa', 'Metrosideros excelsa', 'be', 0.71, 2, 'metrosideros'),
  // — conifers —
  S('pine', 'Pine', 'Pinus', 'co', 0.46, 0, 'scots pine,stone pine,loblolly,ponderosa,pinheiro,pino,kiefer'),
  S('spruce', 'Spruce', 'Picea', 'co', 0.44, 0, 'norway spruce,blue spruce,abeto,fichte,épicéa'),
  S('fir', 'Fir', 'Abies', 'co', 0.40, 1, 'abies,tanne,sapin'),
  S('douglas-fir', 'Douglas fir', 'Pseudotsuga menziesii', 'co', 0.44, 2, 'pseudotsuga'),
  S('cedar', 'Cedar', 'Cedrus', 'co', 0.48, 2, 'atlas cedar,deodar,cedar of lebanon,cedro'),
  S('cypress', 'Cypress', 'Cupressus', 'co', 0.46, 0, 'leyland,chamaecyparis,cupressocyparis,cipreste,ciprés,thuja,arborvitae'),
  S('bald-cypress', 'Bald cypress', 'Taxodium distichum', 'co', 0.41, 2, 'taxodium,montezuma cypress,ahuehuete'),
  S('redwood', 'Coast redwood', 'Sequoia sempervirens', 'co', 0.41, 3, 'sequoia'),
  S('giant-sequoia', 'Giant sequoia', 'Sequoiadendron giganteum', 'co', 0.36, 3, 'sequoiadendron,wellingtonia'),
  S('dawn-redwood', 'Dawn redwood', 'Metasequoia glyptostroboides', 'co', 0.32, 2, 'metasequoia'),
  S('larch', 'Larch', 'Larix', 'co', 0.48, 1, 'lariço,alerce,lärche'),
  S('yew', 'Yew', 'Taxus', 'co', 0.55, 2, 'teixo,tejo'),
  S('juniper', 'Juniper', 'Juniperus', 'co', 0.55, 0, 'red cedar,zimbro,enebro'),
  S('araucaria', 'Araucaria', 'Araucaria', 'co', 0.45, 2, 'monkey puzzle,norfolk island pine,pinheiro-do-paraná,paraná pine,bunya'),
  S('kauri', 'Kauri', 'Agathis', 'co', 0.44, 3, 'agathis australis'),
  // — palms —
  S('coconut', 'Coconut palm', 'Cocos nucifera', 'pa', 0.51, 0, 'cocos,coqueiro,cocotero'),
  S('date-palm', 'Date palm', 'Phoenix', 'pa', 0.52, 1, 'canary palm,phoenix canariensis,phoenix dactylifera,tamareira'),
  S('royal-palm', 'Royal palm', 'Roystonea', 'pa', 0.62, 1, 'roystonea regia,roystonea oleracea,palmeira-imperial,palmeira-real'),
  S('queen-palm', 'Queen palm', 'Syagrus romanzoffiana', 'pa', 0.65, 0, 'syagrus,jerivá'),
  S('fan-palm', 'Fan palm', 'Washingtonia', 'pa', 0.50, 0, 'washingtonia,trachycarpus,livistona,sabal,palmetto'),
  S('acai', 'Açaí palm', 'Euterpe', 'pa', 0.49, 1, 'euterpe oleracea,juçara,euterpe edulis'),
  // — fallbacks when the species can't be told —
  // averages of all broadleaf, conifer or palm genera; 'unknown-tree' uses the broadleaf one and the card says it is not identified
  S('unknown-tree', 'Unidentified tree', 'Species not identified', 'bd', 0.59, 0),
  S('unknown-broadleaf', 'Broadleaf tree', 'Unidentified broadleaf', 'bd', 0.59, 0),
  S('unknown-conifer', 'Conifer', 'Unidentified conifer', 'co', 0.47, 0),
  S('unknown-palm', 'Palm', 'Unidentified palm', 'pa', 0.54, 0),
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
