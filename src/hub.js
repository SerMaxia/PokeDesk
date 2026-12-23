let snap = null;
let activeTab = 'incubator';
let activeBreederSubtab = 'daily';
let selectedPetUid = null;
let renamingPetUid = null;
let draggingPetUid = null;
let draggingFromTeam = false;
let selectedTrainingUid = null;
let selectedDexId = null;
let dexShowShiny = false;
let selectedEvoChoice = new Map();
let toastTimer = null;
let typeSelectsPopulated = false;

let lastDexKey = '';
let lastCollectionKey = '';
let lastDaycareKey = '';
let lastGymKey = '';
let lastEvoKey = '';
let lastShopKey = '';
let lastSettingsKey = '';

const pastureActors = new Map();
const gymActors = new Map();
let pastureLoopStarted = false;

const POKEBALL_ICON = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png';

// --- Helpers ---
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function computeEnclosureHeightPx(species, basePerMeter = 54) {
  const heightM = Math.max(0.1, (species?.heightDm || 10) / 10);
  let h;
  if (heightM <= 2.0) {
    h = Math.max(20, heightM * basePerMeter);
  } else {
    h = 2.0 * basePerMeter + Math.sqrt(heightM - 2.0) * 16;
  }
  if (species?.spriteStyle === 'gen5') h *= 1.3;
  return Math.min(126, Math.round(h));
}

function getSpriteTag(species, shiny, extraClass = '', lazy = false) {
  if (!species) return '';
  const url = shiny ? (species.shinySpriteUrl || species.spriteUrl) : species.spriteUrl;
  const shinyClass = shiny ? (species.hasDedicatedShiny ? 'shiny-img' : 'shiny-fallback-img') : '';
  const lazyAttr = lazy ? 'loading="lazy"' : '';
  return `<img src="${url || ''}" ${lazyAttr} class="pixel ${shinyClass} ${extraClass}" alt="${species.name}" />`;
}

function shinyBadge(isShiny) {
  return isShiny ? '<span class="shiny-star" title="Chromatique (Shiny)">&#10022;</span> ' : '';
}

function genderBadge(gender) {
  if (gender === 'M') return '<span class="gender-m" title="Mâle">&#9794;</span>';
  if (gender === 'F') return '<span class="gender-f" title="Femelle">&#9792;</span>';
  return '';
}

function formatGenderRate(rate) {
  if (typeof rate !== 'number' || rate < 0) return 'Asexué';
  if (rate === 0) return '100% ♂';
  if (rate >= 8) return '100% ♀';
  const fPct = Math.round((rate / 8) * 1000) / 10;
  const mPct = Math.round((100 - fPct) * 10) / 10;
  return `${mPct}% ♂ / ${fPct}% ♀`;
}

function rarityStyle(rarity) {
  const meta = snap?.rarityMeta?.[rarity] || { label: rarity, color: '#64748b' };
  return `background: ${meta.color}1a; color: ${meta.color}; border: 1px solid ${meta.color}66;`;
}

function renderTypeBadges(species) {
  const types = (species?.types && species.types.length > 0) ? species.types : [species?.type || 'normal'];
  return `<span class="type-badges">${types.map((t) => {
    const info = snap?.typeMeta?.[t] || { label: t, color: '#9fa19f' };
    return `<span class="type-pill" style="background:${info.color};">${info.label}</span>`;
  }).join('')}</span>`;
}

function renderStatBars(stats, maxRef = 220) {
  const rows = [
    { label: 'PV', val: stats.hp, color: '#38b85b' },
    { label: 'ATQ', val: stats.atk, color: '#e65a3c' },
    { label: 'DEF', val: stats.def, color: '#eab308' },
    { label: 'VIT', val: stats.spd, color: '#38bdf8' }
  ];
  return `<div class="stat-bars">${rows.map((r) => {
    const pct = Math.min(100, Math.round((r.val / maxRef) * 100));
    return `
      <div class="stat-bar-row">
        <span>${r.label}</span>
        <span>${r.val}</span>
        <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${pct}%; background:${r.color};"></div></div>
      </div>
    `;
  }).join('')}</div>`;
}

function populateTypeDropdowns() {
  if (typeSelectsPopulated || !snap?.typeMeta) return;
  typeSelectsPopulated = true;
  const optionsHtml = Object.entries(snap.typeMeta)
    .map(([key, meta]) => `<option value="${key}">${meta.label}</option>`)
    .join('');
  document.getElementById('filter-type-pets').insertAdjacentHTML('beforeend', optionsHtml);
  document.getElementById('filter-dex-type').insertAdjacentHTML('beforeend', optionsHtml);
}

function switchTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  lastDexKey = '';
  lastCollectionKey = '';
  lastDaycareKey = '';
  lastGymKey = '';
  lastEvoKey = '';
  lastShopKey = '';
  lastSettingsKey = '';
  if (snap) renderActiveTab();
}

function switchBreederSubtab(name) {
  activeBreederSubtab = name;
  document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.breeder === name));
  document.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `breeder-${name}`));
  lastShopKey = '';
  if (snap) renderShop(true);
}

// --- Modal ---
function showRevealModal({ title, badge, species, shiny, desc, metaTags }) {
  document.getElementById('modal-badge').textContent = badge;
  document.getElementById('modal-title').innerHTML = `${shinyBadge(shiny)}${title}`;
  document.getElementById('modal-desc').textContent = desc || '';
  const img = document.getElementById('modal-sprite');
  img.src = shiny ? (species.shinySpriteUrl || species.spriteUrl) : species.spriteUrl;
  img.className = `pixel ${shiny ? (species.hasDedicatedShiny ? 'shiny-img' : 'shiny-fallback-img') : ''}`;
  document.getElementById('modal-meta').innerHTML =
    (metaTags || []).map((t) => `<span class="rarity-tag" style="background:#e2e8f0;color:#1e293b;">${t}</span>`).join('') +
    renderTypeBadges(species);
  document.getElementById('modal-overlay').classList.remove('hidden');
}

document.getElementById('btn-close-modal').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.add('hidden');
});

// --- Sidebar ---
function renderSidebar() {
  const s = snap.state;
  document.getElementById('stat-coins').textContent = `${s.coins.toLocaleString('fr-FR')} ₽`;
  document.getElementById('stat-inputs').textContent = (s.totalClicks + s.totalKeys).toLocaleString('fr-FR');
  document.getElementById('stat-hatched').textContent = s.totalHatched;
  document.getElementById('stat-stage').textContent = s.maxStage;

  if (snap.timeInfo) {
    document.getElementById('time-pill').textContent = `${snap.timeInfo.label} (${String(snap.timeInfo.hour).padStart(2, '0')}h)`;
  }

  const dcCount = (snap.daycare || []).length;
  const badge = document.getElementById('nav-daycare-badge');
  badge.textContent = dcCount;
  badge.classList.toggle('hidden', dcCount === 0);

  const gymCount = snap.pets.filter((p) => p.inGym).length;
  const gymBadge = document.getElementById('nav-gym-badge');
  if (gymBadge) {
    gymBadge.textContent = `${gymCount}/4`;
    gymBadge.classList.toggle('hidden', gymCount === 0);
  }

  const readyEvos = snap.pets.filter((p) => p.canAnyEvolve).length;
  const evoBadge = document.getElementById('nav-evo-badge');
  evoBadge.textContent = readyEvos;
  evoBadge.classList.toggle('hidden', readyEvos === 0);
}

