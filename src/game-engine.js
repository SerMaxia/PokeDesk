const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic'];

const RARITY_META = {
  common:    { label: 'Commun',     color: '#64748b', mult: 1.0,  sellValue: 25 },
  rare:      { label: 'Rare',       color: '#2563eb', mult: 1.22, sellValue: 75 },
  epic:      { label: 'Épique',     color: '#7c3aed', mult: 1.5,  sellValue: 200 },
  legendary: { label: 'Légendaire', color: '#d97706', mult: 1.85, sellValue: 600 },
  mythic:    { label: 'Fabuleux',   color: '#db2777', mult: 2.35, sellValue: 1600 }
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
  common: 120,
  rare: 320,
  epic: 850,
  legendary: 2400,
  mythic: 5500
};

const DAILY_SHOP_REROLL_COST = 150;
const DAILY_SHOP_SIZE = 6;
const DAILY_ITEMS_SIZE = 6;
const DAILY_ITEMS_REROLL_COST = 200;

const EGG_CATALOG = {
  common: {
    id: 'common',
    name: 'Œuf Standard',
    rarity: 'common',
    requiredSteps: 1000,
    cost: 60,
    weights: { common: 66, rare: 25, epic: 7, legendary: 1.8, mythic: 0.2 },
    description: '1 000 pas (clics ou touches) pour éclore.'
  },
  rare: {
    id: 'rare',
    name: 'Œuf Azur',
    rarity: 'rare',
    requiredSteps: 1800,
    cost: 240,
    weights: { common: 18, rare: 52, epic: 22, legendary: 7, mythic: 1 },
    description: 'Forte probabilité de Pokémon Rares ou Épiques.'
  },
  epic: {
    id: 'epic',
    name: 'Œuf Astral',
    rarity: 'epic',
    requiredSteps: 3000,
    cost: 700,
    weights: { common: 0, rare: 42, epic: 40, legendary: 15, mythic: 3 },
    description: 'Garantit au minimum un Pokémon Rare.'
  },
  legendary: {
    id: 'legendary',
    name: 'Œuf Doré',
    rarity: 'legendary',
    requiredSteps: 5000,
    cost: 1900,
    weights: { common: 0, rare: 0, epic: 35, legendary: 52, mythic: 13 },
    description: 'Renferme des Pokémon d’élite très puissants.'
  },
  mythic: {
    id: 'mythic',
    name: 'Œuf Prismatique',
    rarity: 'mythic',
    requiredSteps: 8000,
    cost: 4800,
    weights: { common: 0, rare: 0, epic: 0, legendary: 55, mythic: 45 },
    description: 'Exclusivement Légendaires et Fabuleux.'
  }
};

