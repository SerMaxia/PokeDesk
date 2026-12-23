const fs = require('fs');
const path = require('path');

const POKEAPI_CSV_BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const POKEAPI_ITEM_SPRITE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/';
const SHOWDOWN_GEN5ANI = 'https://play.pokemonshowdown.com/sprites/gen5ani/';
const SHOWDOWN_GEN5ANI_SHINY = 'https://play.pokemonshowdown.com/sprites/gen5ani-shiny/';
const SHOWDOWN_GEN5 = 'https://play.pokemonshowdown.com/sprites/gen5/';
const SHOWDOWN_GEN5_SHINY = 'https://play.pokemonshowdown.com/sprites/gen5-shiny/';
const POKENNECTION_BW_RAW = 'https://raw.githubusercontent.com/JhonaMath/pokennection-sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/';
const GHASTY_RAW = 'https://raw.githubusercontent.com/Ghasty001/Animated_sprites_by_Ghasty001/main/';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        // skip
      } else if (ch === '\n') {
        row.push(field);
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const headers = rows[0] || [];
  return rows.slice(1).map((r) => {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = r[j] ?? '';
    }
    return obj;
  });
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'PocketDesk-DexBuilder/5.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'PocketDesk-DexBuilder/5.0' } });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function extractSlugs(html, ext) {
  const set = new Set();
  const re = new RegExp(`href="(?:\\./)?([a-z0-9-]+)\\.${ext}"`, 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    set.add(m[1].toLowerCase());
  }
  return set;
}

const SLUG_OVERRIDES = {
  'nidoran-f': 'nidoranf',
  'nidoran-m': 'nidoranm',
  'mr-mime': 'mrmime',
  'mime-jr': 'mimejr',
  'ho-oh': 'hooh',
  'porygon-z': 'porygonz',
  'type-null': 'typenull',
  'jangmo-o': 'jangmoo',
  'hakamo-o': 'hakamoo',
  'kommo-o': 'kommoo',
  'tapu-koko': 'tapukoko',
  'tapu-lele': 'tapulele',
  'tapu-bulu': 'tapubulu',
  'tapu-fini': 'tapufini',
  'mr-rime': 'mrrime',
  'oricorio': 'oricorio-pompom',
  'great-tusk': 'greattusk',
  'scream-tail': 'screamtail',
  'brute-bonnet': 'brutebonnet',
  'flutter-mane': 'fluttermane',
  'slither-wing': 'slitherwing',
  'sandy-shocks': 'sandyshocks',
  'iron-treads': 'irontreads',
  'iron-bundle': 'ironbundle',
  'iron-hands': 'ironhands',
  'iron-jugulis': 'ironjugulis',
  'iron-moth': 'ironmoth',
  'iron-thorns': 'ironthorns',
  'wo-chien': 'wochien',
  'chien-pao': 'chienpao',
  'ting-lu': 'tinglu',
  'chi-yu': 'chiyu',
  'roaring-moon': 'roaringmoon',
  'iron-valiant': 'ironvaliant',
  'walking-wake': 'walkingwake',
  'iron-leaves': 'ironleaves',
  'gouging-fire': 'gougingfire',
  'raging-bolt': 'ragingbolt',
  'iron-boulder': 'ironboulder',
  'iron-crown': 'ironcrown'
};