// --- Tab 1: Incubator ---
function renderIncubator() {
  const { state, eggCatalog, eggSprites, limits } = snap;
  document.getElementById('badge-hatch-power').textContent = `Pas : +${limits.hatchPower} / action`;
  document.getElementById('badge-shiny-rate').textContent = `Shiny : ${Math.round(limits.shinyChance * 100)}%`;

  document.getElementById('opt-auto-hatch').checked = state.settings?.autoHatchEggs !== false;
  document.getElementById('opt-auto-hatch-order').value = state.settings?.autoHatchOrder || 'rarest';

  const slotsEl = document.getElementById('incubator-slots');
  let html = '';

  for (let i = 0; i < limits.maxIncubatorSlots; i++) {
    const egg = state.incubators[i];
    if (egg) {
      const def = eggCatalog[egg.eggType];
      const pct = Math.min(100, Math.floor((egg.progress / egg.requiredSteps) * 100));
      const ready = egg.progress >= egg.requiredSteps;
      html += `
        <div class="incubator-card ${ready ? 'ready' : ''}">
          <span class="rarity-tag" style="${rarityStyle(def.rarity)}">${snap.rarityMeta[def.rarity].label}</span>
          <img src="${eggSprites[egg.eggType] || ''}" class="egg-sprite pixel" />
          <strong>${def.name}</strong>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="muted small">${egg.progress} / ${egg.requiredSteps} pas (${pct}%)</div>
          ${ready
            ? `<button class="btn-primary" data-hatch="${egg.uid}">Faire éclore</button>`
            : `<span class="muted small">En incubation...</span>`
          }
        </div>
      `;
    } else {
      html += `
        <div class="incubator-card empty">
          <strong>Couveuse #${i + 1} libre</strong>
          <div class="small">Choisis un œuf dans le sac ci-dessous.</div>
        </div>
      `;
    }
  }
  slotsEl.innerHTML = html;

  slotsEl.querySelectorAll('[data-hatch]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.hatchEgg(btn.dataset.hatch);
      if (!res.ok) showToast(res.error);
    });
  });

  const invEl = document.getElementById('egg-inventory');
  invEl.innerHTML = Object.values(eggCatalog).map((def) => {
    const qty = state.eggInventory[def.id] || 0;
    const canIncubate = qty > 0 && state.incubators.length < limits.maxIncubatorSlots;
    return `
      <div class="egg-inv-card">
        <img src="${eggSprites[def.id] || ''}" class="pixel" />
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:13px;">${def.name}</div>
          <div class="muted small">Stock : <strong>${qty}</strong></div>
        </div>
        <button class="btn-mini" data-incubate="${def.id}" ${canIncubate ? '' : 'disabled'}>Incuber</button>
      </div>
    `;
  }).join('');

  invEl.querySelectorAll('[data-incubate]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.startIncubating(btn.dataset.incubate);
      if (!res.ok) showToast(res.error);
    });
  });

  const recentEl = document.getElementById('recent-hatches');
  const recent = state.recentHatches || [];
  if (recent.length === 0) {
    recentEl.innerHTML = '<div class="muted small">Aucune éclosion récente.</div>';
  } else {
    const byId = new Map(snap.creatures.map((c) => [c.id, c]));
    recentEl.innerHTML = recent.map((h) => {
      const sp = byId.get(h.speciesId);
      const rColor = snap.rarityMeta?.[h.rarity]?.color || '#64748b';
      return `
        <div class="recent-hatch-chip">
          ${sp ? getSpriteTag(sp, h.shiny, '', true) : ''}
          <div style="min-width:0;">
            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${shinyBadge(h.shiny)}${h.name}
            </div>
            <div style="font-size:10.5px; color:${rColor}; font-weight:700;">
              ${snap.rarityMeta?.[h.rarity]?.label || h.rarity}${h.isNewDex ? ' • NOUVEAU' : ''}${h.auto ? ' • Pension' : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// --- Tab 2: Daycare (Pension) ---
function ensurePastureLoop() {
  if (pastureLoopStarted) return;
  pastureLoopStarted = true;
  let lastT = performance.now();

  function tick(now) {
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;

    if (activeTab === 'daycare' && pastureActors.size > 0) {
      const grass = document.getElementById('daycare-stage');
      const w = Math.max(240, grass.clientWidth || 720);
      const h = Math.max(115, grass.clientHeight || 145);

      for (const a of pastureActors.values()) {
        a.timer -= dt;
        if (a.state === 'walking') {
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          if (a.x < 38) { a.x = 38; a.vx = Math.abs(a.vx); }
          if (a.x > w - 38) { a.x = w - 38; a.vx = -Math.abs(a.vx); }
          if (a.y < 54) { a.y = 54; a.vy = Math.abs(a.vy); }
          if (a.y > h - 8) { a.y = h - 8; a.vy = -Math.abs(a.vy); }
          a.facingRight = a.vx > 0;
          a.el.style.left = `${Math.round(a.x)}px`;
          a.el.style.top = `${Math.round(a.y)}px`;
          a.el.style.zIndex = String(Math.round(a.y));
          a.el.classList.toggle('facing-right', a.facingRight);
        }

        if (a.timer <= 0) {
          if (Math.random() < 0.55) {
            a.state = 'walking';
            const angle = Math.random() * Math.PI * 2;
            const spd = 22 + Math.random() * 24;
            a.vx = Math.cos(angle) * spd;
            a.vy = Math.sin(angle) * (spd * 0.45);
            a.facingRight = a.vx > 0;
            a.timer = 1.6 + Math.random() * 2.8;
          } else {
            a.state = 'idle';
            a.vx = 0;
            a.vy = 0;
            a.timer = 1.8 + Math.random() * 2.6;
          }
          a.el.classList.toggle('walking', a.state === 'walking');
          a.el.classList.toggle('facing-right', a.facingRight);
        }
      }
    }

    if (activeTab === 'gym' && gymActors.size > 0) {
      const floor = document.getElementById('gym-stage');
      const w = Math.max(260, floor.clientWidth || 720);
      const h = Math.max(120, floor.clientHeight || 155);

      for (const a of gymActors.values()) {
        a.timer -= dt;
        if (a.state === 'walking') {
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          if (a.x < 52) { a.x = 52; a.vx = Math.abs(a.vx); }
          if (a.x > w - 52) { a.x = w - 52; a.vx = -Math.abs(a.vx); }
          if (a.y < 60) { a.y = 60; a.vy = Math.abs(a.vy); }
          if (a.y > h - 10) { a.y = h - 10; a.vy = -Math.abs(a.vy); }
          a.facingRight = a.vx > 0;
          a.el.style.left = `${Math.round(a.x)}px`;
          a.el.style.top = `${Math.round(a.y)}px`;
          a.el.style.zIndex = String(Math.round(a.y));
          a.el.classList.toggle('facing-right', a.facingRight);
        }

        if (a.timer <= 0) {
          const r = Math.random();
          if (r < 0.45) {
            // Cardio sprint drill!
            a.state = 'walking';
            const dir = Math.random() < 0.5 ? -1 : 1;
            a.vx = dir * (44 + Math.random() * 34);
            a.vy = (Math.random() - 0.5) * 18;
            a.facingRight = a.vx > 0;
            a.timer = 1.4 + Math.random() * 2.0;
          } else if (r < 0.85) {
            // Jumping / sparring drill!
            a.state = 'training';
            a.vx = 0;
            a.vy = 0;
            a.timer = 1.6 + Math.random() * 2.2;
          } else {
            a.state = 'idle';
            a.vx = 0;
            a.vy = 0;
            a.timer = 1.0 + Math.random() * 1.4;
          }
          a.el.classList.toggle('walking', a.state === 'walking');
          a.el.classList.toggle('training', a.state === 'training');
          a.el.classList.toggle('facing-right', a.facingRight);
        }
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderGym(force = false) {
  const gymPets = snap.pets.filter((p) => p.inGym);
  document.getElementById('gym-header-chip').textContent = `Inscrits : ${gymPets.length} / 4`;
  document.getElementById('gym-slots-label').textContent = `${gymPets.length} / 4`;

  if (!selectedTrainingUid || !snap.pets.some((p) => p.uid === selectedTrainingUid)) {
    selectedTrainingUid = gymPets[0]?.uid || snap.pets[0]?.uid || null;
  }

  const sig = JSON.stringify({
    coins: snap.state.coins,
    inv: snap.state.itemInventory,
    selectedTrainingUid,
    pets: snap.pets.map((p) => `${p.uid}:${p.inGym}:${p.level}:${p.xp}:${p.happiness}:${p.speciesId}:${p.shiny}:${p.nickname || ''}`)
  });
  if (!force && sig === lastGymKey) return;
  lastGymKey = sig;

  ensurePastureLoop();
  document.getElementById('gym-empty-msg').classList.toggle('hidden', gymPets.length > 0);

  // Sync live Gym actors (scaled proportionally by real Pokédex height!)
  const floor = document.getElementById('gym-stage');
  const w = Math.max(260, floor.clientWidth || 720);
  const h = Math.max(120, floor.clientHeight || 155);
  const validIds = new Set(gymPets.map((p) => p.uid));

  for (const [uid, actor] of gymActors.entries()) {
    if (!validIds.has(uid)) {
      actor.el.remove();
      gymActors.delete(uid);
    }
  }

  gymPets.forEach((p, idx) => {
    const sp = p.species;
    let actor = gymActors.get(p.uid);
    if (!actor) {
      const el = document.createElement('div');
      el.className = 'pasture-actor training';

      const tag = document.createElement('div');
      tag.className = 'pasture-tag';

      const wrap = document.createElement('div');
      wrap.className = 'pasture-actor-wrap';

      const img = document.createElement('img');
      img.className = `pixel pasture-actor-sprite ${p.shiny ? (sp.hasDedicatedShiny ? 'shiny-img' : 'shiny-fallback-img') : ''}`;
      img.src = p.shiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl;
      img.draggable = false;
      const targetH = computeEnclosureHeightPx(sp, 56);
      img.style.height = `${targetH}px`;
      img.style.width = 'auto';

      const shadow = document.createElement('div');
      shadow.className = 'pasture-shadow';

      wrap.appendChild(img);
      el.appendChild(tag);
      el.appendChild(wrap);
      el.appendChild(shadow);

      el.addEventListener('click', async () => {
        selectedTrainingUid = p.uid;
        const res = await window.pocketDesk.cheerGymPet(p.uid);
        const pop = document.createElement('div');
        pop.className = 'pasture-heart';
        pop.textContent = res?.cooldown ? 'Allez !' : `+${res?.xpGained || 6} XP`;
        el.appendChild(pop);
        setTimeout(() => pop.remove(), 860);
      });

      const startX = Math.min(w - 70, 120 + idx * 145);
      const startY = 85 + (idx % 2) * 38;
      el.style.left = `${Math.round(startX)}px`;
      el.style.top = `${Math.round(startY)}px`;
      el.style.zIndex = String(Math.round(startY));

      floor.appendChild(el);
      actor = {
        uid: p.uid,
        el,
        tag,
        img,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        state: 'training',
        timer: 0.8 + Math.random() * 1.8,
        facingRight: Math.random() < 0.5
      };
      gymActors.set(p.uid, actor);
    }

    actor.tag.textContent = `${p.nickname || sp.name} N.${p.level}`;
    const newUrl = p.shiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl;
    if (actor.img.src !== newUrl) {
      actor.img.src = newUrl;
      actor.img.style.height = `${computeEnclosureHeightPx(sp, 56)}px`;
    }
  });

  // Left panel: PC list sorted with Gym members first + quick Inscrire/Désinscrire toggle
  const sortedPets = [...snap.pets].sort((a, b) => Number(b.inGym) - Number(a.inGym) || b.level - a.level);
  const petListEl = document.getElementById('training-pet-list');
  petListEl.innerHTML = sortedPets.map((p) => {
    const sp = p.species;
    const sel = p.uid === selectedTrainingUid;
    return `
      <div class="training-pet-row ${sel ? 'selected' : ''}" data-train-pick="${p.uid}">
        ${getSpriteTag(sp, p.shiny, '', true)}
        <div class="training-pet-info">
          <div class="training-pet-name">${shinyBadge(p.shiny)}${p.nickname || sp.name}${genderBadge(p.gender)}</div>
          <div class="training-pet-meta muted small">Niv.${p.level} • Bonheur ${p.happiness}/255</div>
        </div>
        <button class="btn-mini btn-gym-toggle ${p.inGym ? 'in-gym' : ''}" data-toggle-gym="${p.uid}">
          ${p.inGym
            ? '<span class="gym-lbl-default">S’entraîne</span><span class="gym-lbl-hover">Désinscrire</span>'
            : 'Inscrire'}
        </button>
      </div>
    `;
  }).join('');

  petListEl.querySelectorAll('[data-train-pick]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-toggle-gym]')) return;
      selectedTrainingUid = row.dataset.trainPick;
      renderGym(true);
    });
  });

  petListEl.querySelectorAll('[data-toggle-gym]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const res = await window.pocketDesk.toggleGym(btn.dataset.toggleGym);
      if (!res.ok) showToast(res.error);
      else showToast(res.inGym ? 'Inscrit au Dojo !' : 'Désinscrit du Dojo.');
    });
  });

  // Right panel: selected pet meters + Exp Candies & Happiness Care
  const target = snap.pets.find((p) => p.uid === selectedTrainingUid) || snap.pets[0];
  const infoEl = document.getElementById('training-selected-info');
  if (target) {
    const xpPct = Math.min(100, Math.floor((target.xp / target.xpNext) * 100));
    const hPct = Math.min(100, Math.floor((target.happiness / 255) * 100));
    infoEl.innerHTML = `
      <div style="display:flex; align-items:center; gap:12px;">
        ${getSpriteTag(target.species, target.shiny)}
        <div style="flex:1;">
          <strong>${shinyBadge(target.shiny)}${target.nickname || target.species.name}${genderBadge(target.gender)} — Niveau ${target.level}</strong>
          <div class="muted small" style="margin:3px 0;">XP : ${target.xp}/${target.xpNext} • Bonheur : ${target.happiness}/255</div>
          <div class="progress-track" style="height:7px; margin-bottom:4px;"><div class="progress-fill" style="width:${xpPct}%"></div></div>
          <div class="progress-track" style="height:7px;"><div class="progress-fill happy" style="width:${hPct}%"></div></div>
        </div>
      </div>
    `;
  } else {
    infoEl.innerHTML = '<div class="muted small">Aucun Pokémon sélectionné.</div>';
  }

  const itemsGrid = document.getElementById('training-items-grid');
  itemsGrid.innerHTML = (snap.trainingItems || []).map((it) => {
    const owned = snap.state.itemInventory?.[it.id] || 0;
    const canUse = target && (owned > 0 || snap.state.coins >= it.cost);
    const btnLabel = owned > 0 ? `Donner (Sac : ${owned})` : `Donner (${it.cost} ₽)`;
    return `
      <div class="item-card">
        <div class="item-top">
          <img class="pixel" src="${it.spriteUrl}" alt="" />
          <div>
            <strong style="font-size:12.5px;">${it.name}</strong>
            <div class="muted" style="font-size:11px;">${it.description}</div>
          </div>
        </div>
        <button class="btn-accent" style="width:100%;" data-use-train="${it.id}" ${canUse ? '' : 'disabled'}>${btnLabel}</button>
      </div>
    `;
  }).join('');

  itemsGrid.querySelectorAll('[data-use-train]').forEach((b) => b.addEventListener('click', async () => {
    if (!target) return;
    const res = await window.pocketDesk.useTrainingItem(target.uid, b.dataset.useTrain, true);
    if (res.ok) {
      const lvlMsg = res.levelsGained > 0 ? ` (+${res.levelsGained} Niv.)` : '';
      showToast(`${res.item.name} utilisé sur ${target.nickname || target.species.name}${lvlMsg}`);
    } else {
      showToast(res.error);
    }
  }));
}

function renderDaycare(force = false) {
  const list = snap.daycare || [];
  const sig = list.map((p) => `${p.uid}:${p.speciesId}:${p.level}:${p.happiness}:${p.shiny}:${p.isNewDex}`).join('|');
  if (!force && sig === lastDaycareKey) return;
  lastDaycareKey = sig;

  ensurePastureLoop();

  document.getElementById('daycare-list-title').textContent = `Pokémon à la Pension (${list.length})`;
  document.getElementById('btn-claim-all-daycare').disabled = list.length === 0;
  document.getElementById('btn-release-dups-daycare').disabled = list.length === 0;
  document.getElementById('daycare-empty-msg').classList.toggle('hidden', list.length > 0);

  const grass = document.getElementById('daycare-stage');
  const w = Math.max(260, grass.clientWidth || 720);
  const h = Math.max(115, grass.clientHeight || 145);
  const validIds = new Set(list.map((p) => p.uid));

  for (const [uid, actor] of pastureActors.entries()) {
    if (!validIds.has(uid)) {
      actor.el.remove();
      pastureActors.delete(uid);
    }
  }

  for (const p of list) {
    const sp = p.species;
    let actor = pastureActors.get(p.uid);
    if (!actor) {
      const el = document.createElement('div');
      el.className = `pasture-actor ${(p.shiny || p.isNewDex) ? 'is-special' : ''}`;

      const tag = document.createElement('div');
      tag.className = 'pasture-tag';
      tag.textContent = `${p.shiny ? 'SHINY ' : ''}${sp.name}${p.isNewDex ? ' [NEW]' : ''}`;

      const wrap = document.createElement('div');
      wrap.className = 'pasture-actor-wrap';

      const img = document.createElement('img');
      img.className = `pixel pasture-actor-sprite ${p.shiny ? (sp.hasDedicatedShiny ? 'shiny-img' : 'shiny-fallback-img') : ''}`;
      img.src = p.shiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl;
      img.draggable = false;
      img.style.height = `${computeEnclosureHeightPx(sp, 52)}px`;
      img.style.width = 'auto';

      const shadow = document.createElement('div');
      shadow.className = 'pasture-shadow';

      wrap.appendChild(img);
      el.appendChild(tag);
      el.appendChild(wrap);
      el.appendChild(shadow);

      el.addEventListener('click', () => {
        const heart = document.createElement('div');
        heart.className = 'pasture-heart';
        heart.textContent = '+Bonheur';
        el.appendChild(heart);
        setTimeout(() => heart.remove(), 860);
      });

      const startX = 55 + Math.random() * Math.max(120, w - 110);
      const startY = 62 + Math.random() * Math.max(45, h - 74);
      el.style.left = `${Math.round(startX)}px`;
      el.style.top = `${Math.round(startY)}px`;
      el.style.zIndex = String(Math.round(startY));

      grass.appendChild(el);
      actor = {
        uid: p.uid,
        el,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        state: 'idle',
        timer: 0.6 + Math.random() * 2.2,
        facingRight: Math.random() < 0.5
      };
      pastureActors.set(p.uid, actor);
    }
  }

  const cardsEl = document.getElementById('daycare-cards');
  if (list.length === 0) {
    cardsEl.innerHTML = '<div class="muted small" style="grid-column:1/-1;">Aucun Pokémon en attente à la Pension.</div>';
    return;
  }

  cardsEl.innerHTML = list.map((p) => {
    const sp = p.species;
    return `
      <div class="daycare-row-card">
        <div class="daycare-row-top">
          ${getSpriteTag(sp, p.shiny, '', true)}
          <div style="flex:1; min-width:0;">
            <div style="font-weight:800; font-size:13.5px;">${shinyBadge(p.shiny)}${sp.name}${genderBadge(p.gender)}${p.isNewDex ? ' <span class="rarity-tag" style="background:#dc2626;color:#fff;">NEW</span>' : ''}</div>
            <div class="muted small">Niv.${p.level} • Bonheur ${p.happiness}</div>
            <div style="margin-top:4px;">${renderTypeBadges(sp)}</div>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn-mini active" data-dc-claim="${p.uid}">Transférer PC</button>
          <button class="btn-mini" data-dc-desk="${p.uid}">PC + Bureau</button>
          <button class="btn-danger" data-dc-release="${p.uid}">Relâcher (+${p.sellValue} ₽)</button>
        </div>
      </div>
    `;
  }).join('');

  cardsEl.querySelectorAll('[data-dc-claim]').forEach((b) => b.addEventListener('click', async () => {
    const res = await window.pocketDesk.claimDaycarePet(b.dataset.dcClaim, false);
    if (res.ok) showToast('Transféré dans la Boîte PC.');
    else showToast(res.error);
  }));
  cardsEl.querySelectorAll('[data-dc-desk]').forEach((b) => b.addEventListener('click', async () => {
    const res = await window.pocketDesk.claimDaycarePet(b.dataset.dcDesk, true);
    if (res.ok) showToast('Transféré au PC et affiché sur le bureau.');
    else showToast(res.error);
  }));
  cardsEl.querySelectorAll('[data-dc-release]').forEach((b) => b.addEventListener('click', async () => {
    const res = await window.pocketDesk.releaseDaycarePet(b.dataset.dcRelease);
    if (res.ok) showToast(`Relâché : +${res.reward} ₽`);
    else showToast(res.error);
  }));
}

// --- Tab 3: PC Box (Split Collection + DS Summary Pane) ---
function renderPetSummary(pet) {
  const pane = document.getElementById('pet-summary-pane');
  if (!pet) {
    pane.innerHTML = '<div class="summary-empty">Sélectionne un Pokémon dans la Boîte PC pour voir sa fiche.</div>';
    return;
  }

  const sp = pet.species;
  const xpPct = Math.min(100, Math.floor((pet.xp / pet.xpNext) * 100));
  const happyPct = Math.min(100, Math.floor((pet.happiness / 255) * 100));
  const creatureById = new Map(snap.creatures.map((c) => [c.id, c]));
  const itemById = new Map([...(snap.evolutionItems || []), ...(snap.trainingItems || [])].map((it) => [it.id, it]));
  const timeInfo = snap.timeInfo || { phase: 'day', isDusk: false, label: 'Jour' };

  let evoHtml = '<div class="muted small">Stade d’évolution final</div>';
  if (pet.evolutionsChecked && pet.evolutionsChecked.length > 0) {
    const evos = pet.evolutionsChecked;
    const chosenId = selectedEvoChoice.get(pet.uid) || evos.find((e) => e.canEvolve)?.to || evos[0].to;
    const ev = evos.find((e) => e.to === chosenId) || evos[0];
    const target = creatureById.get(ev.to);

    const chips = [];
    if (ev.minLevel) {
      chips.push(`<span class="req-pill ${pet.level >= ev.minLevel ? 'ok' : 'miss'}">Niv. ${pet.level}/${ev.minLevel}</span>`);
    }
    if (ev.minHappiness) {
      chips.push(`<span class="req-pill ${pet.happiness >= ev.minHappiness ? 'ok' : 'miss'}">Bonheur ${pet.happiness}/${ev.minHappiness}</span>`);
    }
    if (ev.gender) {
      const okG = pet.gender === ev.gender;
      chips.push(`<span class="req-pill ${okG ? 'ok' : 'miss'}">${ev.gender === 'F' ? 'Femelle ♀' : 'Mâle ♂'}</span>`);
    }
    if (ev.timeOfDay) {
      const okT = (ev.timeOfDay === 'day' && timeInfo.phase === 'day') ||
                  (ev.timeOfDay === 'night' && timeInfo.phase === 'night') ||
                  (ev.timeOfDay === 'dusk' && timeInfo.isDusk);
      const tLbl = ev.timeOfDay === 'day' ? 'Jour (6h–20h)' : ev.timeOfDay === 'night' ? 'Nuit (20h–6h)' : 'Crépuscule';
      chips.push(`<span class="req-pill ${okT ? 'ok' : 'miss'}">${tLbl}</span>`);
    }
    if (ev.item) {
      const it = itemById.get(ev.item);
      const qty = snap.state.itemInventory?.[ev.item] || 0;
      chips.push(`<span class="req-pill ${qty >= 1 ? 'ok' : 'miss'}">${it?.spriteUrl ? `<img class="pixel" src="${it.spriteUrl}"/>` : ''}${it?.name || ev.item} (${qty})</span>`);
    }

    const branchPicker = evos.length > 1
      ? `<select class="evo-branch-select" id="sum-evo-branch" style="width:100%; margin:4px 0 6px;">
          ${evos.map((e) => {
            const tSp = creatureById.get(e.to);
            return `<option value="${e.to}" ${e.to === ev.to ? 'selected' : ''}>→ ${tSp?.name || e.to} (${e.label})</option>`;
          }).join('')}
        </select>`
      : '';

    const missingItem = ev.item && (snap.state.itemInventory?.[ev.item] || 0) < 1;

    evoHtml = `
      ${branchPicker}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px;">
        <div style="display:flex; align-items:center; gap:6px;">
          ${target ? `<img class="pixel" src="${pet.shiny ? (target.shinySpriteUrl || target.spriteUrl) : target.spriteUrl}" style="max-width:34px;max-height:34px;object-fit:contain;" />` : ''}
          <strong>→ ${target?.name || ev.to}</strong>
        </div>
        <button class="${ev.canEvolve ? 'btn-accent' : 'btn-primary'}" style="padding:5px 10px; font-size:11.5px;" data-sum-evo="${pet.uid}" data-sum-evo-to="${ev.to}" ${ev.canEvolve ? '' : 'disabled'}>Évoluer</button>
      </div>
      <div class="evo-reqs" style="margin-top:6px;">
        ${chips.join('')}
        ${missingItem ? `<button class="btn-mini" id="btn-sum-goto-items" style="font-size:10.5px; padding:2px 6px;">Étal du jour</button>` : ''}
      </div>
    `;
  }

  const teamPets = snap.pets.filter((p) => p.inTeam).slice(0, 6);
  const isLeader = teamPets[0]?.uid === pet.uid;
  const isRenaming = renamingPetUid === pet.uid;

  const nameBlock = isRenaming
    ? `<div class="rename-row">
         <input type="text" id="input-pet-nickname" class="rename-input" maxlength="20" value="${(pet.nickname || sp.name).replace(/"/g, '&quot;')}" placeholder="${sp.name}" />
         <button class="btn-mini active" id="btn-save-nickname">OK</button>
         <button class="btn-mini" id="btn-cancel-nickname">Annuler</button>
       </div>`
    : `<div style="display:flex; align-items:center; gap:7px;">
         <span style="font-size:16px; font-weight:800;">${shinyBadge(pet.shiny)}${pet.nickname || sp.name}${genderBadge(pet.gender)}</span>
         <button class="btn-link-rename" id="btn-start-rename">Surnom</button>
       </div>
       ${pet.nickname ? `<div class="muted" style="font-size:11px;">Espèce : ${sp.name}</div>` : ''}`;

  pane.innerHTML = `
    <div class="summary-top">
      <div class="summary-header-row">
        <span class="muted small" style="font-weight:800;">#${String(sp.dexNumber).padStart(4, '0')}${isLeader ? ' • LEADER #1' : ''}</span>
        <span class="rarity-tag" style="${rarityStyle(sp.rarity)}">${snap.rarityMeta[sp.rarity].label}</span>
      </div>
      <div class="summary-stage">
        ${getSpriteTag(sp, pet.shiny)}
      </div>
      ${nameBlock}
      <div>${renderTypeBadges(sp)}</div>
    </div>

    <div class="summary-body">
      <div class="meter-row">
        <div class="meter-labels">
          <span>Niveau ${pet.level}</span>
          <span>XP ${pet.xp} / ${pet.xpNext}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${xpPct}%"></div></div>
      </div>

      <div class="meter-row">
        <div class="meter-labels">
          <span>Bonheur</span>
          <span>${pet.happiness} / 255</span>
        </div>
        <div class="progress-track"><div class="progress-fill happy" style="width:${happyPct}%"></div></div>
      </div>

      ${renderStatBars(pet.stats, Math.max(180, pet.stats.hp * 1.15))}

      <div class="summary-evo-box">
        <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; color:#475569; margin-bottom:2px;">Évolution</div>
        ${evoHtml}
      </div>

      <div class="summary-actions">
        <button class="btn-mini ${pet.onDesk ? 'active' : ''}" data-sum-desk="${pet.uid}">${pet.onDesk ? 'Retirer du bureau' : 'Mettre sur bureau'}</button>
        <button class="btn-mini" data-sum-solo="${pet.uid}">Solo sur bureau</button>
        <button class="btn-mini ${pet.inTeam ? 'team-active' : ''}" data-sum-team="${pet.uid}">${pet.inTeam ? 'Retirer équipe' : 'Ajouter équipe'}</button>
        <button class="btn-mini ${isLeader ? 'active' : ''}" data-sum-leader="${pet.uid}" ${isLeader ? 'disabled' : ''}>${isLeader ? 'Leader #1' : 'Mettre Leader #1'}</button>
        <button class="btn-mini" data-sum-train="${pet.uid}">Entraîner</button>
        <button class="btn-mini ${pet.locked ? 'active' : ''}" data-sum-lock="${pet.uid}">${pet.locked ? 'Protégé' : 'Protéger'}</button>
        <button class="btn-danger" style="grid-column:1/-1;" data-sum-release="${pet.uid}" ${pet.locked ? 'disabled' : ''}>Relâcher (+${pet.sellValue} ₽)</button>
      </div>
    </div>
  `;

  if (isRenaming) {
    const inp = document.getElementById('input-pet-nickname');
    inp?.focus();
    inp?.select();
    const saveNick = async () => {
      const val = (inp?.value || '').trim();
      const finalNick = val.toLowerCase() === sp.name.toLowerCase() ? '' : val;
      renamingPetUid = null;
      await window.pocketDesk.renamePet(pet.uid, finalNick);
      showToast(finalNick ? `Surnom enregistré : ${finalNick}` : `Nom rétabli : ${sp.name}`);
      renderCollection(true);
    };
    document.getElementById('btn-save-nickname')?.addEventListener('click', saveNick);
    document.getElementById('btn-cancel-nickname')?.addEventListener('click', () => {
      renamingPetUid = null;
      renderCollection(true);
    });
    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveNick();
      else if (e.key === 'Escape') {
        renamingPetUid = null;
        renderCollection(true);
      }
    });
  } else {
    document.getElementById('btn-start-rename')?.addEventListener('click', () => {
      renamingPetUid = pet.uid;
      renderCollection(true);
    });
  }

  pane.querySelector('[data-sum-leader]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.setTeamLeader(pet.uid);
    if (res.ok) showToast(`${pet.nickname || sp.name} est maintenant Leader #1 (+1 XP / interaction).`);
    else showToast(res.error);
  });

  pane.querySelector('[data-sum-desk]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.toggleDesk(pet.uid);
    if (!res.ok) showToast(res.error);
  });
  pane.querySelector('[data-sum-solo]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.setDeskSolo(pet.uid);
    if (res.ok) showToast(`${pet.nickname || sp.name} affiché seul sur le bureau.`);
  });
  pane.querySelector('[data-sum-team]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.toggleTeam(pet.uid);
    if (!res.ok) showToast(res.error);
  });
  pane.querySelector('[data-sum-train]')?.addEventListener('click', () => {
    selectedTrainingUid = pet.uid;
    switchTab('gym');
  });
  pane.querySelector('[data-sum-lock]')?.addEventListener('click', () => {
    window.pocketDesk.toggleLock(pet.uid);
  });
  pane.querySelector('[data-sum-release]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.releasePet(pet.uid);
    if (res.ok) {
      selectedPetUid = null;
      showToast(`Relâché : +${res.reward} ₽`);
    } else showToast(res.error);
  });
  pane.querySelector('#sum-evo-branch')?.addEventListener('change', (e) => {
    selectedEvoChoice.set(pet.uid, e.target.value);
    renderCollection(true);
  });
  pane.querySelector('#btn-sum-goto-items')?.addEventListener('click', () => {
    switchTab('shop');
    switchBreederSubtab('items');
  });
  pane.querySelectorAll('[data-sum-evo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.evolvePet(btn.dataset.sumEvo, btn.dataset.sumEvoTo);
      if (!res.ok) showToast(res.error);
    });
  });
}

