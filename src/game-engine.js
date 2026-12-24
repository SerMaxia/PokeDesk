const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic'];

const RARITY_META = {
  common:    { label: 'Commun',     color: '#64748b', mult: 1.0,  sellValue: 35 },
  rare:      { label: 'Rare',       color: '#2563eb', mult: 1.22, sellValue: 95 },
  epic:      { label: 'Épique',     color: '#7c3aed', mult: 1.5,  sellValue: 260 },
  legendary: { label: 'Légendaire', color: '#d97706', mult: 1.85, sellValue: 800 },
  mythic:    { label: 'Fabuleux',   color: '#db2777', mult: 2.35, sellValue: 2200 }
};

// Official 18 Pokémon types (French labels, authentic flat palette — zero emojis)
const TYPE_META = {
  normal:   { label: 'Normal',   color: '#9fa19f' },
  fire:     { label: 'Feu',      color: '#e62829' },
  water:    { label: 'Eau',      color: '#2980ef' },
  electric: { label: 'Électrik', color: '#fac000' },
  grass:    { label: 'Plante',   color: '#3fa129' },
  ice:      { label: 'Glace',    color: '#3dcef3' },
  fighting: { label: 'Combat',   color: '#ff8000' },
  poison:   { label: 'Poison',   color: '#9141cb' },
  ground:   { label: 'Sol',      color: '#915121' },
  flying:   { label: 'Vol',      color: '#81b9ef' },
  psychic:  { label: 'Psy',      color: '#ef4179' },
  bug:      { label: 'Insecte',  color: '#91a119' },
  rock:     { label: 'Roche',    color: '#afa981' },
  ghost:    { label: 'Spectre',  color: '#704170' },
  dragon:   { label: 'Dragon',   color: '#5060e1' },
  dark:     { label: 'Ténèbres', color: '#624d4e' },
  steel:    { label: 'Acier',    color: '#60a1b8' },
  fairy:    { label: 'Fée',      color: '#ef70ef' }
};