// Modern Gen 8/9 & Legends Arceus item-based rules for location/beauty/special evolutions
const MODERN_EVO_OVERRIDES = {
  470: { item: 'leaf-stone' },          // Phyllali (Leafeon)
  471: { item: 'ice-stone' },           // Givrali (Glaceon)
  462: { item: 'thunder-stone' },       // Magnézone
  476: { item: 'thunder-stone' },       // Tarinorme
  738: { item: 'thunder-stone' },       // Lucanon
  740: { item: 'ice-stone' },           // Crabominable
  350: { item: 'prism-scale' },         // Milobellus (Écaille Bel)
  700: { minHappiness: 160, item: 'shiny-stone' }, // Nymphali (distinct de Mentali/Noctali)
  463: { minLevel: 33 },                // Coudlangue (Roulade Niv. 33)
  465: { minLevel: 36 },                // Bouldeneu (Pouvoir Antique)
  469: { minLevel: 33 },                // Yanmega (Pouvoir Antique)
  473: { minLevel: 33 },                // Mammochon (Pouvoir Antique)
  424: { minLevel: 32 },                // Capidextre (Coup Double)
  185: { minLevel: 15 },                // Simularbre (Copie)
  122: { minLevel: 15 },                // M. Mime (Copie)
  763: { minLevel: 28 },                // Sucreine (Écrasement)
  867: { minLevel: 34 },                // Tutétékri
  865: { minLevel: 30 },                // Palarticho
  869: { item: 'strawberry-sweet' },    // Charmilly
  892: { minLevel: 35 },                // Shifours
  900: { item: 'black-augurite' },      // Hachécateur
  901: { item: 'peat-block', timeOfDay: 'night' }, // Ursaking
  902: { minLevel: 36 },                // Paragruel
  904: { minLevel: 28 },                // Qwilpik
  923: { minLevel: 32 },                // Pohmarmotte
  947: { minLevel: 30 },                // Virevorreur
  954: { minLevel: 30 },                // Bérasca
  964: { minLevel: 38 },                // Superdofin
  979: { minLevel: 35 },                // Courrousinge
  982: { minLevel: 32 },                // Deusolourdo
  983: { minLevel: 52 },                // Scalpereur
  999: null,
  1000: { minLevel: 40 },               // Gromago
  1011: { item: 'syrupy-apple' },       // Pomdramour
  1018: { item: 'metal-alloy' },        // Pondralugon
  1019: { minLevel: 40 }                // Pomdorochi
};

// French fallback names for items not always present in older CSVs + custom items
const ITEM_FR_OVERRIDES = {
  'linking-cord': 'Fil de Liaison',
  'fire-stone': 'Pierre Feu',
  'water-stone': 'Pierre Eau',
  'thunder-stone': 'Pierre Foudre',
  'leaf-stone': 'Pierre Plante',
  'moon-stone': 'Pierre Lune',
  'sun-stone': 'Pierre Soleil',
  'shiny-stone': 'Pierre Éclat',
  'dusk-stone': 'Pierre Nuit',
  'dawn-stone': 'Pierre Aube',
  'ice-stone': 'Pierre Glace',
  'oval-stone': 'Pierre Ovale',
  'kings-rock': 'Roche Royale',
  'metal-coat': 'Peau Métal',
  'dragon-scale': 'Écaille Draco',
  'up-grade': 'Améliorator',
  'dubious-disc': 'CD Dubieux',
  'electirizer': 'Électiriseur',
  'magmarizer': 'Magmariseur',
  'protector': 'Protecteur',
  'reaper-cloth': 'Tissu Fauche',
  'prism-scale': 'Écaille Bel',
  'razor-claw': 'Griffe Rasoir',
  'razor-fang': 'Croc Rasoir',
  'deep-sea-tooth': 'Dent Océan',
  'deep-sea-scale': 'Écaille Océan',
  'sachet': 'Sachet Senteur',
  'whipped-dream': 'Chantibonbon',
  'tart-apple': 'Pomme Acidulée',
  'sweet-apple': 'Pomme Sucrée',
  'cracked-pot': 'Théière Fêlée',
  'chipped-pot': 'Théière Ébréchée',
  'galarica-cuff': 'Bracelet Galanoa',
  'galarica-wreath': 'Couronne Galanoa',
  'strawberry-sweet': 'Fraise en Sucre',
  'black-augurite': 'Obsidienne',
  'peat-block': 'Bloc de Tourbe',
  'auspicious-armor': 'Armure de la Fortune',
  'malicious-armor': 'Armure de la Rancune',
  'syrupy-apple': 'Pomme Nectar',
  'unremarkable-teacup': 'Bol Médiocre',
  'masterpiece-teacup': 'Bol Exceptionnel',
  'metal-alloy': 'Métal Composite'
};

// Sprite filename fallbacks on PokeAPI/sprites/items for newest Gen 9/PLA items
const ITEM_SPRITE_FALLBACK = {
  'linking-cord': 'escape-rope',
  'black-augurite': 'dusk-stone',
  'peat-block': 'soft-sand',
  'auspicious-armor': 'fire-stone',
  'malicious-armor': 'dusk-stone',
  'syrupy-apple': 'sweet-apple',
  'unremarkable-teacup': 'cracked-pot',
  'masterpiece-teacup': 'chipped-pot',
  'metal-alloy': 'metal-coat',
  'galarica-cuff': 'kings-rock',
  'galarica-wreath': 'kings-rock'
};