function renderCollection(force = false) {
  const search = (document.getElementById('search-pets').value || '').trim().toLowerCase();
  const typeFilter = document.getElementById('filter-type-pets').value;
  const rarityFilter = document.getElementById('filter-rarity').value;
  const sortMode = document.getElementById('sort-pets').value;

  if (!selectedPetUid || !snap.pets.some((p) => p.uid === selectedPetUid)) {
    selectedPetUid = snap.pets[0]?.uid || null;
  }

  const sig = JSON.stringify({
    search,
    typeFilter,
    rarityFilter,
    sortMode,
    selectedPetUid,
    renamingPetUid,
    evoChoices: [...selectedEvoChoice.entries()],
    inv: snap.state.itemInventory,
    timePhase: snap.timeInfo?.phase,
    expShare: snap.limits.hasExpShare,
    expShareOn: snap.limits.expShareActive,
    maxDesk: snap.limits.maxDeskSlots,
    pets: snap.pets.map((p) => `${p.uid}:${p.speciesId}:${p.nickname || ''}:${p.level}:${p.xp}:${p.happiness}:${p.onDesk}:${p.inTeam}:${p.locked}:${p.shiny}:${p.canAnyEvolve}`)
  });
  if (!force && (sig === lastCollectionKey || renamingPetUid || draggingPetUid)) return;
  lastCollectionKey = sig;

  const onDeskCount = snap.pets.filter((p) => p.onDesk).length;
  const teamPets = snap.pets.filter((p) => p.inTeam).slice(0, 6);

  document.getElementById('collection-summary').textContent =
    `${snap.pets.length} Pokémon — ${onDeskCount}/${snap.limits.maxDeskSlots} sur le bureau — ${teamPets.length}/6 en équipe`;
  document.getElementById('team-bar-count').textContent = `${teamPets.length} / 6`;

  const expBtn = document.getElementById('btn-toggle-expshare');
  const expNote = document.getElementById('team-xp-note');
  if (snap.limits.hasExpShare) {
    expBtn.classList.remove('hidden');
    expBtn.classList.toggle('active', snap.limits.expShareActive);
    expBtn.textContent = snap.limits.expShareActive ? 'Multi Exp : ON' : 'Multi Exp : OFF';
    expNote.textContent = snap.limits.expShareActive
      ? '(Multi Exp ON — Leader #1 : 75 % XP, Équipe 2–6 : 50–60 % XP)'
      : '(Multi Exp OFF — Leader #1 : 100 % XP solo)';
  } else {
    expBtn.classList.add('hidden');
    expNote.textContent = '(Leader #1 : 100 % XP solo — Multi Exp dispo chez l’Éleveur)';
  }

  const stripEl = document.getElementById('team-slots-strip');
  let stripHtml = '';
  for (let i = 0; i < 6; i++) {
    const tp = teamPets[i];
    if (tp) {
      stripHtml += `
        <div class="team-slot ${i === 0 ? 'is-leader' : ''}" draggable="true" data-team-slot="${i}" data-slot-select="${tp.uid}" title="Glisser pour réordonner ou déposer dans la Boîte PC">
          ${i === 0 ? '<span class="leader-pill">Leader #1</span>' : ''}
          ${getSpriteTag(tp.species, tp.shiny)}
          <div class="team-slot-name">${shinyBadge(tp.shiny)}${tp.nickname || tp.species.name}</div>
          <div class="muted" style="font-size:10px;">Niv.${tp.level}${tp.onDesk ? ' • Bureau' : ''}</div>
        </div>
      `;
    } else {
      stripHtml += `<div class="team-slot empty" data-team-slot="${i}" title="Dépose un Pokémon ici pour l’ajouter à l’équipe">Slot ${i + 1}</div>`;
    }
  }
  stripEl.innerHTML = stripHtml;

  stripEl.querySelectorAll('[data-team-slot]').forEach((el) => {
    const slotIdx = Number(el.dataset.teamSlot);
    const uid = el.dataset.slotSelect;

    if (uid) {
      el.addEventListener('click', () => {
        selectedPetUid = uid;
        renderCollection(true);
      });
      el.addEventListener('dragstart', (e) => {
        draggingPetUid = uid;
        draggingFromTeam = true;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', uid);
        el.classList.add('dragging');
      });
      el.addEventListener('dragend', () => {
        draggingPetUid = null;
        draggingFromTeam = false;
        el.classList.remove('dragging');
        document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
      });
    }

    el.addEventListener('dragover', (e) => {
      if (!draggingPetUid) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('drag-over');
    });
    el.addEventListener('drop', async (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      const droppedUid = draggingPetUid || e.dataTransfer.getData('text/plain');
      draggingPetUid = null;
      draggingFromTeam = false;
      if (!droppedUid) return;
      const res = await window.pocketDesk.movePetTeamSlot(droppedUid, slotIdx);
      if (!res.ok) showToast(res.error);
      else showToast(slotIdx === 0 ? 'Placé en Leader #1 !' : `Placé en Slot #${slotIdx + 1} de l’équipe.`);
    });
  });

  let list = [...snap.pets];
  if (rarityFilter !== 'all') list = list.filter((p) => p.species?.rarity === rarityFilter);
  if (typeFilter !== 'all') list = list.filter((p) => (p.species?.types || [p.species?.type]).includes(typeFilter));
  if (search) {
    list = list.filter((p) => {
      const name = (p.nickname || p.species?.name || '').toLowerCase();
      const num = String(p.species?.dexNumber || '');
      return name.includes(search) || num === search.replace('#', '');
    });
  }

  list.sort((a, b) => {
    if (sortMode === 'level') return b.level - a.level || b.stats.power - a.stats.power;
    if (sortMode === 'dex') return (a.species?.dexNumber || 0) - (b.species?.dexNumber || 0);
    if (sortMode === 'recent') return (b.hatchedAt || 0) - (a.hatchedAt || 0);
    return b.stats.power - a.stats.power;
  });

  document.getElementById('pc-box-count').textContent = `${list.length} Pokémon`;

  const grid = document.getElementById('pet-grid');
  grid.innerHTML = list.map((p) => {
    const sp = p.species;
    const isSel = p.uid === selectedPetUid;
    return `
      <div class="pc-tile ${isSel ? 'selected' : ''}" draggable="true" data-pick-pet="${p.uid}" title="${p.nickname || sp.name} (Niv.${p.level}) — glisser vers l’équipe">
        <div class="pc-tile-dots">
          ${p.onDesk ? '<span class="dot dot-desk" title="Sur le bureau"></span>' : ''}
          ${p.inTeam ? '<span class="dot dot-team" title="Dans l’équipe"></span>' : ''}
          ${p.canAnyEvolve ? '<span class="dot dot-evo" title="Prêt à évoluer"></span>' : ''}
        </div>
        ${p.shiny ? '<span class="pc-tile-shiny">&#10022;</span>' : ''}
        ${getSpriteTag(sp, p.shiny, '', true)}
        <span class="pc-tile-lv">N.${p.level}</span>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-pick-pet]').forEach((tile) => {
    const uid = tile.dataset.pickPet;
    tile.addEventListener('click', () => {
      selectedPetUid = uid;
      renderCollection(true);
    });
    tile.addEventListener('dragstart', (e) => {
      draggingPetUid = uid;
      draggingFromTeam = false;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', uid);
      tile.classList.add('dragging');
    });
    tile.addEventListener('dragend', () => {
      draggingPetUid = null;
      draggingFromTeam = false;
      tile.classList.remove('dragging');
      document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
    });
  });

  const activePet = snap.pets.find((p) => p.uid === selectedPetUid) || list[0] || null;
  renderPetSummary(activePet);
}

// --- Tab 4: Battle ---
function renderBattle() {
  const b = snap.battle;
  if (!b) return;
  const s = snap.state;
  const creatureById = new Map(snap.creatures.map((c) => [c.id, c]));

  document.getElementById('battle-stage-label').textContent = b.isBoss ? `BOSS Route ${b.stage}` : `Route ${b.stage}`;
  document.getElementById('btn-toggle-battle').textContent = s.autoBattleEnabled ? 'Pause' : 'Reprendre';
  document.getElementById('btn-stage-prev').disabled = s.currentStage <= 1;
  document.getElementById('btn-stage-next').disabled = s.currentStage >= s.maxStage;
  document.getElementById('enemy-side-title').textContent = b.isBoss ? 'Boss de Route' : 'Pokémon Sauvages';

  const renderUnit = (u, idx, side) => {
    const sp = creatureById.get(u.speciesId);
    const pct = Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100)));
    const isHit = b.lastAction && b.lastAction.targetSide === side && b.lastAction.targetIdx === idx;
    return `
      <div class="fighter-row ${u.hp <= 0 ? 'ko' : ''} ${isHit ? 'hit' : ''}">
        ${getSpriteTag(sp, u.shiny)}
        <div class="fighter-info">
          <div class="fighter-top">
            <span>${shinyBadge(u.shiny)}${u.name} <small class="muted">N.${u.level}</small></span>
            <span>${u.hp}/${u.maxHp}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${side === 'enemy' ? 'enemy' : ''}" style="width:${pct}%"></div></div>
        </div>
      </div>
    `;
  };

  const alliesEl = document.getElementById('arena-allies');
  const enemiesEl = document.getElementById('arena-enemies');
  alliesEl.classList.toggle('compact-grid', b.allies.length > 3);
  enemiesEl.classList.toggle('compact-grid', b.enemies.length > 3);
  alliesEl.innerHTML = b.allies.map((u, i) => renderUnit(u, i, 'ally')).join('');
  enemiesEl.innerHTML = b.enemies.map((u, i) => renderUnit(u, i, 'enemy')).join('');
  document.getElementById('battle-log').innerHTML = (b.log || []).map((line) => `<li>${line}</li>`).join('');
}

// --- Tab 5: Authentic Evolutions ---
function renderEvolutions(force = false) {
  const timeInfo = snap.timeInfo || { phase: 'day', label: 'Jour', hour: 12 };
  document.getElementById('evo-time-chip').textContent = `Cycle actuel : ${timeInfo.label} (${String(timeInfo.hour).padStart(2, '0')}h)`;

  const sig = JSON.stringify({
    time: timeInfo.phase,
    inv: snap.state.itemInventory,
    choices: [...selectedEvoChoice.entries()],
    pets: snap.pets.map((p) => `${p.uid}:${p.speciesId}:${p.level}:${p.happiness}:${p.shiny}:${p.canAnyEvolve}`)
  });
  if (!force && sig === lastEvoKey) return;
  lastEvoKey = sig;

  const creatureById = new Map(snap.creatures.map((c) => [c.id, c]));
  const itemById = new Map([...(snap.evolutionItems || []), ...(snap.trainingItems || [])].map((it) => [it.id, it]));

  const evoCandidates = snap.pets
    .filter((p) => p.evolutionsChecked && p.evolutionsChecked.length > 0)
    .sort((a, b) => Number(b.canAnyEvolve) - Number(a.canAnyEvolve) || b.level - a.level);

  const evoEl = document.getElementById('evo-list');
  if (evoCandidates.length === 0) {
    evoEl.innerHTML = '<div class="ds-card muted small">Aucun Pokémon évolutif dans ta Boîte PC pour le moment.</div>';
    return;
  }

  evoEl.innerHTML = evoCandidates.map((p) => {
    const sp = p.species;
    const evos = p.evolutionsChecked;
    const chosenId = selectedEvoChoice.get(p.uid) || evos.find((e) => e.canEvolve)?.to || evos[0].to;
    const evo = evos.find((e) => e.to === chosenId) || evos[0];
    const next = creatureById.get(evo.to);

    // Requirement chips
    const chips = [];
    if (evo.minLevel) {
      const ok = p.level >= evo.minLevel;
      chips.push(`<span class="req-pill ${ok ? 'ok' : 'miss'}">Niv. ${p.level}/${evo.minLevel}</span>`);
    }
    if (evo.minHappiness) {
      const ok = p.happiness >= evo.minHappiness;
      chips.push(`<span class="req-pill ${ok ? 'ok' : 'miss'}">Bonheur ${p.happiness}/${evo.minHappiness}</span>`);
    }
    if (evo.timeOfDay) {
      const ok = (evo.timeOfDay === 'day' && timeInfo.phase === 'day') ||
                 (evo.timeOfDay === 'night' && timeInfo.phase === 'night') ||
                 (evo.timeOfDay === 'dusk' && timeInfo.isDusk);
      const tLabel = evo.timeOfDay === 'day' ? 'Jour (6h–20h)' : evo.timeOfDay === 'night' ? 'Nuit (20h–6h)' : 'Crépuscule';
      chips.push(`<span class="req-pill ${ok ? 'ok' : 'miss'}">${tLabel}</span>`);
    }
    if (evo.item) {
      const it = itemById.get(evo.item);
      const qty = snap.state.itemInventory?.[evo.item] || 0;
      const ok = qty >= 1;
      chips.push(`<span class="req-pill ${ok ? 'ok' : 'miss'}">${it?.spriteUrl ? `<img class="pixel" src="${it.spriteUrl}"/>` : ''}${it?.name || evo.item} (${qty})</span>`);
    }

    const branchSelect = evos.length > 1
      ? `<select class="evo-branch-select" data-evo-branch="${p.uid}">
          ${evos.map((e) => {
            const targetSp = creatureById.get(e.to);
            return `<option value="${e.to}" ${e.to === evo.to ? 'selected' : ''}>→ ${targetSp?.name || e.to} (${e.label})</option>`;
          }).join('')}
        </select>`
      : '';

    const missingItem = evo.item && (snap.state.itemInventory?.[evo.item] || 0) < 1;

    return `
      <div class="evo-card ${evo.canEvolve ? 'ready' : ''}">
        <div class="evo-card-top">
          <div class="evo-pair">
            ${getSpriteTag(sp, p.shiny, '', true)}
            <span style="font-weight:900; color:#64748b;">→</span>
            ${next ? getSpriteTag(next, p.shiny, '', true) : ''}
            <div>
              <strong>${shinyBadge(p.shiny)}${p.nickname || sp.name} → ${next?.name || evo.to}</strong>
              ${branchSelect ? `<div style="margin-top:3px;">${branchSelect}</div>` : ''}
            </div>
          </div>
          <button class="${evo.canEvolve ? 'btn-accent' : 'btn-primary'}" data-evolve="${p.uid}" data-evolve-target="${evo.to}" ${evo.canEvolve ? '' : 'disabled'}>
            Évoluer
          </button>
        </div>
        <div class="evo-reqs">
          ${chips.join('')}
          ${missingItem ? `<button class="btn-mini" data-goto-item="${evo.item}">Acheter chez l’Éleveur</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  evoEl.querySelectorAll('[data-evo-branch]').forEach((sel) => {
    sel.addEventListener('change', () => {
      selectedEvoChoice.set(sel.dataset.evoBranch, sel.value);
      renderEvolutions(true);
    });
  });

  evoEl.querySelectorAll('[data-evolve]').forEach((b) => b.addEventListener('click', async () => {
    const res = await window.pocketDesk.evolvePet(b.dataset.evolve, b.dataset.evolveTarget);
    if (!res.ok) showToast(res.error);
  }));

  evoEl.querySelectorAll('[data-goto-item]').forEach((b) => b.addEventListener('click', () => {
    switchTab('shop');
    switchBreederSubtab('items');
  }));
}

// --- Tab 6: Breeder (Éleveur) ---
function formatResetCountdown(ms) {
  const totalMin = Math.max(1, Math.ceil((ms || 0) / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `Rotation dans ${h}h ${String(m).padStart(2, '0')}m`;
}

function renderShop(force = false) {
  const daily = snap.dailyShop || { items: [], msUntilReset: 0, rerollCost: 150 };
  document.getElementById('daily-shop-timer').textContent = formatResetCountdown(daily.msUntilReset);
  const rerollBtn = document.getElementById('btn-reroll-shop');
  rerollBtn.textContent = `Nouvelles rencontres (${daily.rerollCost} ₽)`;
  rerollBtn.disabled = snap.state.coins < daily.rerollCost;

  if (!selectedTrainingUid || !snap.pets.some((p) => p.uid === selectedTrainingUid)) {
    selectedTrainingUid = snap.pets[0]?.uid || null;
  }

  const dailyItems = snap.dailyItemsShop || { items: [], rerollCost: 200 };
  const rerollItemsBtn = document.getElementById('btn-reroll-items');
  if (rerollItemsBtn) {
    rerollItemsBtn.textContent = `Renouveler l’étal (${dailyItems.rerollCost} ₽)`;
    rerollItemsBtn.disabled = snap.state.coins < dailyItems.rerollCost;
  }

  const sig = JSON.stringify({
    sub: activeBreederSubtab,
    coins: snap.state.coins,
    upgrades: snap.state.upgrades,
    inv: snap.state.itemInventory,
    selectedTrainingUid,
    dailyDate: daily.date,
    dailyItems: daily.items.map((it) => `${it.speciesId}:${it.shiny}:${it.purchased}:${it.isNewDex}`),
    dailyEvo: dailyItems.items.map((e) => `${e.itemId}:${e.stock}:${e.owned}`),
    pets: snap.pets.map((p) => `${p.uid}:${p.level}:${p.xp}:${p.happiness}:${p.speciesId}`)
  });
  if (!force && sig === lastShopKey) return;
  lastShopKey = sig;

  // Subtab 1: Daily companions
  if (activeBreederSubtab === 'daily') {
    const dailyEl = document.getElementById('shop-daily-pokemon');
    dailyEl.innerHTML = daily.items.map((it) => {
      const sp = it.species;
      const canBuy = !it.purchased && snap.state.coins >= it.price;
      return `
        <div class="daily-card ${it.purchased ? 'purchased' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="rarity-tag" style="${rarityStyle(sp.rarity)}">${snap.rarityMeta[sp.rarity].label}</span>
            ${renderTypeBadges(sp)}
          </div>
          <div class="daily-sprite-box">
            ${it.isNewDex && !it.purchased ? '<span class="daily-new-badge">NOUVEAU</span>' : ''}
            ${getSpriteTag(sp, it.shiny, '', true)}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:baseline;">
            <strong>${shinyBadge(it.shiny)}${sp.name}${genderBadge(it.gender)}</strong>
            <span class="muted small">#${String(sp.dexNumber).padStart(4, '0')}</span>
          </div>
          <button class="btn-primary" style="width:100%;" data-buy-daily="${it.slot}" ${canBuy ? '' : 'disabled'}>
            ${it.purchased ? 'Adopté' : `Adopter — ${it.price.toLocaleString('fr-FR')} ₽`}
          </button>
        </div>
      `;
    }).join('');

    dailyEl.querySelectorAll('[data-buy-daily]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyDailyPokemon(Number(b.dataset.buyDaily));
      if (!res.ok) showToast(res.error);
    }));
  }

  // Subtab 2: Daily Rotating Evolution Stones & Items + Bag
  if (activeBreederSubtab === 'items') {
    const itemsEl = document.getElementById('shop-evo-items');
    itemsEl.innerHTML = (dailyItems.items || []).map((entry) => {
      const it = entry.item;
      const soldOut = entry.stock <= 0;
      const canBuy = !soldOut && snap.state.coins >= entry.cost;
      return `
        <div class="item-card ${soldOut ? 'sold-out' : ''}">
          <div class="item-top">
            <img class="pixel" src="${it.spriteUrl}" alt="" />
            <div>
              <strong style="font-size:13px;">${it.name}</strong>
              <div class="muted" style="font-size:11px;">Stock jour : <strong>${entry.stock}</strong> • Sac : <strong>${entry.owned}</strong></div>
            </div>
          </div>
          <p class="muted" style="font-size:11px;">${it.description}</p>
          <button class="btn-primary" style="width:100%;" data-buy-daily-item="${entry.slot}" ${canBuy ? '' : 'disabled'}>
            ${soldOut ? 'Épuisé aujourd’hui' : `Acheter — ${entry.cost} ₽`}
          </button>
        </div>
      `;
    }).join('');

    itemsEl.querySelectorAll('[data-buy-daily-item]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyDailyEvoItem(Number(b.dataset.buyDailyItem));
      if (res.ok) showToast(`${res.item.name} ajouté au Sac.`);
      else showToast(res.error);
    }));

    // Render owned evolution items in Bag
    const bagEl = document.getElementById('bag-evo-items');
    const ownedEvo = (snap.evolutionItems || []).filter((it) => (snap.state.itemInventory?.[it.id] || 0) > 0);
    if (ownedEvo.length === 0) {
      bagEl.innerHTML = '<div class="muted small" style="grid-column:1/-1;">Aucun objet d’évolution dans ton Sac. Achètes-en dans l’étal du jour ou bats des Boss de Route !</div>';
    } else {
      bagEl.innerHTML = ownedEvo.map((it) => `
        <div class="bag-chip">
          <img class="pixel" src="${it.spriteUrl}" alt="" />
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${it.name}</div>
            <div class="muted" style="font-size:10.5px;">Quantité : <strong>x${snap.state.itemInventory[it.id]}</strong></div>
          </div>
        </div>
      `).join('');
    }
  }

  // Subtab 4: Eggs & Equipment
  if (activeBreederSubtab === 'eggs') {
    const eggsEl = document.getElementById('shop-eggs');
    eggsEl.innerHTML = Object.values(snap.eggCatalog).map((def) => `
      <div class="shop-card">
        <div class="shop-top">
          <img src="${snap.eggSprites[def.id] || ''}" class="pixel" />
          <div>
            <strong>${def.name}</strong>
            <div class="muted small">${def.requiredSteps} pas</div>
          </div>
        </div>
        <p class="muted small">${def.description}</p>
        <button class="btn-primary" data-buy-egg="${def.id}" ${snap.state.coins >= def.cost ? '' : 'disabled'}>
          Adopter l’œuf — ${def.cost.toLocaleString('fr-FR')} ₽
        </button>
      </div>
    `).join('');

    eggsEl.querySelectorAll('[data-buy-egg]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyEgg(b.dataset.buyEgg);
      if (res.ok) showToast('Œuf confié par l’Éleveur.');
      else showToast(res.error);
    }));

    const upgEl = document.getElementById('shop-upgrades');
    upgEl.innerHTML = snap.upgrades.map((u) => {
      const maxed = u.level >= u.maxLevel;
      return `
        <div class="shop-card">
          <div class="shop-top">
            ${u.icon ? `<img src="${u.icon}" class="pixel" />` : ''}
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${u.name}</strong>
                <span class="rarity-tag" style="background:#e2e8f0;color:#1e293b;">N.${u.level}/${u.maxLevel}</span>
              </div>
              <p class="muted small" style="margin-top:4px;">${u.description}</p>
            </div>
          </div>
          <button class="btn-accent" data-buy-upg="${u.id}" ${(!maxed && snap.state.coins >= u.cost) ? '' : 'disabled'}>
            ${maxed ? 'MAX' : `Améliorer — ${u.cost.toLocaleString('fr-FR')} ₽`}
          </button>
        </div>
      `;
    }).join('');

    upgEl.querySelectorAll('[data-buy-upg]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyUpgrade(b.dataset.buyUpg);
      if (res.ok) showToast('Équipement amélioré.');
      else showToast(res.error);
    }));
  }
}

// --- Tab 7: Unova DS Split Pokédex ---
function renderDexDetail(species) {
  const pane = document.getElementById('dex-detail-pane');
  if (!species) {
    pane.innerHTML = '<div class="summary-empty">Sélectionne une entrée du Pokédex.</div>';
    return;
  }

  const entry = snap.state.dex[species.id];
  const seen = Boolean(entry?.discovered);
  const canShowShiny = Boolean(entry?.shiny);
  const showShinyNow = canShowShiny && dexShowShiny;
  const byId = new Map(snap.creatures.map((c) => [c.id, c]));

  let evoLinesHtml = '<div class="muted small">Aucune évolution</div>';
  if (species.evolutions && species.evolutions.length > 0) {
    evoLinesHtml = species.evolutions.map((ev) => {
      const target = byId.get(ev.to);
      return `<div class="small" style="margin-top:3px;"><strong>→ ${target?.name || ev.to}</strong> <span class="muted">(${ev.label})</span></div>`;
    }).join('');
  }

  pane.innerHTML = `
    <div class="dex-detail-head">
      <strong>#${String(species.dexNumber).padStart(4, '0')} ${seen ? species.name : '???'}</strong>
      <span style="font-size:11px; font-weight:700;">Gen ${species.generation}</span>
    </div>
    <div class="dex-detail-stage ${seen ? '' : 'undiscovered'}">
      ${canShowShiny ? `<button class="dex-shiny-toggle" id="btn-dex-toggle-shiny">${showShinyNow ? 'Voir Normal' : 'Voir Shiny'}</button>` : ''}
      ${getSpriteTag(species, showShinyNow)}
    </div>
    <div class="dex-detail-body">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        ${seen ? renderTypeBadges(species) : '<span class="muted small">Type inconnu</span>'}
        <span class="muted small">${((species.heightDm || 10) / 10).toFixed(1)} m • ${formatGenderRate(species.genderRate)}</span>
      </div>
      <div class="dex-flavor">
        ${seen ? (species.description || 'Données enregistrées dans le Pokédex.') : 'Capture ou fais éclore ce Pokémon pour débloquer son entrée Pokédex.'}
      </div>
      ${seen ? renderStatBars(species.baseStats, 160) : ''}
      <div class="summary-evo-box">
        <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; color:#475569; margin-bottom:2px;">Évolutions</div>
        ${seen ? evoLinesHtml : '<div class="muted small">???</div>'}
      </div>
    </div>
  `;

  document.getElementById('btn-dex-toggle-shiny')?.addEventListener('click', () => {
    dexShowShiny = !dexShowShiny;
    renderDexDetail(species);
  });
}

function renderDex(force = false) {
  const search = (document.getElementById('search-dex').value || '').trim().toLowerCase();
  const genFilter = document.getElementById('filter-dex-gen').value;
  const typeFilter = document.getElementById('filter-dex-type').value;
  const statusFilter = document.getElementById('filter-dex-status').value;

  const discoveredEntries = Object.entries(snap.state.dex || {}).filter(([, v]) => v?.discovered);
  const shinyCount = discoveredEntries.filter(([, v]) => v?.shiny).length;

  const sig = `${search}|${genFilter}|${typeFilter}|${statusFilter}|${discoveredEntries.length}|${shinyCount}|${selectedDexId}|${snap.creatures.length}`;
  if (!force && sig === lastDexKey) return;
  lastDexKey = sig;

  document.getElementById('dex-progress').textContent =
    `${discoveredEntries.length} / ${snap.creatures.length} capturés (${shinyCount} Shiny)`;

  let list = snap.creatures;
  if (!search && genFilter !== 'all') {
    const genNum = Number(genFilter);
    list = list.filter((c) => c.generation === genNum);
  }
  if (typeFilter !== 'all') list = list.filter((c) => (c.types || [c.type]).includes(typeFilter));
  if (statusFilter === 'discovered') list = list.filter((c) => snap.state.dex[c.id]?.discovered);
  else if (statusFilter === 'undiscovered') list = list.filter((c) => !snap.state.dex[c.id]?.discovered);
  else if (statusFilter === 'shiny') list = list.filter((c) => snap.state.dex[c.id]?.shiny);

  if (search) {
    const cleanNum = search.replace('#', '');
    list = list.filter((c) =>
      c.name.toLowerCase().includes(search) ||
      c.id.includes(search) ||
      String(c.dexNumber) === cleanNum
    );
  }

  if (!selectedDexId || !list.some((c) => c.id === selectedDexId)) {
    selectedDexId = list[0]?.id || null;
    dexShowShiny = false;
  }

  const grid = document.getElementById('dex-grid');
  if (list.length === 0) {
    grid.innerHTML = '<div class="muted small" style="padding:20px;">Aucune entrée correspondante.</div>';
    renderDexDetail(null);
    return;
  }

  grid.innerHTML = list.map((c) => {
    const entry = snap.state.dex[c.id];
    const seen = Boolean(entry?.discovered);
    const isSel = c.id === selectedDexId;
    return `
      <div class="dex-row ${seen ? '' : 'undiscovered'} ${isSel ? 'selected' : ''}" data-dex-pick="${c.id}">
        <img class="dex-thumb pixel" loading="lazy" src="${c.spriteUrl || ''}" alt="" />
        <div class="dex-row-info">
          <div class="dex-num">#${String(c.dexNumber).padStart(4, '0')} ${entry?.shiny ? '<span class="shiny-star">&#10022;</span>' : ''}</div>
          <div class="dex-name">${seen ? c.name : '???'}</div>
        </div>
        ${seen ? `<img class="mini-icon pixel" src="${POKEBALL_ICON}" title="Capturé" />` : ''}
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-dex-pick]').forEach((row) => {
    row.addEventListener('click', () => {
      selectedDexId = row.dataset.dexPick;
      dexShowShiny = false;
      renderDex(true);
    });
  });

  renderDexDetail(list.find((c) => c.id === selectedDexId) || list[0]);
}

