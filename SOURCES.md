# Where Arborium's figures come from

Rule: nothing in Arborium is made up. Every figure is measured, recorded or estimated from a published source listed here. Read Jan 1, 2027.

| Figure | Value | Source |
|---|---|---|
| Wood in the tree above ground | 0.0673 x (density x trunk^2 x height)^0.976 | Chave and others 2014, Global Change Biology, doi 10.1111/gcb.12629. Made for tropical trees, so rougher elsewhere and for palms |
| Trees in the open carry less wood | x 0.8 | US Forest Service, UFORE methods (i-Tree) |
| Roots | + 26%, palms + 30% | US Forest Service, Understanding i-Tree, NRS-200-2023 (Cairns 1997; Singh 2018) |
| Carbon in dry wood | 47%, palms 41% | IPCC 2006 Guidelines, vol. 4, ch. 4, table 4.3; palms: Understanding i-Tree (Sanquetta 2015) |
| Trunk growth, all trees but palms | 0.84 cm a year at every size | Understanding i-Tree: average of measured open-grown street trees. Measured street trees in Chicago kept that pace at every size up to 77 cm and over (0.78 to 1.02 cm; US Forest Service NE-186, ch. 6, table 5) |
| Largest yearly gain | 40 kg of carbon per cm of growth, about 123 kg of CO2 a year | Understanding i-Tree uses it from 7,500 kg of carbon; here it holds for every tree |
| Palm growth | 12.5 cm of height a year (10 to 15 cm) | Coconut manual kept by CIRAD, agritrop.cirad.fr/314368: palms of about 40 years and over. Used for all palms, so young ones are underestimated |
| Age | trunk / 0.84 cm a year | Same growth figure. Not shown for palms: height does not tell their age |
| Car and phone comparisons | 0.393 kg per mile, 12.4 g per charge | US EPA, Greenhouse Gas Equivalencies Calculator, calculations and references |
| Wood density | below | Global Wood Density Database v2.2, doi 10.5281/zenodo.18262736, CC BY 4.0 |

Ours, and said so in the app: rarity (a game score from the kind of tree and its size), and what each one-tap answer for trunk and height stands for.

Simplifications that make yearly capture lean low: height is kept as it is (only the trunk grows), and every kind of tree grows at the same average pace.
One that makes it lean high: shaded and park trees grow more slowly than street trees.

**Before the shared registry opens**, the same figures must go into `supabase/migrations` in ArboriumApp: its species table and growth functions still hold the old ones.

## Wood density, g/cm3