const TYPE_CHART = {
  normal:   { strong: [], weak: ['rock', 'steel'], immune: ['ghost'] },
  fire:     { strong: ['grass', 'ice', 'bug', 'steel'], weak: ['fire', 'water', 'rock', 'dragon'], immune: [] },
  water:    { strong: ['fire', 'ground', 'rock'], weak: ['water', 'grass', 'dragon'], immune: [] },
  electric: { strong: ['water', 'flying'], weak: ['electric', 'grass', 'dragon'], immune: ['ground'] },
  grass:    { strong: ['water', 'ground', 'rock'], weak: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'], immune: [] },
  ice:      { strong: ['grass', 'ground', 'flying', 'dragon'], weak: ['fire', 'water', 'ice', 'steel'], immune: [] },
  fighting: { strong: ['normal', 'ice', 'rock', 'dark', 'steel'], weak: ['poison', 'flying', 'psychic', 'bug', 'fairy'], immune: ['ghost'] },
  poison:   { strong: ['grass', 'fairy'], weak: ['poison', 'ground', 'rock', 'ghost'], immune: ['steel'] },
  ground:   { strong: ['fire', 'electric', 'poison', 'rock', 'steel'], weak: ['grass', 'bug'], immune: ['flying'] },
  flying:   { strong: ['grass', 'fighting', 'bug'], weak: ['electric', 'rock', 'steel'], immune: [] },
  psychic:  { strong: ['fighting', 'poison'], weak: ['psychic', 'steel'], immune: ['dark'] },
  bug:      { strong: ['grass', 'psychic', 'dark'], weak: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'], immune: [] },
  rock:     { strong: ['fire', 'ice', 'flying', 'bug'], weak: ['fighting', 'ground', 'steel'], immune: [] },
  ghost:    { strong: ['psychic', 'ghost'], weak: ['dark'], immune: ['normal'] },
  dragon:   { strong: ['dragon'], weak: ['steel'], immune: ['fairy'] },
  dark:     { strong: ['psychic', 'ghost'], weak: ['fighting', 'dark', 'fairy'], immune: [] },
  steel:    { strong: ['ice', 'rock', 'fairy'], weak: ['fire', 'water', 'electric', 'steel'], immune: [] },
  fairy:    { strong: ['fighting', 'dragon', 'dark'], weak: ['fire', 'poison', 'steel'], immune: [] }
};

const DAILY_SHOP_PRICES = {
  common: 280,
  rare: 800,
  epic: 2400,
  legendary: 6800,
  mythic: 16000
};

// Mega Evolution (1h / day, Mega Stones are permanent prized items!)
const MEGA_DURATION_MS = 60 * 60 * 1000; // 1 hour
const MEGA_STAT_MULT = 1.25;
const MEGA_COIN_BONUS = 0.35;
const MEGA_XP_BONUS = 0.35;
const MEGA_PICKUP_BONUS = 0.50;
const MEGA_RARE_PICKUP_BONUS = 0.25;
const MEGA_HATCH_STEP_BONUS = 1;

// Authentic 5 Pokémon Berry Flavors (prepared for 4G Poffins!)
const FLAVOR_META = {
  spicy:  { id: 'spicy',  label: 'Épicé', color: '#ef4444' },
  dry:    { id: 'dry',    label: 'Sec',   color: '#3b82f6' },
  sweet:  { id: 'sweet',  label: 'Sucré', color: '#ec4899' },
  bitter: { id: 'bitter', label: 'Amer',  color: '#16a34a' },
  sour:   { id: 'sour',   label: 'Acide', color: '#eab308' }
};

// All 25 official Pokémon Natures with authentic liked & disliked Berry Flavors!
const NATURE_CATALOG = {
  hardi:      { id: 'hardi',      name: 'Hardi',      likes: null,     dislikes: null },
  solo:       { id: 'solo',       name: 'Solo',       likes: 'spicy',  dislikes: 'sour' },
  brave:      { id: 'brave',      name: 'Brave',      likes: 'spicy',  dislikes: 'sweet' },
  rigide:     { id: 'rigide',     name: 'Rigide',     likes: 'spicy',  dislikes: 'dry' },
  mauvais:    { id: 'mauvais',    name: 'Mauvais',    likes: 'spicy',  dislikes: 'bitter' },
  assure:     { id: 'assure',     name: 'Assuré',     likes: 'sour',   dislikes: 'spicy' },
  docile:     { id: 'docile',     name: 'Docile',     likes: null,     dislikes: null },
  relax:      { id: 'relax',      name: 'Relax',      likes: 'sour',   dislikes: 'sweet' },
  malin:      { id: 'malin',      name: 'Malin',      likes: 'sour',   dislikes: 'dry' },
  lache:      { id: 'lache',      name: 'Lâche',      likes: 'sour',   dislikes: 'bitter' },
  timide:     { id: 'timide',     name: 'Timide',     likes: 'sweet',  dislikes: 'spicy' },
  presse:     { id: 'presse',     name: 'Pressé',     likes: 'sweet',  dislikes: 'sour' },
  serieux:    { id: 'serieux',    name: 'Sérieux',    likes: null,     dislikes: null },
  jovial:     { id: 'jovial',     name: 'Jovial',     likes: 'sweet',  dislikes: 'dry' },
  naif:       { id: 'naif',       name: 'Naïf',       likes: 'sweet',  dislikes: 'bitter' },
  modeste:    { id: 'modeste',    name: 'Modeste',    likes: 'dry',    dislikes: 'spicy' },
  doux:       { id: 'doux',       name: 'Doux',       likes: 'dry',    dislikes: 'sour' },
  discret:    { id: 'discret',    name: 'Discret',    likes: 'dry',    dislikes: 'sweet' },
  pudique:    { id: 'pudique',    name: 'Pudique',    likes: null,     dislikes: null },
  foufou:     { id: 'foufou',     name: 'Foufou',     likes: 'dry',    dislikes: 'bitter' },
  calme:      { id: 'calme',      name: 'Calme',      likes: 'bitter', dislikes: 'spicy' },
  gentil:     { id: 'gentil',     name: 'Gentil',     likes: 'bitter', dislikes: 'sour' },
  malpoli:    { id: 'malpoli',    name: 'Malpoli',    likes: 'bitter', dislikes: 'sweet' },
  prudent:    { id: 'prudent',    name: 'Prudent',    likes: 'bitter', dislikes: 'dry' },
  bizarre:    { id: 'bizarre',    name: 'Bizarre',    likes: null,     dislikes: null }
};
const NATURE_IDS = Object.keys(NATURE_CATALOG);

// Regional Voyages (send an evolution-ready Pokémon to Alola, Galar, or Hisui!)
const REGION_VOYAGE_META = {
  alola: { id: 'alola', name: 'Alola', color: '#f59e0b', desc: 'Îles tropicales d’Alola' },
  galar: { id: 'galar', name: 'Galar', color: '#db2777', desc: 'Terres Sauvages de Galar' },
  hisui: { id: 'hisui', name: 'Hisui', color: '#0284c7', desc: 'Anciennes plaines de Hisui' }
};
const VOYAGE_DURATION_MS = 10 * 60 * 1000; // base 10 minutes (scales with distance!)
const VOYAGE_COST = 250; // base 250 ₽ (0 ₽ instant if already in region, 150-400 ₽ by distance!)

// Unified Pokémon World Map Regions (coordinates match sprites/ui/pokemon-world-map.jpg)
const HISUI_EXCLUSIVE_IDS = new Set(['wyrdeer', 'kleavor', 'ursaluna', 'basculegion', 'sneasler', 'overqwil', 'enamorus']);
const WORLD_REGIONS = [
  { id: 'sinnoh', name: 'Sinnoh (Hisui)', evoRegionId: 'hisui', evoRegionName: 'Hisui', gen: 4, regionalForm: 'hisui', x: 12.5, y: 14.0, color: '#2563eb', tagline: 'Mont Couronné, Voilaroc & terres anciennes de Hisui', showcase: ['gible', 'riolu', 'growlithe-hisui', 'zorua-hisui'] },
  { id: 'johto',  name: 'Johto',          gen: 2, regionalForm: null,     x: 19.5, y: 63.5, color: '#d97706', tagline: 'Tours ancestrales, traditions & Zarbi', showcase: ['cyndaquil', 'totodile', 'larvitar', 'togepi'] },
  { id: 'kanto',  name: 'Kanto',          gen: 1, regionalForm: null,     x: 41.0, y: 63.0, color: '#dc2626', tagline: 'Berceau des Dresseurs & Bourg Palette', showcase: ['pikachu', 'charmander', 'eevee', 'dratini'] },
  { id: 'hoenn',  name: 'Hoenn',          gen: 3, regionalForm: null,     x: 12.5, y: 87.0, color: '#059669', tagline: 'Archipel tropical & grandes routes maritimes', showcase: ['mudkip', 'ralts', 'beldum', 'rayquaza'] },
  { id: 'unova',  name: 'Unys',           gen: 5, regionalForm: null,     x: 63.0, y: 37.0, color: '#4f46e5', tagline: 'Métropole de Volucité & grands ponts', showcase: ['snivy', 'zorua', 'axew', 'litwick'] },
  { id: 'alola',  name: 'Alola',          gen: 7, regionalForm: 'alola',  x: 62.5, y: 74.5, color: '#f59e0b', tagline: 'Archipel ensoleillé — Formes & évolutions d’Alola !', showcase: ['vulpix-alola', 'raichu-alola', 'mimikyu', 'rowlet'] },
  { id: 'galar',  name: 'Galar',          gen: 8, regionalForm: 'galar',  x: 83.5, y: 27.5, color: '#db2777', tagline: 'Terres Sauvages — Formes & évolutions de Galar !', showcase: ['ponyta-galar', 'zigzagoon-galar', 'corsola-galar', 'dreepy'] },
  { id: 'kalos',  name: 'Kalos',          gen: 6, regionalForm: null,     x: 88.0, y: 62.0, color: '#7c3aed', tagline: 'Illumis, Méga-Évolution & région de la beauté', showcase: ['froakie', 'honedge', 'goomy', 'sylveon'] },
  { id: 'paldea', name: 'Paldea',         gen: 9, regionalForm: 'paldea', x: 87.5, y: 87.0, color: '#ea580c', tagline: 'Cratère géant & formes régionales de Paldea !', showcase: ['wooper-paldea', 'tinkatink', 'ceruledge', 'fuecoco'] }
];
const WORLD_REGION_MAP = new Map(WORLD_REGIONS.map((r) => [r.id, r]));
const REGION_SPAWN_BIAS = 0.55; // 55% chance to pull from current region's native + regional-form pool!

// Energy & Rest Beds tuning
const ENERGY_TICK_INTERVAL_MS = 30 * 1000; // every 30s
const ENERGY_BED_REGEN_PER_TICK = 2.0;     // +4 / min (+100% in ~25 min)
const ENERGY_DESK_NAP_REGEN_PER_TICK = 0.75; // +1.5 / min gentle desktop nap up to 45%
const ENERGY_DESK_DRAIN_PER_TICK = 0.42;   // ~0.84 / min (~2h continuous roaming)
const ENERGY_BATTLE_DRAIN_PER_WAVE = 1.4;  // gentle battle stamina drain

// Reversible Legendary Fusions (host + partner -> fused form, 100% reversible!)
const LEGENDARY_FUSION_DEFS = [
  { id: 'calyrex-ice',        hostId: 'calyrex',  partnerId: 'glastrier', itemId: 'reins-of-unity', resultId: 'calyrex-ice',        label: 'Sylveroy (Cavalier du Froid)' },
  { id: 'calyrex-shadow',     hostId: 'calyrex',  partnerId: 'spectrier', itemId: 'reins-of-unity', resultId: 'calyrex-shadow',     label: 'Sylveroy (Cavalier d’Effroi)' },
  { id: 'kyurem-black',       hostId: 'kyurem',   partnerId: 'zekrom',    itemId: 'dna-splicers',   resultId: 'kyurem-black',       label: 'Kyurem Noir' },
  { id: 'kyurem-white',       hostId: 'kyurem',   partnerId: 'reshiram',  itemId: 'dna-splicers',   resultId: 'kyurem-white',       label: 'Kyurem Blanc' },
  { id: 'necrozma-duskmane',  hostId: 'necrozma', partnerId: 'solgaleo',  itemId: 'n-solarizer',    resultId: 'necrozma-duskmane',  label: 'Necrozma (Crinière du Couchant)' },
  { id: 'necrozma-dawnwings', hostId: 'necrozma', partnerId: 'lunala',    itemId: 'n-lunarizer',    resultId: 'necrozma-dawnwings', label: 'Necrozma (Ailes de l’Aurore)' }
];

// Special Form Changes (Rotom kitchen appliances = free easter egg! Key-item Legendaries = permanent!)
const SPECIAL_FORM_GROUPS = [
  { group: 'rotom',     forms: ['rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow'], itemId: null, kitchenEasterEgg: true },
  { group: 'deoxys',    forms: ['deoxys', 'deoxys-attack', 'deoxys-defense', 'deoxys-speed'], itemId: null },
  { group: 'shaymin',   forms: ['shaymin', 'shaymin-sky'], itemId: 'gracidea' },
  { group: 'giratina',  forms: ['giratina', 'giratina-origin'], itemId: 'griseous-orb' },
  { group: 'hoopa',     forms: ['hoopa', 'hoopa-unbound'], itemId: 'prison-bottle' },
  { group: 'zacian',    forms: ['zacian', 'zacian-crowned'], itemId: 'rusted-sword' },
  { group: 'zamazenta', forms: ['zamazenta', 'zamazenta-crowned'], itemId: 'rusted-shield' }
];

// Berry Orchard (6 plots)
const ORCHARD_PLOT_COUNT = 6;
const ORCHARD_GROWTH_MS = {
  common:   2 * 60 * 60 * 1000, // 2h
  uncommon: 2 * 60 * 60 * 1000, // 2h
  rare:     2 * 60 * 60 * 1000  // 2h
};
const AUTO_POFFIN_INPUTS_PER_BATCH = 40;

// Gen 8 Galar Chimera Fossil Combinations (Top half + Bottom half)
const GALAR_FOSSIL_COMBOS = {
  'fossilized-bird+fossilized-drake': 'dracozolt',
  'fossilized-bird+fossilized-dino':  'arctozolt',
  'fossilized-fish+fossilized-drake': 'dracovish',
  'fossilized-fish+fossilized-dino':  'arctovish'
};

const DAILY_SHOP_REROLL_COST = 400;
const DAILY_SHOP_SIZE = 6;
const DAILY_ITEMS_SIZE = 6;
const DAILY_ITEMS_REROLL_COST = 500;
const PICKUP_MAX_PER_DAY = 6;
const PICKUP_COOLDOWN_MS = 25 * 60 * 1000; // 25 min minimum between finds
const PICKUP_CHECK_INTERVAL_MS = 60 * 1000; // 1 global roll per minute

const CASINO_TOKEN_PRICE = 20; // 50 Jetons = 1 000 ₽ (tarif authentique Voilaroc)
const CASINO_SPIN_COST = 3;
const CASINO_PRIZES_SIZE = 6;
const CASINO_PRIZES_REROLL_COST = 500; // en Pokédollars
const MAX_RESERVED_PER_SHOP = 3;

const CASINO_POKEMON_POOL = [
  { id: 'clefairy',  name: 'Mélofée',    cost: 480,  desc: 'Mascotte de Voilaroc • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'abra',      name: 'Abra',       cost: 520,  desc: 'Classique du Casino • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'eevee',     name: 'Évoli',      cost: 780,  desc: 'Évolutions multiples • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'scyther',   name: 'Insécateur', cost: 950,  desc: 'Rare et rapide • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'riolu',     name: 'Riolu',      cost: 1100, desc: 'Très prisé à Sinnoh • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'rotom',     name: 'Motisma',    cost: 1150, desc: 'Pokémon rarissime • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'porygon',   name: 'Porygon',    cost: 1250, desc: 'Lot culte du Casino • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'zorua',     name: 'Zorua',      cost: 1350, desc: 'Pokémon illusoire • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'spiritomb', name: 'Spiritomb',  cost: 1500, desc: 'Mystère de Sinnoh • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'gible',     name: 'Griknot',    cost: 1650, desc: 'Dragon rare • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'larvitar',  name: 'Embrylex',   cost: 1650, desc: 'Pseudo-légendaire • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'beldum',    name: 'Terhal',     cost: 1700, desc: 'Acier/Psy d’élite • Titre Voilaroc garanti + Shiny ×2 !' },
  { id: 'dratini',   name: 'Minidraco',  cost: 1750, desc: 'Grand classique du Casino • Titre Voilaroc garanti + Shiny ×2 !' }
];

// Authentic Pokémon Marks & Titles (Insignes & Titres) with light, playful thematic perks!
const TITLE_CATALOG = {
  // Exclusive Voilaroc Casino Titles (100% guaranteed on Casino Prize Counter Pokémon!)
  richissime: {
    id: 'richissime', tier: 'casino', color: '#d97706', markName: 'Insigne Voilaroc',
    m: 'le Richissime', f: 'la Richissime',
    bonusLabel: '+6 % Pokédollars en combat & +1 ₽ par caresse',
    effects: { coinBonus: 0.06, petCoinsBonus: 1 }
  },
  chanceux: {
    id: 'chanceux', tier: 'casino', color: '#16a34a', markName: 'Insigne Trèfle',
    m: 'le Chanceux', f: 'la Chanceuse',
    bonusLabel: '+12 % Ramassage & meilleurs loots (bureau)',
    effects: { pickupBonus: 0.12, rarePickupBonus: 0.14 }
  },
  flambeur: {
    id: 'flambeur', tier: 'casino', color: '#db2777', markName: 'Insigne Jetons',
    m: 'le Flambeur', f: 'la Flambeuse',
    bonusLabel: '+5 % Pokédollars en combat & +10 % revente',
    effects: { coinBonus: 0.05, sellMult: 1.10 }
  },
  jackpot: {
    id: 'jackpot', tier: 'casino', color: '#dc2626', markName: 'Insigne 777',
    m: 'le Jackpot', f: 'la Reine du Jackpot',
    bonusLabel: '+8 % Pokédollars, +10 % Ramassage & +3 % Crit',
    effects: { coinBonus: 0.08, pickupBonus: 0.10, rarePickupBonus: 0.15, critBonus: 0.03 }
  },
  'etoile-voilaroc': {
    id: 'etoile-voilaroc', tier: 'casino', color: '#ca8a04', markName: 'Insigne Lune',
    m: 'l’Étoile de Voilaroc', f: 'l’Étoile de Voilaroc',
    bonusLabel: '+8 % XP & +5 % Pokédollars en combat',
    effects: { xpMult: 1.08, coinBonus: 0.05 }
  },

  // Rare / Mythic Marks (~1.5% on hatch or Breeder adoption)
  destine: {
    id: 'destine', tier: 'rare', color: '#7c3aed', markName: 'Insigne Destinée',
    m: 'le Destiné', f: 'la Destinée',
    bonusLabel: '+5 % toutes stats en combat',
    effects: { hpMult: 1.05, atkMult: 1.05, defMult: 1.05, spdMult: 1.05 }
  },
  prodigieux: {
    id: 'prodigieux', tier: 'rare', color: '#7c3aed', markName: 'Insigne Prodige',
    m: 'le Prodigieux', f: 'la Prodigieuse',
    bonusLabel: '+10 % XP gagnée',
    effects: { xpMult: 1.10 }
  },
  indomptable: {
    id: 'indomptable', tier: 'rare', color: '#9333ea', markName: 'Insigne Invincible',
    m: 'l’Indomptable', f: 'l’Indomptable',
    bonusLabel: '+6 % ATQ/DEF & +4 % Crit en combat',
    effects: { atkMult: 1.06, defMult: 1.06, critBonus: 0.04 }
  },
  elu: {
    id: 'elu', tier: 'rare', color: '#6d28d9', markName: 'Insigne Rare',
    m: 'l’Élu', f: 'l’Élue',
    bonusLabel: '+4 % toutes stats & +6 % XP gagnée',
    effects: { hpMult: 1.04, atkMult: 1.04, defMult: 1.04, spdMult: 1.04, xpMult: 1.06 }
  },

  // Time-of-day Marks — playful real-clock buffs & sleepy micro-maluses!
  matinal: {
    id: 'matinal', tier: 'standard', color: '#0284c7', markName: 'Insigne Aube',
    m: 'le Matinal', f: 'la Matinale',
    bonusLabel: 'Matin (6h–12h) : +10 % XP, +8 % VIT & -20 % fatigue • Nuit : -4 % ATQ',
    effects: {},
    timeRule: (h) => {
      if (h >= 6 && h < 12) return { state: 'boost', tag: 'En pleine forme !', effects: { xpMult: 1.10, spdMult: 1.08, energyDrainMult: 0.80 } };
      if (h >= 21 || h < 5) return { state: 'sleepy', tag: 'Somnole...', effects: { atkMult: 0.96, energyDrainMult: 1.15 } };
      return { state: 'neutral', tag: null, effects: {} };
    }
  },
  radieux: {
    id: 'radieux', tier: 'standard', color: '#ea580c', markName: 'Insigne Zénith',
    m: 'le Radieux', f: 'la Radieuse',
    bonusLabel: 'Journée (11h–17h) : +8 % ATQ & +5 % ₽ • Nuit : -4 % VIT',
    effects: {},
    timeRule: (h) => {
      if (h >= 11 && h < 17) return { state: 'boost', tag: 'Au zénith !', effects: { atkMult: 1.08, coinBonus: 0.05 } };
      if (h >= 21 || h < 5) return { state: 'sleepy', tag: 'Manque de soleil...', effects: { spdMult: 0.96 } };
      return { state: 'neutral', tag: null, effects: {} };
    }
  },
  crepusculaire: {
    id: 'crepusculaire', tier: 'standard', color: '#9333ea', markName: 'Insigne Crépuscule',
    m: 'le Crépusculaire', f: 'la Crépusculaire',
    bonusLabel: 'Soirée (17h–21h) : +10 % XP & +10 % Ramassage (+3 % XP sinon)',
    effects: { xpMult: 1.03 },
    timeRule: (h) => {
      if (h >= 17 && h < 21) return { state: 'boost', tag: 'Heure dorée !', effects: { xpMult: 1.10, pickupBonus: 0.10 } };
      return { state: 'neutral', tag: null, effects: {} };
    }
  },
  noctambule: {
    id: 'noctambule', tier: 'standard', color: '#1d4ed8', markName: 'Insigne Nuit',
    m: 'le Noctambule', f: 'la Noctambule',
    bonusLabel: 'Nuit (20h–6h) : +12 % Ramassage, +8 % XP & -20 % fatigue • Matin : -4 % VIT',
    effects: {},
    timeRule: (h) => {
      if (h >= 20 || h < 6) return { state: 'boost', tag: 'Oiseau de nuit !', effects: { pickupBonus: 0.12, xpMult: 1.08, energyDrainMult: 0.80 } };
      if (h >= 6 && h < 11) return { state: 'sleepy', tag: 'Mal réveillé...', effects: { spdMult: 0.96, energyDrainMult: 1.15 } };
      return { state: 'neutral', tag: null, effects: {} };
    }
  },

  // Personality Marks — light, thematic & fun perks!
  affame: {
    id: 'affame', tier: 'standard', color: '#c2410c', markName: 'Insigne Dalle',
    m: 'l’Affamé', f: 'l’Affamée',
    bonusLabel: 'Déniche des Baies (+10 % Ramassage), +25 % Énergie des Baies & +12 % XP Bonbons',
    effects: { pickupBonus: 0.10, preferLoot: 'berry', candyMult: 1.12, berryEnergyMult: 1.25 }
  },
  reveur: {
    id: 'reveur', tier: 'standard', color: '#2563eb', markName: 'Insigne Nuage',
    m: 'le Rêveur', f: 'la Rêveuse',
    bonusLabel: '+15 % Bonheur, +2 XP caresse & récupère +30 % plus vite au Lit',
    effects: { happyMult: 1.15, petXpBonus: 2, bedRegenMult: 1.30, bedHappyBonus: 1 }
  },
  jovial: {
    id: 'jovial', tier: 'standard', color: '#059669', markName: 'Insigne Sourire',
    m: 'le Jovial', f: 'la Joviale',
    bonusLabel: '+20 % Bonheur & +2 ₽ bonus par caresse',
    effects: { happyMult: 1.20, petCoinsBonus: 2 }
  },
  intrepide: {
    id: 'intrepide', tier: 'standard', color: '#dc2626', markName: 'Insigne Courage',
    m: 'l’Intrépide', f: 'l’Intrépide',
    bonusLabel: '+6 % ATQ & +4 % chance de Coup Critique',
    effects: { atkMult: 1.06, critBonus: 0.04 }
  },
  impassible: {
    id: 'impassible', tier: 'standard', color: '#475569', markName: 'Insigne Sang-Froid',
    m: 'l’Impassible', f: 'l’Impassible',
    bonusLabel: '+7 % DEF & encaisse mieux les Coups Critiques',
    effects: { defMult: 1.07, critResist: 0.30 }
  },
  fougueux: {
    id: 'fougueux', tier: 'standard', color: '#e11d48', markName: 'Insigne Ardeur',
    m: 'le Fougueux', f: 'la Fougueuse',
    bonusLabel: '+6 % VIT, +8 % pas couveuse (bureau) & -20 % fatigue',
    effects: { spdMult: 1.06, hatchStepBonus: 0.08, energyDrainMult: 0.80 }
  },
  serein: {
    id: 'serein', tier: 'standard', color: '#0d9488', markName: 'Insigne Sérénité',
    m: 'le Serein', f: 'la Sereine',
    bonusLabel: '+6 % PV, +1 Bonheur Boss & récupère +25 % plus vite au Lit',
    effects: { hpMult: 1.06, bossHappyAura: 1, bedRegenMult: 1.25 }
  },
  espiegle: {
    id: 'espiegle', tier: 'standard', color: '#7c3aed', markName: 'Insigne Malice',
    m: 'l’Espiègle', f: 'l’Espiègle',
    bonusLabel: 'Chapardeur : +10 % Ramassage (Pierres/objets) & +5 % ₽ en combat',
    effects: { pickupBonus: 0.10, preferLoot: 'shiny-trinket', coinBonus: 0.05 }
  },
  joueur: {
    id: 'joueur', tier: 'standard', color: '#f59e0b', markName: 'Insigne Jeu',
    m: 'le Joueur', f: 'la Joueuse',
    bonusLabel: 'Gagne plus d’XP & Bonheur quand on joue avec lui sur le bureau',
    effects: { petXpBonus: 3, petHappyBonus: 4, playDeskBonus: true }
  },
  acrobatique: {
    id: 'acrobatique', tier: 'standard', color: '#0ea5e9', markName: 'Insigne Voltige',
    m: 'l’Acrobatique', f: 'l’Acrobatique',
    bonusLabel: 'Gagne XP & Bonheur selon la distance parcourue quand on le lance',
    effects: { acrobatThrow: true }
  }
};

const CASINO_EGG_POOL = [
  { targetId: 'rare',      name: 'Œuf Azur',        cost: 160,  desc: 'Forte probabilité de Pokémon Rares ou Épiques.' },
  { targetId: 'epic',      name: 'Œuf Astral',      cost: 420,  desc: 'Garantit au minimum un Pokémon Rare.' },
  { targetId: 'legendary', name: 'Œuf Doré',        cost: 1150, desc: 'Renferme des Pokémon Épiques, Légendaires ou Fabuleux.' },
  { targetId: 'mythic',    name: 'Œuf Prismatique', cost: 2800, desc: 'Exclusivement Légendaires et Fabuleux !' }
];

const EGG_CATALOG = {
  common: {
    id: 'common',
    name: 'Œuf Standard',
    rarity: 'common',
    requiredSteps: 1000,
    cost: 180,
    weights: { common: 66, rare: 25, epic: 7, legendary: 1.8, mythic: 0.2 },
    description: '1 000 pas (clics ou touches) pour éclore.'
  },
  rare: {
    id: 'rare',
    name: 'Œuf Azur',
    rarity: 'rare',
    requiredSteps: 1800,
    cost: 650,
    weights: { common: 18, rare: 52, epic: 22, legendary: 7, mythic: 1 },
    description: 'Forte probabilité de Pokémon Rares ou Épiques.'
  },
  epic: {
    id: 'epic',
    name: 'Œuf Astral',
    rarity: 'epic',
    requiredSteps: 3000,
    cost: 1800,
    weights: { common: 0, rare: 42, epic: 40, legendary: 15, mythic: 3 },
    description: 'Garantit au minimum un Pokémon Rare.'
  },
  legendary: {
    id: 'legendary',
    name: 'Œuf Doré',
    rarity: 'legendary',
    requiredSteps: 5000,
    cost: 5200,
    weights: { common: 0, rare: 0, epic: 35, legendary: 52, mythic: 13 },
    description: 'Renferme des Pokémon d’élite très puissants.'
  },
  mythic: {
    id: 'mythic',
    name: 'Œuf Prismatique',
    rarity: 'mythic',
    requiredSteps: 8000,
    cost: 14000,
    weights: { common: 0, rare: 0, epic: 0, legendary: 55, mythic: 45 },
    description: 'Exclusivement Légendaires et Fabuleux.'
  }
};

const UPGRADE_CATALOG = {
  expShare: {
    id: 'expShare',
    name: 'Multi Exp',
    iconFile: 'exp-share.png',
    description: 'Partage l’XP des clics/touches et combats à toute ton équipe (Leader : 75 %, Équipe : 50–60 %)',
    maxLevel: 1,
    baseCost: 2500,
    costMult: 1.0
  },
  hatchPower: {
    id: 'hatchPower',
    name: 'Charme Ovale',
    iconFile: 'oval-charm.png',
    description: '+1 pas d’œuf par clic ou touche clavier',
    maxLevel: 6,
    baseCost: 750,
    costMult: 2.1
  },
  shinyCharm: {
    id: 'shinyCharm',
    name: 'Charme Chroma',
    iconFile: 'shiny-charm.png',
    description: '+2 % de chance de Shiny (base 5 %)',
    maxLevel: 10,
    baseCost: 850,
    costMult: 1.85
  },
  incubatorSlots: {
    id: 'incubatorSlots',
    name: 'Couveuse Supplémentaire',
    iconFile: 'incubator.svg',
    description: '+1 œuf en incubation simultanée',
    maxLevel: 2,
    baseCost: 1800,
    costMult: 2.8
  },
  deskSlots: {
    id: 'deskSlots',
    name: 'Laisse de Promenade +1',
    iconFile: 'luxury-ball.png',
    description: '+1 Pokémon au-delà des 6 de base sur le bureau (jusqu’à 10)',
    maxLevel: 4,
    baseCost: 600,
    costMult: 2.1
  },
  restBeds: {
    id: 'restBeds',
    name: 'Lit de Repos +1',
    iconFile: 'rest-bed.svg',
    description: '+1 lit douillet au Dortoir pour régénérer l’énergie de tes Pokémon (jusqu’à 6 lits)',
    maxLevel: 5,
    baseCost: 500,
    costMult: 1.75
  },
  coinBoost: {
    id: 'coinBoost',
    name: 'Pièce Rune',
    iconFile: 'amulet-coin.png',
    description: '+12 % de Pokédollars gagnés en combat',
    maxLevel: 10,
    baseCost: 550,
    costMult: 1.75
  }
};

const SPRITE_EXTS = ['.gif', '.png', '.webp', '.svg'];

function randomId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getTypeMultiplier(atkTypes, defTypes) {
  const atkList = Array.isArray(atkTypes) ? atkTypes : [atkTypes];
  const defList = Array.isArray(defTypes) ? defTypes : [defTypes];

  let bestMult = 1.0;
  for (const atk of atkList) {
    const entry = TYPE_CHART[atk];
    if (!entry) continue;
    let m = 1.0;
    for (const def of defList) {
      if (entry.strong.includes(def)) m *= 1.35;
      else if (entry.weak.includes(def)) m *= 0.72;
      else if (entry.immune.includes(def)) m *= 0.45;
    }
    if (m > bestMult) bestMult = m;
  }
  return Math.max(0.45, Math.min(2.0, bestMult));
}

class GameEngine {
  constructor(projectRoot, onStateChange, onEvent) {
    this.projectRoot = projectRoot;
    this.dataDir = path.join(projectRoot, 'data');
    this.spritesDir = path.join(projectRoot, 'sprites');
    this.savePath = path.join(this.dataDir, 'save.json');
    this.creaturesPath = path.join(this.dataDir, 'creatures.json');
    this.itemsPath = path.join(this.dataDir, 'items.json');
    this.megasPath = path.join(this.dataDir, 'megas.json');
    this.onStateChange = onStateChange || (() => {});
    this.onEvent = onEvent || (() => {});

    this.spriteVersion = Date.now();
    this.creatures = [];
    this.creatureMap = new Map();
    this.trainingItems = [];
    this.evolutionItems = [];
    this.berries = [];
    this.megaStones = [];
    this.formItems = [];
    this.poffins = [];
    this.fossils = [];
    this.megas = [];
    this.megaMap = new Map();
    this.megasByBase = new Map();
    this.itemMap = new Map();
    this.eggSprites = {};

    this.reloadCatalog();
    this.state = this.loadState();
    this.battle = null;
    this.activeSlotSpin = null;
    this.autoCasinoState = { phase: 0, lastStepAt: 0, inputsSinceStep: 0, spinData: null, resolved: null };
    this._lastAutoRestNoticeAt = 0;
    this.lastPetClick = new Map();
    this.lastDeskPlay = new Map();
    this.saveTimer = null;

    this.migrateLegacySave();
    this.ensureStarterState();
    this.ensureDailyShop();
    this.ensureDailyItemsShop();
    this.ensureDailyCasinoPrizes();
    this.initBattleWave();
  }

  resolveSpriteFile(folder, baseName, explicitFile) {
    const dir = path.join(this.spritesDir, folder);
    if (explicitFile) {
      const full = path.join(dir, explicitFile);
      if (fs.existsSync(full)) {
        return `${pathToFileURL(full).href}?v=${this.spriteVersion}`;
      }
    }
    for (const ext of SPRITE_EXTS) {
      const full = path.join(dir, `${baseName}${ext}`);
      if (fs.existsSync(full)) {
        return `${pathToFileURL(full).href}?v=${this.spriteVersion}`;
      }
    }
    return null;
  }

  reloadCatalog() {
    this.spriteVersion = Date.now();
    let raw = { creatures: [] };
    try {
      raw = JSON.parse(fs.readFileSync(this.creaturesPath, 'utf8'));
    } catch (err) {
      console.error('Failed to read creatures.json:', err);
    }

    try {
      const itemsRaw = JSON.parse(fs.readFileSync(this.itemsPath, 'utf8'));
      const resolveItem = (it) => ({
        ...it,
        spriteUrl: this.resolveSpriteFile('items', it.id, it.sprite) || it.spriteUrl || null
      });
      this.trainingItems = (itemsRaw.trainingItems || []).map(resolveItem);
      this.evolutionItems = (itemsRaw.evolutionItems || []).map(resolveItem);
      this.berries = (itemsRaw.berries || []).map(resolveItem);
      this.megaStones = (itemsRaw.megaStones || []).map(resolveItem);
      this.formItems = (itemsRaw.formItems || []).map(resolveItem);
      this.poffins = (itemsRaw.poffins || []).map(resolveItem);
      this.fossils = (itemsRaw.fossils || []).map(resolveItem);
      this.itemMap = new Map([...this.trainingItems, ...this.evolutionItems, ...this.berries, ...this.megaStones, ...this.formItems, ...this.poffins, ...this.fossils].map((it) => [it.id, it]));
    } catch (err) {
      console.error('Failed to read items.json:', err);
      this.trainingItems = [];
      this.evolutionItems = [];
      this.berries = [];
      this.megaStones = [];
      this.formItems = [];
      this.poffins = [];
      this.fossils = [];
      this.itemMap = new Map();
    }

    try {
      const megasRaw = fs.existsSync(this.megasPath)
        ? JSON.parse(fs.readFileSync(this.megasPath, 'utf8'))
        : { megas: [] };
      this.megas = (megasRaw.megas || []).map((m) => {
        const localN = this.resolveSpriteFile('pets', m.id, m.sprite);
        const localS = this.resolveSpriteFile('pets', `${m.id}-shiny`, m.shinySprite);
        const rawTypes = Array.isArray(m.types) && m.types.length > 0 ? m.types : [m.type || 'normal'];
        const types = rawTypes.map((t) => (TYPE_META[t] ? t : 'normal'));
        return {
          ...m,
          type: types[0],
          types,
          spriteUrl: localN || null,
          shinySpriteUrl: localS || localN || null,
          hasDedicatedShiny: Boolean(localS)
        };
      });
      this.megaMap = new Map(this.megas.map((m) => [m.id, m]));
      this.megasByBase = new Map();
      for (const m of this.megas) {
        if (!this.megasByBase.has(m.baseSpeciesId)) this.megasByBase.set(m.baseSpeciesId, []);
        this.megasByBase.get(m.baseSpeciesId).push(m);
      }
    } catch (err) {
      console.error('Failed to read megas.json:', err);
      this.megas = [];
      this.megaMap = new Map();
      this.megasByBase = new Map();
    }

    this.creatures = (raw.creatures || []).map((c, idx) => {
      const localNormal = this.resolveSpriteFile('pets', c.id, c.sprite);
      const localShiny = this.resolveSpriteFile('pets', `${c.id}_shiny`, c.shinySprite);
      const localFemale = this.resolveSpriteFile('pets', `${c.id}-f`, null);
      const localFemaleShiny = this.resolveSpriteFile('pets', `${c.id}-f-shiny`, null);
      const dexPad = String(c.dexNumber || idx + 1).padStart(4, '0');
      const footprintUrl = c.footprint ? this.resolveSpriteFile('footprints', dexPad, c.footprint) : null;

      const spriteUrl = localNormal || null;
      const shinySpriteUrl = localShiny || spriteUrl;
      const hasDedicatedShiny = Boolean(localShiny);
      const hasFemaleForm = Boolean(localFemale);
      const femaleSpriteStyle = localFemale && /\.png(\?|$)/i.test(localFemale) ? 'gen5' : (c.spriteStyle || 'gen5ani');

      const rawTypes = Array.isArray(c.types) && c.types.length > 0 ? c.types : [c.type || 'normal'];
      const types = rawTypes.map((t) => (TYPE_META[t] ? t : 'normal'));

      const evolutions = Array.isArray(c.evolutions) ? c.evolutions : [];

      return {
        ...c,
        dexNumber: c.dexNumber || idx + 1,
        generation: c.generation || 1,
        weightHg: typeof c.weightHg === 'number' ? c.weightHg : 100,
        genus: c.genus || '',
        footprintUrl,
        femaleSpriteUrl: localFemale || null,
        femaleShinySpriteUrl: localFemaleShiny || localFemale || null,
        hasFemaleForm,
        femaleSpriteStyle,
        type: types[0],
        types,
        rarity: RARITY_META[c.rarity] ? c.rarity : 'common',
        evolutions,
        baseStats: {
          hp: c.baseStats?.hp || 50,
          atk: c.baseStats?.atk || 15,
          def: c.baseStats?.def || 10,
          spd: c.baseStats?.spd || 12
        },
        spriteUrl,
        shinySpriteUrl,
        hasDedicatedShiny
      };
    });

    this.creatureMap = new Map(this.creatures.map((c) => [c.id, c]));

    this.eggSprites = {};
    for (const key of Object.keys(EGG_CATALOG)) {
      this.eggSprites[key] = this.resolveSpriteFile('eggs', key, null);
    }

    if (this.state) {
      this.emitState();
    }
  }

  getTimeInfo() {
    const now = new Date();
    const hour = now.getHours();
    const isDay = hour >= 6 && hour < 20;
    const isDusk = hour >= 17 && hour < 20;
    return {
      phase: isDay ? 'day' : 'night',
      isDusk,
      hour,
      label: isDay ? 'Jour' : 'Nuit'
    };
  }

  createDefaultState() {
    return {
      version: 3,
      coins: 250,
      casinoTokens: 30,
      casinoStats: {
        spins: 0,
        jackpots: 0,
        bonusRounds: 0,
        bonusStreak: 0,
        bestBonusStreak: 0,
        freeReplay: false,
        bonusSpinsLeft: 0,
        clefairyVariant: null,
        moonColor: 'gold'
      },
      totalClicks: 0,
      totalKeys: 0,
      totalHatched: 0,
      totalBattlesWon: 0,
      currentStage: 1,
      maxStage: 1,
      currentRegion: 'sinnoh',
      autoBattleEnabled: true,
      settings: {
        showOverlayHud: true,
        hudEggMode: 'compact',
        hudTransparentBg: true,
        showHudCoins: false,
        hudEggScale: 1.0,
        hudPosition: 'right',
        showPetHoverTag: true,
        petScale: 0.65,
        globalHookEnabled: true,
        overlayVisible: true,
        autoHatchEggs: true,
        autoHatchOrder: 'rarest',
        expShareEnabled: true,
        autoCasinoEnabled: false,
        autoRestEnabled: false,
        autoRestAllowTeamSwap: true,
        autoPoffinEnabled: false,
        autoOrchardEnabled: false
      },
      upgrades: {
        expShare: 0,
        hatchPower: 0,
        shinyCharm: 0,
        incubatorSlots: 0,
        deskSlots: 0,
        restBeds: 0,
        coinBoost: 0
      },
      incubators: [],
      fossilReviver: {
        status: 'idle',
        fossil1Id: null,
        fossil2Id: null,
        targetSpeciesId: null,
        progress: 0,
        requiredSteps: 0
      },
      daycare: [],
      gymUids: [],
      bedUids: [],
      voyages: [],
      orchard: Array.from({ length: ORCHARD_PLOT_COUNT }, (_, i) => ({
        slot: i, berryId: null, plantedAt: 0, growsAt: 0, watered: false
      })),
      poffinStats: { cooked: 0, autoProgress: 0 },
      recentHatches: [],
      dailyShop: null,
      dailyItemsShop: null,
      dailyCasinoPrizes: null,
      megaState: {
        activePetUid: null,
        activeMegaId: null,
        startedAt: 0,
        expiresAt: 0,
        lastUsedDate: null
      },
      pickupTracker: {
        date: this.getTodayKey(),
        countToday: 0,
        lastFindAt: Date.now() - 10 * 60 * 1000,
        actionsSinceLast: 0
      },
      itemInventory: {
        'exp-candy-s': 2,
        'sitrus-berry': 2
      },
      eggInventory: {
        common: 1,
        rare: 0,
        epic: 0,
        legendary: 0,
        mythic: 0
      },
      pets: [],
      dex: {}
    };
  }

  loadState() {
    const def = this.createDefaultState();
    try {
      if (fs.existsSync(this.savePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.savePath, 'utf8'));
        return {
          ...def,
          ...parsed,
          settings: { ...def.settings, ...(parsed.settings || {}) },
          upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
          eggInventory: { ...def.eggInventory, ...(parsed.eggInventory || {}) },
          itemInventory: { ...(parsed.itemInventory || def.itemInventory) },
          dex: parsed.dex || {},
          pets: Array.isArray(parsed.pets) ? parsed.pets : [],
          daycare: Array.isArray(parsed.daycare) ? parsed.daycare : [],
          gymUids: Array.isArray(parsed.gymUids) ? parsed.gymUids : [],
          bedUids: Array.isArray(parsed.bedUids) ? parsed.bedUids : [],
          voyages: Array.isArray(parsed.voyages) ? parsed.voyages : [],
          orchard: Array.isArray(parsed.orchard) && parsed.orchard.length === ORCHARD_PLOT_COUNT ? parsed.orchard : def.orchard,
          poffinStats: { ...def.poffinStats, ...(parsed.poffinStats || {}) },
          casinoTokens: typeof parsed.casinoTokens === 'number' ? parsed.casinoTokens : def.casinoTokens,
          casinoStats: { ...def.casinoStats, ...(parsed.casinoStats || {}) },
          pickupTracker: { ...def.pickupTracker, ...(parsed.pickupTracker || {}) },
          incubators: Array.isArray(parsed.incubators) ? parsed.incubators : [],
          fossilReviver: parsed.fossilReviver && typeof parsed.fossilReviver === 'object'
            ? { ...def.fossilReviver, ...parsed.fossilReviver }
            : def.fossilReviver,
          currentRegion: WORLD_REGION_MAP.has(parsed.currentRegion) ? parsed.currentRegion : def.currentRegion,
          recentHatches: Array.isArray(parsed.recentHatches) ? parsed.recentHatches : [],
          dailyShop: parsed.dailyShop || null,
          dailyItemsShop: parsed.dailyItemsShop || null
        };
      }
    } catch (err) {
      console.error('Failed to load save.json, starting fresh:', err);
    }
    return def;
  }

  migrateLegacySave() {
    if (this.creatures.length === 0) return;
    let migrated = false;

    for (const pet of [...this.state.pets, ...this.state.daycare]) {
      if (typeof pet.happiness !== 'number') {
        pet.happiness = 70;
        migrated = true;
      }
      if (typeof pet.energy !== 'number' || Number.isNaN(pet.energy)) {
        pet.energy = 100;
        migrated = true;
      }
      if (!pet.nature || !NATURE_CATALOG[pet.nature]) {
        pet.nature = this.rollNature();
        migrated = true;
      }
      if (!this.creatureMap.has(pet.speciesId)) {
        const stage1 = this.creatures.filter((c) => c.stage === 1 && c.rarity === 'common');
        const replacement = stage1[Math.floor(Math.random() * stage1.length)] || this.creatures[0];
        pet.speciesId = replacement.id;
        this.recordDex(pet.speciesId, pet.shiny);
        migrated = true;
      }
      if (pet.gender === undefined) {
        if (pet.speciesId === 'snorunt' && pet.shiny) {
          pet.gender = 'F';
        } else {
          pet.gender = this.rollGender(pet.speciesId);
        }
        migrated = true;
      }
    }

    if (this.state.dailyShop?.items) {
      for (const it of this.state.dailyShop.items) {
        if (it.gender === undefined && this.creatureMap.has(it.speciesId)) {
          it.gender = this.rollGender(it.speciesId);
          migrated = true;
        }
      }
    }

    for (const key of Object.keys(this.state.dex)) {
      if (!this.creatureMap.has(key)) {
        delete this.state.dex[key];
        migrated = true;
      }
    }

    // Update legacy low-step eggs (e.g. old 60-step eggs) to the new 1000+ pacing
    for (const egg of this.state.incubators) {
      const def = EGG_CATALOG[egg.eggType];
      if (def && egg.requiredSteps < def.requiredSteps) {
        egg.requiredSteps = def.requiredSteps;
        migrated = true;
      }
    }

    if (migrated) this.scheduleSave();
  }

  ensureStarterState() {
    if (this.state.pets.length === 0 && this.creatures.length > 0) {
      const iconic = ['charmander', 'bulbasaur', 'squirtle', 'pikachu', 'eevee']
        .map((id) => this.creatureMap.get(id))
        .filter(Boolean);
      const chosen = iconic[Math.floor(Math.random() * iconic.length)] || this.creatures[0];
      const pet = this.createPetInstance(chosen.id, false, true, true);
      this.state.pets.push(pet);
      this.recordDex(chosen.id, false);
    }

    this.ensureFreeEggAndIncubate();
    this.scheduleSave();
  }

  getEggPickOrder() {
    const order = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    return this.state.settings.autoHatchOrder === 'common' ? order : [...order].reverse();
  }

  ensureFreeEggAndIncubate() {
    const totalEggsInInv = Object.values(this.state.eggInventory).reduce((a, b) => a + b, 0);
    if (this.state.incubators.length === 0 && totalEggsInInv === 0) {
      this.state.eggInventory.common = 1;
    }

    const maxSlots = this.getMaxIncubatorSlots();
    const pickOrder = this.getEggPickOrder();
    const fillAll = Boolean(this.state.settings.autoHatchEggs);

    while (this.state.incubators.length < maxSlots) {
      if (!fillAll && this.state.incubators.length >= 1) break;
      let picked = false;
      for (const eggId of pickOrder) {
        if ((this.state.eggInventory[eggId] || 0) > 0) {
          this.startIncubating(eggId, true);
          picked = true;
          break;
        }
      }
      if (!picked) break;
    }
  }

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 2500);
  }

  saveNow() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      fs.writeFileSync(this.savePath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to save game state:', err);
    }
  }

  getMaxIncubatorSlots() {
    return 1 + (this.state.upgrades.incubatorSlots || 0);
  }

  getMaxDeskSlots() {
    return 6 + (this.state.upgrades.deskSlots || 0);
  }

  getMaxRestBeds() {
    return 1 + (this.state.upgrades.restBeds || 0);
  }

  rollNature() {
    return NATURE_IDS[Math.floor(Math.random() * NATURE_IDS.length)];
  }

  resolvePetNature(pet) {
    const def = NATURE_CATALOG[pet?.nature] || NATURE_CATALOG.hardi;
    return {
      ...def,
      likesMeta: def.likes ? FLAVOR_META[def.likes] : null,
      dislikesMeta: def.dislikes ? FLAVOR_META[def.dislikes] : null
    };
  }

  getEnergyStatus(pet) {
    const e = typeof pet?.energy === 'number' ? Math.max(0, Math.min(100, Math.round(pet.energy))) : 100;
    if (e <= 0) return { value: 0, state: 'exhausted', label: 'Épuisé', statMult: 0.70 };
    if (e < 25) return { value: e, state: 'tired', label: 'Fatigué', statMult: 0.85 };
    return { value: e, state: 'fresh', label: 'En forme', statMult: 1.0 };
  }

  pickRandomBerry(rareBias = 0) {
    if (!this.berries || this.berries.length === 0) return this.itemMap.get('sitrus-berry') || null;
    const r = Math.random();
    const rareCut = Math.min(0.18, 0.06 + rareBias * 0.14);
    const uncCut = Math.min(0.62, rareCut + 0.34 + rareBias * 0.12);
    let tier = 'common';
    if (r < rareCut) tier = 'rare';
    else if (r < uncCut) tier = 'uncommon';
    const pool = this.berries.filter((b) => b.tier === tier);
    const finalPool = pool.length > 0 ? pool : this.berries;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }

  getHatchPower() {
    return 1 + (this.state.upgrades.hatchPower || 0);
  }

  getShinyChance() {
    return Math.min(0.45, 0.05 + (this.state.upgrades.shinyCharm || 0) * 0.02);
  }

  getUpgradeCost(upgradeId) {
    const u = UPGRADE_CATALOG[upgradeId];
    if (!u) return 0;
    const lvl = this.state.upgrades[upgradeId] || 0;
    return Math.round(u.baseCost * Math.pow(u.costMult, lvl));
  }

  xpForNextLevel(level) {
    return Math.round(58 + 25 * Math.pow(level, 1.56));
  }

  hasExpShare() {
    return (this.state.upgrades.expShare || 0) >= 1;
  }

  isExpShareActive() {
    return this.hasExpShare() && this.state.settings.expShareEnabled !== false;
  }

  resolvePetTitle(pet, hourOverride = null) {
    if (!pet?.titleId) return null;
    const def = TITLE_CATALOG[pet.titleId];
    if (!def) return null;
    const label = pet.gender === 'F' ? def.f : def.m;
    let effects = { ...(def.effects || {}) };
    let timeState = null;
    let bonusLabel = def.bonusLabel;
    if (typeof def.timeRule === 'function') {
      const hour = typeof hourOverride === 'number' ? hourOverride : new Date().getHours();
      const tr = def.timeRule(hour);
      if (tr) {
        timeState = tr.state || null;
        if (tr.effects) effects = { ...effects, ...tr.effects };
        if (tr.tag) bonusLabel = `${def.bonusLabel} [${tr.tag}]`;
      }
    }
    return {
      id: def.id,
      label,
      markName: def.markName,
      tier: def.tier,
      color: def.color,
      bonusLabel,
      timeState,
      effects
    };
  }

  rollTitle(source = 'hatch') {
    if (source === 'casino') {
      const r = Math.random();
      if (r < 0.28) return 'richissime';
      if (r < 0.56) return 'chanceux';
      if (r < 0.78) return 'flambeur';
      if (r < 0.90) return 'etoile-voilaroc';
      return 'jackpot';
    }
    const r = Math.random();
    if (r < 0.015) {
      const rarePool = ['destine', 'prodigieux', 'indomptable', 'elu'];
      return rarePool[Math.floor(Math.random() * rarePool.length)];
    }
    if (r < 0.14) {
      // 35% chance to get a time-of-day mark matching current hour, 65% personality mark
      if (Math.random() < 0.35) {
        const h = new Date().getHours();
        if (h >= 6 && h < 11) return 'matinal';
        if (h >= 11 && h < 17) return 'radieux';
        if (h >= 17 && h < 20) return 'crepusculaire';
        return 'noctambule';
      }
      const persPool = ['reveur', 'affame', 'jovial', 'intrepide', 'impassible', 'fougueux', 'serein', 'espiegle', 'joueur', 'acrobatique'];
      return persPool[Math.floor(Math.random() * persPool.length)];
    }
    return null;
  }

  // --- Mega Evolution (1h / day) & Effective Gender/Mega Form Resolution ---
  ensureMegaState() {
    if (!this.state.megaState || typeof this.state.megaState !== 'object') {
      this.state.megaState = {
        activePetUid: null,
        activeMegaId: null,
        startedAt: 0,
        expiresAt: 0,
        lastUsedDate: null
      };
    }
    return this.state.megaState;
  }

  getActiveMega() {
    const ms = this.ensureMegaState();
    if (!ms.activePetUid || !ms.activeMegaId || !ms.expiresAt) return null;
    const now = Date.now();
    if (now >= ms.expiresAt) {
      ms.activePetUid = null;
      ms.activeMegaId = null;
      ms.startedAt = 0;
      ms.expiresAt = 0;
      return null;
    }
    const pet = this.state.pets.find((p) => p.uid === ms.activePetUid);
    const mega = this.megaMap.get(ms.activeMegaId);
    if (!pet || !mega || pet.speciesId !== mega.baseSpeciesId) {
      ms.activePetUid = null;
      ms.activeMegaId = null;
      ms.startedAt = 0;
      ms.expiresAt = 0;
      return null;
    }
    return {
      pet,
      mega,
      remainingMs: Math.max(0, ms.expiresAt - now),
      expiresAt: ms.expiresAt
    };
  }

  isPetMegaActive(pet) {
    if (!pet) return false;
    const active = this.getActiveMega();
    return Boolean(active && active.pet.uid === pet.uid);
  }

  canUseMegaToday() {
    const ms = this.ensureMegaState();
    return ms.lastUsedDate !== this.getTodayKey();
  }

  resolvePetDisplaySpecies(pet) {
    const base = this.creatureMap.get(pet?.speciesId) || this.creatures[0];
    if (!base) return null;
    const active = this.getActiveMega();
    if (active && pet && active.pet.uid === pet.uid) {
      const m = active.mega;
      return {
        ...base,
        name: m.name,
        type: m.type,
        types: m.types,
        baseStats: m.baseStats,
        spriteUrl: m.spriteUrl || base.spriteUrl,
        shinySpriteUrl: m.shinySpriteUrl || m.spriteUrl || base.shinySpriteUrl,
        hasDedicatedShiny: m.hasDedicatedShiny,
        spriteStyle: m.spriteStyle,
        heightDm: m.heightDm || base.heightDm,
        weightHg: m.weightHg || base.weightHg,
        isMegaForm: true,
        megaAnimated: m.animated,
        megaId: m.id
      };
    }
    if (pet?.gender === 'F' && base.hasFemaleForm && base.femaleSpriteUrl) {
      return {
        ...base,
        spriteUrl: base.femaleSpriteUrl,
        shinySpriteUrl: base.femaleShinySpriteUrl || base.femaleSpriteUrl,
        spriteStyle: base.femaleSpriteStyle || base.spriteStyle,
        isFemaleForm: true
      };
    }
    return base;
  }

  pickRandomPrizedMegaStone(preferOwnedSpecies = true) {
    if (!this.megaStones || this.megaStones.length === 0) return null;
    const unowned = this.megaStones.filter((st) => (this.state.itemInventory?.[st.id] || 0) === 0);
    const basePool = unowned.length > 0 ? unowned : this.megaStones;
    if (preferOwnedSpecies && Math.random() < 0.45) {
      const ownedBaseIds = new Set(this.state.pets.map((p) => p.speciesId));
      const matching = basePool.filter((st) => ownedBaseIds.has(st.baseSpeciesId));
      if (matching.length > 0) {
        return matching[Math.floor(Math.random() * matching.length)];
      }
    }
    return basePool[Math.floor(Math.random() * basePool.length)];
  }

  activateMegaEvolution(petUid, megaId) {
    const ms = this.ensureMegaState();
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };

    const mega = this.megaMap.get(megaId);
    if (!mega || mega.baseSpeciesId !== pet.speciesId) {
      return { ok: false, error: 'Ce Pokémon ne peut pas utiliser cette Méga-Évolution.' };
    }

    const ownedStone = (this.state.itemInventory?.[mega.stoneId] || 0) >= 1;
    if (!ownedStone) {
      return { ok: false, error: `Tu dois posséder la ${mega.stoneName} dans ton Sac !` };
    }

    const active = this.getActiveMega();
    if (active) {
      return { ok: false, error: `${active.mega.name} est déjà actif !` };
    }

    const today = this.getTodayKey();
    if (ms.lastUsedDate === today) {
      return { ok: false, error: 'Tu as déjà utilisé ta Méga-Évolution aujourd’hui (1h/jour, recharge à minuit).' };
    }

    const now = Date.now();
    ms.activePetUid = pet.uid;
    ms.activeMegaId = mega.id;
    ms.startedAt = now;
    ms.expiresAt = now + MEGA_DURATION_MS;
    ms.lastUsedDate = today;

    // Mega Evolution instantly recharges energy to 100% and wakes the Pokémon up!
    pet.energy = 100;
    if (Array.isArray(this.state.bedUids)) {
      this.state.bedUids = this.state.bedUids.filter((u) => u !== pet.uid);
    }

    this.addHappiness(pet, 15);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    const baseSpecies = this.creatureMap.get(pet.speciesId);
    const displaySpecies = this.resolvePetDisplaySpecies(pet);
    this.onEvent('mega-evolved', { pet, mega, baseSpecies, species: displaySpecies });
    return { ok: true, pet, mega, expiresAt: ms.expiresAt };
  }

  computePetStats(pet) {
    const species = this.resolvePetDisplaySpecies(pet);
    if (!species) return { hp: 50, atk: 15, def: 10, spd: 12, power: 100 };

    const rarityMult = (RARITY_META[species.rarity] || RARITY_META.common).mult;
    const shinyMult = pet.shiny ? 1.12 : 1.0;
    const happyMult = 1 + Math.min(255, pet.happiness ?? 70) / 2550; // up to +10% at max happiness
    const lvlMult = 1 + (pet.level - 1) * 0.14;
    const megaMult = species.isMegaForm ? MEGA_STAT_MULT : 1.0;
    const energyMult = species.isMegaForm ? 1.0 : this.getEnergyStatus(pet).statMult;
    const totalMult = rarityMult * shinyMult * happyMult * lvlMult * megaMult * energyMult;
    const fx = this.resolvePetTitle(pet)?.effects || {};

    const hp = Math.round(species.baseStats.hp * totalMult * (fx.hpMult || 1));
    const atk = Math.round(species.baseStats.atk * totalMult * (fx.atkMult || 1));
    const def = Math.round(species.baseStats.def * totalMult * (fx.defMult || 1));
    const spd = Math.round(species.baseStats.spd * totalMult * (fx.spdMult || 1));
    const power = Math.round(hp * 0.6 + atk * 2.2 + def * 1.4 + spd * 1.3);
    return { hp, atk, def, spd, power };
  }

  rollGender(speciesId) {
    const sp = this.creatureMap.get(speciesId);
    const rate = typeof sp?.genderRate === 'number' ? sp.genderRate : 4;
    if (rate < 0) return null; // Genderless (asexué)
    if (rate === 0) return 'M';
    if (rate >= 8) return 'F';
    return Math.random() < rate / 8 ? 'F' : 'M';
  }

  createPetInstance(speciesId, shiny = false, onDesk = false, inTeam = false, gender = undefined, titleId = undefined) {
    return {
      uid: randomId('pet'),
      speciesId,
      nickname: null,
      gender: gender !== undefined ? gender : this.rollGender(speciesId),
      nature: this.rollNature(),
      titleId: titleId !== undefined ? titleId : this.rollTitle('hatch'),
      shiny,
      level: 1,
      xp: 0,
      happiness: 70,
      energy: 100,
      locked: false,
      onDesk,
      inTeam,
      hatchedAt: Date.now()
    };
  }

  addHappiness(pet, delta) {
    const fx = this.resolvePetTitle(pet)?.effects || {};
    const scaled = delta > 0 && fx.happyMult ? Math.max(1, Math.round(delta * fx.happyMult)) : delta;
    const current = typeof pet.happiness === 'number' ? pet.happiness : 70;
    pet.happiness = Math.max(0, Math.min(255, current + scaled));
  }

  recordDex(speciesId, shiny) {
    if (!this.state.dex[speciesId]) {
      this.state.dex[speciesId] = { discovered: true, shiny: Boolean(shiny), count: 1 };
    } else {
      this.state.dex[speciesId].discovered = true;
      if (shiny) this.state.dex[speciesId].shiny = true;
      this.state.dex[speciesId].count += 1;
    }
  }

  // --- Global Input, Passive XP (Leader + Multi Exp) & Hatching ---
  registerInput(kind) {
    if (!this.state.settings.globalHookEnabled) return;
    if (kind === 'C') this.state.totalClicks += 1;
    else if (kind === 'K') this.state.totalKeys += 1;

    const totalActions = this.state.totalClicks + this.state.totalKeys;

    if (!this.state.pickupTracker) {
      this.state.pickupTracker = {
        date: this.getTodayKey(),
        countToday: 0,
        lastFindAt: Date.now() - 10 * 60 * 1000,
        actionsSinceLast: 0
      };
    }
    this.state.pickupTracker.actionsSinceLast = (this.state.pickupTracker.actionsSinceLast || 0) + 1;

    // XP per interaction:
    // - Without Multi Exp: Leader #1 focuses 100% (+1 XP / action)
    // - With Multi Exp ON: Leader #1 shares XP (0.75 XP / action) and slots 2-6 receive 0.5 XP / action
    const team = this.state.pets.filter((p) => p.inTeam).slice(0, 6);
    if (team.length > 0) {
      const leader = team[0];
      const sharing = team.length > 1 && this.isExpShareActive();
      let anyLeveled = false;

      if (!sharing || totalActions % 4 !== 0) {
        if (this.grantXp(leader, 1)) anyLeveled = true;
      }
      if (totalActions % 100 === 0) this.addHappiness(leader, 1);

      if (sharing && totalActions % 2 === 0) {
        for (let i = 1; i < team.length; i++) {
          if (this.grantXp(team[i], 1)) anyLeveled = true;
        }
      }
      if (anyLeveled) this.syncTeamIntoBattle();
    }

    let hatchTitleChance = 0;
    for (const p of this.state.pets) {
      if (!p.onDesk) continue;
      const fx = this.resolvePetTitle(p)?.effects;
      if (fx?.hatchStepBonus) hatchTitleChance = Math.min(0.12, hatchTitleChance + fx.hatchStepBonus);
    }
    const megaStepBonus = this.getActiveMega() ? MEGA_HATCH_STEP_BONUS : 0;
    const power = this.getHatchPower() + megaStepBonus + (hatchTitleChance > 0 && Math.random() < hatchTitleChance ? 1 : 0);
    let changed = false;
    const readyUids = [];

    for (const egg of this.state.incubators) {
      if (egg.progress < egg.requiredSteps) {
        egg.progress = Math.min(egg.requiredSteps, egg.progress + power);
        changed = true;
      }
      if (egg.progress >= egg.requiredSteps) {
        readyUids.push(egg.uid);
      }
    }

    // Advance Fossil Revival Machine on every click/keystroke (tick-by-click!)
    const fr = this.state.fossilReviver;
    let fossilJustFinished = false;
    if (fr && fr.status === 'reviving' && fr.progress < fr.requiredSteps) {
      fr.progress = Math.min(fr.requiredSteps, fr.progress + power);
      changed = true;
      if (fr.progress >= fr.requiredSteps) fossilJustFinished = true;
    }

    if (this.state.settings.autoHatchEggs && readyUids.length > 0) {
      for (const uid of readyUids) {
        this.hatchEgg(uid, { auto: true });
      }
      return;
    }

    if (this.state.settings.autoCasinoEnabled) {
      this.advanceAutoCasinoOnInput();
    }

    // Global inputs also gently speed up Berry Orchard growth (-0.5s/action) and drive Auto-Poffin cooking!
    if (Array.isArray(this.state.orchard)) {
      const nowMs = Date.now();
      for (const pl of this.state.orchard) {
        if (pl.berryId && pl.growsAt > nowMs) {
          pl.growsAt = Math.max(nowMs, pl.growsAt - 500);
        }
      }
    }
    if (this.state.settings.autoPoffinEnabled) {
      this.advanceAutoPoffinOnInput();
    }

    // Throttle UI broadcast slightly during rapid typing/clicking (every 4 actions or when egg/fossil hits ready)
    if (changed && (totalActions % 4 === 0 || readyUids.length > 0 || fossilJustFinished)) {
      this.scheduleSave();
      this.emitState();
    } else if (!changed && totalActions % 6 === 0) {
      this.scheduleSave();
      this.emitState();
    }
  }

  startIncubating(eggType, silent = false) {
    const def = EGG_CATALOG[eggType];
    if (!def) return { ok: false, error: 'Type d’œuf inconnu.' };
    if ((this.state.eggInventory[eggType] || 0) <= 0) {
      return { ok: false, error: 'Aucun œuf de ce type en inventaire.' };
    }
    if (this.state.incubators.length >= this.getMaxIncubatorSlots()) {
      return { ok: false, error: 'Toutes les couveuses sont occupées.' };
    }

    this.state.eggInventory[eggType] -= 1;
    this.state.incubators.push({
      uid: randomId('egg'),
      eggType,
      progress: 0,
      requiredSteps: def.requiredSteps
    });

    this.scheduleSave();
    if (!silent) this.emitState();
    return { ok: true };
  }

  rollCreatureForEgg(eggType) {
    const def = EGG_CATALOG[eggType] || EGG_CATALOG.common;
    const weights = def.weights;
    const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * totalWeight;
    let rolledRarity = 'common';
    for (const [rarity, w] of Object.entries(weights)) {
      r -= w;
      if (r <= 0) {
        rolledRarity = rarity;
        break;
      }
    }

    const eligible = this.creatures.filter((c) => !c.excludeFromEggPool);
    let pool = [];
    if (rolledRarity === 'common' || rolledRarity === 'rare') {
      pool = eligible.filter((c) => c.rarity === rolledRarity && (c.stage === 1 || !c.stage));
    }
    if (pool.length === 0) {
      pool = eligible.filter((c) => c.rarity === rolledRarity);
    }
    if (pool.length === 0) {
      pool = eligible.length > 0 ? eligible : this.creatures;
    }

    // Current World Region spawn bias (+55% chance to favor native Pokémon & regional forms!)
    const curRegion = this.getCurrentRegion();
    if (curRegion && Math.random() < REGION_SPAWN_BIAS) {
      const nativePool = pool.filter((c) => this.isCreatureNativeToRegion(c, curRegion.id));
      if (nativePool.length > 0) {
        // Give regional forms of this region an extra boost inside the regional pool!
        const weighted = [];
        for (const c of nativePool) {
          weighted.push(c);
          if (curRegion.regionalForm && c.regionalForm === curRegion.regionalForm) {
            weighted.push(c, c);
          }
        }
        return weighted[Math.floor(Math.random() * weighted.length)];
      }
    }

    return pool[Math.floor(Math.random() * pool.length)];
  }

  // --- World Map Travel, Region Spawn Bias & Distance-Based Evolution Voyages ---
  normalizeWorldRegionId(regionId) {
    if (regionId === 'hisui') return 'sinnoh';
    return WORLD_REGION_MAP.has(regionId) ? regionId : 'sinnoh';
  }

  getCurrentRegion() {
    const id = this.normalizeWorldRegionId(this.state?.currentRegion);
    return WORLD_REGION_MAP.get(id) || WORLD_REGION_MAP.get('sinnoh');
  }

  getRegionDistance(fromId, toId) {
    const a = WORLD_REGION_MAP.get(this.normalizeWorldRegionId(fromId));
    const b = WORLD_REGION_MAP.get(this.normalizeWorldRegionId(toId));
    if (!a || !b || a.id === b.id) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  getPlayerTravelCost(targetRegionId) {
    const cur = this.getCurrentRegion();
    const normTarget = this.normalizeWorldRegionId(targetRegionId);
    if (!WORLD_REGION_MAP.has(normTarget) || cur.id === normTarget) return 0;
    const dist = this.getRegionDistance(cur.id, normTarget);
    const raw = 180 + dist * 9.5;
    return Math.max(250, Math.min(1100, Math.round(raw / 50) * 50));
  }

  getRegionalVoyageTerms(targetRegionId) {
    const cur = this.getCurrentRegion();
    const mapRegionId = this.normalizeWorldRegionId(targetRegionId);
    if (cur.id === mapRegionId) {
      return { cost: 0, durationMs: 0, durationMin: 0, isLocal: true, tierLabel: 'Sur place (Gratuit & immédiat !)' };
    }
    const dist = this.getRegionDistance(cur.id, mapRegionId);
    if (dist < 28) {
      return { cost: 150, durationMs: 6 * 60 * 1000, durationMin: 6, isLocal: false, tierLabel: 'Proche' };
    }
    if (dist < 62) {
      return { cost: 250, durationMs: 10 * 60 * 1000, durationMin: 10, isLocal: false, tierLabel: 'Standard' };
    }
    return { cost: 400, durationMs: 14 * 60 * 1000, durationMin: 14, isLocal: false, tierLabel: 'Long courrier' };
  }

  isCreatureNativeToRegion(creature, regionId) {
    const normId = this.normalizeWorldRegionId(regionId);
    const reg = WORLD_REGION_MAP.get(normId);
    if (!reg || !creature) return false;
    if (reg.regionalForm && creature.regionalForm === reg.regionalForm) return true;
    if (normId === 'sinnoh') {
      return HISUI_EXCLUSIVE_IDS.has(creature.id) || (creature.generation === 4 && !creature.regionalForm);
    }
    if (normId === 'galar') {
      return creature.generation === 8 && !creature.regionalForm && !HISUI_EXCLUSIVE_IDS.has(creature.id);
    }
    return creature.generation === reg.gen && !creature.regionalForm;
  }

  travelToRegion(targetRegionId) {
    const target = WORLD_REGION_MAP.get(targetRegionId);
    if (!target) return { ok: false, error: 'Région inconnue.' };
    const cur = this.getCurrentRegion();
    if (cur.id === target.id) return { ok: false, error: `Tu es déjà à ${target.name} !` };

    const cost = this.getPlayerTravelCost(target.id);
    if (this.state.coins < cost) {
      return { ok: false, error: `${cost.toLocaleString('fr-FR')} ₽ requis pour embarquer vers ${target.name}.` };
    }

    this.state.coins -= cost;
    this.state.currentRegion = target.id;
    this.scheduleSave();
    this.emitState();
    this.onEvent('traveled-region', { from: cur, to: target, cost });
    return { ok: true, from: cur, to: target, cost };
  }

  hatchEgg(eggUid, opts = {}) {
    const idx = this.state.incubators.findIndex((e) => e.uid === eggUid);
    if (idx === -1) return { ok: false, error: 'Œuf introuvable.' };
    const egg = this.state.incubators[idx];
    if (egg.progress < egg.requiredSteps) {
      return { ok: false, error: 'Cet œuf n’est pas encore prêt à éclore.' };
    }

    const species = this.rollCreatureForEgg(egg.eggType);
    if (!species) return { ok: false, error: 'Catalogue de Pokémon vide.' };

    const shiny = Math.random() < this.getShinyChance();
    const isNewDex = !this.state.dex[species.id]?.discovered;

    const isAuto = Boolean(opts.auto);
    const sendToDaycare = isAuto && (this.state.daycare || []).length < 40;

    const currentDeskCount = this.state.pets.filter((p) => p.onDesk).length;
    const currentTeamCount = this.state.pets.filter((p) => p.inTeam).length;

    const pet = this.createPetInstance(
      species.id,
      shiny,
      sendToDaycare ? false : currentDeskCount === 0,
      sendToDaycare ? false : currentTeamCount < 6
    );
    if (sendToDaycare) pet.isNewDex = isNewDex;

    this.state.incubators.splice(idx, 1);
    if (sendToDaycare) {
      if (!Array.isArray(this.state.daycare)) this.state.daycare = [];
      this.state.daycare.unshift(pet);
    } else {
      this.state.pets.push(pet);
    }
    this.state.totalHatched += 1;
    this.recordDex(species.id, shiny);

    if (!Array.isArray(this.state.recentHatches)) this.state.recentHatches = [];
    this.state.recentHatches.unshift({
      speciesId: species.id,
      name: species.name,
      rarity: species.rarity,
      shiny,
      isNewDex,
      auto: isAuto,
      at: Date.now()
    });
    if (this.state.recentHatches.length > 12) this.state.recentHatches.length = 12;

    this.ensureFreeEggAndIncubate();
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    const payload = { pet, species, title: this.resolvePetTitle(pet), isNewDex, auto: isAuto, inDaycare: sendToDaycare };
    this.onEvent('hatched', payload);
    return { ok: true, ...payload };
  }

  // --- Fossil Revival Machine (11 Classic Fossils + 4 Galar 2-Half Chimera Fossils, Tick-by-Click!) ---
  ensureFossilReviver() {
    if (!this.state.fossilReviver || typeof this.state.fossilReviver !== 'object') {
      this.state.fossilReviver = {
        status: 'idle',
        fossil1Id: null,
        fossil2Id: null,
        targetSpeciesId: null,
        progress: 0,
        requiredSteps: 0
      };
    }
    return this.state.fossilReviver;
  }

  resolveGalarFossilCombo(idA, idB) {
    return GALAR_FOSSIL_COMBOS[`${idA}+${idB}`] || GALAR_FOSSIL_COMBOS[`${idB}+${idA}`] || null;
  }

  pickRandomFossil() {
    if (!this.fossils || this.fossils.length === 0) return null;
    return this.fossils[Math.floor(Math.random() * this.fossils.length)];
  }

  insertFossil(fossilId) {
    const fr = this.ensureFossilReviver();
    const fossil = this.itemMap.get(fossilId);
    if (!fossil || fossil.category !== 'fossil') {
      return { ok: false, error: 'Fossile invalide.' };
    }
    if ((this.state.itemInventory?.[fossilId] || 0) < 1) {
      return { ok: false, error: `Tu n’as plus de ${fossil.name} dans ton Sac.` };
    }
    if (fr.status === 'reviving') {
      return { ok: false, error: 'La Machine à Fossiles est déjà en cours de régénération !' };
    }

    if (fr.status === 'awaiting_pair') {
      const first = this.itemMap.get(fr.fossil1Id);
      const neededPart = first?.galarPart === 'top' ? 'bottom' : 'top';
      if (!fossil.galarPart || fossil.galarPart !== neededPart) {
        const expectedText = neededPart === 'bottom'
          ? 'un demi-fossile de Galar Bas (Fossile Dragon ou Fossile Aileron)'
          : 'un demi-fossile de Galar Haut (Fossile Oiseau ou Fossile Poisson)';
        return { ok: false, error: `Il faut insérer ${expectedText} pour compléter l’assemblage !` };
      }
      const comboTarget = this.resolveGalarFossilCombo(fr.fossil1Id, fossil.id);
      if (!comboTarget || !this.creatureMap.has(comboTarget)) {
        return { ok: false, error: 'Combinaison de fossiles introuvable.' };
      }
      this.state.itemInventory[fossilId] -= 1;
      fr.status = 'reviving';
      fr.fossil2Id = fossil.id;
      fr.targetSpeciesId = comboTarget;
      fr.progress = 0;
      fr.requiredSteps = fossil.steps || 2800;
      this.scheduleSave();
      this.emitState();
      return { ok: true, status: 'reviving', targetSpeciesId: comboTarget };
    }

    // Machine is idle
    this.state.itemInventory[fossilId] -= 1;
    if (fossil.galarPart) {
      fr.status = 'awaiting_pair';
      fr.fossil1Id = fossil.id;
      fr.fossil2Id = null;
      fr.targetSpeciesId = null;
      fr.progress = 0;
      fr.requiredSteps = fossil.steps || 2800;
      this.scheduleSave();
      this.emitState();
      return { ok: true, status: 'awaiting_pair', needsPart: fossil.galarPart === 'top' ? 'bottom' : 'top' };
    }

    fr.status = 'reviving';
    fr.fossil1Id = fossil.id;
    fr.fossil2Id = null;
    fr.targetSpeciesId = fossil.targetSpeciesId;
    fr.progress = 0;
    fr.requiredSteps = fossil.steps || 1600;
    this.scheduleSave();
    this.emitState();
    return { ok: true, status: 'reviving', targetSpeciesId: fossil.targetSpeciesId };
  }

  cancelPendingFossil() {
    const fr = this.ensureFossilReviver();
    if (fr.status !== 'awaiting_pair' || !fr.fossil1Id) {
      return { ok: false, error: 'Aucun fossile en attente à retirer.' };
    }
    this.state.itemInventory[fr.fossil1Id] = (this.state.itemInventory[fr.fossil1Id] || 0) + 1;
    fr.status = 'idle';
    fr.fossil1Id = null;
    fr.fossil2Id = null;
    fr.targetSpeciesId = null;
    fr.progress = 0;
    fr.requiredSteps = 0;
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  claimRevivedFossil() {
    const fr = this.ensureFossilReviver();
    if (fr.status !== 'reviving' || !fr.targetSpeciesId) {
      return { ok: false, error: 'Aucune résurrection en cours.' };
    }
    if (fr.progress < fr.requiredSteps) {
      return { ok: false, error: 'L’analyse ADN n’est pas encore terminée !' };
    }
    const species = this.creatureMap.get(fr.targetSpeciesId);
    if (!species) return { ok: false, error: 'Espèce fossile introuvable.' };

    const isGalarChimera = Boolean(fr.fossil2Id);
    const shiny = Math.random() < this.getShinyChance();
    const isNewDex = !this.state.dex[species.id]?.discovered;
    const currentDeskCount = this.state.pets.filter((p) => p.onDesk).length;
    const currentTeamCount = this.state.pets.filter((p) => p.inTeam).length;

    const pet = this.createPetInstance(
      species.id,
      shiny,
      currentDeskCount === 0,
      currentTeamCount < 6
    );
    this.state.pets.push(pet);
    this.state.totalHatched += 1;
    this.recordDex(species.id, shiny);

    fr.status = 'idle';
    fr.fossil1Id = null;
    fr.fossil2Id = null;
    fr.targetSpeciesId = null;
    fr.progress = 0;
    fr.requiredSteps = 0;

    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    const payload = { pet, species, title: this.resolvePetTitle(pet), isNewDex, isGalarChimera };
    this.onEvent('fossil-revived', payload);
    return { ok: true, ...payload };
  }

  // --- Daycare (Pension) ---
  getSellValue(pet) {
    const species = this.creatureMap.get(pet.speciesId);
    const baseSell = (RARITY_META[species?.rarity] || RARITY_META.common).sellValue;
    const fx = this.resolvePetTitle(pet)?.effects || {};
    const titleMult = pet.titleId ? (fx.sellMult || 1.15) : 1.0;
    return Math.round(baseSell * (pet.shiny ? 2 : 1) * titleMult);
  }

  claimDaycarePet(petUid, alsoOnDesk = false) {
    const list = this.state.daycare || [];
    const idx = list.findIndex((p) => p.uid === petUid);
    if (idx === -1) return { ok: false, error: 'Pokémon introuvable à la Pension.' };
    const [pet] = list.splice(idx, 1);
    delete pet.isNewDex;

    const teamCount = this.state.pets.filter((p) => p.inTeam).length;
    if (teamCount < 6) pet.inTeam = true;

    if (alsoOnDesk) {
      const deskCount = this.state.pets.filter((p) => p.onDesk).length;
      if (deskCount < this.getMaxDeskSlots()) pet.onDesk = true;
    }

    this.state.pets.push(pet);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, pet };
  }

  releaseDaycarePet(petUid) {
    const list = this.state.daycare || [];
    const idx = list.findIndex((p) => p.uid === petUid);
    if (idx === -1) return { ok: false, error: 'Pokémon introuvable à la Pension.' };
    const [pet] = list.splice(idx, 1);
    const reward = this.getSellValue(pet);
    this.state.coins += reward;
    this.scheduleSave();
    this.emitState();
    return { ok: true, reward };
  }

  claimAllDaycare() {
    const list = this.state.daycare || [];
    if (list.length === 0) return { ok: false, error: 'La Pension est vide.' };
    const count = list.length;
    while (list.length > 0) {
      const pet = list.pop();
      delete pet.isNewDex;
      const teamCount = this.state.pets.filter((p) => p.inTeam).length;
      if (teamCount < 6) pet.inTeam = true;
      this.state.pets.push(pet);
    }
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, count };
  }

  releaseDaycareDuplicates() {
    const list = this.state.daycare || [];
    if (list.length === 0) return { ok: false, error: 'La Pension est vide.' };
    const ownedSpecies = new Set(this.state.pets.map((p) => p.speciesId));
    let released = 0;
    let totalCoins = 0;
    const kept = [];

    for (const pet of list) {
      const sp = this.creatureMap.get(pet.speciesId);
      const isValuable = pet.shiny || pet.isNewDex || Boolean(pet.titleId) || ['legendary', 'mythic'].includes(sp?.rarity);
      if (!isValuable && ownedSpecies.has(pet.speciesId)) {
        totalCoins += this.getSellValue(pet);
        released += 1;
      } else {
        kept.push(pet);
        ownedSpecies.add(pet.speciesId);
      }
    }

    if (released === 0) {
      return { ok: false, error: 'Aucun doublon commun/rare à relâcher (Shiny, Titrés, Nouveaux et Légendaires sont protégés).' };
    }

    this.state.daycare = kept;
    this.state.coins += totalCoins;
    this.scheduleSave();
    this.emitState();
    return { ok: true, released, totalCoins };
  }

  // --- Pet Actions ---
  petCreature(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false };
    const now = Date.now();
    const last = this.lastPetClick.get(petUid) || 0;
    if (now - last < 1200) return { ok: true, cooldown: true };
    this.lastPetClick.set(petUid, now);

    const fx = this.resolvePetTitle(pet)?.effects || {};
    const coinsGained = 2 + (fx.petCoinsBonus || 0);
    const xpGained = 3 + (fx.petXpBonus || 0);
    const happyBase = 6 + (fx.petHappyBonus || 0);
    const happyBefore = typeof pet.happiness === 'number' ? pet.happiness : 70;
    this.state.coins += coinsGained;
    this.grantXp(pet, xpGained);
    this.addHappiness(pet, happyBase);
    const happinessGained = Math.max(happyBase, (pet.happiness ?? happyBefore) - happyBefore);
    this.scheduleSave();
    this.emitState();
    return { ok: true, coinsGained, xpGained, happinessGained };
  }

  deskPlayEvent(petUid, kind = 'throw', distancePx = 0, bounces = 0) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false };
    const fx = this.resolvePetTitle(pet)?.effects || {};
    const dist = Math.min(2800, Math.max(0, Number(distancePx) || 0));
    const bounceCount = Math.min(4, Math.max(0, Math.floor(Number(bounces) || 0)));

    if (dist < 160) return { ok: true, rewarded: false };

    let xpGained = 0;
    let happinessGained = 0;
    let tag = null;

    if (kind === 'throw' && fx.acrobatThrow) {
      xpGained = Math.max(2, Math.min(18, Math.round(dist / 145) + bounceCount));
      happinessGained = Math.max(2, Math.min(10, Math.round(dist / 260) + (bounceCount > 0 ? 1 : 0)));
      tag = 'Voltige !';
    } else if (fx.playDeskBonus && (kind === 'throw' || kind === 'drag')) {
      xpGained = Math.max(2, Math.min(8, Math.round(dist / 300)));
      happinessGained = Math.max(2, Math.min(6, Math.round(dist / 360)));
      tag = 'Youpi !';
    } else {
      return { ok: true, rewarded: false };
    }

    const now = Date.now();
    const last = this.lastDeskPlay.get(petUid) || 0;
    if (now - last < 3000) return { ok: true, rewarded: false, cooldown: true };
    this.lastDeskPlay.set(petUid, now);

    const leveled = this.grantXp(pet, xpGained);
    this.addHappiness(pet, happinessGained);
    if (leveled) this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, rewarded: true, tag, xpGained, happinessGained, distancePx: Math.round(dist) };
  }

  toggleDesk(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };

    if (pet.onDesk) {
      pet.onDesk = false;
    } else {
      if ((this.state.voyages || []).some((v) => v.petUid === petUid)) {
        return { ok: false, error: 'Ce Pokémon est actuellement en voyage régional !' };
      }
      const activeCount = this.state.pets.filter((p) => p.onDesk).length;
      if (activeCount >= this.getMaxDeskSlots()) {
        return { ok: false, error: `Maximum ${this.getMaxDeskSlots()} Pokémon sur le bureau.` };
      }
      // Putting a sleeping Pokémon back on the desk wakes it up cleanly
      if (Array.isArray(this.state.bedUids)) {
        this.state.bedUids = this.state.bedUids.filter((u) => u !== petUid);
      }
      pet.onDesk = true;
    }
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  toggleTeam(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };

    if (pet.inTeam) {
      const teamCount = this.state.pets.filter((p) => p.inTeam).length;
      if (teamCount <= 1) return { ok: false, error: 'Il faut au moins 1 Pokémon dans l’équipe.' };
      pet.inTeam = false;
    } else {
      const teamCount = this.state.pets.filter((p) => p.inTeam).length;
      if (teamCount >= 6) return { ok: false, error: 'L’équipe est limitée à 6 Pokémon.' };
      pet.inTeam = true;
    }
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  movePetTeamSlot(petUid, targetSlotIndex) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };

    const slot = Math.max(0, Math.min(5, Math.floor(targetSlotIndex)));
    const team = this.state.pets.filter((p) => p.inTeam).slice(0, 6);
    const existingIdx = team.findIndex((p) => p.uid === petUid);

    if (existingIdx !== -1) {
      // Reorder inside team
      const destIdx = Math.min(slot, team.length - 1);
      if (destIdx === existingIdx) return { ok: true };
      const [moved] = team.splice(existingIdx, 1);
      team.splice(destIdx, 0, moved);
    } else if (slot < team.length) {
      // Dropped onto an occupied slot: swap out the old member back to PC Box
      const replaced = team[slot];
      replaced.inTeam = false;
      pet.inTeam = true;
      team[slot] = pet;
    } else if (team.length < 6) {
      // Dropped onto an empty slot: add to team
      pet.inTeam = true;
      team.push(pet);
    } else {
      return { ok: false, error: 'L’équipe est pleine (6/6).' };
    }

    const teamUids = new Set(team.map((p) => p.uid));
    const others = this.state.pets.filter((p) => !teamUids.has(p.uid));
    this.state.pets = [...team, ...others];

    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  removePetFromTeam(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet || !pet.inTeam) return { ok: true };
    const teamCount = this.state.pets.filter((p) => p.inTeam).length;
    if (teamCount <= 1) {
      return { ok: false, error: 'Il faut garder au moins 1 Pokémon dans l’équipe.' };
    }
    pet.inTeam = false;
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  setTeamLeader(petUid) {
    const idx = this.state.pets.findIndex((p) => p.uid === petUid);
    if (idx === -1) return { ok: false, error: 'Pokémon introuvable.' };
    const pet = this.state.pets[idx];

    if (!pet.inTeam) {
      const teamCount = this.state.pets.filter((p) => p.inTeam).length;
      if (teamCount >= 6) {
        return { ok: false, error: 'L’équipe est pleine (6/6). Retire d’abord un membre.' };
      }
      pet.inTeam = true;
    }

    // Move to index 0 so it is always Team Leader (#1)
    this.state.pets.splice(idx, 1);
    this.state.pets.unshift(pet);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  setDeskSolo(petUid) {
    const target = this.state.pets.find((p) => p.uid === petUid);
    if (!target) return { ok: false, error: 'Pokémon introuvable.' };
    for (const p of this.state.pets) {
      p.onDesk = p.uid === petUid;
    }
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  syncDeskToTeam() {
    const maxDesk = this.getMaxDeskSlots();
    let shown = 0;
    for (const p of this.state.pets) {
      if (p.inTeam && shown < maxDesk) {
        p.onDesk = true;
        shown += 1;
      } else {
        p.onDesk = false;
      }
    }
    this.scheduleSave();
    this.emitState();
    return { ok: true, count: shown };
  }

  toggleLock(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false };
    pet.locked = !pet.locked;
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  renamePet(petUid, nickname) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false };
    const clean = String(nickname || '').trim().slice(0, 20);
    pet.nickname = clean || null;
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  releasePet(petUid) {
    if (this.state.pets.length <= 1) {
      return { ok: false, error: 'Tu dois garder au moins 1 Pokémon.' };
    }
    const idx = this.state.pets.findIndex((p) => p.uid === petUid);
    if (idx === -1) return { ok: false, error: 'Pokémon introuvable.' };
    const pet = this.state.pets[idx];
    if (pet.locked) return { ok: false, error: 'Ce Pokémon est protégé.' };

    const reward = this.getSellValue(pet);
    this.state.pets.splice(idx, 1);
    this.state.gymUids = (this.state.gymUids || []).filter((id) => id !== petUid);
    this.state.coins += reward;

    if (!this.state.pets.some((p) => p.inTeam)) {
      this.state.pets[0].inTeam = true;
    }
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, reward };
  }

  // --- Reversible Legendary Fusions & Special Form Changes (incl. Rotom Kitchen Easter Egg!) ---
  fuseLegendaryPet(hostUid, partnerUid) {
    const host = this.state.pets.find((p) => p.uid === hostUid);
    const partner = this.state.pets.find((p) => p.uid === partnerUid);
    if (!host || !partner || host.uid === partner.uid) {
      return { ok: false, error: 'Pokémon introuvable pour la fusion.' };
    }
    if (host.fusedPartner) {
      return { ok: false, error: 'Ce Pokémon est déjà fusionné ! Sépare-le d’abord.' };
    }
    const def = LEGENDARY_FUSION_DEFS.find((d) => d.hostId === host.speciesId && d.partnerId === partner.speciesId);
    if (!def) {
      return { ok: false, error: 'Ces deux Pokémon ne peuvent pas fusionner ensemble.' };
    }
    if (def.itemId && (this.state.itemInventory?.[def.itemId] || 0) < 1) {
      const it = this.itemMap.get(def.itemId);
      return { ok: false, error: `Objet clé requis dans ton Sac : ${it?.name || def.itemId}.` };
    }
    const targetSp = this.creatureMap.get(def.resultId);
    if (!targetSp) return { ok: false, error: 'Forme fusionnée introuvable.' };

    // Remove partner from active rosters & preserve its full data inside host.fusedPartner!
    this.state.pets = this.state.pets.filter((p) => p.uid !== partner.uid);
    if (Array.isArray(this.state.bedUids)) this.state.bedUids = this.state.bedUids.filter((u) => u !== partner.uid);
    if (Array.isArray(this.state.gymUids)) this.state.gymUids = this.state.gymUids.filter((u) => u !== partner.uid);

    const fromSp = this.creatureMap.get(host.speciesId);
    host.preFusionSpeciesId = host.speciesId;
    host.fusedPartner = { ...partner, onDesk: false, inTeam: false };
    host.speciesId = targetSp.id;
    host.energy = 100;
    this.addHappiness(host, 20);
    this.recordDex(targetSp.id, host.shiny);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    this.onEvent('evolved', { pet: host, from: fromSp, to: targetSp, fromFusion: true });
    return { ok: true, pet: host, to: targetSp };
  }

  unfuseLegendaryPet(hostUid) {
    const host = this.state.pets.find((p) => p.uid === hostUid);
    if (!host || !host.fusedPartner || !host.preFusionSpeciesId) {
      return { ok: false, error: 'Ce Pokémon n’est pas fusionné.' };
    }
    const restoredPartner = { ...host.fusedPartner, onDesk: false, inTeam: false };
    host.speciesId = host.preFusionSpeciesId;
    delete host.fusedPartner;
    delete host.preFusionSpeciesId;
    this.state.pets.push(restoredPartner);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, host, partner: restoredPartner };
  }

  changePetForm(petUid, targetSpeciesId) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    const grp = SPECIAL_FORM_GROUPS.find((g) => g.forms.includes(pet.speciesId) && g.forms.includes(targetSpeciesId));
    if (!grp) return { ok: false, error: 'Changement de forme non compatible.' };
    if (pet.speciesId === targetSpeciesId) return { ok: true, unchanged: true };
    if (grp.itemId && targetSpeciesId !== grp.forms[0] && (this.state.itemInventory?.[grp.itemId] || 0) < 1) {
      const it = this.itemMap.get(grp.itemId);
      return { ok: false, error: `Objet requis dans ton Sac : ${it?.name || grp.itemId}.` };
    }
    const fromSp = this.creatureMap.get(pet.speciesId);
    const toSp = this.creatureMap.get(targetSpeciesId);
    if (!toSp) return { ok: false, error: 'Forme cible introuvable.' };

    pet.speciesId = toSp.id;
    this.recordDex(toSp.id, pet.shiny);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, pet, from: fromSp, to: toSp };
  }

  // --- Poffinerie (Cuisine à Poffins + Auto-Cuisine) & Verger à Baies (6 Parcelles) ---
  cookPoffin(berryIds = [], qualityScore = 0.85, isManual = true) {
    if (!Array.isArray(berryIds) || berryIds.length === 0 || berryIds.length > 4) {
      return { ok: false, error: 'Choisis entre 1 et 4 Baies pour cuisiner !' };
    }
    // Count needed quantities per berryId
    const need = new Map();
    for (const id of berryIds) {
      const b = this.itemMap.get(id);
      if (!b || b.category !== 'berry') return { ok: false, error: 'Ingrédient invalide (Baies uniquement).' };
      need.set(id, (need.get(id) || 0) + 1);
    }
    for (const [id, qty] of need.entries()) {
      if ((this.state.itemInventory?.[id] || 0) < qty) {
        const b = this.itemMap.get(id);
        return { ok: false, error: `Pas assez de ${b?.name || id} dans ton Sac.` };
      }
    }

    // Consume berries & sum official flavor potencies
    const flavorTotals = { spicy: 0, dry: 0, sweet: 0, bitter: 0, sour: 0 };
    for (const id of berryIds) {
      this.state.itemInventory[id] -= 1;
      const b = this.itemMap.get(id);
      for (const fk of Object.keys(flavorTotals)) {
        flavorTotals[fk] += (b.flavors?.[fk] || 0);
      }
    }

    const q = Math.max(0.2, Math.min(1.0, Number(qualityScore) || 0.8));
    const distinctCount = need.size;
    let dominant = 'sweet';
    let bestVal = -1;
    for (const [fk, val] of Object.entries(flavorTotals)) {
      if (val > bestVal) { bestVal = val; dominant = fk; }
    }

    const isRich = distinctCount >= 3 && q >= 0.80;
    const poffinId = isRich ? 'poffin-rich' : `poffin-${dominant}`;
    const poffin = this.itemMap.get(poffinId) || this.poffins[0];
    if (!poffin) return { ok: false, error: 'Recette Poffin indisponible.' };

    // Manual success generates 2 Poffins base (instead of 1), scaling up with more berries!
    let yieldQty = 1;
    if (isManual) {
      if (q >= 0.50) {
        if (berryIds.length >= 4 && q >= 0.72) yieldQty = 4;
        else if (berryIds.length >= 3 && q >= 0.60) yieldQty = 3;
        else yieldQty = 2;
      } else {
        yieldQty = 1;
      }
    } else {
      if (berryIds.length >= 4 && q >= 0.72) yieldQty = 2;
      else if (berryIds.length >= 3 && q >= 0.60) yieldQty = 2;
      else yieldQty = 1;
    }

    this.state.itemInventory[poffin.id] = (this.state.itemInventory[poffin.id] || 0) + yieldQty;
    if (!this.state.poffinStats) this.state.poffinStats = { cooked: 0, autoProgress: 0 };
    this.state.poffinStats.cooked = (this.state.poffinStats.cooked || 0) + yieldQty;

    const level = Math.max(12, Math.min(99, Math.round((bestVal + distinctCount * 8) * (0.65 + q * 0.65))));
    this.scheduleSave();
    this.emitState();
    return { ok: true, poffin, qty: yieldQty, level, quality: Math.round(q * 100), isManual };
  }

  advanceAutoPoffinOnInput() {
    if (!this.state.poffinStats) this.state.poffinStats = { cooked: 0, autoProgress: 0 };
    this.state.poffinStats.autoProgress = (this.state.poffinStats.autoProgress || 0) + 1;
    if (this.state.poffinStats.autoProgress < AUTO_POFFIN_INPUTS_PER_BATCH) return;

    // Auto-pick berries directly from Bag: prefer surplus (>= 2) first, fall back to any owned berry (>= 1)
    const surplus = (this.berries || []).filter((b) => (this.state.itemInventory?.[b.id] || 0) >= 2);
    const anyOwned = surplus.length > 0
      ? surplus
      : (this.berries || []).filter((b) => (this.state.itemInventory?.[b.id] || 0) >= 1);
    if (anyOwned.length === 0) {
      this.state.poffinStats.autoProgress = AUTO_POFFIN_INPUTS_PER_BATCH - 1;
      return;
    }
    this.state.poffinStats.autoProgress = 0;
    const shuffled = [...anyOwned].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, Math.min(3, shuffled.length)).map((b) => b.id);
    const res = this.cookPoffin(picked, 0.78 + Math.random() * 0.14, false);
    if (res.ok) {
      this.onEvent('poffin-auto-cooked', { poffin: res.poffin, qty: res.qty, level: res.level });
    }
  }

  feedPoffin(petUid, poffinId) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    const poffin = this.itemMap.get(poffinId);
    if (!poffin || poffin.category !== 'poffin') return { ok: false, error: 'Poffin invalide.' };
    if ((this.state.itemInventory?.[poffinId] || 0) < 1) {
      return { ok: false, error: `Tu n’as plus de ${poffin.name} dans ton Sac.` };
    }
    this.state.itemInventory[poffinId] -= 1;

    const nature = this.resolvePetNature(pet);
    let reaction = 'liked';
    let happyMult = 1.0;
    let tasteNote = 'Un délice !';
    if (poffin.flavor === 'rich') {
      reaction = 'loved';
      happyMult = 1.8;
      tasteNote = 'Poffin Suprême ! Il en raffole !';
    } else if (nature.likes && poffin.flavor === nature.likes) {
      reaction = 'loved';
      happyMult = 2.0;
      tasteNote = `Il adore le goût ${FLAVOR_META[nature.likes].label} ! (Bonheur ×2)`;
    } else if (nature.dislikes && poffin.flavor === nature.dislikes) {
      reaction = 'disliked';
      happyMult = 0.6;
      tasteNote = `Il grimace un peu (${FLAVOR_META[nature.dislikes].label})…`;
    }

    const fx = this.resolvePetTitle(pet)?.effects || {};
    const energyGain = Math.round((poffin.energyGain || 60) * (fx.berryEnergyMult || 1.0));
    const happyGain = Math.round((poffin.happinessGain || 45) * happyMult);
    const xpGain = poffin.xpGain || 40;

    const prevE = typeof pet.energy === 'number' ? pet.energy : 100;
    pet.energy = Math.min(100, Math.round((prevE + energyGain) * 10) / 10);
    pet.deskNapping = false;
    this.addHappiness(pet, happyGain);
    const leveled = this.grantXp(pet, xpGain);
    if (leveled || prevE < 25) this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return {
      ok: true,
      poffin,
      reaction,
      tasteNote,
      energyGained: Math.round(pet.energy - prevE),
      happinessGained: happyGain,
      xpGained: xpGain,
      leveled
    };
  }

  ensureOrchard() {
    if (!Array.isArray(this.state.orchard) || this.state.orchard.length !== ORCHARD_PLOT_COUNT) {
      this.state.orchard = Array.from({ length: ORCHARD_PLOT_COUNT }, (_, i) => ({
        slot: i, berryId: null, plantedAt: 0, growsAt: 0, watered: false
      }));
    }
    return this.state.orchard;
  }

  plantBerry(slotIdx, berryId) {
    const orchard = this.ensureOrchard();
    const plot = orchard[Number(slotIdx)];
    if (!plot) return { ok: false, error: 'Parcelle introuvable.' };
    if (plot.berryId) return { ok: false, error: 'Une Baie pousse déjà sur cette parcelle.' };
    const berry = this.itemMap.get(berryId);
    if (!berry || berry.category !== 'berry') return { ok: false, error: 'Baie invalide.' };
    if ((this.state.itemInventory?.[berryId] || 0) < 1) {
      return { ok: false, error: `Tu n’as plus de ${berry.name} à planter.` };
    }

    this.state.itemInventory[berryId] -= 1;
    const now = Date.now();
    const dur = ORCHARD_GROWTH_MS[berry.tier] || ORCHARD_GROWTH_MS.common;
    plot.berryId = berryId;
    plot.plantedAt = now;
    plot.growsAt = now + dur;
    plot.watered = false;

    this.scheduleSave();
    this.emitState();
    return { ok: true, plot, berry };
  }

  waterOrchardPlot(slotIdx) {
    const orchard = this.ensureOrchard();
    const plot = orchard[Number(slotIdx)];
    if (!plot || !plot.berryId) return { ok: false, error: 'Rien n’est planté ici.' };
    if (plot.watered) return { ok: false, error: 'Cette parcelle est déjà bien arrosée !' };
    const now = Date.now();
    const rem = Math.max(0, plot.growsAt - now);
    plot.growsAt = now + Math.round(rem * 0.75); // -25% remaining time!
    plot.watered = true;
    this.scheduleSave();
    this.emitState();
    return { ok: true, plot };
  }

  harvestOrchardPlot(slotIdx, replantAuto = false) {
    const orchard = this.ensureOrchard();
    const plot = orchard[Number(slotIdx)];
    if (!plot || !plot.berryId) return { ok: false, error: 'Parcelle vide.' };
    const now = Date.now();
    if (now < plot.growsAt) return { ok: false, error: 'Cet arbuste n’est pas encore mûr !' };

    const berry = this.itemMap.get(plot.berryId);
    const yieldQty = plot.watered ? 4 : 3; // 3 à 4 Baies max (4 garanti si arrosé)

    this.state.itemInventory[plot.berryId] = (this.state.itemInventory[plot.berryId] || 0) + yieldQty;
    const harvestedId = plot.berryId;
    const wasWatered = plot.watered;

    if (replantAuto && (this.state.itemInventory[harvestedId] || 0) >= 1) {
      this.state.itemInventory[harvestedId] -= 1;
      const dur = ORCHARD_GROWTH_MS[berry?.tier] || ORCHARD_GROWTH_MS.common;
      plot.plantedAt = now;
      plot.growsAt = now + dur;
      plot.watered = false;
    } else {
      plot.berryId = null;
      plot.plantedAt = 0;
      plot.growsAt = 0;
      plot.watered = false;
    }

    this.scheduleSave();
    this.emitState();
    return { ok: true, berry, qty: yieldQty, netQty: replantAuto ? yieldQty - 1 : yieldQty, wasWatered };
  }

  runAutoOrchardCycle() {
    if (!this.state.settings?.autoOrchardEnabled) return false;
    const orchard = this.ensureOrchard();
    const now = Date.now();
    let changed = false;
    for (const plot of orchard) {
      if (plot.berryId && now >= plot.growsAt) {
        const res = this.harvestOrchardPlot(plot.slot, true);
        if (res.ok) changed = true;
      }
    }
    return changed;
  }

  // --- Rest Beds (Dortoir — 1 to 6 purchasable beds for Energy recovery) ---
  toggleRestBed(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    if (!Array.isArray(this.state.bedUids)) this.state.bedUids = [];

    const idx = this.state.bedUids.indexOf(petUid);
    if (idx !== -1) {
      this.state.bedUids.splice(idx, 1);
      this.scheduleSave();
      this.emitState();
      return { ok: true, inBed: false };
    }

    if ((this.state.voyages || []).some((v) => v.petUid === petUid)) {
      return { ok: false, error: 'Ce Pokémon est actuellement en voyage régional !' };
    }
    const maxBeds = this.getMaxRestBeds();
    if (this.state.bedUids.length >= maxBeds) {
      return { ok: false, error: `Tous tes lits sont occupés (${maxBeds}/${maxBeds}). Achète un Lit de Repos chez l’Éleveur !` };
    }

    pet.onDesk = false;
    this.state.bedUids.push(petUid);
    this.scheduleSave();
    this.emitState();
    return { ok: true, inBed: true };
  }

  // --- Feeding Berries (Energy + Authentic Flavor/Nature Happiness Reaction!) ---
  feedBerry(petUid, berryId, autoBuyIfEmpty = false) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    const berry = this.itemMap.get(berryId);
    if (!berry || berry.category !== 'berry') {
      return { ok: false, error: 'Baie invalide.' };
    }

    const owned = this.state.itemInventory[berryId] || 0;
    if (owned > 0) {
      this.state.itemInventory[berryId] = owned - 1;
    } else if (autoBuyIfEmpty) {
      if (this.state.coins < berry.cost) return { ok: false, error: `${berry.cost} ₽ requis.` };
      this.state.coins -= berry.cost;
    } else {
      return { ok: false, error: `Tu n’as plus de ${berry.name} dans ton Sac.` };
    }

    const nature = this.resolvePetNature(pet);
    const flavors = berry.flavors || {};
    const likePot = nature.likes ? (flavors[nature.likes] || 0) : 0;
    const dislikePot = nature.dislikes ? (flavors[nature.dislikes] || 0) : 0;

    let reaction = 'neutral';
    let happyMult = 1.0;
    let energyBonusMult = 1.0;
    let tasteNote = 'Il apprécie cette Baie.';

    if (likePot > 0 && likePot >= dislikePot) {
      reaction = 'loved';
      happyMult = 2.0;
      energyBonusMult = 1.2;
      tasteNote = `Il adore le goût ${FLAVOR_META[nature.likes].label} ! (Bonheur ×2)`;
    } else if (dislikePot > 0 && dislikePot > likePot) {
      reaction = 'disliked';
      happyMult = 0.5;
      tasteNote = `Il grimace (n’aime pas le goût ${FLAVOR_META[nature.dislikes].label})…`;
    } else if (!nature.likes) {
      reaction = 'liked';
      happyMult = 1.15;
      tasteNote = `Nature ${nature.name} : il apprécie toutes les saveurs !`;
    }

    const fx = this.resolvePetTitle(pet)?.effects || {};
    const titleEnergyMult = fx.berryEnergyMult || 1.0;
    const energyGain = Math.max(5, Math.round((berry.energyGain || 25) * energyBonusMult * titleEnergyMult));
    const happyGain = Math.max(3, Math.round((berry.happinessGain || 12) * happyMult));
    const xpGain = berry.xpGain || 10;

    const prevEnergy = typeof pet.energy === 'number' ? pet.energy : 100;
    pet.energy = Math.min(100, Math.round((prevEnergy + energyGain) * 10) / 10);
    const actualEnergyGained = Math.round(pet.energy - prevEnergy);

    this.addHappiness(pet, happyGain);
    const leveled = this.grantXp(pet, xpGain);
    if (leveled || prevEnergy < 25) this.syncTeamIntoBattle();

    this.scheduleSave();
    this.emitState();
    return {
      ok: true,
      berry,
      reaction,
      tasteNote,
      energyGained: actualEnergyGained,
      energyTotal: Math.round(pet.energy),
      happinessGained: happyGain,
      xpGained: xpGain,
      leveled
    };
  }

  // --- Regional Voyages (Send an evolution-ready Pokémon to Alola, Galar, or Hisui!) ---
  startRegionalVoyage(petUid, targetSpeciesId) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    if (!Array.isArray(this.state.voyages)) this.state.voyages = [];
    if (this.state.voyages.some((v) => v.petUid === petUid)) {
      return { ok: false, error: 'Ce Pokémon est déjà en voyage !' };
    }
    if (this.isPetMegaActive(pet)) {
      return { ok: false, error: 'Attends la fin de la Méga-Évolution avant de l’envoyer en voyage.' };
    }

    const species = this.creatureMap.get(pet.speciesId);
    const evoEntry = (species?.evolutions || []).find((e) => e.to === targetSpeciesId && e.region);
    if (!evoEntry) {
      return { ok: false, error: 'Cette évolution ne nécessite pas de voyage régional.' };
    }

    const check = this.checkEvolutionRequirements(pet, evoEntry);
    if (!check.canEvolve) {
      return { ok: false, error: check.reasons[0] };
    }

    const terms = this.getRegionalVoyageTerms(evoEntry.region);
    const regionLabel = REGION_VOYAGE_META[evoEntry.region]?.name || evoEntry.region;

    // If the player is ALREADY in that region: FREE (0 ₽) & instant local evolution!
    if (terms.isLocal) {
      const targetSpecies = this.creatureMap.get(evoEntry.to);
      if (!targetSpecies) return { ok: false, error: 'Forme régionale introuvable.' };
      if (evoEntry.item) {
        this.state.itemInventory[evoEntry.item] = Math.max(0, (this.state.itemInventory[evoEntry.item] || 0) - 1);
      }
      pet.speciesId = targetSpecies.id;
      this.addHappiness(pet, 16);
      this.recordDex(targetSpecies.id, pet.shiny);
      this.syncTeamIntoBattle();
      this.scheduleSave();
      this.emitState();
      this.onEvent('evolved', { pet, from: species, to: targetSpecies, fromVoyage: evoEntry.region, localEvolution: true });
      return { ok: true, pet, to: targetSpecies, localEvolution: true };
    }

    if (this.state.coins < terms.cost) {
      return { ok: false, error: `${terms.cost} ₽ requis pour le billet de voyage vers ${regionLabel} (depuis ${this.getCurrentRegion().name}).` };
    }

    // Deduct dynamic ticket & required evolution stone up front
    this.state.coins -= terms.cost;
    if (evoEntry.item) {
      this.state.itemInventory[evoEntry.item] = Math.max(0, (this.state.itemInventory[evoEntry.item] || 0) - 1);
    }

    pet.onDesk = false;
    if (Array.isArray(this.state.bedUids)) this.state.bedUids = this.state.bedUids.filter((u) => u !== petUid);
    if (Array.isArray(this.state.gymUids)) this.state.gymUids = this.state.gymUids.filter((u) => u !== petUid);

    const now = Date.now();
    const voyage = {
      petUid,
      fromSpeciesId: pet.speciesId,
      targetSpeciesId: evoEntry.to,
      region: evoEntry.region,
      startedAt: now,
      arrivesAt: now + terms.durationMs,
      costPaid: terms.cost
    };
    this.state.voyages.push(voyage);
    this.scheduleSave();
    this.emitState();
    return { ok: true, voyage, terms };
  }

  claimRegionalVoyage(petUid) {
    if (!Array.isArray(this.state.voyages)) return { ok: false, error: 'Aucun voyage en cours.' };
    const idx = this.state.voyages.findIndex((v) => v.petUid === petUid);
    if (idx === -1) return { ok: false, error: 'Voyage introuvable.' };
    const voyage = this.state.voyages[idx];
    if (Date.now() < voyage.arrivesAt) {
      return { ok: false, error: 'Ton Pokémon n’est pas encore revenu de son voyage !' };
    }

    const pet = this.state.pets.find((p) => p.uid === petUid);
    this.state.voyages.splice(idx, 1);
    if (!pet) {
      this.scheduleSave();
      this.emitState();
      return { ok: false, error: 'Pokémon introuvable.' };
    }

    const fromSpecies = this.creatureMap.get(pet.speciesId);
    const targetSpecies = this.creatureMap.get(voyage.targetSpeciesId);
    if (!targetSpecies) {
      this.scheduleSave();
      this.emitState();
      return { ok: false, error: 'Forme régionale introuvable.' };
    }

    pet.speciesId = targetSpecies.id;
    pet.energy = Math.min(100, (pet.energy ?? 100) + 30);
    this.addHappiness(pet, 20);
    this.recordDex(targetSpecies.id, pet.shiny);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    this.onEvent('evolved', { pet, from: fromSpecies, to: targetSpecies, fromVoyage: voyage.region });
    return { ok: true, pet, to: targetSpecies, region: voyage.region };
  }

  // --- Gym / Training Room (2nd Pension Enclosure, up to 4 Pokémon) ---
  toggleGym(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable dans la Boîte PC.' };
    if (!Array.isArray(this.state.gymUids)) this.state.gymUids = [];

    const idx = this.state.gymUids.indexOf(petUid);
    if (idx !== -1) {
      this.state.gymUids.splice(idx, 1);
    } else {
      if (this.state.gymUids.length >= 4) {
        return { ok: false, error: 'La Salle d’Entraînement est limitée à 4 Pokémon simultanés.' };
      }
      this.state.gymUids.push(petUid);
    }
    this.scheduleSave();
    this.emitState();
    return { ok: true, inGym: idx === -1 };
  }

  cheerGymPet(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false };
    const now = Date.now();
    const key = `gym_${petUid}`;
    const last = this.lastPetClick.get(key) || 0;
    if (now - last < 1500) return { ok: true, cooldown: true };
    this.lastPetClick.set(key, now);

    const leveled = this.grantXp(pet, 6);
    this.addHappiness(pet, 3);
    if (leveled) this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, xpGained: 6, leveled };
  }

  // --- Items, Training & Care ---
  buyItem(itemId, qty = 1) {
    const item = this.itemMap.get(itemId);
    if (!item) return { ok: false, error: 'Objet introuvable.' };
    const amount = Math.max(1, Math.min(20, Math.floor(qty)));
    const total = item.cost * amount;
    if (this.state.coins < total) {
      return { ok: false, error: `${total} ₽ requis.` };
    }

    this.state.coins -= total;
    this.state.itemInventory[itemId] = (this.state.itemInventory[itemId] || 0) + amount;
    this.scheduleSave();
    this.emitState();
    return { ok: true, item, qty: amount };
  }

  useTrainingItem(petUid, itemId, autoBuyIfEmpty = false) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    const item = this.itemMap.get(itemId);
    if (!item || (item.category !== 'training' && item.category !== 'care')) {
      return { ok: false, error: 'Objet d’entraînement invalide.' };
    }

    const owned = this.state.itemInventory[itemId] || 0;
    if (owned > 0) {
      this.state.itemInventory[itemId] = owned - 1;
    } else if (autoBuyIfEmpty) {
      if (this.state.coins < item.cost) {
        return { ok: false, error: `Pas assez de Pokédollars (${item.cost} ₽ requis).` };
      }
      this.state.coins -= item.cost;
    } else {
      return { ok: false, error: `Tu n’as plus de ${item.name} dans ton Sac.` };
    }

    let levelsGained = 0;
    if (item.levelGain) {
      for (let i = 0; i < item.levelGain; i++) {
        pet.level += 1;
        levelsGained += 1;
      }
    }
    if (item.xpGain) {
      const fx = this.resolvePetTitle(pet)?.effects || {};
      const boostedXp = fx.candyMult ? Math.round(item.xpGain * fx.candyMult) : item.xpGain;
      const before = pet.level;
      this.grantXp(pet, boostedXp);
      levelsGained += pet.level - before;
    }
    if (item.happinessGain) {
      this.addHappiness(pet, item.happinessGain);
    }

    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();
    return { ok: true, pet, item, levelsGained };
  }

  // --- Authentic Pokémon Evolution Engine ---
  checkEvolutionRequirements(pet, evo) {
    const timeInfo = this.getTimeInfo();
    const reasons = [];

    if (evo.minLevel && pet.level < evo.minLevel) {
      reasons.push(`Niveau ${evo.minLevel} requis (actuel : ${pet.level})`);
    }
    if (evo.minHappiness && (pet.happiness ?? 70) < evo.minHappiness) {
      reasons.push(`Bonheur ${evo.minHappiness} requis (actuel : ${pet.happiness ?? 70})`);
    }
    if (evo.gender) {
      if (pet.gender !== evo.gender) {
        reasons.push(evo.gender === 'F' ? 'Uniquement Femelle (♀)' : 'Uniquement Mâle (♂)');
      }
    }
    if (evo.timeOfDay) {
      const okTime =
        (evo.timeOfDay === 'day' && timeInfo.phase === 'day') ||
        (evo.timeOfDay === 'night' && timeInfo.phase === 'night') ||
        (evo.timeOfDay === 'dusk' && timeInfo.isDusk);
      if (!okTime) {
        const expected = evo.timeOfDay === 'day' ? 'Jour (6h–20h)' : evo.timeOfDay === 'night' ? 'Nuit (20h–6h)' : 'Crépuscule (17h–20h)';
        reasons.push(`Requiert : ${expected}`);
      }
    }
    if (evo.item) {
      const qty = this.state.itemInventory[evo.item] || 0;
      if (qty < 1) {
        const it = this.itemMap.get(evo.item);
        reasons.push(`${it?.name || evo.item} requis (0 dans le Sac)`);
      }
    }
    if ((this.state.voyages || []).some((v) => v.petUid === pet.uid)) {
      reasons.push('Déjà en voyage régional');
    }

    return { canEvolve: reasons.length === 0, reasons, requiresVoyage: evo.region || null };
  }

  evolvePet(petUid, targetSpeciesId = null) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };
    const species = this.creatureMap.get(pet.speciesId);
    if (!species || !species.evolutions || species.evolutions.length === 0) {
      return { ok: false, error: 'Ce Pokémon est déjà au stade final.' };
    }

    const evoEntry = targetSpeciesId
      ? species.evolutions.find((e) => e.to === targetSpeciesId)
      : species.evolutions[0];
    if (!evoEntry) return { ok: false, error: 'Branche d’évolution invalide.' };

    if (evoEntry.region) {
      return this.startRegionalVoyage(petUid, evoEntry.to);
    }

    const targetSpecies = this.creatureMap.get(evoEntry.to);
    if (!targetSpecies) return { ok: false, error: `Espèce cible "${evoEntry.to}" introuvable.` };

    const check = this.checkEvolutionRequirements(pet, evoEntry);
    if (!check.canEvolve) {
      return { ok: false, error: check.reasons[0] };
    }

    if (evoEntry.item) {
      this.state.itemInventory[evoEntry.item] = Math.max(0, (this.state.itemInventory[evoEntry.item] || 0) - 1);
    }

    pet.speciesId = targetSpecies.id;
    this.addHappiness(pet, 12);
    this.recordDex(targetSpecies.id, pet.shiny);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    this.onEvent('evolved', { pet, from: species, to: targetSpecies });
    return { ok: true, pet, to: targetSpecies };
  }

  // --- Daily Rotating Breeder Companions ---
  getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getMsUntilMidnight() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    return Math.max(0, tomorrow.getTime() - now.getTime());
  }

  generateDailyShopItems(existingItems = []) {
    const items = [];
    const usedIds = new Set();

    // Preserve reserved & unpurchased slots!
    for (let i = 0; i < DAILY_SHOP_SIZE; i++) {
      const prev = existingItems[i];
      if (prev && prev.reserved && !prev.purchased && this.creatureMap.has(prev.speciesId)) {
        usedIds.add(prev.speciesId);
      }
    }

    for (let i = 0; i < DAILY_SHOP_SIZE; i++) {
      const prev = existingItems[i];
      if (prev && prev.reserved && !prev.purchased && this.creatureMap.has(prev.speciesId)) {
        items.push({ ...prev, slot: i, reserved: true });
        continue;
      }

      let species = null;
      for (let tries = 0; tries < 10; tries++) {
        const candidate = this.rollCreatureForEgg('common');
        if (candidate && !usedIds.has(candidate.id)) {
          species = candidate;
          break;
        }
      }
      if (!species) species = this.rollCreatureForEgg('common') || this.creatures[0];
      if (!species) break;

      usedIds.add(species.id);
      const shiny = Math.random() < this.getShinyChance();
      const basePrice = DAILY_SHOP_PRICES[species.rarity] || 280;
      const price = shiny ? basePrice * 2 : basePrice;

      items.push({
        slot: i,
        speciesId: species.id,
        gender: this.rollGender(species.id),
        shiny,
        price,
        purchased: false,
        reserved: false
      });
    }
    return items;
  }

  ensureDailyShop(force = false) {
    const today = this.getTodayKey();
    const current = this.state.dailyShop;
    const hasInvalidSpecies = current?.items?.some((it) => !this.creatureMap.has(it.speciesId));
    if (force || !current || current.date !== today || !Array.isArray(current.items) || current.items.length === 0 || hasInvalidSpecies) {
      this.state.dailyShop = {
        date: today,
        items: this.generateDailyShopItems(current?.items || [])
      };
      this.scheduleSave();
      return true;
    }
    return false;
  }

  buyDailyPokemon(slotIndex) {
    this.ensureDailyShop();
    const items = this.state.dailyShop?.items || [];
    const item = items[slotIndex];
    if (!item) return { ok: false, error: 'Compagnon introuvable.' };
    if (item.purchased) return { ok: false, error: 'Tu as déjà adopté ce compagnon aujourd’hui.' };
    if (this.state.coins < item.price) return { ok: false, error: `Pas assez de Pokédollars (${item.price} ₽ requis).` };

    const species = this.creatureMap.get(item.speciesId);
    if (!species) return { ok: false, error: 'Espèce introuvable.' };

    this.state.coins -= item.price;
    item.purchased = true;
    item.reserved = false;

    const isNewDex = !this.state.dex[species.id]?.discovered;
    const currentTeamCount = this.state.pets.filter((p) => p.inTeam).length;
    const currentDeskCount = this.state.pets.filter((p) => p.onDesk).length;

    const pet = this.createPetInstance(
      species.id,
      item.shiny,
      currentDeskCount === 0,
      currentTeamCount < 6,
      item.gender
    );

    this.state.pets.push(pet);
    this.recordDex(species.id, item.shiny);
    this.syncTeamIntoBattle();
    this.scheduleSave();
    this.emitState();

    const payload = { pet, species, title: this.resolvePetTitle(pet), isNewDex, fromShop: true };
    this.onEvent('hatched', payload);
    return { ok: true, pet, species };
  }

  rerollDailyShop() {
    this.ensureDailyShop();
    const current = this.state.dailyShop?.items || [];
    if (current.length > 0 && current.every((it) => it.reserved && !it.purchased)) {
      return { ok: false, error: 'Tous les compagnons sont réservés ! Libère au moins un emplacement.' };
    }
    if (this.state.coins < DAILY_SHOP_REROLL_COST) {
      return { ok: false, error: `${DAILY_SHOP_REROLL_COST} ₽ requis pour voir de nouveaux compagnons.` };
    }
    this.state.coins -= DAILY_SHOP_REROLL_COST;
    this.ensureDailyShop(true);
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  // --- Daily Rotating Evolution Stones & Items Shop ---
  generateDailyEvolutionItems(existingItems = []) {
    if (this.evolutionItems.length === 0) return [];
    const stones = this.evolutionItems.filter((it) => it.category === 'stone');
    const others = this.evolutionItems.filter((it) => it.category !== 'stone');
    const used = new Set();

    const result = new Array(DAILY_ITEMS_SIZE).fill(null);
    for (let i = 0; i < DAILY_ITEMS_SIZE; i++) {
      const prev = existingItems[i];
      if (prev && prev.reserved && prev.stock > 0 && this.itemMap.has(prev.itemId)) {
        const freshItem = this.itemMap.get(prev.itemId);
        result[i] = { ...prev, slot: i, cost: freshItem.cost, reserved: true };
        used.add(prev.itemId);
      }
    }

    const pickOne = (pool) => {
      const avail = pool.filter((x) => !used.has(x.id));
      if (avail.length === 0) return null;
      const chosen = avail[Math.floor(Math.random() * avail.length)];
      used.add(chosen.id);
      return chosen;
    };

    let stoneTarget = 2;
    for (let i = 0; i < DAILY_ITEMS_SIZE; i++) {
      if (result[i]) continue;
      let item = null;
      if (i === DAILY_ITEMS_SIZE - 1 && (this.megaStones.length > 0 || this.formItems.length > 0) && Math.random() < 0.60) {
        const useFormItem = this.formItems.length > 0 && Math.random() < 0.25;
        let special = null;
        if (useFormItem) {
          const unownedF = this.formItems.filter((fi) => (this.state.itemInventory?.[fi.id] || 0) === 0 && !used.has(fi.id));
          if (unownedF.length > 0) special = unownedF[Math.floor(Math.random() * unownedF.length)];
        }
        if (!special) special = this.pickRandomPrizedMegaStone(true);
        if (special && !used.has(special.id)) {
          used.add(special.id);
          item = special;
        }
      } else if (i === 4 && this.fossils.length > 0 && Math.random() < 0.48) {
        const f = this.pickRandomFossil();
        if (f && !used.has(f.id)) {
          used.add(f.id);
          item = f;
        }
      } else if (stoneTarget > 0) {
        item = pickOne(stones);
        stoneTarget -= 1;
      } else if (i === 2 && Math.random() < 0.45 && !used.has('linking-cord')) {
        const cord = this.itemMap.get('linking-cord');
        if (cord) { used.add(cord.id); item = cord; }
      }
      if (!item) {
        const pool = i % 2 === 0 ? others : this.evolutionItems;
        item = pickOne(pool) || pickOne(this.evolutionItems);
      }
      if (item) {
        result[i] = { slot: i, itemId: item.id, cost: item.cost, stock: 1, reserved: false };
      }
    }

    return result.filter(Boolean).map((entry, idx) => ({ ...entry, slot: idx }));
  }

  ensureDailyItemsShop(force = false) {
    const today = this.getTodayKey();
    const current = this.state.dailyItemsShop;
    const hasInvalid = current?.items?.some((it) => !this.itemMap.has(it.itemId));
    if (force || !current || current.date !== today || !Array.isArray(current.items) || current.items.length === 0 || hasInvalid) {
      this.state.dailyItemsShop = {
        date: today,
        items: this.generateDailyEvolutionItems(current?.items || [])
      };
      this.scheduleSave();
      return true;
    }
    // Sync updated costs on existing items without rotating
    for (const entry of current.items) {
      const it = this.itemMap.get(entry.itemId);
      if (it && entry.cost !== it.cost) entry.cost = it.cost;
    }
    return false;
  }

  buyDailyEvoItem(slotIndex) {
    this.ensureDailyItemsShop();
    const list = this.state.dailyItemsShop?.items || [];
    const entry = list[slotIndex];
    if (!entry) return { ok: false, error: 'Objet introuvable dans l’étal du jour.' };
    if (entry.stock <= 0) return { ok: false, error: 'Stock épuisé pour aujourd’hui.' };
    const item = this.itemMap.get(entry.itemId);
    if (!item) return { ok: false, error: 'Objet inconnu.' };
    if (this.state.coins < entry.cost) return { ok: false, error: `${entry.cost} ₽ requis.` };

    this.state.coins -= entry.cost;
    entry.stock -= 1;
    if (entry.stock <= 0) entry.reserved = false;
    this.state.itemInventory[item.id] = (this.state.itemInventory[item.id] || 0) + 1;
    this.scheduleSave();
    this.emitState();
    return { ok: true, item };
  }

  rerollDailyItemsShop() {
    this.ensureDailyItemsShop();
    const current = this.state.dailyItemsShop?.items || [];
    if (current.length > 0 && current.every((it) => it.reserved && it.stock > 0)) {
      return { ok: false, error: 'Tous les objets sont réservés ! Libère au moins un emplacement.' };
    }
    if (this.state.coins < DAILY_ITEMS_REROLL_COST) {
      return { ok: false, error: `${DAILY_ITEMS_REROLL_COST} ₽ requis pour renouveler l’étal.` };
    }
    this.state.coins -= DAILY_ITEMS_REROLL_COST;
    this.ensureDailyItemsShop(true);
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  // --- Universal Shop Reservation Lock (Protects an item from midnight rotation & rerolls!) ---
  toggleShopReserve(shopKind, slotIndex) {
    let list = null;
    let isAvailable = null;

    if (shopKind === 'dailyPokemon') {
      this.ensureDailyShop();
      list = this.state.dailyShop?.items || [];
      isAvailable = (e) => !e.purchased;
    } else if (shopKind === 'dailyItems') {
      this.ensureDailyItemsShop();
      list = this.state.dailyItemsShop?.items || [];
      isAvailable = (e) => e.stock > 0;
    } else if (shopKind === 'casinoPrizes') {
      this.ensureDailyCasinoPrizes();
      list = this.state.dailyCasinoPrizes?.items || [];
      isAvailable = (e) => e.stock > 0;
    } else {
      return { ok: false, error: 'Boutique inconnue.' };
    }

    const entry = list[slotIndex];
    if (!entry) return { ok: false, error: 'Emplacement introuvable.' };
    if (!isAvailable(entry)) return { ok: false, error: 'Impossible de réserver un article déjà acquis.' };

    if (entry.reserved) {
      entry.reserved = false;
    } else {
      const reservedCount = list.filter((e) => e.reserved && isAvailable(e)).length;
      if (reservedCount >= MAX_RESERVED_PER_SHOP) {
        return { ok: false, error: `Maximum ${MAX_RESERVED_PER_SHOP} articles réservés par boutique.` };
      }
      entry.reserved = true;
    }

    this.scheduleSave();
    this.emitState();
    return { ok: true, reserved: entry.reserved };
  }

  // --- Eggs & Equipment ---
  buyEgg(eggType) {
    const def = EGG_CATALOG[eggType];
    if (!def) return { ok: false, error: 'Œuf introuvable.' };
    if (this.state.coins < def.cost) return { ok: false, error: 'Pas assez de Pokédollars.' };

    this.state.coins -= def.cost;
    this.state.eggInventory[eggType] = (this.state.eggInventory[eggType] || 0) + 1;

    if (this.state.incubators.length < this.getMaxIncubatorSlots()) {
      this.startIncubating(eggType, true);
    }

    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  buyUpgrade(upgradeId) {
    const u = UPGRADE_CATALOG[upgradeId];
    if (!u) return { ok: false, error: 'Équipement inconnu.' };
    const lvl = this.state.upgrades[upgradeId] || 0;
    if (lvl >= u.maxLevel) return { ok: false, error: 'Niveau maximum déjà atteint.' };
    const cost = this.getUpgradeCost(upgradeId);
    if (this.state.coins < cost) return { ok: false, error: 'Pas assez de Pokédollars.' };

    this.state.coins -= cost;
    this.state.upgrades[upgradeId] = lvl + 1;
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  // --- Passive Clicker Automations: Auto-Spin Casino & Auto-Rest Rotation ---
  advanceAutoCasinoOnInput() {
    if (!this.state.settings?.autoCasinoEnabled) return { ok: false, skipped: true };
    const ac = this.autoCasinoState;
    ac.inputsSinceStep = (ac.inputsSinceStep || 0) + 1;
    const now = Date.now();
    // Smooth natural rhythm: at least 2 inputs AND 420ms between Space -> Y -> B -> A
    if (ac.inputsSinceStep < 2 || now - (ac.lastStepAt || 0) < 420) {
      return { ok: true, throttled: true };
    }
    ac.inputsSinceStep = 0;
    ac.lastStepAt = now;

    if (ac.phase === 0) {
      const spinRes = this.startSlotSpin();
      if (!spinRes.ok) {
        this.state.settings.autoCasinoEnabled = false;
        this.scheduleSave();
        this.emitState();
        this.onEvent('auto-notice', {
          kind: 'casino-empty',
          message: 'Auto-Spin Casino mis en pause : plus assez de Jetons !'
        });
        return { ok: false, paused: true, error: spinRes.error };
      }
      ac.spinData = spinRes;
      ac.resolved = null;
      ac.phase = 1;
      this.onEvent('casino-auto-step', { step: 'spin', spinData: spinRes });
      return { ok: true, step: 'spin' };
    }

    if (ac.phase === 1) {
      // Stop Reel 0 (Y) and resolve authoritative grid
      const res = this.resolveSlotSpin('L');
      if (!res.ok) {
        ac.phase = 0;
        return { ok: false };
      }
      ac.resolved = res;
      ac.phase = 2;
      this.onEvent('casino-auto-step', { step: 'stop', col: 0, grid: res.grid });
      return { ok: true, step: 'stop', col: 0 };
    }

    if (ac.phase === 2) {
      // Stop Reel 1 (B)
      ac.phase = 3;
      this.onEvent('casino-auto-step', { step: 'stop', col: 1, grid: ac.resolved?.grid });
      return { ok: true, step: 'stop', col: 1 };
    }

    // phase === 3: Stop Reel 2 (A) & show payout / celebration
    const finalRes = ac.resolved;
    ac.phase = 0;
    ac.spinData = null;
    ac.resolved = null;
    this.onEvent('casino-auto-step', { step: 'finish', col: 2, result: finalRes });
    return { ok: true, step: 'finish', col: 2, result: finalRes };
  }

  runAutoRestCycle(forceNotify = false) {
    if (!this.state.settings?.autoRestEnabled) return false;
    if (!Array.isArray(this.state.bedUids)) this.state.bedUids = [];
    const voySet = new Set((this.state.voyages || []).map((v) => v.petUid));
    const maxBeds = this.getMaxRestBeds();
    const maxDesk = this.getMaxDeskSlots();
    let changed = false;

    // 1. Auto-wake rested Pokémon (>= 98% energy) so beds free up automatically
    const remainingBeds = [];
    for (const uid of this.state.bedUids) {
      const p = this.state.pets.find((x) => x.uid === uid);
      if (!p) { changed = true; continue; }
      if ((p.energy ?? 100) >= 98) {
        changed = true;
      } else {
        remainingBeds.push(uid);
      }
    }
    this.state.bedUids = remainingBeds;
    const bedSet = new Set(this.state.bedUids);

    // 2. Auto-tuck tired active Pokémon (energy <= 15%, never touching locked/protected pets!) into free beds + rotate next team member onto desk
    const tiredActive = this.state.pets
      .filter((p) => (p.onDesk || p.inTeam) && !p.locked && !bedSet.has(p.uid) && !voySet.has(p.uid) && !this.isPetMegaActive(p) && (p.energy ?? 100) <= 15)
      .sort((a, b) => (a.energy ?? 100) - (b.energy ?? 100));

    for (const tired of tiredActive) {
      if (this.state.bedUids.length >= maxBeds) break;
      const wasOnDesk = Boolean(tired.onDesk);
      tired.onDesk = false;
      this.state.bedUids.push(tired.uid);
      bedSet.add(tired.uid);
      changed = true;

      if (wasOnDesk) {
        const deskCount = this.state.pets.filter((x) => x.onDesk).length;
        if (deskCount < maxDesk) {
          const nextTeamFresh = this.state.pets.find(
            (x) => x.inTeam && !x.onDesk && !bedSet.has(x.uid) && !voySet.has(x.uid) && (x.energy ?? 100) > 25
          );
          if (nextTeamFresh) {
            nextTeamFresh.onDesk = true;
          }
        }
      }
    }

    // 3. Check if the ENTIRE active team is tired or sleeping -> Notify + Optional Relay to 1st fresh PC Box Pokémon!
    const team = this.state.pets.filter((p) => p.inTeam);
    const allTeamTired = team.length > 0 && team.every((p) => bedSet.has(p.uid) || (p.energy ?? 100) <= 20);
    if (allTeamTired) {
      const now = Date.now();
      const allowSwap = this.state.settings.autoRestAllowTeamSwap !== false;
      const firstFreshPc = allowSwap
        ? this.state.pets.find((p) => !p.inTeam && !bedSet.has(p.uid) && !voySet.has(p.uid) && (p.energy ?? 100) > 25)
        : null;
      if (firstFreshPc) {
        // Swap out the most tired/sleeping team member so the fresh PC Pokémon takes the relay cleanly
        if (team.length >= 6) {
          const toBench = [...team].sort((a, b) => Number(bedSet.has(b.uid)) - Number(bedSet.has(a.uid)) || (a.energy ?? 100) - (b.energy ?? 100))[0];
          if (toBench) {
            toBench.inTeam = false;
            toBench.onDesk = false;
          }
        }
        firstFreshPc.inTeam = true;
        // Move relay Pokémon to front of team so it leads cleanly
        const idx = this.state.pets.findIndex((p) => p.uid === firstFreshPc.uid);
        if (idx > 0) {
          this.state.pets.splice(idx, 1);
          this.state.pets.unshift(firstFreshPc);
        }
        if (this.state.pets.filter((p) => p.onDesk).length < maxDesk) {
          firstFreshPc.onDesk = true;
        }
        changed = true;

        const sp = this.creatureMap.get(firstFreshPc.speciesId);
        const pcName = firstFreshPc.nickname || sp?.name || 'Pokémon';
        if (forceNotify || now - (this._lastAutoRestNoticeAt || 0) >= 60 * 1000) {
          this._lastAutoRestNoticeAt = now;
          this.onEvent('auto-notice', {
            kind: 'team-tired-relay',
            message: `Toute ton équipe est fatiguée ! ${pcName} (1er disponible du PC) prend le relais !`
          });
        }
      } else if (forceNotify || now - (this._lastAutoRestNoticeAt || 0) >= 180 * 1000) {
        this._lastAutoRestNoticeAt = now;
        this.onEvent('auto-notice', {
          kind: 'all-tired',
          message: allowSwap
            ? 'Toute ton équipe et ta Boîte PC sont fatiguées ! Donne des Baies ou laisse-les dormir au Dortoir.'
            : 'Toute ton équipe est fatiguée ! Ils se reposent doucement (Swap PC désactivé).'
        });
      }
    }

    if (changed) {
      this.syncTeamIntoBattle();
    }
    return changed;
  }

  updateSettings(partial) {
    this.state.settings = { ...this.state.settings, ...partial };
    if (partial.autoCasinoEnabled === false) {
      this.autoCasinoState.phase = 0;
      this.autoCasinoState.inputsSinceStep = 0;
    }
    if (partial.autoRestEnabled === true) {
      this.runAutoRestCycle(true);
    }
    if (this.state.settings.autoHatchEggs) {
      const readyUids = this.state.incubators
        .filter((e) => e.progress >= e.requiredSteps)
        .map((e) => e.uid);
      for (const uid of readyUids) {
        this.hatchEgg(uid, { auto: true });
      }
      this.ensureFreeEggAndIncubate();
    }
    this.scheduleSave();
    this.emitState();
    return { ok: true, settings: this.state.settings };
  }

  // --- XP & Leveling ---
  grantXp(pet, amount) {
    const fx = this.resolvePetTitle(pet)?.effects || {};
    const megaXpMult = this.getActiveMega() ? (1 + MEGA_XP_BONUS) : 1.0;
    const totalMult = (fx.xpMult || 1.0) * megaXpMult;
    let gain = amount;
    if (totalMult !== 1.0 && gain > 0) {
      const raw = gain * totalMult;
      gain = Math.floor(raw) + (Math.random() < (raw - Math.floor(raw)) ? 1 : 0);
    }
    pet.xp += gain;
    let leveledUp = false;
    while (pet.xp >= this.xpForNextLevel(pet.level)) {
      pet.xp -= this.xpForNextLevel(pet.level);
      pet.level += 1;
      this.addHappiness(pet, 4);
      leveledUp = true;
    }
    return leveledUp;
  }

  // --- Auto-Battle Engine ---
  setBattleStage(stage) {
    const clamped = Math.max(1, Math.min(this.state.maxStage, Math.floor(stage)));
    this.state.currentStage = clamped;
    this.initBattleWave();
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  toggleAutoBattle() {
    this.state.autoBattleEnabled = !this.state.autoBattleEnabled;
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  buildPlayerBattleUnits() {
    const team = this.state.pets.filter((p) => p.inTeam).slice(0, 6);
    if (team.length === 0 && this.state.pets.length > 0) {
      this.state.pets[0].inTeam = true;
      team.push(this.state.pets[0]);
    }
    return team.map((pet) => {
      const sp = this.resolvePetDisplaySpecies(pet) || this.creatures[0];
      const stats = this.computePetStats(pet);
      const title = this.resolvePetTitle(pet);
      const baseName = sp?.isMegaForm ? sp.name : (pet.nickname || sp?.name || 'Pokémon');
      return {
        uid: pet.uid,
        speciesId: pet.speciesId,
        spriteUrl: pet.shiny ? (sp?.shinySpriteUrl || sp?.spriteUrl) : sp?.spriteUrl,
        isMegaForm: Boolean(sp?.isMegaForm),
        name: title ? `${baseName} ${title.label}` : baseName,
        type: sp?.type || 'normal',
        types: sp?.types || ['normal'],
        rarity: sp?.rarity || 'common',
        shiny: pet.shiny,
        level: pet.level,
        maxHp: stats.hp,
        hp: stats.hp,
        atk: stats.atk,
        def: stats.def,
        spd: stats.spd,
        critBonus: title?.effects?.critBonus || 0,
        critResist: title?.effects?.critResist || 0
      };
    });
  }

  buildEnemyWave(stage) {
    const isBoss = stage % 5 === 0;
    const count = isBoss ? 1 : Math.min(4, 1 + Math.floor((stage - 1) / 3));
    const scale = 1 + (stage - 1) * 0.22;

    const enemies = [];
    for (let i = 0; i < count; i++) {
      let pool = this.creatures;
      if (isBoss) {
        const strong = this.creatures.filter((c) => ['epic', 'legendary', 'mythic'].includes(c.rarity));
        if (strong.length > 0) pool = strong;
      } else if (stage < 4) {
        const early = this.creatures.filter((c) => c.rarity === 'common');
        if (early.length > 0) pool = early;
      }
      const sp = pool[Math.floor(Math.random() * pool.length)] || this.creatures[0];
      const bossMult = isBoss ? 2.5 : 0.85;
      const maxHp = Math.round(sp.baseStats.hp * scale * bossMult);
      const atk = Math.round(sp.baseStats.atk * scale * (isBoss ? 1.35 : 0.72));
      const def = Math.round(sp.baseStats.def * scale * (isBoss ? 1.1 : 0.65));
      const spd = Math.round(sp.baseStats.spd * (1 + stage * 0.04));
      enemies.push({
        uid: randomId('enemy'),
        speciesId: sp.id,
        name: isBoss ? `BOSS ${sp.name}` : `${sp.name} sauvage`,
        type: sp.type,
        types: sp.types || [sp.type],
        rarity: sp.rarity,
        shiny: isBoss && Math.random() < 0.15,
        level: Math.max(1, Math.round(stage * 1.4)),
        isBoss,
        maxHp,
        hp: maxHp,
        atk,
        def,
        spd
      });
    }
    return { isBoss, enemies };
  }

  initBattleWave() {
    const stage = this.state.currentStage || 1;
    const { isBoss, enemies } = this.buildEnemyWave(stage);
    this.battle = {
      stage,
      isBoss,
      allies: this.buildPlayerBattleUnits(),
      enemies,
      turnCounter: 0,
      allyTurnIdx: 0,
      enemyTurnIdx: 0,
      status: 'fighting',
      cooldownTicks: 0,
      lastAction: null,
      log: []
    };
  }

  syncTeamIntoBattle() {
    if (!this.battle) {
      this.initBattleWave();
      return;
    }
    const oldHpByUid = new Map(this.battle.allies.map((a) => [a.uid, a.hp]));
    this.battle.allies = this.buildPlayerBattleUnits().map((u) => ({
      ...u,
      hp: Math.min(u.maxHp, oldHpByUid.has(u.uid) ? oldHpByUid.get(u.uid) : u.maxHp)
    }));
  }

  tickBattle() {
    this._daycareTick = (this._daycareTick || 0) + 1;
    if (this._daycareTick % 16 === 0 && Array.isArray(this.state.daycare) && this.state.daycare.length > 0) {
      for (const dp of this.state.daycare) {
        this.grantXp(dp, 2);
        this.addHappiness(dp, 2);
      }
    }

    // Passive Gym training XP (+3 XP every ~6.6s for each Pokémon in the Gym!)
    if (this._daycareTick % 6 === 0 && Array.isArray(this.state.gymUids) && this.state.gymUids.length > 0) {
      let gymLeveled = false;
      for (const uid of this.state.gymUids) {
        const gp = this.state.pets.find((p) => p.uid === uid);
        if (gp) {
          if (this.grantXp(gp, 3)) gymLeveled = true;
          if (this._daycareTick % 30 === 0) this.addHappiness(gp, 1);
        }
      }
      if (gymLeveled) this.syncTeamIntoBattle();
      this.scheduleSave();
      this.emitState();
    }

    if (this._daycareTick % 55 === 0) {
      const r1 = this.ensureDailyShop();
      const r2 = this.ensureDailyItemsShop();
      const r3 = this.ensureDailyCasinoPrizes();
      if (r1 || r2 || r3) this.emitState();
    }

    // Check Mega Evolution 1h timer expiration
    const hadActiveMega = Boolean(this.state.megaState?.activePetUid);
    const activeMegaNow = this.getActiveMega();
    if (hadActiveMega && !activeMegaNow) {
      this.syncTeamIntoBattle();
      this.scheduleSave();
      this.emitState();
    }

    // Periodic Energy Tick (every 30s): Rest Beds regenerate, active desk pets gently spend energy
    const nowTick = Date.now();
    if (!this._lastEnergyTickAt || nowTick - this._lastEnergyTickAt >= ENERGY_TICK_INTERVAL_MS) {
      this._lastEnergyTickAt = nowTick;
      const bedSet = new Set(this.state.bedUids || []);
      const activeDeskCount = Math.max(
        1,
        this.state.pets.filter((x) => x.onDesk && !bedSet.has(x.uid) && !this.isPetMegaActive(x)).length
      );
      // Scale per-pet desk energy drain inversely with desk headcount to match the shared global Pickup drop rate
      const multiDeskFactor = Math.max(0.20, 1 / activeDeskCount);
      let energyChanged = false;
      for (const p of this.state.pets) {
        if (typeof p.energy !== 'number') p.energy = 100;
        const fx = this.resolvePetTitle(p)?.effects || {};
        if (bedSet.has(p.uid)) {
          const regen = ENERGY_BED_REGEN_PER_TICK * (fx.bedRegenMult || 1.0);
          if (p.energy < 100) {
            p.energy = Math.min(100, Math.round((p.energy + regen) * 10) / 10);
            energyChanged = true;
          }
          if (Math.random() < 0.25) {
            this.addHappiness(p, 1 + (fx.bedHappyBonus || 0));
            energyChanged = true;
          }
        } else if (p.onDesk && !this.isPetMegaActive(p)) {
          // Gentle desktop nap recovery: if exhausted (<15%) and left sleeping on desk, naps back up to 45%!
          if (p.energy < 15) p.deskNapping = true;
          if (p.deskNapping) {
            p.energy = Math.min(45, Math.round((p.energy + ENERGY_DESK_NAP_REGEN_PER_TICK) * 10) / 10);
            if (p.energy >= 45) p.deskNapping = false;
            energyChanged = true;
          } else {
            const drain = ENERGY_DESK_DRAIN_PER_TICK * multiDeskFactor * (fx.energyDrainMult || 1.0);
            if (p.energy > 0) {
              p.energy = Math.max(0, Math.round((p.energy - drain) * 10) / 10);
              energyChanged = true;
            }
          }
        }
      }
      const autoRestChanged = this.runAutoRestCycle(false);
      const autoOrchardChanged = this.runAutoOrchardCycle();
      if (energyChanged || autoRestChanged || autoOrchardChanged) {
        this.scheduleSave();
        this.emitState();
      }
    }

    this.maybeTriggerDeskPickup();

    if (!this.state.autoBattleEnabled || !this.battle) return;

    if (this.battle.cooldownTicks > 0) {
      this.battle.cooldownTicks -= 1;
      if (this.battle.cooldownTicks === 0) {
        this.initBattleWave();
        this.emitState();
      }
      return;
    }

    const aliveAllies = this.battle.allies.filter((u) => u.hp > 0);
    const aliveEnemies = this.battle.enemies.filter((u) => u.hp > 0);

    if (aliveAllies.length === 0) {
      this.battle.status = 'defeat';
      this.battle.cooldownTicks = 2;
      this.battle.lastAction = { text: 'Équipe K.O. — soins au Centre Pokémon...', type: 'info' };
      this.emitState();
      return;
    }
    if (aliveEnemies.length === 0) {
      this.handleWaveVictory();
      return;
    }

    const isAllyTurn = this.battle.turnCounter % 2 === 0;
    this.battle.turnCounter += 1;

    const attackers = isAllyTurn ? aliveAllies : aliveEnemies;
    const defenders = isAllyTurn ? aliveEnemies : aliveAllies;
    const idxCursor = isAllyTurn ? (this.battle.allyTurnIdx || 0) : (this.battle.enemyTurnIdx || 0);
    const attacker = attackers[idxCursor % attackers.length];
    if (isAllyTurn) this.battle.allyTurnIdx = idxCursor + 1;
    else this.battle.enemyTurnIdx = idxCursor + 1;
    const target = defenders[0];

    const typeMult = getTypeMultiplier(attacker.types || [attacker.type], target.types || [target.type]);
    const critChance = 0.12 + (attacker.critBonus || 0);
    const crit = Math.random() < critChance;
    const critMult = crit ? Math.max(1.2, 1.55 - (target.critResist || 0) * 0.55) : 1.0;
    const rawDmg = Math.max(2, attacker.atk - target.def * 0.35);
    const dmg = Math.max(1, Math.round(rawDmg * typeMult * critMult * (0.9 + Math.random() * 0.2)));

    target.hp = Math.max(0, target.hp - dmg);
    const ko = target.hp === 0;

    const attackerIdx = (isAllyTurn ? this.battle.allies : this.battle.enemies).findIndex((u) => u.uid === attacker.uid);
    const targetIdx = (isAllyTurn ? this.battle.enemies : this.battle.allies).findIndex((u) => u.uid === target.uid);

    const effText = typeMult > 1.1 ? ' (Super efficace)' : typeMult < 0.85 ? ' (Peu efficace)' : '';
    const critText = crit ? ' Coup critique !' : '';
    const line = `${attacker.name} inflige ${dmg} PV à ${target.name}${critText}${effText}`;

    this.battle.lastAction = {
      id: Date.now(),
      attackerSide: isAllyTurn ? 'ally' : 'enemy',
      attackerIdx,
      targetSide: isAllyTurn ? 'enemy' : 'ally',
      targetIdx,
      dmg,
      crit,
      typeMult,
      ko,
      text: line
    };

    this.battle.log.unshift(line);
    if (this.battle.log.length > 8) this.battle.log.pop();

    if (this.battle.enemies.every((e) => e.hp <= 0)) {
      this.handleWaveVictory();
      return;
    }
    if (this.battle.allies.every((a) => a.hp <= 0)) {
      this.battle.status = 'defeat';
      this.battle.cooldownTicks = 2;
      this.battle.log.unshift('Équipe K.O. — retour au Centre Pokémon...');
    }

    this.emitState();
  }

  handleWaveVictory() {
    const stage = this.battle.stage;
    const isBoss = this.battle.isBoss;
    let titleCoinBonus = 0;
    for (const ally of this.battle.allies) {
      const pet = this.state.pets.find((p) => p.uid === ally.uid);
      const fx = this.resolvePetTitle(pet)?.effects;
      if (fx?.coinBonus) titleCoinBonus += fx.coinBonus;
    }
    titleCoinBonus = Math.min(0.30, titleCoinBonus);
    const megaCoinMult = this.getActiveMega() ? (1 + MEGA_COIN_BONUS) : 1.0;
    const coinMult = (1 + (this.state.upgrades.coinBoost || 0) * 0.12) * (1 + titleCoinBonus) * megaCoinMult;
    const baseWaveCoins = 8 + Math.pow(stage, 0.82) * 3.8;
    const coinsWon = Math.round(baseWaveCoins * (isBoss ? 4.0 : 1.0) * coinMult);
    const xpWon = Math.round((10 + stage * 4.5) * (isBoss ? 2.2 : 1.0));

    this.state.coins += coinsWon;
    this.state.totalBattlesWon += 1;

    const sharing = this.battle.allies.length > 1 && this.isExpShareActive();
    const leaderXp = sharing ? Math.max(1, Math.round(xpWon * 0.75)) : xpWon;
    const allyXp = sharing ? Math.max(1, Math.round(xpWon * 0.6)) : Math.max(1, Math.round(xpWon * 0.35));

    let bossHappyBonus = 0;
    if (isBoss) {
      for (const ally of this.battle.allies) {
        const p = this.state.pets.find((x) => x.uid === ally.uid);
        const fx = this.resolvePetTitle(p)?.effects;
        if (fx?.bossHappyAura) bossHappyBonus = Math.min(2, bossHappyBonus + fx.bossHappyAura);
      }
    }

    const bedSet = new Set(this.state.bedUids || []);
    this.battle.allies.forEach((ally, idx) => {
      const pet = this.state.pets.find((p) => p.uid === ally.uid);
      if (pet) {
        this.grantXp(pet, idx === 0 ? leaderXp : allyXp);
        this.addHappiness(pet, (isBoss ? 5 : 2) + bossHappyBonus);
        if (!this.isPetMegaActive(pet) && !bedSet.has(pet.uid)) {
          const fx = this.resolvePetTitle(pet)?.effects || {};
          const drain = ENERGY_BATTLE_DRAIN_PER_WAVE * (fx.energyDrainMult || 1.0);
          pet.energy = Math.max(0, Math.round(((pet.energy ?? 100) - drain) * 10) / 10);
        }
      }
    });

    let dropParts = [];
    // Berry loot drop in Route Battles (18% normal wave, 45% Boss)
    if (this.berries.length > 0 && Math.random() < (isBoss ? 0.45 : 0.18)) {
      const droppedBerry = this.pickRandomBerry(isBoss ? 0.35 : 0);
      if (droppedBerry) {
        this.state.itemInventory[droppedBerry.id] = (this.state.itemInventory[droppedBerry.id] || 0) + 1;
        dropParts.push(`+1 ${droppedBerry.name}`);
      }
    }
    if (isBoss || Math.random() < 0.2) {
      let droppedEgg = 'common';
      if (stage >= 20 && isBoss) droppedEgg = 'legendary';
      else if (stage >= 10 && isBoss) droppedEgg = 'epic';
      else if (isBoss || Math.random() < 0.35) droppedEgg = 'rare';
      this.state.eggInventory[droppedEgg] = (this.state.eggInventory[droppedEgg] || 0) + 1;
      dropParts.push(`+1 ${EGG_CATALOG[droppedEgg].name}`);
    }

    // Bosses also have a chance to drop a Mega Stone, Fossil, or Evolution Item!
    if (isBoss && stage >= 10 && this.megaStones.length > 0 && Math.random() < 0.08) {
      const ms = this.pickRandomPrizedMegaStone(true);
      if (ms) {
        this.state.itemInventory[ms.id] = (this.state.itemInventory[ms.id] || 0) + 1;
        dropParts.push(`+1 ${ms.name} (Méga-Gemme !)`);
      }
    } else if (isBoss && this.fossils.length > 0 && Math.random() < 0.18) {
      const f = this.pickRandomFossil();
      if (f) {
        this.state.itemInventory[f.id] = (this.state.itemInventory[f.id] || 0) + 1;
        dropParts.push(`+1 ${f.name} (Fossile !)`);
      }
    } else if (isBoss && Math.random() < 0.35 && this.evolutionItems.length > 0) {
      const it = this.evolutionItems[Math.floor(Math.random() * this.evolutionItems.length)];
      this.state.itemInventory[it.id] = (this.state.itemInventory[it.id] || 0) + 1;
      dropParts.push(`+1 ${it.name}`);
    }

    if (stage >= this.state.maxStage) {
      this.state.maxStage = stage + 1;
      this.state.currentStage = this.state.maxStage;
    }

    const dropMsg = dropParts.length > 0 ? ` (${dropParts.join(', ')})` : '';
    const xpLog = sharing
      ? `+${leaderXp} XP Leader / +${allyXp} XP Équipe`
      : (this.battle.allies.length > 1 ? `+${leaderXp} XP Leader / +${allyXp} XP Alliés` : `+${leaderXp} XP`);
    const winLine = `Victoire Route ${stage} : +${coinsWon} ₽, ${xpLog}${dropMsg}`;
    this.battle.status = 'victory';
    this.battle.cooldownTicks = 2;
    this.battle.log.unshift(winLine);
    if (this.battle.log.length > 8) this.battle.log.pop();

    this.runAutoRestCycle(false);
    this.scheduleSave();
    this.emitState();
  }

  rollDeskPickupItem(rareBonusOrPet = 0, finder = null) {
    let rareBonus = 0;
    let pet = finder;
    if (typeof rareBonusOrPet === 'object' && rareBonusOrPet !== null) {
      pet = rareBonusOrPet;
      rareBonus = this.resolvePetTitle(pet)?.effects?.rarePickupBonus || 0;
    } else {
      rareBonus = Number(rareBonusOrPet) || 0;
    }

    const pick = (id) => this.itemMap.get(id);
    const preferLoot = pet ? this.resolvePetTitle(pet)?.effects?.preferLoot : null;

    // Thematic foraging quirks!
    if (preferLoot === 'berry') {
      const br = Math.random();
      if (br < 0.65) return this.pickRandomBerry(0.35 + rareBonus) || pick('sitrus-berry') || this.trainingItems[0];
      if (br < 0.80) return pick('exp-candy-s') || this.trainingItems[0];
      if (br < 0.90) return pick('exp-candy-m') || this.trainingItems[0];
    } else if (preferLoot === 'shiny-trinket') {
      const sr = Math.random();
      if (sr < 0.24 && this.evolutionItems.length > 0) {
        return this.evolutionItems[Math.floor(Math.random() * this.evolutionItems.length)];
      }
      if (sr < 0.32) return pick('rare-candy') || this.trainingItems[0];
    }

    const r = Math.random();
    const megaStoneChance = Math.min(0.06, 0.022 + rareBonus * 0.04);
    if (this.megaStones.length > 0 && r < megaStoneChance) {
      const ms = this.pickRandomPrizedMegaStone(true);
      if (ms) return ms;
    }
    const fossilChance = megaStoneChance + Math.min(0.16, 0.11 + rareBonus * 0.08);
    if (this.fossils.length > 0 && r < fossilChance) {
      const f = this.pickRandomFossil();
      if (f) return f;
    }
    const shift = Math.min(0.12, rareBonus * 0.35);
    if (r < Math.max(0.22, 0.34 - shift)) return this.pickRandomBerry(rareBonus) || pick('sitrus-berry') || this.trainingItems[0];
    if (r < Math.max(0.42, 0.56 - shift)) return pick('exp-candy-s') || this.trainingItems[0];
    if (r < Math.max(0.64, 0.76 - shift * 0.8)) return pick('exp-candy-m') || this.trainingItems[0];
    if (r < 0.82 - shift * 0.4) return pick('exp-candy-l') || this.trainingItems[0];
    if (r < 0.87 - shift * 0.4) return pick('rare-candy') || this.trainingItems[0];
    if (this.evolutionItems.length > 0) {
      return this.evolutionItems[Math.floor(Math.random() * this.evolutionItems.length)];
    }
    return this.pickRandomBerry(rareBonus) || pick('exp-candy-s') || this.trainingItems[0] || null;
  }

  maybeTriggerDeskPickup() {
    if (this.state.settings?.overlayVisible === false) return;
    const deskPets = this.state.pets.filter((p) => p.onDesk && (p.energy ?? 100) > 0);
    if (deskPets.length === 0) return;

    const now = Date.now();
    if (this._lastPickupCheckAt && now - this._lastPickupCheckAt < PICKUP_CHECK_INTERVAL_MS) return;
    this._lastPickupCheckAt = now;

    const today = this.getTodayKey();
    if (!this.state.pickupTracker || this.state.pickupTracker.date !== today) {
      this.state.pickupTracker = {
        date: today,
        countToday: 0,
        lastFindAt: now - 12 * 60 * 1000,
        actionsSinceLast: 0
      };
    }

    const tracker = this.state.pickupTracker;
    if (tracker.countToday >= PICKUP_MAX_PER_DAY) return;
    if (tracker.lastFindAt && now - tracker.lastFindAt < PICKUP_COOLDOWN_MS) return;

    // Single global chance (NOT multiplied by number of desk pets!) -> ~4 to 6 finds/day
    const avgHappy = deskPets.reduce((acc, p) => acc + (typeof p.happiness === 'number' ? p.happiness : 70), 0) / deskPets.length;
    const avgLevel = deskPets.reduce((acc, p) => acc + (p.level || 1), 0) / deskPets.length;
    const activityRatio = Math.min(1, (tracker.actionsSinceLast || 0) / 1500);

    let titlePickupBonus = 0;
    let titleRareBonus = 0;
    for (const p of deskPets) {
      const fx = this.resolvePetTitle(p)?.effects;
      if (fx?.pickupBonus) titlePickupBonus = Math.max(titlePickupBonus, fx.pickupBonus);
      if (fx?.rarePickupBonus) titleRareBonus = Math.max(titleRareBonus, fx.rarePickupBonus);
    }
    if (this.getActiveMega()) {
      titlePickupBonus += MEGA_PICKUP_BONUS;
      titleRareBonus += MEGA_RARE_PICKUP_BONUS;
    }

    const baseChance = 0.009; // ~0.9%/min idle
    const activityBoost = activityRatio * 0.008; // up to +0.8%/min when actively clicking/typing
    const happyBoost = (avgHappy / 255) * 0.0035; // up to +0.35%/min
    const levelBoost = Math.min(1, avgLevel / 60) * 0.0025; // up to +0.25%/min
    const chance = Math.min(0.030, (baseChance + activityBoost + happyBoost + levelBoost) * (1 + titlePickupBonus));

    if (Math.random() >= chance) return;

    // Slight preference to credit a pickup-titled desk Pokémon if present (Chanceux, Affamé, Espiègle, Noctambule...)
    const luckyPets = deskPets.filter((p) => {
      const fx = this.resolvePetTitle(p)?.effects;
      return Boolean(fx?.pickupBonus || fx?.preferLoot);
    });
    const finder = (luckyPets.length > 0 && Math.random() < 0.60)
      ? luckyPets[Math.floor(Math.random() * luckyPets.length)]
      : deskPets[Math.floor(Math.random() * deskPets.length)];

    const item = this.rollDeskPickupItem(titleRareBonus, finder);
    if (!item) return;

    const species = this.creatureMap.get(finder.speciesId);
    const title = this.resolvePetTitle(finder);
    const baseName = finder.nickname || species?.name || 'Pokémon';

    this.state.itemInventory[item.id] = (this.state.itemInventory[item.id] || 0) + 1;
    this.addHappiness(finder, 3);
    tracker.countToday += 1;
    tracker.lastFindAt = now;
    tracker.actionsSinceLast = 0;

    this.scheduleSave();
    this.emitState();
    this.onEvent('pickup', {
      petUid: finder.uid,
      petName: title ? `${baseName} ${title.label}` : baseName,
      item
    });
  }

  // --- Casino de Voilaroc (4G Diamant / Perle / Platine Slot Machine & Comptoir des Lots) ---
  ensureCasinoState() {
    if (typeof this.state.casinoTokens !== 'number') this.state.casinoTokens = 30;
    if (!this.state.casinoStats) {
      this.state.casinoStats = {
        spins: 0,
        jackpots: 0,
        bonusRounds: 0,
        bonusStreak: 0,
        bestBonusStreak: 0,
        freeReplay: false,
        bonusSpinsLeft: 0,
        clefairyVariant: null,
        moonColor: 'gold'
      };
    }
    return this.state.casinoStats;
  }

  buyCasinoTokens(amount = 50) {
    this.ensureCasinoState();
    const qty = Math.max(10, Math.min(2000, Math.floor(Number(amount) || 50)));
    const cost = qty * CASINO_TOKEN_PRICE;
    if (this.state.coins < cost) {
      return { ok: false, error: `${cost.toLocaleString('fr-FR')} ₽ requis pour ${qty} Jetons.` };
    }
    this.state.coins -= cost;
    this.state.casinoTokens += qty;
    this.scheduleSave();
    this.emitState();
    return { ok: true, qty, cost, tokens: this.state.casinoTokens };
  }

  startSlotSpin() {
    const cs = this.ensureCasinoState();
    const isFree = Boolean(cs.freeReplay || cs.bonusSpinsLeft > 0);
    const bet = isFree ? 0 : CASINO_SPIN_COST;

    if (!isFree && this.state.casinoTokens < CASINO_SPIN_COST) {
      return { ok: false, error: `Il faut ${CASINO_SPIN_COST} Jetons pour lancer la machine.` };
    }

    if (bet > 0) this.state.casinoTokens -= bet;
    const wasReplay = Boolean(cs.freeReplay);
    cs.freeReplay = false;

    const inBonus = cs.bonusSpinsLeft > 0;
    let moonColor = 'gold';
    let hintReel = null;
    let pokeballRolled = false;

    if (inBonus) {
      // During Clefairy Bonus Round: moon shifts (gold = follow hint, white = extra luck, red = reverse/avoid hint!)
      const mr = Math.random();
      if (mr < 0.22) moonColor = 'red';
      else if (mr < 0.45) moonColor = 'white';
      else moonColor = 'gold';
      hintReel = ['L', 'M', 'R'][Math.floor(Math.random() * 3)];
    } else {
      const mr = Math.random();
      if (mr < 0.14) moonColor = 'white';
      else moonColor = 'gold';
      // Classic Voilaroc Poké Ball roll onto the moonlit bottom screen
      pokeballRolled = Math.random() < 0.34;
    }

    cs.moonColor = moonColor;
    const spinId = randomId('spin');
    this.activeSlotSpin = {
      spinId,
      bet,
      wasReplay,
      inBonus,
      moonColor,
      hintReel,
      pokeballRolled,
      clefairyVariant: cs.clefairyVariant
    };

    this.scheduleSave();
    this.emitState();

    return {
      ok: true,
      spinId,
      bet,
      wasReplay,
      inBonus,
      moonColor,
      hintReel,
      pokeballRolled,
      clefairyVariant: cs.clefairyVariant,
      bonusSpinsLeft: cs.bonusSpinsLeft
    };
  }

  resolveSlotSpin(firstStoppedReel = 'L') {
    const cs = this.ensureCasinoState();
    const pending = this.activeSlotSpin;
    if (!pending) {
      return { ok: false, error: 'Aucun tour en cours.' };
    }
    this.activeSlotSpin = null;
    cs.spins = (cs.spins || 0) + 1;

    const SYMBOLS = ['7', 'G', 'moon', 'pikachu', 'replay', 'berry'];
    const PAYOUTS = { '7': 100, G: 100, moon: 15, pikachu: 10, replay: 3, berry: 4 };
    const LINES = [
      { id: 'mid',   cells: [[1, 0], [1, 1], [1, 2]] },
      { id: 'top',   cells: [[0, 0], [0, 1], [0, 2]] },
      { id: 'bot',   cells: [[2, 0], [2, 1], [2, 2]] },
      { id: 'diag1', cells: [[0, 0], [1, 1], [2, 2]] },
      { id: 'diag2', cells: [[2, 0], [1, 1], [0, 2]] }
    ];

    // Check Clefairy Bonus Round guidance accuracy!
    let bonusObeyed = false;
    let bonusPenalty = false;
    if (pending.inBonus && pending.hintReel) {
      if (pending.moonColor === 'red') {
        // Classic DPPt Red Moon rule: DON'T stop Clefairy's hinted reel first!
        if (firstStoppedReel !== pending.hintReel) bonusObeyed = true;
        else bonusPenalty = true;
      } else {
        if (firstStoppedReel === pending.hintReel) bonusObeyed = true;
      }
    }

    // Decide outcome tier (calibrated for genuine excitement + sustainable Voilaroc RTP)
    let forcedSymbol = null;
    let forceTwoBerries = false;
    const r = Math.random();

    if (pending.inBonus) {
      const multBonus = pending.clefairyVariant === 'shiny' ? 1.3 : (pending.clefairyVariant === 'ditto' ? 0.65 : 1.0);
      if (bonusObeyed) {
        if (r < 0.005 * multBonus) forcedSymbol = '7';
        else if (r < 0.012 * multBonus) forcedSymbol = 'G';
        else if (r < 0.095) forcedSymbol = 'moon';
        else if (r < 0.25) forcedSymbol = 'pikachu';
        else if (r < 0.42) forcedSymbol = 'replay';
        else if (r < 0.68) forcedSymbol = 'berry';
      } else if (!bonusPenalty) {
        if (r < 0.002) forcedSymbol = 'G';
        else if (r < 0.04) forcedSymbol = 'moon';
        else if (r < 0.14) forcedSymbol = 'pikachu';
        else if (r < 0.30) forcedSymbol = 'berry';
      } else {
        // Red moon trap hit: low payout & Clefairy gets tired faster
        if (r < 0.12) forcedSymbol = 'berry';
      }
    } else {
      const luckyBoost = pending.pokeballRolled ? 1.2 : 1.0;
      if (r < 0.0014 * luckyBoost) forcedSymbol = '7';
      else if (r < 0.0034 * luckyBoost) forcedSymbol = 'G';
      else if (r < 0.020 * luckyBoost) forcedSymbol = 'moon';
      else if (r < 0.048 * luckyBoost) forcedSymbol = 'pikachu';
      else if (r < 0.095 * luckyBoost) forcedSymbol = 'replay';
      else if (r < 0.145 * luckyBoost) forcedSymbol = 'berry';
      else if (r < 0.22) forceTwoBerries = true;
    }

    // Build a 3x3 symbol grid (each column has 3 distinct symbols for realistic reels)
    const makeRandomCol = (avoid = []) => {
      const pool = SYMBOLS.filter((s) => !avoid.includes(s));
      const col = [];
      for (let row = 0; row < 3; row++) {
        const pickPool = pool.filter((s) => !col.includes(s));
        col.push(pickPool[Math.floor(Math.random() * pickPool.length)] || SYMBOLS[row]);
      }
      return col;
    };

    const grid = [[null, null, null], [null, null, null], [null, null, null]];
    if (forcedSymbol) {
      const chosenLine = LINES[Math.floor(Math.random() * LINES.length)];
      for (const [row, col] of chosenLine.cells) {
        grid[row][col] = forcedSymbol;
      }
      for (let c = 0; c < 3; c++) {
        const used = [grid[0][c], grid[1][c], grid[2][c]].filter(Boolean);
        const filler = makeRandomCol(used);
        let fi = 0;
        for (let row = 0; row < 3; row++) {
          if (!grid[row][c]) grid[row][c] = filler[fi++];
        }
      }
    } else if (forceTwoBerries) {
      grid[1][0] = 'berry';
      grid[1][1] = 'berry';
      const others = SYMBOLS.filter((s) => s !== 'berry');
      grid[1][2] = others[Math.floor(Math.random() * others.length)];
      for (let c = 0; c < 3; c++) {
        const filler = makeRandomCol([grid[1][c], '7', 'G']);
        grid[0][c] = filler[0];
        grid[2][c] = filler[1];
      }
    } else {
      // Deliberate near-miss / non-winning realistic reel grid
      for (let attempts = 0; attempts < 12; attempts++) {
        for (let c = 0; c < 3; c++) {
          const col = makeRandomCol();
          grid[0][c] = col[0];
          grid[1][c] = col[1];
          grid[2][c] = col[2];
        }
        const anyWin = LINES.some((ln) => {
          const s0 = grid[ln.cells[0][0]][ln.cells[0][1]];
          return ln.cells.every(([rr, cc]) => grid[rr][cc] === s0);
        });
        if (!anyWin && !(grid[1][0] === 'berry' && grid[1][1] === 'berry')) break;
      }
    }

    // Evaluate all 5 paylines
    const winningLines = [];
    let payout = 0;
    let triggeredReplay = false;
    let hit777 = false;
    let hitGGG = false;
    let hitMoon = false;

    for (const ln of LINES) {
      const [a, b, c] = ln.cells.map(([rr, cc]) => grid[rr][cc]);
      if (a === b && b === c) {
        let lineGain = PAYOUTS[a] || 4;
        if (pending.inBonus && bonusObeyed) {
          lineGain = Math.round(lineGain * (pending.moonColor === 'red' ? 1.8 : 1.35));
        }
        winningLines.push({ id: ln.id, symbol: a, cells: ln.cells, payout: lineGain });
        payout += lineGain;
        if (a === 'replay') triggeredReplay = true;
        if (a === '7') hit777 = true;
        if (a === 'G') hitGGG = true;
        if (a === 'moon') hitMoon = true;
      }
    }

    if (winningLines.length === 0 && grid[1][0] === 'berry' && grid[1][1] === 'berry') {
      payout = 2;
      winningLines.push({ id: 'mid', symbol: 'berry-2', cells: [[1, 0], [1, 1]], payout: 2 });
    }

    // Direct rare prize drops right from the Slot Machine!
    let directDrop = null;
    if (hit777) {
      cs.jackpots = (cs.jackpots || 0) + 1;
      const dropEgg = Math.random() < 0.38 ? 'legendary' : 'epic';
      this.state.eggInventory[dropEgg] = (this.state.eggInventory[dropEgg] || 0) + 1;
      directDrop = {
        kind: 'egg',
        id: dropEgg,
        name: EGG_CATALOG[dropEgg].name,
        spriteUrl: this.eggSprites[dropEgg] || ''
      };
    } else if (hitGGG) {
      cs.jackpots = (cs.jackpots || 0) + 1;
      if (this.megaStones.length > 0 && Math.random() < 0.28) {
        const ms = this.pickRandomPrizedMegaStone(true);
        if (ms) {
          this.state.itemInventory[ms.id] = (this.state.itemInventory[ms.id] || 0) + 1;
          directDrop = { kind: 'item', id: ms.id, name: ms.name, spriteUrl: ms.spriteUrl };
        }
      } else if (this.evolutionItems.length > 0) {
        const it = this.evolutionItems[Math.floor(Math.random() * this.evolutionItems.length)];
        this.state.itemInventory[it.id] = (this.state.itemInventory[it.id] || 0) + 1;
        directDrop = { kind: 'item', id: it.id, name: it.name, spriteUrl: it.spriteUrl };
      }
    } else if (hitMoon && Math.random() < 0.12) {
      const moonStone = this.itemMap.get('moon-stone');
      if (moonStone) {
        this.state.itemInventory['moon-stone'] = (this.state.itemInventory['moon-stone'] || 0) + 1;
        directDrop = { kind: 'item', id: moonStone.id, name: moonStone.name, spriteUrl: moonStone.spriteUrl };
      }
    } else if (pending.inBonus && bonusObeyed && Math.random() < 0.04) {
      const rc = this.itemMap.get('rare-candy');
      if (rc) {
        this.state.itemInventory['rare-candy'] = (this.state.itemInventory['rare-candy'] || 0) + 1;
        directDrop = { kind: 'item', id: rc.id, name: rc.name, spriteUrl: rc.spriteUrl };
      }
    }

    // Apply payout & Replay
    if (payout > 0) this.state.casinoTokens += payout;
    if (triggeredReplay && !pending.inBonus) {
      cs.freeReplay = true;
    }

    // Update Clefairy Bonus Round state (authentic DPPt Clefairy / Shiny Clefairy / Ditto-Clefairy!)
    let bonusStarted = false;
    let bonusEnded = false;
    if (pending.inBonus) {
      if (bonusPenalty) {
        cs.bonusSpinsLeft = Math.max(0, cs.bonusSpinsLeft - 2);
      } else {
        cs.bonusSpinsLeft = Math.max(0, cs.bonusSpinsLeft - 1);
      }
      if (cs.bonusSpinsLeft === 0) {
        // Chance to chain another 5-spin Clefairy Bonus Round!
        const chainChance = cs.clefairyVariant === 'shiny' ? 0.42 : (cs.clefairyVariant === 'ditto' ? 0.10 : 0.22);
        if (!bonusPenalty && Math.random() < chainChance) {
          cs.bonusSpinsLeft = 5;
          cs.bonusStreak = (cs.bonusStreak || 1) + 1;
          cs.bestBonusStreak = Math.max(cs.bestBonusStreak || 0, cs.bonusStreak);
          bonusStarted = true;
        } else {
          cs.clefairyVariant = null;
          cs.bonusStreak = 0;
          bonusEnded = true;
        }
      }
    } else {
      // Trigger new Clefairy Bonus Round on 777/GGG or lucky Poké Ball roll!
      const triggerBonus = hit777 || hitGGG || (pending.pokeballRolled && Math.random() < 0.032);
      if (triggerBonus) {
        const vr = Math.random();
        cs.clefairyVariant = vr < 0.14 ? 'shiny' : (vr < 0.34 ? 'ditto' : 'normal');
        cs.bonusSpinsLeft = 5;
        cs.bonusRounds = (cs.bonusRounds || 0) + 1;
        cs.bonusStreak = 1;
        cs.bestBonusStreak = Math.max(cs.bestBonusStreak || 0, 1);
        bonusStarted = true;
      }
    }

    this.scheduleSave();
    this.emitState();

    return {
      ok: true,
      grid,
      winningLines,
      payout,
      triggeredReplay,
      directDrop,
      bonusObeyed,
      bonusPenalty,
      bonusStarted,
      bonusEnded,
      clefairyVariant: cs.clefairyVariant,
      bonusSpinsLeft: cs.bonusSpinsLeft,
      bonusStreak: cs.bonusStreak,
      tokens: this.state.casinoTokens
    };
  }

  generateDailyCasinoPrizes(existingItems = []) {
    const result = new Array(CASINO_PRIZES_SIZE).fill(null);
    const usedKeys = new Set();

    for (let i = 0; i < CASINO_PRIZES_SIZE; i++) {
      const prev = existingItems[i];
      if (prev && prev.reserved && prev.stock > 0) {
        result[i] = { ...prev, slot: i, reserved: true };
        usedKeys.add(`${prev.kind}:${prev.targetId}`);
      }
    }

    const pickEgg = () => {
      const avail = CASINO_EGG_POOL.filter((e) => !usedKeys.has(`egg:${e.targetId}`));
      const pool = avail.length > 0 ? avail : CASINO_EGG_POOL;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      usedKeys.add(`egg:${chosen.targetId}`);
      return { kind: 'egg', targetId: chosen.targetId, name: chosen.name, cost: chosen.cost, description: chosen.desc, stock: 1, reserved: false };
    };

    const pickPokemon = () => {
      const valid = CASINO_POKEMON_POOL.filter((p) => this.creatureMap.has(p.id) && !usedKeys.has(`pokemon:${p.id}`));
      const pool = valid.length > 0 ? valid : CASINO_POKEMON_POOL.filter((p) => this.creatureMap.has(p.id));
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (!chosen) return pickEgg();
      usedKeys.add(`pokemon:${chosen.id}`);
      return { kind: 'pokemon', targetId: chosen.id, name: chosen.name, cost: chosen.cost, description: chosen.desc, stock: 1, reserved: false };
    };

    const pickItem = () => {
      const candidates = [
        { targetId: 'rare-candy', cost: 110, stock: 2 },
        { targetId: 'exp-candy-l', cost: 140, stock: 2 },
        { targetId: 'linking-cord', cost: 280, stock: 1 },
        ...this.evolutionItems.map((it) => ({
          targetId: it.id,
          cost: it.category === 'stone' ? 190 : 240,
          stock: 1
        }))
      ].filter((c) => this.itemMap.has(c.targetId) && !usedKeys.has(`item:${c.targetId}`));

      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (!chosen) return pickEgg();
      const it = this.itemMap.get(chosen.targetId);
      usedKeys.add(`item:${it.id}`);
      return { kind: 'item', targetId: it.id, name: it.name, cost: chosen.cost, description: it.description, stock: chosen.stock, reserved: false };
    };

    // Slot layout: 0-1 Eggs, 2-3 Evolution/Rare/Mega-Stone Items, 4-5 Rare Casino Pokémon
    for (let i = 0; i < CASINO_PRIZES_SIZE; i++) {
      if (result[i]) continue;
      if (i < 2) result[i] = pickEgg();
      else if (i === 2 && this.fossils.length > 0 && Math.random() < 0.42) {
        const f = this.pickRandomFossil();
        if (f && !usedKeys.has(`item:${f.id}`)) {
          usedKeys.add(`item:${f.id}`);
          result[i] = { kind: 'item', targetId: f.id, name: f.name, cost: f.galarPart ? 240 : 320, description: f.description, stock: 1, reserved: false };
        } else {
          result[i] = pickItem();
        }
      } else if (i === 3 && this.megaStones.length > 0 && Math.random() < 0.60) {
        const ms = this.pickRandomPrizedMegaStone(true);
        if (ms && !usedKeys.has(`item:${ms.id}`)) {
          usedKeys.add(`item:${ms.id}`);
          result[i] = { kind: 'item', targetId: ms.id, name: ms.name, cost: 950, description: ms.description, stock: 1, reserved: false };
        } else {
          result[i] = pickItem();
        }
      } else if (i < 4) result[i] = pickItem();
      else result[i] = pickPokemon();
    }

    return result.map((entry, idx) => ({ ...entry, slot: idx }));
  }

  ensureDailyCasinoPrizes(force = false) {
    const today = this.getTodayKey();
    const current = this.state.dailyCasinoPrizes;
    if (force || !current || current.date !== today || !Array.isArray(current.items) || current.items.length === 0) {
      this.state.dailyCasinoPrizes = {
        date: today,
        items: this.generateDailyCasinoPrizes(current?.items || [])
      };
      this.scheduleSave();
      return true;
    }
    // Sync clean official Pokémon names & updated descriptions onto existing daily Casino prizes
    const poolById = new Map(CASINO_POKEMON_POOL.map((p) => [p.id, p]));
    for (const entry of current.items) {
      if (entry.kind === 'pokemon' && poolById.has(entry.targetId)) {
        const def = poolById.get(entry.targetId);
        entry.name = def.name;
        entry.description = def.desc;
      }
    }
    return false;
  }

  rerollDailyCasinoPrizes() {
    this.ensureCasinoState();
    this.ensureDailyCasinoPrizes();
    const current = this.state.dailyCasinoPrizes?.items || [];
    if (current.length > 0 && current.every((e) => e.reserved && e.stock > 0)) {
      return { ok: false, error: 'Tous les lots sont réservés ! Libère au moins un emplacement.' };
    }
    if (this.state.coins < CASINO_PRIZES_REROLL_COST) {
      return { ok: false, error: `${CASINO_PRIZES_REROLL_COST} ₽ requis pour renouveler le comptoir.` };
    }
    this.state.coins -= CASINO_PRIZES_REROLL_COST;
    this.ensureDailyCasinoPrizes(true);
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  buyCasinoPrize(slotIndex) {
    this.ensureCasinoState();
    this.ensureDailyCasinoPrizes();
    const list = this.state.dailyCasinoPrizes?.items || [];
    const prize = list[Number(slotIndex)];
    if (!prize) return { ok: false, error: 'Lot introuvable au comptoir.' };
    if (prize.stock <= 0) return { ok: false, error: 'Stock épuisé pour aujourd’hui.' };
    if (this.state.casinoTokens < prize.cost) {
      return { ok: false, error: `${prize.cost.toLocaleString('fr-FR')} Jetons requis.` };
    }

    this.state.casinoTokens -= prize.cost;
    prize.stock -= 1;
    if (prize.stock <= 0) prize.reserved = false;

    if (prize.kind === 'egg') {
      this.state.eggInventory[prize.targetId] = (this.state.eggInventory[prize.targetId] || 0) + 1;
      if (this.state.incubators.length < this.getMaxIncubatorSlots()) {
        this.startIncubating(prize.targetId, true);
      }
      this.scheduleSave();
      this.emitState();
      return { ok: true, prize, label: `${prize.name} ajouté à ton Sac d’œufs !` };
    }

    if (prize.kind === 'item') {
      this.state.itemInventory[prize.targetId] = (this.state.itemInventory[prize.targetId] || 0) + 1;
      this.scheduleSave();
      this.emitState();
      return { ok: true, prize, label: `${prize.name} ajouté à ton Sac !` };
    }

    if (prize.kind === 'pokemon') {
      const species = this.creatureMap.get(prize.targetId);
      if (!species) {
        this.state.casinoTokens += prize.cost;
        prize.stock += 1;
        return { ok: false, error: 'Espèce introuvable.' };
      }
      const shiny = Math.random() < Math.min(0.6, this.getShinyChance() * 2);
      const isNewDex = !this.state.dex[species.id]?.discovered;
      const currentTeamCount = this.state.pets.filter((p) => p.inTeam).length;
      const currentDeskCount = this.state.pets.filter((p) => p.onDesk).length;
      const pet = this.createPetInstance(
        species.id,
        shiny,
        currentDeskCount === 0,
        currentTeamCount < 6,
        undefined,
        this.rollTitle('casino')
      );
      const title = this.resolvePetTitle(pet);
      this.state.pets.push(pet);
      this.recordDex(species.id, shiny);
      this.syncTeamIntoBattle();
      this.scheduleSave();
      this.emitState();
      this.onEvent('hatched', { pet, species, title, isNewDex, fromShop: true, fromCasino: true });
      return { ok: true, prize, pet, species, title, label: `${species.name}${title ? ` ${title.label}` : ''} rejoint ta Boîte PC !` };
    }

    return { ok: false, error: 'Type de lot inconnu.' };
  }

  // --- Snapshot for UI ---
  getSnapshot() {
    const timeInfo = this.getTimeInfo();

    const gymSet = new Set(this.state.gymUids || []);
    const bedSet = new Set(this.state.bedUids || []);
    const voyageByUid = new Map((this.state.voyages || []).map((v) => [v.petUid, v]));
    const activeMega = this.getActiveMega();
    const canMegaToday = this.canUseMegaToday();

    const petsWithMeta = this.state.pets.map((p) => {
      const baseSpecies = this.creatureMap.get(p.speciesId) || this.creatures[0];
      const species = this.resolvePetDisplaySpecies(p) || baseSpecies;
      const stats = this.computePetStats(p);
      const evolutionsChecked = (baseSpecies?.evolutions || []).map((ev) => ({
        ...ev,
        ...this.checkEvolutionRequirements(p, ev)
      }));
      const megaDefs = this.megasByBase.get(p.speciesId) || [];
      const megaOptions = megaDefs.map((m) => ({
        megaId: m.id,
        name: m.name,
        stoneId: m.stoneId,
        stoneName: m.stoneName,
        stoneSpriteUrl: this.itemMap.get(m.stoneId)?.spriteUrl || null,
        owned: (this.state.itemInventory?.[m.stoneId] || 0) >= 1,
        animated: m.animated,
        isPrimal: m.isPrimal,
        spriteUrl: p.shiny ? (m.shinySpriteUrl || m.spriteUrl) : m.spriteUrl,
        types: m.types,
        isActive: Boolean(activeMega && activeMega.pet.uid === p.uid && activeMega.mega.id === m.id)
      }));
      const rawVoyage = voyageByUid.get(p.uid);
      const voyage = rawVoyage ? {
        ...rawVoyage,
        regionMeta: REGION_VOYAGE_META[rawVoyage.region] || { id: rawVoyage.region, name: rawVoyage.region, color: '#0284c7' },
        targetSpecies: this.creatureMap.get(rawVoyage.targetSpeciesId) || null,
        remainingMs: Math.max(0, rawVoyage.arrivesAt - Date.now()),
        ready: Date.now() >= rawVoyage.arrivesAt
      } : null;

      // Reversible Legendary Fusion options & Special Form Change options
      const fusionOptions = [];
      if (!p.fusedPartner) {
        for (const fdef of LEGENDARY_FUSION_DEFS) {
          if (fdef.hostId !== p.speciesId) continue;
          const partners = this.state.pets.filter((x) => x.uid !== p.uid && x.speciesId === fdef.partnerId && !x.fusedPartner);
          const itemObj = this.itemMap.get(fdef.itemId);
          fusionOptions.push({
            ...fdef,
            itemName: itemObj?.name || fdef.itemId,
            itemSpriteUrl: itemObj?.spriteUrl || null,
            hasItem: (this.state.itemInventory?.[fdef.itemId] || 0) >= 1,
            partners: partners.map((x) => ({ uid: x.uid, name: x.nickname || this.creatureMap.get(x.speciesId)?.name || x.speciesId, level: x.level, shiny: x.shiny })),
            resultSpecies: this.creatureMap.get(fdef.resultId) || null
          });
        }
      }
      const formGroup = SPECIAL_FORM_GROUPS.find((g) => g.forms.includes(p.speciesId));
      const formOptions = formGroup
        ? formGroup.forms.filter((fid) => fid !== p.speciesId).map((fid) => {
            const fSp = this.creatureMap.get(fid);
            const itemObj = formGroup.itemId ? this.itemMap.get(formGroup.itemId) : null;
            const needsItem = Boolean(formGroup.itemId && fid !== formGroup.forms[0]);
            return {
              targetSpeciesId: fid,
              name: fSp?.name || fid,
              spriteUrl: p.shiny ? (fSp?.shinySpriteUrl || fSp?.spriteUrl) : fSp?.spriteUrl,
              itemId: needsItem ? formGroup.itemId : null,
              itemName: itemObj?.name || null,
              hasItem: !needsItem || (this.state.itemInventory?.[formGroup.itemId] || 0) >= 1,
              kitchenEasterEgg: Boolean(formGroup.kitchenEasterEgg)
            };
          })
        : [];
      return {
        ...p,
        happiness: typeof p.happiness === 'number' ? p.happiness : 70,
        energy: typeof p.energy === 'number' ? Math.round(p.energy) : 100,
        energyStatus: this.getEnergyStatus(p),
        natureInfo: this.resolvePetNature(p),
        inGym: gymSet.has(p.uid),
        inBed: bedSet.has(p.uid),
        voyage,
        isFused: Boolean(p.fusedPartner),
        fusedPartnerName: p.fusedPartner ? (p.fusedPartner.nickname || this.creatureMap.get(p.fusedPartner.speciesId)?.name || p.fusedPartner.speciesId) : null,
        fusionOptions,
        formOptions,
        title: this.resolvePetTitle(p),
        stats,
        xpNext: this.xpForNextLevel(p.level),
        sellValue: this.getSellValue(p),
        evolutionsChecked,
        canAnyEvolve: evolutionsChecked.some((e) => e.canEvolve),
        isMegaActive: Boolean(activeMega && activeMega.pet.uid === p.uid),
        activeMegaId: (activeMega && activeMega.pet.uid === p.uid) ? activeMega.mega.id : null,
        megaOptions,
        species
      };
    });

    const daycareWithMeta = (this.state.daycare || []).map((p) => {
      const species = this.resolvePetDisplaySpecies(p) || this.creatureMap.get(p.speciesId) || this.creatures[0];
      const stats = this.computePetStats(p);
      return {
        ...p,
        happiness: typeof p.happiness === 'number' ? p.happiness : 70,
        title: this.resolvePetTitle(p),
        stats,
        xpNext: this.xpForNextLevel(p.level),
        sellValue: this.getSellValue(p),
        species
      };
    });

    const upgradesWithMeta = Object.values(UPGRADE_CATALOG).map((u) => ({
      ...u,
      icon: this.resolveSpriteFile('items', u.id, u.iconFile) || null,
      level: this.state.upgrades[u.id] || 0,
      cost: this.getUpgradeCost(u.id)
    }));

    const dailyShopItems = (this.state.dailyShop?.items || []).map((it) => {
      const base = this.creatureMap.get(it.speciesId) || this.creatures[0];
      const species = (it.gender === 'F' && base?.hasFemaleForm && base.femaleSpriteUrl)
        ? { ...base, spriteUrl: base.femaleSpriteUrl, shinySpriteUrl: base.femaleShinySpriteUrl || base.femaleSpriteUrl, spriteStyle: base.femaleSpriteStyle || base.spriteStyle }
        : base;
      return {
        ...it,
        species,
        isNewDex: !this.state.dex[it.speciesId]?.discovered
      };
    });

    const dailyEvoItems = (this.state.dailyItemsShop?.items || []).map((entry) => {
      const item = this.itemMap.get(entry.itemId);
      return {
        ...entry,
        item,
        owned: this.state.itemInventory?.[entry.itemId] || 0
      };
    }).filter((x) => x.item);

    this.ensureDailyCasinoPrizes();
    const casinoPrizesWithMeta = (this.state.dailyCasinoPrizes?.items || []).map((p) => {
      let spriteUrl = '';
      if (p.kind === 'egg') spriteUrl = this.eggSprites[p.targetId] || '';
      else if (p.kind === 'item') spriteUrl = this.itemMap.get(p.targetId)?.spriteUrl || '';
      else if (p.kind === 'pokemon') spriteUrl = this.creatureMap.get(p.targetId)?.spriteUrl || '';
      return {
        ...p,
        spriteUrl,
        isNewDex: p.kind === 'pokemon' ? !this.state.dex[p.targetId]?.discovered : false
      };
    });

    return {
      state: this.state,
      timeInfo,
      pets: petsWithMeta,
      daycare: daycareWithMeta,
      dailyShop: {
        date: this.state.dailyShop?.date || this.getTodayKey(),
        msUntilReset: this.getMsUntilMidnight(),
        rerollCost: DAILY_SHOP_REROLL_COST,
        maxReserved: MAX_RESERVED_PER_SHOP,
        items: dailyShopItems
      },
      dailyItemsShop: {
        date: this.state.dailyItemsShop?.date || this.getTodayKey(),
        msUntilReset: this.getMsUntilMidnight(),
        rerollCost: DAILY_ITEMS_REROLL_COST,
        maxReserved: MAX_RESERVED_PER_SHOP,
        items: dailyEvoItems
      },
      creatures: this.creatures,
      trainingItems: this.trainingItems,
      evolutionItems: this.evolutionItems,
      berries: this.berries,
      poffins: this.poffins,
      formItems: this.formItems,
      fossils: this.fossils,
      fossilReviver: (() => {
        const fr = this.ensureFossilReviver();
        const f1 = fr.fossil1Id ? this.itemMap.get(fr.fossil1Id) : null;
        const f2 = fr.fossil2Id ? this.itemMap.get(fr.fossil2Id) : null;
        const target = fr.targetSpeciesId ? this.creatureMap.get(fr.targetSpeciesId) : null;
        const pct = fr.status === 'reviving' && fr.requiredSteps > 0
          ? Math.min(100, Math.floor((fr.progress / fr.requiredSteps) * 100))
          : 0;
        return {
          ...fr,
          fossil1: f1,
          fossil2: f2,
          targetSpecies: target,
          needsPart: fr.status === 'awaiting_pair' && f1?.galarPart ? (f1.galarPart === 'top' ? 'bottom' : 'top') : null,
          pct,
          ready: fr.status === 'reviving' && fr.requiredSteps > 0 && fr.progress >= fr.requiredSteps
        };
      })(),
      orchard: this.ensureOrchard().map((pl) => {
        const b = pl.berryId ? this.itemMap.get(pl.berryId) : null;
        const now = Date.now();
        const totalMs = pl.berryId ? Math.max(1000, pl.growsAt - pl.plantedAt) : 1;
        const elapsed = pl.berryId ? Math.max(0, now - pl.plantedAt) : 0;
        const pct = pl.berryId ? Math.min(100, Math.round((elapsed / totalMs) * 100)) : 0;
        return {
          ...pl,
          berry: b,
          pct,
          remainingMs: pl.berryId ? Math.max(0, pl.growsAt - now) : 0,
          ready: Boolean(pl.berryId && now >= pl.growsAt)
        };
      }),
      poffinStats: this.state.poffinStats || { cooked: 0, autoProgress: 0 },
      autoPoffinTarget: AUTO_POFFIN_INPUTS_PER_BATCH,
      flavorMeta: FLAVOR_META,
      regionVoyageMeta: REGION_VOYAGE_META,
      voyageCost: VOYAGE_COST,
      voyageDurationMin: Math.round(VOYAGE_DURATION_MS / 60000),
      voyageTermsByRegion: {
        alola: this.getRegionalVoyageTerms('alola'),
        galar: this.getRegionalVoyageTerms('galar'),
        hisui: this.getRegionalVoyageTerms('hisui')
      },
      worldMap: {
        currentRegionId: this.getCurrentRegion().id,
        currentRegion: this.getCurrentRegion(),
        spawnBiasPct: Math.round(REGION_SPAWN_BIAS * 100),
        regions: WORLD_REGIONS.map((r) => {
          const travelCost = this.getPlayerTravelCost(r.id);
          const nativeCount = this.creatures.filter((c) => !c.excludeFromEggPool && this.isCreatureNativeToRegion(c, r.id)).length;
          const regionalFormsCount = r.regionalForm
            ? this.creatures.filter((c) => c.regionalForm === r.regionalForm).length
            : 0;
          const showcaseSprites = (r.showcase || [])
            .map((id) => this.creatureMap.get(id))
            .filter(Boolean)
            .map((c) => ({ id: c.id, name: c.name, spriteUrl: c.spriteUrl }));
          const evoRegionKey = r.evoRegionId || r.id;
          const evoTerms = REGION_VOYAGE_META[evoRegionKey] ? this.getRegionalVoyageTerms(evoRegionKey) : null;
          return {
            ...r,
            isCurrent: r.id === this.getCurrentRegion().id,
            travelCost,
            nativeCount,
            regionalFormsCount,
            showcaseSprites,
            evoTerms
          };
        })
      },
      megaStones: this.megaStones,
      megaStatus: {
        active: activeMega ? {
          petUid: activeMega.pet.uid,
          megaId: activeMega.mega.id,
          megaName: activeMega.mega.name,
          stoneName: activeMega.mega.stoneName,
          spriteUrl: activeMega.pet.shiny ? (activeMega.mega.shinySpriteUrl || activeMega.mega.spriteUrl) : activeMega.mega.spriteUrl,
          remainingMs: activeMega.remainingMs,
          expiresAt: activeMega.expiresAt,
          animated: activeMega.mega.animated
        } : null,
        canUseToday: canMegaToday,
        msUntilReset: this.getMsUntilMidnight(),
        durationMin: Math.round(MEGA_DURATION_MS / 60000),
        bonuses: {
          statsPct: Math.round((MEGA_STAT_MULT - 1) * 100),
          coinsPct: Math.round(MEGA_COIN_BONUS * 100),
          xpPct: Math.round(MEGA_XP_BONUS * 100),
          pickupPct: Math.round(MEGA_PICKUP_BONUS * 100),
          hatchSteps: MEGA_HATCH_STEP_BONUS
        }
      },
      eggCatalog: EGG_CATALOG,
      eggSprites: this.eggSprites,
      rarityMeta: RARITY_META,
      rarityOrder: RARITY_ORDER,
      typeMeta: TYPE_META,
      upgrades: upgradesWithMeta,
      casino: {
        tokens: typeof this.state.casinoTokens === 'number' ? this.state.casinoTokens : 30,
        tokenPrice: CASINO_TOKEN_PRICE,
        spinCost: CASINO_SPIN_COST,
        prizesRerollCost: CASINO_PRIZES_REROLL_COST,
        msUntilReset: this.getMsUntilMidnight(),
        maxReserved: MAX_RESERVED_PER_SHOP,
        stats: this.ensureCasinoState(),
        prizes: casinoPrizesWithMeta
      },
      limits: {
        maxIncubatorSlots: this.getMaxIncubatorSlots(),
        maxDeskSlots: this.getMaxDeskSlots(),
        maxRestBeds: this.getMaxRestBeds(),
        hatchPower: this.getHatchPower(),
        shinyChance: this.getShinyChance(),
        hasExpShare: this.hasExpShare(),
        expShareActive: this.isExpShareActive()
      },
      battle: this.battle
    };
  }

  emitState() {
    this.onStateChange(this.getSnapshot());
  }
}

module.exports = { GameEngine, RARITY_META, TYPE_META, EGG_CATALOG };