// --- Tab 8: Options ---
function renderSettings(force = false) {
  const s = snap.state.settings;
  const sig = JSON.stringify(s);
  if (!force && sig === lastSettingsKey) return;
  lastSettingsKey = sig;

  document.getElementById('opt-overlay-visible').checked = s.overlayVisible !== false;
  document.getElementById('opt-show-hud').checked = s.showOverlayHud !== false;
  document.getElementById('opt-hud-egg-mode').value = s.hudEggMode || 'compact';
  document.getElementById('opt-hud-transparent-bg').checked = s.hudTransparentBg !== false;
  document.getElementById('opt-show-hud-coins').checked = Boolean(s.showHudCoins);
  document.getElementById('opt-hud-position').value = s.hudPosition || 'right';
  const eggScale = s.hudEggScale || 1.0;
  document.getElementById('opt-egg-scale').value = eggScale;
  document.getElementById('opt-egg-scale-val').textContent = `${Math.round(eggScale * 100)}%`;
  const petScale = s.petScale ?? 0.65;
  document.getElementById('opt-pet-scale').value = petScale;
  document.getElementById('opt-scale-val').textContent = `${Math.round(petScale * 100)}%`;
  document.getElementById('opt-pet-hover-tag').checked = s.showPetHoverTag !== false;
  document.getElementById('opt-global-hook').checked = s.globalHookEnabled !== false;
}