| In the app | Taken from | Density | Records | Studies |
|---|---|---|---|---|
| Oak | Quercus (genus average) | 0.71 | 4781 | 89 |
| Live oak | Quercus virginiana | 0.81 | 4 | 4 |
| Maple | Acer (genus average) | 0.55 | 1015 | 46 |
| Japanese maple | Acer palmatum | 0.59 | 3 | 2 |
| London plane | Platanus (genus average) | 0.52 | 106 | 14 |
| Linden | Tilia (genus average) | 0.43 | 315 | 27 |
| Birch | Betula (genus average) | 0.57 | 1344 | 60 |
| Beech | Fagus (genus average) | 0.61 | 924 | 32 |
| Ash | Fraxinus (genus average) | 0.59 | 361 | 35 |
| Elm | Ulmus (genus average) | 0.58 | 116 | 26 |
| Zelkova | Zelkova serrata | 0.64 | 5 | 4 |
| Horse chestnut | Aesculus hippocastanum | 0.45 | 6 | 5 |
| Sweet chestnut | Castanea sativa | 0.53 | 52 | 9 |
| Poplar | Populus (genus average) | 0.39 | 1295 | 39 |
| Willow | Salix (genus average) | 0.46 | 260 | 36 |
| Cherry | Prunus (genus average) | 0.60 | 320 | 70 |
| Apple / crabapple | Malus (genus average) | 0.65 | 34 | 12 |
| Pear | Pyrus (genus average) | 0.63 | 33 | 11 |
| Hawthorn | Crataegus (genus average) | 0.63 | 46 | 14 |
| Rowan | Sorbus (genus average) | 0.61 | 59 | 17 |
| Hornbeam | Carpinus (genus average) | 0.61 | 210 | 22 |
| Alder | Alnus (genus average) | 0.47 | 567 | 40 |
| Walnut | Juglans (genus average) | 0.49 | 79 | 27 |
| Hickory / pecan | Carya (genus average) | 0.64 | 34 | 8 |
| Ginkgo | Ginkgo biloba | 0.47 | 6 | 3 |
| Honey locust | Gleditsia triacanthos | 0.60 | 8 | 6 |
| Black locust | Robinia pseudoacacia | 0.61 | 102 | 14 |
| Sweetgum | Liquidambar styraciflua | 0.50 | 1545 | 11 |
| Tulip tree | Liriodendron tulipifera | 0.44 | 493 | 9 |
| Magnolia | Magnolia (genus average) | 0.48 | 218 | 48 |
| Catalpa | Catalpa (genus average) | 0.47 | 19 | 10 |
| Dogwood | Cornus (genus average) | 0.62 | 167 | 26 |
| Redbud / Judas tree | Cercis (genus average) | 0.57 | 50 | 8 |
| Crape myrtle | Lagerstroemia indica | 0.59 | 1 | 1 |
| Pagoda tree | Styphnolobium japonicum | 0.59 | 8 | 2 |
| Golden rain tree | Koelreuteria paniculata | 0.67 | 11 | 3 |
| Holly | Ilex (genus average) | 0.58 | 300 | 64 |
| Olive | Olea europaea | 0.83 | 14 | 8 |
| Citrus | Citrus (genus average) | 0.67 | 34 | 9 |
| Camphor tree | Cinnamomum camphora | 0.48 | 24 | 9 |
| Eucalyptus | Eucalyptus (genus average) | 0.75 | 2172 | 53 |
| Acacia / wattle | Acacia (genus average) | 0.71 | 667 | 49 |
| Fig / banyan | Ficus (genus average) | 0.43 | 634 | 105 |
| Ipê | Handroanthus (genus average) | 0.76 | 193 | 55 |
| Jacaranda | Jacaranda mimosifolia | 0.52 | 13 | 9 |
| Flamboyant | Delonix regia | 0.42 | 12 | 5 |
| Sibipiruna | Cenostigma pluviosum | 0.79 | 13 | 8 |
| Pau-brasil | Paubrasilia echinata | 0.85 | 4 | 3 |
| Oiti | Moquilea tomentosa | 0.71 | 2 | 2 |
| Tipu tree | Tipuana tipu | 0.58 | 7 | 5 |
| Mango | Mangifera indica | 0.53 | 42 | 16 |
| Avocado | Persea americana | 0.46 | 15 | 7 |
| Rain tree | Samanea saman | 0.53 | 31 | 16 |
| Neem | Azadirachta indica | 0.66 | 11 | 7 |
| Kapok / Ceiba | Ceiba (genus average) | 0.35 | 134 | 55 |
| Baobab | Adansonia (genus average) | 0.27 | 9 | 2 |
| Jequitibá | Cariniana (genus average) | 0.53 | 42 | 20 |
| Brazil nut | Bertholletia excelsa | 0.60 | 17 | 13 |
| Mahogany | Swietenia (genus average) | 0.55 | 138 | 29 |
| Teak | Tectona grandis | 0.57 | 97 | 19 |
| Frangipani | Plumeria (genus average) | 0.53 | 10 | 6 |
| Tamarind | Tamarindus indica | 0.77 | 28 | 10 |
| Tropical almond | Terminalia catappa | 0.50 | 24 | 7 |
| Casuarina | Casuarina (genus average) | 0.78 | 91 | 21 |
| Pohutukawa | Metrosideros (genus average) | 0.71 | 27 | 12 |
| Pine | Pinus (genus average) | 0.46 | 13011 | 150 |
| Spruce | Picea (genus average) | 0.44 | 1156 | 55 |
| Fir | Abies (genus average) | 0.40 | 513 | 40 |
| Douglas fir | Pseudotsuga menziesii | 0.44 | 65 | 19 |
| Cedar | Cedrus (genus average) | 0.48 | 20 | 9 |
| Cypress | Cupressus (genus average) | 0.46 | 9 | 8 |
| Bald cypress | Taxodium distichum | 0.41 | 175 | 12 |
| Coast redwood | Sequoia sempervirens | 0.41 | 35 | 8 |
| Giant sequoia | Sequoiadendron giganteum | 0.36 | 7 | 4 |
| Dawn redwood | Metasequoia glyptostroboides | 0.32 | 6 | 4 |
| Larch | Larix (genus average) | 0.48 | 300 | 28 |
| Yew | Taxus (genus average) | 0.55 | 21 | 11 |
| Juniper | Juniperus (genus average) | 0.55 | 91 | 24 |
| Araucaria | Araucaria (genus average) | 0.45 | 63 | 18 |
| Kauri | Agathis (genus average) | 0.44 | 64 | 15 |
| Coconut palm | Cocos nucifera | 0.51 | 10 | 5 |
| Date palm | Phoenix (genus average) | 0.52 | 1 | 1 |
| Royal palm | Roystonea (genus average) | 0.62 | 2 | 2 |
| Queen palm | Syagrus romanzoffiana | 0.65 | 1 | 1 |
| Fan palm | Washingtonia (genus average) | 0.50 | 1 | 1 |
| Açaí palm | Euterpe (genus average) | 0.49 | 8 | 8 |
| Unidentified tree | average of 3059 broadleaf genera | 0.59 |  |  |
| Broadleaf tree | average of 3059 broadleaf genera | 0.59 |  |  |
| Conifer | average of 68 conifer and related genera | 0.47 |  |  |
| Palm | average of 44 palm genera | 0.54 |  |  |