const UPGRADE_CATALOG = {
  expShare: {
    id: 'expShare',
    name: 'Multi Exp',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/exp-share.png',
    description: 'Partage l’XP des clics/touches et combats à toute ton équipe (Leader : 75 %, Équipe : 50–60 %)',
    maxLevel: 1,
    baseCost: 800,
    costMult: 1.0
  },
  hatchPower: {
    id: 'hatchPower',
    name: 'Charme Ovale',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/oval-charm.png',
    description: '+1 pas d’œuf par clic ou touche clavier',
    maxLevel: 6,
    baseCost: 260,
    costMult: 2.0
  },
  shinyCharm: {
    id: 'shinyCharm',
    name: 'Charme Chroma',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/shiny-charm.png',
    description: '+2 % de chance de Shiny (base 5 %)',
    maxLevel: 10,
    baseCost: 250,
    costMult: 1.8
  },
  incubatorSlots: {
    id: 'incubatorSlots',
    name: 'Couveuse Supplémentaire',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/lucky-egg.png',
    description: '+1 œuf en incubation simultanée',
    maxLevel: 2,
    baseCost: 500,
    costMult: 3.0
  },
  deskSlots: {
    id: 'deskSlots',
    name: 'Laisse de Promenade +1',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/luxury-ball.png',
    description: '+1 Pokémon au-delà des 6 de base sur le bureau (jusqu’à 10)',
    maxLevel: 4,
    baseCost: 200,
    costMult: 2.2
  },
  coinBoost: {
    id: 'coinBoost',
    name: 'Pièce Rune',
    icon: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/amulet-coin.png',
    description: '+20 % de Pokédollars gagnés en combat',
    maxLevel: 10,
    baseCost: 180,
    costMult: 1.7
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
    this.onStateChange = onStateChange || (() => {});
    this.onEvent = onEvent || (() => {});

    this.spriteVersion = Date.now();
    this.creatures = [];
    this.creatureMap = new Map();
    this.trainingItems = [];
    this.evolutionItems = [];
    this.itemMap = new Map();
    this.eggSprites = {};

    this.reloadCatalog();
    this.state = this.loadState();
    this.battle = null;
    this.lastPetClick = new Map();
    this.saveTimer = null;

    this.migrateLegacySave();
    this.ensureStarterState();
    this.ensureDailyShop();
    this.ensureDailyItemsShop();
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
      this.trainingItems = itemsRaw.trainingItems || [];
      this.evolutionItems = itemsRaw.evolutionItems || [];
      this.itemMap = new Map([...this.trainingItems, ...this.evolutionItems].map((it) => [it.id, it]));
    } catch (err) {
      console.error('Failed to read items.json:', err);
      this.trainingItems = [];
      this.evolutionItems = [];
      this.itemMap = new Map();
    }

    this.creatures = (raw.creatures || []).map((c, idx) => {
      const localNormal = this.resolveSpriteFile('pets', c.id, c.sprite);
      const localShiny = this.resolveSpriteFile('pets', `${c.id}_shiny`, c.shinySprite);

      const spriteUrl = localNormal || c.remoteSprite || null;
      const shinySpriteUrl = localShiny || c.remoteShinySprite || spriteUrl;
      const hasDedicatedShiny = Boolean(localShiny || (c.remoteShinySprite && c.remoteShinySprite !== c.remoteSprite));

      const rawTypes = Array.isArray(c.types) && c.types.length > 0 ? c.types : [c.type || 'normal'];
      const types = rawTypes.map((t) => (TYPE_META[t] ? t : 'normal'));

      const evolutions = Array.isArray(c.evolutions) ? c.evolutions : [];

      return {
        ...c,
        dexNumber: c.dexNumber || idx + 1,
        generation: c.generation || 1,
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
      coins: 150,
      totalClicks: 0,
      totalKeys: 0,
      totalHatched: 0,
      totalBattlesWon: 0,
      currentStage: 1,
      maxStage: 1,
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
        expShareEnabled: true
      },
      upgrades: {
        expShare: 0,
        hatchPower: 0,
        shinyCharm: 0,
        incubatorSlots: 0,
        deskSlots: 0,
        coinBoost: 0
      },
      incubators: [],
      daycare: [],
      gymUids: [],
      recentHatches: [],
      dailyShop: null,
      dailyItemsShop: null,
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
          incubators: Array.isArray(parsed.incubators) ? parsed.incubators : [],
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

  computePetStats(pet) {
    const species = this.creatureMap.get(pet.speciesId) || this.creatures[0];
    if (!species) return { hp: 50, atk: 15, def: 10, spd: 12, power: 100 };

    const rarityMult = (RARITY_META[species.rarity] || RARITY_META.common).mult;
    const shinyMult = pet.shiny ? 1.12 : 1.0;
    const happyMult = 1 + Math.min(255, pet.happiness ?? 70) / 2550; // up to +10% at max happiness
    const lvlMult = 1 + (pet.level - 1) * 0.14;
    const totalMult = rarityMult * shinyMult * happyMult * lvlMult;

    const hp = Math.round(species.baseStats.hp * totalMult);
    const atk = Math.round(species.baseStats.atk * totalMult);
    const def = Math.round(species.baseStats.def * totalMult);
    const spd = Math.round(species.baseStats.spd * totalMult);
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

  createPetInstance(speciesId, shiny = false, onDesk = false, inTeam = false, gender = undefined) {
    return {
      uid: randomId('pet'),
      speciesId,
      nickname: null,
      gender: gender !== undefined ? gender : this.rollGender(speciesId),
      shiny,
      level: 1,
      xp: 0,
      happiness: 70,
      locked: false,
      onDesk,
      inTeam,
      hatchedAt: Date.now()
    };
  }

  addHappiness(pet, delta) {
    const current = typeof pet.happiness === 'number' ? pet.happiness : 70;
    pet.happiness = Math.max(0, Math.min(255, current + delta));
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

    const power = this.getHatchPower();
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

    if (this.state.settings.autoHatchEggs && readyUids.length > 0) {
      for (const uid of readyUids) {
        this.hatchEgg(uid, { auto: true });
      }
      return;
    }

    // Throttle UI broadcast slightly during rapid typing/clicking (every 4 actions or when egg hits ready)
    if (changed && (totalActions % 4 === 0 || readyUids.length > 0)) {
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

    let pool = [];
    if (rolledRarity === 'common' || rolledRarity === 'rare') {
      pool = this.creatures.filter((c) => c.rarity === rolledRarity && (c.stage === 1 || !c.stage));
    }
    if (pool.length === 0) {
      pool = this.creatures.filter((c) => c.rarity === rolledRarity);
    }
    if (pool.length === 0) {
      pool = this.creatures;
    }
    return pool[Math.floor(Math.random() * pool.length)];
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

    const payload = { pet, species, isNewDex, auto: isAuto, inDaycare: sendToDaycare };
    this.onEvent('hatched', payload);
    return { ok: true, ...payload };
  }

  // --- Daycare (Pension) ---
  getSellValue(pet) {
    const species = this.creatureMap.get(pet.speciesId);
    const baseSell = (RARITY_META[species?.rarity] || RARITY_META.common).sellValue;
    return Math.round(baseSell * (pet.shiny ? 2 : 1));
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
      const isValuable = pet.shiny || pet.isNewDex || ['legendary', 'mythic'].includes(sp?.rarity);
      if (!isValuable && ownedSpecies.has(pet.speciesId)) {
        totalCoins += this.getSellValue(pet);
        released += 1;
      } else {
        kept.push(pet);
        ownedSpecies.add(pet.speciesId);
      }
    }

    if (released === 0) {
      return { ok: false, error: 'Aucun doublon commun/rare à relâcher (Shiny, Nouveaux et Légendaires sont protégés).' };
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

    this.state.coins += 2;
    this.grantXp(pet, 3);
    this.addHappiness(pet, 6);
    this.scheduleSave();
    this.emitState();
    return { ok: true, coinsGained: 2, xpGained: 3, happinessGained: 6 };
  }

  toggleDesk(petUid) {
    const pet = this.state.pets.find((p) => p.uid === petUid);
    if (!pet) return { ok: false, error: 'Pokémon introuvable.' };

    if (pet.onDesk) {
      pet.onDesk = false;
    } else {
      const activeCount = this.state.pets.filter((p) => p.onDesk).length;
      if (activeCount >= this.getMaxDeskSlots()) {
        return { ok: false, error: `Maximum ${this.getMaxDeskSlots()} Pokémon sur le bureau.` };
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
      const before = pet.level;
      this.grantXp(pet, item.xpGain);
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

    return { canEvolve: reasons.length === 0, reasons };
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

  generateDailyShopItems() {
    const items = [];
    const usedIds = new Set();
    for (let i = 0; i < DAILY_SHOP_SIZE; i++) {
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
      const basePrice = DAILY_SHOP_PRICES[species.rarity] || 150;
      const price = shiny ? basePrice * 2 : basePrice;

      items.push({
        slot: i,
        speciesId: species.id,
        gender: this.rollGender(species.id),
        shiny,
        price,
        purchased: false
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
        items: this.generateDailyShopItems()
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

    const payload = { pet, species, isNewDex, fromShop: true };
    this.onEvent('hatched', payload);
    return { ok: true, pet, species };
  }

  rerollDailyShop() {
    if (this.state.coins < DAILY_SHOP_REROLL_COST) {
      return { ok: false, error: `${DAILY_SHOP_REROLL_COST} ₽ requis pour voir de nouveaux compagnons.` };
    }
    this.state.coins -= DAILY_SHOP_REROLL_COST;
    this.ensureDailyShop(true);
    this.scheduleSave();
    this.emitState();
    return { ok: true };
  }

  // --- Daily Rotating Evolution Stones & Items Shop (Grindy!) ---
  generateDailyEvolutionItems() {
    if (this.evolutionItems.length === 0) return [];
    const stones = this.evolutionItems.filter((it) => it.category === 'stone');
    const others = this.evolutionItems.filter((it) => it.category !== 'stone');
    const picked = [];
    const used = new Set();

    const pickOne = (pool) => {
      const avail = pool.filter((x) => !used.has(x.id));
      if (avail.length === 0) return null;
      const chosen = avail[Math.floor(Math.random() * avail.length)];
      used.add(chosen.id);
      return chosen;
    };

    // Guarantee 2 evolution stones + 1 trade/special item + 3 random evolution items
    for (let i = 0; i < 2; i++) {
      const s = pickOne(stones);
      if (s) picked.push(s);
    }
    if (Math.random() < 0.45) {
      const cord = this.itemMap.get('linking-cord');
      if (cord && !used.has(cord.id)) {
        used.add(cord.id);
        picked.push(cord);
      }
    }
    while (picked.length < DAILY_ITEMS_SIZE) {
      const pool = picked.length % 2 === 0 ? others : this.evolutionItems;
      const item = pickOne(pool) || pickOne(this.evolutionItems);
      if (!item) break;
      picked.push(item);
    }

    return picked.map((it, slot) => ({
      slot,
      itemId: it.id,
      cost: it.cost,
      stock: 1
    }));
  }

  ensureDailyItemsShop(force = false) {
    const today = this.getTodayKey();
    const current = this.state.dailyItemsShop;
    const hasInvalid = current?.items?.some((it) => !this.itemMap.has(it.itemId));
    if (force || !current || current.date !== today || !Array.isArray(current.items) || current.items.length === 0 || hasInvalid) {
      this.state.dailyItemsShop = {
        date: today,
        items: this.generateDailyEvolutionItems()
      };
      this.scheduleSave();
      return true;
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
    this.state.itemInventory[item.id] = (this.state.itemInventory[item.id] || 0) + 1;
    this.scheduleSave();
    this.emitState();
    return { ok: true, item };
  }

  rerollDailyItemsShop() {
    if (this.state.coins < DAILY_ITEMS_REROLL_COST) {
      return { ok: false, error: `${DAILY_ITEMS_REROLL_COST} ₽ requis pour renouveler l’étal.` };
    }
    this.state.coins -= DAILY_ITEMS_REROLL_COST;
    this.ensureDailyItemsShop(true);
    this.scheduleSave();
    this.emitState();
    return { ok: true };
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

  updateSettings(partial) {
    this.state.settings = { ...this.state.settings, ...partial };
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
    pet.xp += amount;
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
      const sp = this.creatureMap.get(pet.speciesId) || this.creatures[0];
      const stats = this.computePetStats(pet);
      return {
        uid: pet.uid,
        speciesId: pet.speciesId,
        name: pet.nickname || sp?.name || 'Pokémon',
        type: sp?.type || 'normal',
        types: sp?.types || ['normal'],
        rarity: sp?.rarity || 'common',
        shiny: pet.shiny,
        level: pet.level,
        maxHp: stats.hp,
        hp: stats.hp,
        atk: stats.atk,
        def: stats.def,
        spd: stats.spd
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
      if (r1 || r2) this.emitState();
    }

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
    const crit = Math.random() < 0.12;
    const critMult = crit ? 1.55 : 1.0;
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
    const coinMult = 1 + (this.state.upgrades.coinBoost || 0) * 0.2;
    const coinsWon = Math.round((14 + stage * 8) * (isBoss ? 3.0 : 1.0) * coinMult);
    const xpWon = Math.round((10 + stage * 4.5) * (isBoss ? 2.2 : 1.0));

    this.state.coins += coinsWon;
    this.state.totalBattlesWon += 1;

    const sharing = this.battle.allies.length > 1 && this.isExpShareActive();
    const leaderXp = sharing ? Math.max(1, Math.round(xpWon * 0.75)) : xpWon;
    const allyXp = sharing ? Math.max(1, Math.round(xpWon * 0.6)) : Math.max(1, Math.round(xpWon * 0.35));

    this.battle.allies.forEach((ally, idx) => {
      const pet = this.state.pets.find((p) => p.uid === ally.uid);
      if (pet) {
        this.grantXp(pet, idx === 0 ? leaderXp : allyXp);
        this.addHappiness(pet, isBoss ? 5 : 2);
      }
    });

    let dropParts = [];
    if (isBoss || Math.random() < 0.2) {
      let droppedEgg = 'common';
      if (stage >= 20 && isBoss) droppedEgg = 'legendary';
      else if (stage >= 10 && isBoss) droppedEgg = 'epic';
      else if (isBoss || Math.random() < 0.35) droppedEgg = 'rare';
      this.state.eggInventory[droppedEgg] = (this.state.eggInventory[droppedEgg] || 0) + 1;
      dropParts.push(`+1 ${EGG_CATALOG[droppedEgg].name}`);
    }

    // Bosses also have a 35% chance to drop a random Evolution Item or Exp Candy!
    if (isBoss && Math.random() < 0.35 && this.evolutionItems.length > 0) {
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

    this.scheduleSave();
    this.emitState();
  }

  // --- Snapshot for UI ---
  getSnapshot() {
    const timeInfo = this.getTimeInfo();

    const gymSet = new Set(this.state.gymUids || []);

    const petsWithMeta = this.state.pets.map((p) => {
      const species = this.creatureMap.get(p.speciesId) || this.creatures[0];
      const stats = this.computePetStats(p);
      const evolutionsChecked = (species?.evolutions || []).map((ev) => ({
        ...ev,
        ...this.checkEvolutionRequirements(p, ev)
      }));
      return {
        ...p,
        happiness: typeof p.happiness === 'number' ? p.happiness : 70,
        inGym: gymSet.has(p.uid),
        stats,
        xpNext: this.xpForNextLevel(p.level),
        sellValue: this.getSellValue(p),
        evolutionsChecked,
        canAnyEvolve: evolutionsChecked.some((e) => e.canEvolve),
        species
      };
    });

    const daycareWithMeta = (this.state.daycare || []).map((p) => {
      const species = this.creatureMap.get(p.speciesId) || this.creatures[0];
      const stats = this.computePetStats(p);
      return {
        ...p,
        happiness: typeof p.happiness === 'number' ? p.happiness : 70,
        stats,
        xpNext: this.xpForNextLevel(p.level),
        sellValue: this.getSellValue(p),
        species
      };
    });

    const upgradesWithMeta = Object.values(UPGRADE_CATALOG).map((u) => ({
      ...u,
      level: this.state.upgrades[u.id] || 0,
      cost: this.getUpgradeCost(u.id)
    }));

    const dailyShopItems = (this.state.dailyShop?.items || []).map((it) => {
      const species = this.creatureMap.get(it.speciesId) || this.creatures[0];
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

    return {
      state: this.state,
      timeInfo,
      pets: petsWithMeta,
      daycare: daycareWithMeta,
      dailyShop: {
        date: this.state.dailyShop?.date || this.getTodayKey(),
        msUntilReset: this.getMsUntilMidnight(),
        rerollCost: DAILY_SHOP_REROLL_COST,
        items: dailyShopItems
      },
      dailyItemsShop: {
        date: this.state.dailyItemsShop?.date || this.getTodayKey(),
        msUntilReset: this.getMsUntilMidnight(),
        rerollCost: DAILY_ITEMS_REROLL_COST,
        items: dailyEvoItems
      },
      creatures: this.creatures,
      trainingItems: this.trainingItems,
      evolutionItems: this.evolutionItems,
      eggCatalog: EGG_CATALOG,
      eggSprites: this.eggSprites,
      rarityMeta: RARITY_META,
      rarityOrder: RARITY_ORDER,
      typeMeta: TYPE_META,
      upgrades: upgradesWithMeta,
      limits: {
        maxIncubatorSlots: this.getMaxIncubatorSlots(),
        maxDeskSlots: this.getMaxDeskSlots(),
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