function renderActiveTab() {
  populateTypeDropdowns();
  renderSidebar();
  if (activeTab === 'incubator') renderIncubator();
  else if (activeTab === 'daycare') renderDaycare();
  else if (activeTab === 'gym') renderGym();
  else if (activeTab === 'collection') renderCollection();
  else if (activeTab === 'battle') renderBattle();
  else if (activeTab === 'shop') renderShop();
  else if (activeTab === 'dex') renderDex();
  else if (activeTab === 'sprites') renderSettings();
}

// --- Static Control Wiring ---
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
document.querySelectorAll('[data-breeder]').forEach((btn) => {
  btn.addEventListener('click', () => switchBreederSubtab(btn.dataset.breeder));
});

document.getElementById('search-pets').addEventListener('input', () => snap && renderCollection(true));
document.getElementById('filter-type-pets').addEventListener('change', () => snap && renderCollection(true));
document.getElementById('filter-rarity').addEventListener('change', () => snap && renderCollection(true));
document.getElementById('sort-pets').addEventListener('change', () => snap && renderCollection(true));
document.getElementById('btn-reroll-items').addEventListener('click', async () => {
  const res = await window.pocketDesk.rerollDailyItemsShop();
  if (res.ok) showToast('Nouvel étal d’objets d’évolution !');
  else showToast(res.error);
});