function candidateSlugs(identifier) {
  const list = [];
  if (SLUG_OVERRIDES[identifier]) list.push(SLUG_OVERRIDES[identifier]);
  const noHyphen = identifier.toLowerCase().replace(/[^a-z0-9]/g, '');
  const withHyphen = identifier.toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!list.includes(noHyphen)) list.push(noHyphen);
  if (!list.includes(withHyphen)) list.push(withHyphen);
  return list;
}

function getGeneration(dexNum) {
  if (dexNum <= 151) return 1;
  if (dexNum <= 251) return 2;
  if (dexNum <= 386) return 3;
  if (dexNum <= 493) return 4;
  if (dexNum <= 649) return 5;
  if (dexNum <= 721) return 6;
  if (dexNum <= 809) return 7;
  if (dexNum <= 905) return 8;
  return 9;
}

function computeRarity({ isMythical, isLegendary, bst, captureRate, stage, hasEvo }) {
  if (isMythical) return 'mythic';
  if (isLegendary) return 'legendary';
  if (bst >= 580) return 'legendary';
  if (bst >= 500 || (captureRate <= 45 && !hasEvo)) return 'epic';
  if (bst >= 400 || captureRate <= 90 || stage >= 2) return 'rare';
  return 'common';
}

function formatEvoLabel(evo, itemFrMap) {
  const parts = [];
  if (evo.minLevel) parts.push(`Niv. ${evo.minLevel}`);
  if (evo.minHappiness) parts.push(`Bonheur ${evo.minHappiness}`);
  if (evo.item) parts.push(itemFrMap.get(evo.item) || ITEM_FR_OVERRIDES[evo.item] || evo.item);
  if (evo.gender === 'F') parts.push('Femelle ♀');
  else if (evo.gender === 'M') parts.push('Mâle ♂');
  if (evo.timeOfDay === 'day') parts.push('Jour');
  else if (evo.timeOfDay === 'night') parts.push('Nuit');
  else if (evo.timeOfDay === 'dusk') parts.push('Crépuscule');
  return parts.join(' + ') || 'Niv. 20';
}