// PC Box dropzone: drop a team member here to remove them from the team
const pcBoxDropzone = document.getElementById('pc-box-dropzone');
pcBoxDropzone.addEventListener('dragover', (e) => {
  if (!draggingPetUid || !draggingFromTeam) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  pcBoxDropzone.classList.add('drag-over');
});
pcBoxDropzone.addEventListener('dragleave', () => {
  pcBoxDropzone.classList.remove('drag-over');
});
pcBoxDropzone.addEventListener('drop', async (e) => {
  if (!draggingFromTeam) return;
  e.preventDefault();
  pcBoxDropzone.classList.remove('drag-over');
  const droppedUid = draggingPetUid || e.dataTransfer.getData('text/plain');
  draggingPetUid = null;
  draggingFromTeam = false;
  if (!droppedUid) return;
  const res = await window.pocketDesk.removePetFromTeam(droppedUid);
  if (!res.ok) showToast(res.error);
  else showToast('Pokémon retiré de l’équipe (rangé dans la Boîte PC).');
});

document.getElementById('search-dex').addEventListener('input', () => snap && renderDex(true));
document.getElementById('filter-dex-gen').addEventListener('change', () => snap && renderDex(true));
document.getElementById('filter-dex-type').addEventListener('change', () => snap && renderDex(true));
document.getElementById('filter-dex-status').addEventListener('change', () => snap && renderDex(true));

document.getElementById('btn-claim-all-daycare').addEventListener('click', async () => {
  const res = await window.pocketDesk.claimAllDaycare();
  if (res.ok) showToast(`${res.count} Pokémon transféré(s) dans la Boîte PC.`);
  else showToast(res.error);
});
document.getElementById('btn-release-dups-daycare').addEventListener('click', async () => {
  const res = await window.pocketDesk.releaseDaycareDuplicates();
  if (res.ok) showToast(`${res.released} doublon(s) relâché(s) : +${res.totalCoins} ₽`);
  else showToast(res.error);
});
document.getElementById('btn-toggle-expshare').addEventListener('click', () => {
  if (!snap) return;
  const next = !(snap.state.settings?.expShareEnabled !== false);
  window.pocketDesk.updateSettings({ expShareEnabled: next });
  showToast(next ? 'Multi Exp activé : toute l’équipe gagne de l’XP.' : 'Multi Exp désactivé.');
});
document.getElementById('btn-sync-desk-team').addEventListener('click', async () => {
  const res = await window.pocketDesk.syncDeskToTeam();
  if (res.ok) showToast(`${res.count} membre(s) de l’équipe affichés sur le bureau.`);
});
document.getElementById('btn-desk-leader-only').addEventListener('click', async () => {
  if (!snap) return;
  const leader = snap.pets.find((p) => p.inTeam) || snap.pets[0];
  if (!leader) return;
  const res = await window.pocketDesk.setDeskSolo(leader.uid);
  if (res.ok) showToast(`${leader.nickname || leader.species.name} affiché seul sur le bureau.`);
});