async function main() {
  console.log('Fetching PokéAPI CSVs (species, evolutions, items FR) and 5G sprite indexes...');
  const [
    gen5AniHtml,
    gen5AniShinyHtml,
    gen5Html,
    gen5ShinyHtml,
    pokennectionTree,
    ghastyTree,
    itemSpriteTree,
    speciesCsv,
    speciesNamesCsv,
    flavorCsv,
    pokemonCsv,
    typesCsv,
    pokemonTypesCsv,
    pokemonStatsCsv,
    evoCsv,
    itemsCsv,
    itemNamesCsv
  ] = await Promise.all([
    fetchText(SHOWDOWN_GEN5ANI),
    fetchText(SHOWDOWN_GEN5ANI_SHINY),
    fetchText(SHOWDOWN_GEN5),
    fetchText(SHOWDOWN_GEN5_SHINY),
    fetchJsonSafe('https://api.github.com/repos/JhonaMath/pokennection-sprites/git/trees/HEAD?recursive=1'),
    fetchJsonSafe('https://api.github.com/repos/Ghasty001/Animated_sprites_by_Ghasty001/git/trees/HEAD?recursive=1'),
    fetchJsonSafe('https://api.github.com/repos/PokeAPI/sprites/contents/sprites/items'),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_species.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_species_names.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_species_flavor_text.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/types.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_types.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_stats.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/pokemon_evolution.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/items.csv`),
    fetchText(`${POKEAPI_CSV_BASE}/item_names.csv`)
  ]);

  const gen5AniSlugs = extractSlugs(gen5AniHtml, 'gif');
  const gen5AniShinySlugs = extractSlugs(gen5AniShinyHtml, 'gif');
  const gen5Slugs = extractSlugs(gen5Html, 'png');
  const gen5ShinySlugs = extractSlugs(gen5ShinyHtml, 'png');

  const availableItemSprites = new Set(
    Array.isArray(itemSpriteTree)
      ? itemSpriteTree.filter((f) => f.name?.endsWith('.png')).map((f) => f.name.slice(0, -4))
      : []
  );

  const pokennectionNormal = new Set();
  const pokennectionShiny = new Set();
  const bwPrefix = 'sprites/pokemon/versions/generation-v/black-white/animated/';
  for (const node of (pokennectionTree?.tree || [])) {
    if (node.path.startsWith(bwPrefix)) {
      const rest = node.path.slice(bwPrefix.length);
      if (/^\d+\.gif$/.test(rest)) pokennectionNormal.add(Number(rest.slice(0, -4)));
      else if (/^shiny\/\d+\.gif$/.test(rest)) pokennectionShiny.add(Number(rest.slice(6, -4)));
    }
  }

  const ghastyNormal = new Map();
  const ghastyShiny = new Map();
  for (const node of (ghastyTree?.tree || [])) {
    if (node.path.startsWith('FRONT/') && node.path.endsWith('.gif')) {
      const fname = node.path.slice(6);
      const key = fname.slice(0, -4).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!ghastyNormal.has(key)) ghastyNormal.set(key, fname);
    } else if (node.path.startsWith('FRONT_SHINY/') && node.path.endsWith('.gif')) {
      const fname = node.path.slice(12);
      const key = fname.slice(0, -4).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!ghastyShiny.has(key)) ghastyShiny.set(key, fname);
    }
  }

  const speciesRows = parseCsv(speciesCsv)
    .filter((r) => Number(r.id) >= 1)
    .sort((a, b) => Number(a.id) - Number(b.id));
  const nameRows = parseCsv(speciesNamesCsv);
  const flavorRows = parseCsv(flavorCsv);
  const pokemonRows = parseCsv(pokemonCsv);
  const typeRows = parseCsv(typesCsv);
  const pokeTypeRows = parseCsv(pokemonTypesCsv);
  const pokeStatRows = parseCsv(pokemonStatsCsv);
  const evoRows = parseCsv(evoCsv);
  const itemRows = parseCsv(itemsCsv);
  const itemNameRows = parseCsv(itemNamesCsv);

  // Item maps
  const itemSlugById = new Map();
  for (const r of itemRows) itemSlugById.set(Number(r.id), r.identifier);

  const itemFrById = new Map();
  for (const r of itemNameRows) {
    if (r.local_language_id === '5') itemFrById.set(Number(r.item_id), r.name);
  }
  const itemFrBySlug = new Map();
  for (const [id, slug] of itemSlugById.entries()) {
    itemFrBySlug.set(slug, ITEM_FR_OVERRIDES[slug] || itemFrById.get(id) || slug);
  }
  for (const [slug, name] of Object.entries(ITEM_FR_OVERRIDES)) {
    itemFrBySlug.set(slug, name);
  }

  const frNames = new Map();
  for (const r of nameRows) {
    if (r.local_language_id === '5') frNames.set(Number(r.pokemon_species_id), r.name);
  }

  const frFlavor = new Map();
  for (const r of flavorRows) {
    if (r.language_id === '5') {
      const sid = Number(r.species_id);
      const clean = r.flavor_text.replace(/[\r\n\f]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean) frFlavor.set(sid, clean);
    }
  }

  const typeById = new Map();
  for (const r of typeRows) typeById.set(Number(r.id), r.identifier);

  const defaultPokemonIdBySpecies = new Map();
  const heightByPokemonId = new Map();
  for (const r of pokemonRows) {
    if (r.is_default === '1') {
      defaultPokemonIdBySpecies.set(Number(r.species_id), Number(r.id));
      heightByPokemonId.set(Number(r.id), Number(r.height) || 10);
    }
  }

  const typesByPokemonId = new Map();
  for (const r of pokeTypeRows) {
    const pid = Number(r.pokemon_id);
    if (!typesByPokemonId.has(pid)) typesByPokemonId.set(pid, []);
    typesByPokemonId.get(pid).push({ slot: Number(r.slot), type: typeById.get(Number(r.type_id)) });
  }

  const statsByPokemonId = new Map();
  for (const r of pokeStatRows) {
    const pid = Number(r.pokemon_id);
    if (!statsByPokemonId.has(pid)) statsByPokemonId.set(pid, {});
    statsByPokemonId.get(pid)[Number(r.stat_id)] = Number(r.base_stat);
  }

  // Group all evolution rows by evolved_species_id (prefer default / modern entry)
  const evoRowsByTarget = new Map();
  for (const r of evoRows) {
    const eid = Number(r.evolved_species_id);
    if (!evoRowsByTarget.has(eid)) evoRowsByTarget.set(eid, []);
    evoRowsByTarget.get(eid).push(r);
  }

  const speciesById = new Map();
  const childrenBySpecies = new Map();
  for (const r of speciesRows) {
    const id = Number(r.id);
    speciesById.set(id, r);
    const parent = Number(r.evolves_from_species_id);
    if (parent >= 1) {
      if (!childrenBySpecies.has(parent)) childrenBySpecies.set(parent, []);
      childrenBySpecies.get(parent).push(id);
    }
  }

  function getStage(id) {
    let stage = 1;
    let curr = speciesById.get(id);
    while (curr && Number(curr.evolves_from_species_id) >= 1) {
      stage += 1;
      curr = speciesById.get(Number(curr.evolves_from_species_id));
      if (stage >= 3) break;
    }
    return stage;
  }

  const idSlugByNum = new Map();
  for (const r of speciesRows) {
    const num = Number(r.id);
    const cands = candidateSlugs(r.identifier);
    const hit = cands.find((c) => gen5AniSlugs.has(c)) || cands.find((c) => gen5Slugs.has(c)) || cands[0];
    idSlugByNum.set(num, hit);
  }

  const usedEvoItems = new Set(['linking-cord']);

  function resolveRealEvolutionRule(targetId, parentStage) {
    if (MODERN_EVO_OVERRIDES[targetId]) {
      const ov = MODERN_EVO_OVERRIDES[targetId];
      if (ov.item) usedEvoItems.add(ov.item);
      return {
        to: idSlugByNum.get(targetId),
        minLevel: ov.minLevel || null,
        minHappiness: ov.minHappiness || null,
        timeOfDay: ov.timeOfDay || null,
        gender: ov.gender || null,
        item: ov.item || null
      };
    }

    const rows = evoRowsByTarget.get(targetId) || [];
    // Pick best row: prefer default entry
    const row = rows.find((r) => r.is_default === '1' && !r.required_pokemon_form_id) || rows[0];
    if (!row) {
      return {
        to: idSlugByNum.get(targetId),
        minLevel: parentStage === 1 ? 16 : 32,
        minHappiness: null,
        timeOfDay: null,
        gender: null,
        item: null
      };
    }

    const triggerId = Number(row.evolution_trigger_id);
    let minLevel = Number(row.minimum_level) || null;
    let minHappiness = Number(row.minimum_happiness) || null;
    if (minHappiness && minHappiness > 160) minHappiness = 160;
    let timeOfDay = row.time_of_day ? row.time_of_day.toLowerCase() : null;
    if (timeOfDay === 'full-moon') timeOfDay = 'night';
    const genderId = Number(row.gender_id);
    const gender = genderId === 1 ? 'F' : (genderId === 2 ? 'M' : null);

    let item = null;
    const trigItemId = Number(row.trigger_item_id);
    const heldItemId = Number(row.held_item_id);

    if (triggerId === 3 && trigItemId) {
      item = itemSlugById.get(trigItemId) || null;
    } else if (triggerId === 2) {
      if (heldItemId) {
        item = itemSlugById.get(heldItemId) || 'linking-cord';
      } else {
        item = 'linking-cord';
      }
    } else if (heldItemId) {
      item = itemSlugById.get(heldItemId) || null;
    }

    if (!minLevel && !minHappiness && !item) {
      if (Number(row.minimum_affection) > 0) minHappiness = 160;
      else minLevel = parentStage === 1 ? 20 : 34;
    }

    if (item) usedEvoItems.add(item);

    return {
      to: idSlugByNum.get(targetId),
      minLevel,
      minHappiness,
      timeOfDay,
      gender,
      item
    };
  }

  const creatures = [];

  for (const r of speciesRows) {
    const num = Number(r.id);
    const cands = candidateSlugs(r.identifier);
    const slug = idSlugByNum.get(num);
    const pid = defaultPokemonIdBySpecies.get(num) || num;

    const rawTypes = (typesByPokemonId.get(pid) || [])
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.type)
      .filter(Boolean);
    const types = rawTypes.length > 0 ? rawTypes : ['normal'];

    const st = statsByPokemonId.get(pid) || { 1: 50, 2: 50, 3: 50, 4: 50, 5: 50, 6: 50 };
    const bst = (st[1] || 50) + (st[2] || 50) + (st[3] || 50) + (st[4] || 50) + (st[5] || 50) + (st[6] || 50);

    const hp = Math.max(30, Math.round((st[1] || 50) * 1.05));
    const atk = Math.max(10, Math.round(Math.max(st[2] || 50, st[4] || 50) * 0.42 + Math.min(st[2] || 50, st[4] || 50) * 0.1));
    const def = Math.max(8, Math.round(((st[3] || 50) + (st[5] || 50)) * 0.22));
    const spd = Math.max(8, Math.round((st[6] || 50) * 0.45));

    const stage = getStage(num);
    const childrenIds = (childrenBySpecies.get(num) || []).filter((cid) => speciesById.has(cid));

    const evolutions = childrenIds.map((cid) => {
      const rule = resolveRealEvolutionRule(cid, stage);
      return {
        ...rule,
        label: formatEvoLabel(rule, itemFrBySlug)
      };
    });

    const isLegendary = r.is_legendary === '1';
    const isMythical = r.is_mythical === '1';
    const captureRate = Number(r.capture_rate) || 45;
    const rarity = computeRarity({
      isMythical,
      isLegendary,
      bst,
      captureRate,
      stage,
      hasEvo: childrenIds.length > 0
    });

    let remoteSprite = null;
    let remoteShinySprite = null;
    let spriteStyle = 'gen5ani';

    const sdAniHit = cands.find((c) => gen5AniSlugs.has(c));
    const ghKey = cands.find((c) => ghastyNormal.has(c));
    const sdStaticHit = cands.find((c) => gen5Slugs.has(c));

    if (sdAniHit) {
      remoteSprite = `${SHOWDOWN_GEN5ANI}${sdAniHit}.gif`;
      remoteShinySprite = gen5AniShinySlugs.has(sdAniHit) ? `${SHOWDOWN_GEN5ANI_SHINY}${sdAniHit}.gif` : remoteSprite;
      spriteStyle = 'gen5ani';
    } else if (ghKey) {
      remoteSprite = `${GHASTY_RAW}FRONT/${encodeURIComponent(ghastyNormal.get(ghKey))}`;
      remoteShinySprite = ghastyShiny.has(ghKey)
        ? `${GHASTY_RAW}FRONT_SHINY/${encodeURIComponent(ghastyShiny.get(ghKey))}`
        : remoteSprite;
      spriteStyle = 'gen5ani';
    } else if (pokennectionNormal.has(num)) {
      remoteSprite = `${POKENNECTION_BW_RAW}${num}.gif`;
      remoteShinySprite = pokennectionShiny.has(num) ? `${POKENNECTION_BW_RAW}shiny/${num}.gif` : remoteSprite;
      spriteStyle = 'gen5ani';
    } else if (sdStaticHit) {
      remoteSprite = `${SHOWDOWN_GEN5}${sdStaticHit}.png`;
      remoteShinySprite = gen5ShinySlugs.has(sdStaticHit) ? `${SHOWDOWN_GEN5_SHINY}${sdStaticHit}.png` : remoteSprite;
      spriteStyle = 'gen5';
    }

    const parentId = Number(r.evolves_from_species_id);
    const evolvesFrom = parentId >= 1 && speciesById.has(parentId) ? idSlugByNum.get(parentId) : null;
    const genderRate = r.gender_rate !== '' ? Number(r.gender_rate) : 4;

    creatures.push({
      id: slug,
      dexNumber: num,
      generation: getGeneration(num),
      name: frNames.get(num) || r.identifier,
      type: types[0],
      types,
      rarity,
      stage,
      genderRate,
      evolvesFrom,
      evolutions,
      baseStats: { hp, atk, def, spd },
      heightDm: heightByPokemonId.get(pid) || 10,
      remoteSprite,
      remoteShinySprite,
      spriteStyle,
      description: frFlavor.get(num) || ''
    });
  }

  // Build items.json catalog (evolution items + training & happiness items)
  function getItemSpriteUrl(slug) {
    if (availableItemSprites.has(slug)) return `${POKEAPI_ITEM_SPRITE}${slug}.png`;
    const fb = ITEM_SPRITE_FALLBACK[slug];
    if (fb && availableItemSprites.has(fb)) return `${POKEAPI_ITEM_SPRITE}${fb}.png`;
    return `${POKEAPI_ITEM_SPRITE}rare-candy.png`;
  }

  const STONE_SLUGS = new Set([
    'fire-stone', 'water-stone', 'thunder-stone', 'leaf-stone', 'moon-stone',
    'sun-stone', 'shiny-stone', 'dusk-stone', 'dawn-stone', 'ice-stone', 'oval-stone'
  ]);

  const evolutionItems = [...usedEvoItems]
    .sort((a, b) => (itemFrBySlug.get(a) || a).localeCompare(itemFrBySlug.get(b) || b, 'fr'))
    .map((slug) => ({
      id: slug,
      name: itemFrBySlug.get(slug) || slug,
      category: slug === 'linking-cord' ? 'trade' : (STONE_SLUGS.has(slug) ? 'stone' : 'evo-item'),
      cost: slug === 'linking-cord' ? 350 : (STONE_SLUGS.has(slug) ? 250 : 320),
      spriteUrl: getItemSpriteUrl(slug),
      description: slug === 'linking-cord'
        ? 'Objet mystérieux qui déclenche les évolutions habituellement réservées aux échanges.'
        : 'Objet d’évolution requis par certaines espèces de Pokémon.'
    }));

  const trainingItems = [
    {
      id: 'exp-candy-s',
      name: 'Bonbon Exp. S',
      category: 'training',
      xpGain: 150,
      happinessGain: 5,
      cost: 50,
      spriteUrl: getItemSpriteUrl('exp-candy-s'),
      description: 'Octroie +150 XP et +5 Bonheur à un Pokémon.'
    },
    {
      id: 'exp-candy-m',
      name: 'Bonbon Exp. M',
      category: 'training',
      xpGain: 550,
      happinessGain: 8,
      cost: 160,
      spriteUrl: getItemSpriteUrl('exp-candy-m'),
      description: 'Octroie +550 XP et +8 Bonheur à un Pokémon.'
    },
    {
      id: 'exp-candy-l',
      name: 'Bonbon Exp. L',
      category: 'training',
      xpGain: 1800,
      happinessGain: 12,
      cost: 450,
      spriteUrl: getItemSpriteUrl('exp-candy-l'),
      description: 'Octroie +1 800 XP et +12 Bonheur à un Pokémon.'
    },
    {
      id: 'rare-candy',
      name: 'Super Bonbon',
      category: 'training',
      levelGain: 1,
      happinessGain: 10,
      cost: 300,
      spriteUrl: getItemSpriteUrl('rare-candy'),
      description: 'Fait immédiatement monter un Pokémon de +1 niveau.'
    },
    {
      id: 'sitrus-berry',
      name: 'Baie Sitrus',
      category: 'care',
      xpGain: 15,
      happinessGain: 35,
      cost: 65,
      spriteUrl: getItemSpriteUrl('sitrus-berry'),
      description: 'Friandise appréciée : +35 Bonheur et +15 XP.'
    },
    {
      id: 'soothe-bell-treat',
      name: 'Bain & Toilettage',
      category: 'care',
      xpGain: 25,
      happinessGain: 80,
      cost: 150,
      spriteUrl: getItemSpriteUrl('soothe-bell'),
      description: 'Soin complet chez l’Éleveur : +80 Bonheur immédiatement.'
    }
  ];

  const outCreatures = path.join(__dirname, '..', 'data', 'creatures.json');
  const outItems = path.join(__dirname, '..', 'data', 'items.json');

  fs.writeFileSync(outCreatures, JSON.stringify({
    version: 6,
    notes: 'Pokédex complet Gen 1–9 FR avec vraies conditions d’évolution (niveau, bonheur, jour/nuit, objets, Fil de Liaison) et sprites pixel-art 5G.',
    creatures
  }, null, 2), 'utf8');

  fs.writeFileSync(outItems, JSON.stringify({
    version: 1,
    trainingItems,
    evolutionItems
  }, null, 2), 'utf8');

  console.log(`Wrote ${creatures.length} creatures and ${evolutionItems.length} evolution items + ${trainingItems.length} training items.`);
  for (const id of [1, 25, 64, 93, 95, 133, 356, 447, 207, 349, 82]) {
    const c = creatures.find((x) => x.dexNumber === id);
    console.log(`#${id} ${c.name}:`, c.evolutions.map((e) => `${e.to} [${e.label}]`));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