document.getElementById('btn-stage-prev').addEventListener('click', () => {
  if (snap) window.pocketDesk.setBattleStage(snap.state.currentStage - 1);
});
document.getElementById('btn-stage-next').addEventListener('click', () => {
  if (snap) window.pocketDesk.setBattleStage(snap.state.currentStage + 1);
});
document.getElementById('btn-toggle-battle').addEventListener('click', () => {
  window.pocketDesk.toggleAutoBattle();
});
document.getElementById('btn-reroll-shop').addEventListener('click', async () => {
  const res = await window.pocketDesk.rerollDailyShop();
  if (res.ok) showToast('L’Éleveur te présente de nouveaux compagnons.');
  else showToast(res.error);
});

document.getElementById('btn-open-sprites').addEventListener('click', () => window.pocketDesk.openSpritesFolder());
document.getElementById('btn-open-json').addEventListener('click', () => window.pocketDesk.openCreaturesJson());
document.getElementById('btn-reload-sprites').addEventListener('click', async () => {
  const res = await window.pocketDesk.reloadSprites();
  lastDexKey = '';
  lastCollectionKey = '';
  showToast(`Sprites & JSON rechargés (${res.count} Pokémon).`);
});

document.getElementById('opt-auto-hatch').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ autoHatchEggs: e.target.checked });
});
document.getElementById('opt-auto-hatch-order').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ autoHatchOrder: e.target.value });
});
document.getElementById('opt-overlay-visible').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ overlayVisible: e.target.checked });
});
document.getElementById('opt-show-hud').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ showOverlayHud: e.target.checked });
});
document.getElementById('opt-hud-egg-mode').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ hudEggMode: e.target.value });
});
document.getElementById('opt-hud-transparent-bg').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ hudTransparentBg: e.target.checked });
});
document.getElementById('opt-show-hud-coins').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ showHudCoins: e.target.checked });
});
document.getElementById('opt-hud-position').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ hudPosition: e.target.value });
});
document.getElementById('opt-egg-scale').addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  document.getElementById('opt-egg-scale-val').textContent = `${Math.round(val * 100)}%`;
  window.pocketDesk.updateSettings({ hudEggScale: val });
});
document.getElementById('opt-pet-scale').addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  document.getElementById('opt-scale-val').textContent = `${Math.round(val * 100)}%`;
  window.pocketDesk.updateSettings({ petScale: val });
});
document.getElementById('opt-pet-hover-tag').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ showPetHoverTag: e.target.checked });
});
document.getElementById('opt-global-hook').addEventListener('change', (e) => {
  window.pocketDesk.updateSettings({ globalHookEnabled: e.target.checked });
});
document.getElementById('btn-quit-app').addEventListener('click', () => {
  window.pocketDesk.quitApp();
});

// --- Events from Main ---
window.pocketDesk.onStateUpdate((data) => {
  snap = data;
  renderActiveTab();
});

window.pocketDesk.onGameEvent(({ type, payload }) => {
  if (type === 'hatched' && payload?.species) {
    const sp = payload.species;
    if (payload.auto) {
      const dest = payload.inDaycare ? ' → Pension' : '';
      showToast(`Éclosion : ${payload.pet?.shiny ? '[SHINY] ' : ''}${sp.name}${payload.isNewDex ? ' (Nouveau)' : ''}${dest}`);
      return;
    }
    const tags = [snap?.rarityMeta?.[sp.rarity]?.label || sp.rarity];
    if (payload.pet?.gender === 'M') tags.push('Mâle ♂');
    else if (payload.pet?.gender === 'F') tags.push('Femelle ♀');
    if (payload.pet?.shiny) tags.push('SHINY');
    if (payload.isNewDex) tags.push('NOUVEAU DEX');
    showRevealModal({
      badge: payload.fromShop ? 'NOUVEAU COMPAGNON' : 'ÉCLOSION',
      title: sp.name,
      species: sp,
      shiny: payload.pet?.shiny,
      desc: sp.description,
      metaTags: tags
    });
  } else if (type === 'evolved' && payload?.to) {
    showRevealModal({
      badge: 'ÉVOLUTION',
      title: `${payload.from.name} → ${payload.to.name}`,
      species: payload.to,
      shiny: payload.pet?.shiny,
      desc: payload.to.description,
      metaTags: [snap?.rarityMeta?.[payload.to.rarity]?.label || payload.to.rarity]
    });
  }
});

window.pocketDesk.onSwitchTab((tab) => switchTab(tab));

window.pocketDesk.getState().then((data) => {
  snap = data;
  renderActiveTab();
});
