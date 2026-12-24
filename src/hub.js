let snap = null;
let activeTab = 'incubator';
let activeBreederSubtab = 'daily';
let activeCasinoSubtab = 'slots';
let activePoffinSubtab = 'kitchen';
let activeBagPocket = 'all';
let selectedBagKey = null;
let selectedBagTargetUid = null;
let bagShowEmpty = false;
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
let lastBagKey = '';
let lastCasinoKey = '';
let lastPoffinKey = '';
let selectedWorldRegionId = null;
let hoveredWorldRegionId = null;
let lastWorldKey = '';
let lastIncubatorLayoutKey = '';
let poffinBowl = [];
const poffinCook = {
  active: false,
  berryIds: [],
  startedAt: 0,
  durationMs: 16000,
  dir: 1, // 1 = clockwise, -1 = counter-clockwise
  nextFlipAt: 0,
  speed: 52, // 0..100 (38..68 is sweet spot)
  angle: 0,
  lastPtrAngle: null,
  goodTicks: 0,
  totalTicks: 0,
  rafId: null
};
let lastSettingsKey = '';

const pastureActors = new Map();
const gymActors = new Map();
let pastureLoopStarted = false;

const POKEBALL_ICON = '../sprites/items/poke-ball.png';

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

function formatWeightKg(weightHg) {
  const kg = Math.max(0.1, (typeof weightHg === 'number' ? weightHg : 100) / 10);
  return `${kg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
}

function getWeightClassLabel(weightHg) {
  const kg = (typeof weightHg === 'number' ? weightHg : 100) / 10;
  if (kg < 3) return 'Plume';
  if (kg < 20) return 'Léger';
  if (kg < 90) return 'Moyen';
  if (kg < 300) return 'Lourd';
  return 'Colosse';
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
  document.querySelectorAll('.nav-btn, #btn-header-options').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  document.querySelector('.content')?.classList.toggle('casino-vip-bg', tabName === 'casino');
  lastDexKey = '';
  lastCollectionKey = '';
  lastDaycareKey = '';
  lastGymKey = '';
  lastEvoKey = '';
  lastShopKey = '';
  lastBagKey = '';
  lastCasinoKey = '';
  lastPoffinKey = '';
  lastIncubatorLayoutKey = '';
  lastSettingsKey = '';
  if (snap) renderActiveTab();
}

function renderReserveLockBtn(shopKind, slotIdx, reserved, disabled) {
  const icon = reserved
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7zm3 9.7V18h-2v-1.3a1.8 1.8 0 1 1 2 0z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 10h-1V7a4 4 0 0 0-7.8-1.2l1.9.6A2 2 0 0 1 14 7v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-4 6.7V18h-2v-1.3a1.8 1.8 0 1 1 2 0z" fill="currentColor"/></svg>';
  const title = reserved
    ? 'Réservé (protégé contre la rotation) — cliquer pour libérer'
    : 'Réserver cet article pour bloquer sa rotation';
  return `<button class="btn-reserve-lock ${reserved ? 'active' : ''}" data-reserve-shop="${shopKind}" data-reserve-slot="${slotIdx}" title="${title}" ${disabled ? 'disabled' : ''}>${icon}</button>`;
}

function switchBagPocket(pocket) {
  activeBagPocket = pocket;
  document.querySelectorAll('.bag-pocket-tab').forEach((b) => b.classList.toggle('active', b.dataset.bagPocket === pocket));
  const chassis = document.getElementById('bag-chassis');
  if (chassis) {
    chassis.dataset.pocket = pocket;
    chassis.classList.remove('pocket-pop');
    void chassis.offsetWidth;
    chassis.classList.add('pocket-pop');
    setTimeout(() => chassis.classList.remove('pocket-pop'), 210);
  }
  lastBagKey = '';
  if (snap) renderBag(true);
}

function switchBreederSubtab(name) {
  activeBreederSubtab = name;
  document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.breeder === name));
  document.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `breeder-${name}`));
  lastShopKey = '';
  if (snap) renderShop(true);
}

function switchCasinoSubtab(name) {
  activeCasinoSubtab = name;
  document.querySelectorAll('[data-casino-sub]').forEach((b) => b.classList.toggle('active', b.dataset.casinoSub === name));
  document.querySelectorAll('#tab-casino .subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `casino-sub-${name}`));
  lastCasinoKey = '';
  if (snap) renderCasino(true);
}

// --- Modal ---
function showRevealModal({ title, badge, species, fromSpecies, shiny, desc, metaTags }) {
  document.getElementById('modal-badge').textContent = badge;
  document.getElementById('modal-title').innerHTML = `${shinyBadge(shiny)}${title}`;
  document.getElementById('modal-desc').textContent = desc || '';
  const img = document.getElementById('modal-sprite');
  img.src = shiny ? (species.shinySpriteUrl || species.spriteUrl) : species.spriteUrl;
  img.className = `pixel ${shiny ? (species.hasDedicatedShiny ? 'shiny-img' : 'shiny-fallback-img') : ''}`;
  const typeHtml = fromSpecies
    ? `<span class="modal-type-transition">${renderTypeBadges(fromSpecies)}<span class="modal-type-arrow">→</span>${renderTypeBadges(species)}</span>`
    : renderTypeBadges(species);
  document.getElementById('modal-meta').innerHTML =
    (metaTags || []).map((t) => `<span class="rarity-tag" style="background:#e2e8f0;color:#1e293b;">${t}</span>`).join('') +
    typeHtml;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

let activeClueBubble = null;
let activeClueTimer = null;
function showInlineClueBubble(anchorEl, message) {
  if (activeClueBubble) {
    activeClueBubble.remove();
    activeClueBubble = null;
  }
  clearTimeout(activeClueTimer);
  const bubble = document.createElement('div');
  bubble.className = 'inline-clue-bubble';
  bubble.textContent = message;
  document.body.appendChild(bubble);

  const rect = anchorEl.getBoundingClientRect();
  const cx = Math.max(125, Math.min(window.innerWidth - 125, rect.left + rect.width / 2));
  const topY = Math.max(54, rect.top - 10);
  bubble.style.left = `${Math.round(cx)}px`;
  bubble.style.top = `${Math.round(topY)}px`;

  activeClueBubble = bubble;
  activeClueTimer = setTimeout(() => {
    bubble.style.opacity = '0';
    setTimeout(() => {
      if (activeClueBubble === bubble) activeClueBubble = null;
      bubble.remove();
    }, 260);
  }, 2700);
}

document.getElementById('btn-close-modal').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.add('hidden');
});

// --- Reusable Confirmation Modal for Irreversible Actions (Releases, Branching Evos, Galar Pairing) ---
let confirmResolver = null;
function closeConfirmModal(answer) {
  document.getElementById('confirm-overlay')?.classList.add('hidden');
  if (confirmResolver) {
    const fn = confirmResolver;
    confirmResolver = null;
    fn(Boolean(answer));
  }
}

document.getElementById('btn-confirm-cancel')?.addEventListener('click', () => closeConfirmModal(false));
document.getElementById('btn-confirm-ok')?.addEventListener('click', () => closeConfirmModal(true));
document.getElementById('confirm-overlay')?.addEventListener('click', (e) => {
  if (e.target.id === 'confirm-overlay') closeConfirmModal(false);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && confirmResolver) closeConfirmModal(false);
});

function confirmAction({
  badge = 'ACTION DÉFINITIVE',
  title = 'Confirmer cette action ?',
  message = '',
  warning = '',
  spriteUrl = null,
  confirmLabel = 'Confirmer',
  danger = true
}) {
  return new Promise((resolve) => {
    if (confirmResolver) closeConfirmModal(false);
    confirmResolver = resolve;

    const badgeEl = document.getElementById('confirm-badge');
    const spriteWrap = document.getElementById('confirm-sprite-wrap');
    const spriteImg = document.getElementById('confirm-sprite');
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const warnEl = document.getElementById('confirm-warning');
    const okBtn = document.getElementById('btn-confirm-ok');

    badgeEl.textContent = badge;
    badgeEl.className = `modal-badge ${danger ? 'confirm-badge-danger' : 'confirm-badge-info'}`;
    titleEl.textContent = title;
    msgEl.textContent = message;

    if (spriteUrl) {
      spriteImg.src = spriteUrl;
      spriteWrap.classList.remove('hidden');
    } else {
      spriteImg.src = '';
      spriteWrap.classList.add('hidden');
    }

    if (warning) {
      warnEl.textContent = warning;
      warnEl.classList.remove('hidden');
    } else {
      warnEl.textContent = '';
      warnEl.classList.add('hidden');
    }

    okBtn.textContent = confirmLabel;
    okBtn.className = danger ? 'btn-danger' : 'btn-accent';

    document.getElementById('confirm-overlay').classList.remove('hidden');
  });
}

function getVoyageTerms(regionId) {
  const t = snap?.voyageTermsByRegion?.[regionId];
  if (t) return t;
  return { cost: snap?.voyageCost || 250, durationMin: snap?.voyageDurationMin || 10, isLocal: false };
}

async function confirmEvolutionIfBranching(petUid, targetSpeciesId) {
  const pet = (snap?.pets || []).find((p) => p.uid === petUid);
  if (!pet) return true;
  const evos = pet.evolutionsChecked || [];
  const chosen = evos.find((e) => e.to === targetSpeciesId) || evos[0];
  if (!chosen) return true;
  const isBranching = evos.length > 1;
  const isVoyage = Boolean(chosen.region);
  if (!isBranching && !isVoyage) return true;

  const targetSp = (snap?.creatures || []).find((c) => c.id === chosen.to);
  const petName = pet.nickname || pet.species?.name || 'Ce Pokémon';
  const targetName = targetSp?.name || chosen.to;
  const rName = chosen.region ? (snap?.regionVoyageMeta?.[chosen.region]?.name || chosen.region) : null;
  const vTerms = chosen.region ? getVoyageTerms(chosen.region) : null;
  const itemObj = chosen.item ? [...(snap?.evolutionItems || [])].find((it) => it.id === chosen.item) : null;

  const costNotes = [];
  if (itemObj) costNotes.push(`consomme 1 ${itemObj.name}`);
  if (rName && vTerms) {
    if (vTerms.isLocal) costNotes.push(`sur place à ${rName} : 0 ₽ & immédiat`);
    else costNotes.push(`billet de ${vTerms.cost} ₽ (${vTerms.durationMin} min vers ${rName})`);
  }

  return confirmAction({
    badge: rName ? (vTerms?.isLocal ? `ÉVOLUTION LOCALE • ${rName.toUpperCase()}` : `VOYAGE ${rName.toUpperCase()}`) : 'CHOIX D’ÉVOLUTION',
    title: `${petName} → ${targetName}`,
    message: rName
      ? (vTerms?.isLocal
        ? `Tu es déjà à ${rName} ! Faire évoluer immédiatement ${petName} en ${targetName} (0 ₽) ?`
        : `Envoyer ${petName} en voyage vers ${rName} pour évoluer définitivement en ${targetName} ?`)
      : `Faire évoluer définitivement ${petName} en ${targetName} ? (Ce Pokémon a plusieurs évolutions possibles.)`,
    warning: costNotes.length > 0 ? `Action irréversible (${costNotes.join(' + ')}).` : 'Cette évolution est définitive.',
    spriteUrl: targetSp ? (pet.shiny ? (targetSp.shinySpriteUrl || targetSp.spriteUrl) : targetSp.spriteUrl) : null,
    confirmLabel: rName ? (vTerms?.isLocal ? 'Évoluer sur place (0 ₽)' : `Partir (${vTerms.cost} ₽)`) : 'Faire évoluer',
    danger: false
  });
}

function formatMegaRemaining(ms) {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

// --- Sidebar ---
function renderSidebar() {
  const s = snap.state;
  document.getElementById('stat-coins').textContent = `${s.coins.toLocaleString('fr-FR')} ₽`;
  document.getElementById('stat-inputs').textContent = (s.totalClicks + s.totalKeys).toLocaleString('fr-FR');
  document.getElementById('stat-hatched').textContent = s.totalHatched;
  document.getElementById('stat-stage').textContent = s.maxStage;
  const regEl = document.getElementById('stat-region');
  if (regEl && snap.worldMap?.currentRegion) {
    regEl.textContent = snap.worldMap.currentRegion.name;
  }

  if (snap.timeInfo) {
    document.getElementById('time-pill').textContent = `${snap.timeInfo.label} (${String(snap.timeInfo.hour).padStart(2, '0')}h)`;
  }

  const megaPill = document.getElementById('sidebar-mega-pill');
  const activeMega = snap.megaStatus?.active;
  if (megaPill) {
    if (activeMega) {
      const rem = Math.max(0, activeMega.expiresAt - Date.now());
      megaPill.classList.remove('hidden');
      megaPill.innerHTML = `
        <img class="pixel" src="${activeMega.spriteUrl || ''}" alt="${activeMega.megaName}" />
        <div class="sidebar-mega-info">
          <div class="sidebar-mega-title">MÉGA • <span id="sidebar-mega-timer">${formatMegaRemaining(rem)}</span></div>
          <div class="sidebar-mega-name">${activeMega.megaName}</div>
          <div class="sidebar-mega-perks">+35% ₽/XP • +1 pas • +50% Loot</div>
        </div>
      `;
    } else {
      megaPill.classList.add('hidden');
      megaPill.innerHTML = '';
    }
  }
}

// --- Tab 1: Incubator ---
function renderIncubator() {
  const { state, eggCatalog, eggSprites, limits } = snap;
  document.getElementById('badge-hatch-power').textContent = `Pas : +${limits.hatchPower} / action`;
  document.getElementById('badge-shiny-rate').textContent = `Shiny : ${Math.round(limits.shinyChance * 100)}%`;

  document.getElementById('opt-auto-hatch').checked = state.settings?.autoHatchEggs !== false;
  document.getElementById('opt-auto-hatch-order').value = state.settings?.autoHatchOrder || 'rarest';

  const slotsEl = document.getElementById('incubator-slots');
  const fr = snap.fossilReviver || { status: 'idle', progress: 0, requiredSteps: 0, pct: 0, ready: false };
  const fossilSig = `${fr.status}:${fr.fossil1Id || ''}:${fr.fossil2Id || ''}:${Boolean(fr.ready)}`;
  const layoutKey = `${limits.maxIncubatorSlots}|` + Array.from({ length: limits.maxIncubatorSlots }, (_, i) => {
    const e = state.incubators[i];
    return e ? `${e.uid}:${e.eggType}:${e.progress >= e.requiredSteps}` : 'empty';
  }).join(',') + `|F:${fossilSig}`;

  if (layoutKey !== lastIncubatorLayoutKey) {
    lastIncubatorLayoutKey = layoutKey;
    let html = '';

    for (let i = 0; i < limits.maxIncubatorSlots; i++) {
      const egg = state.incubators[i];
      if (egg) {
        const def = eggCatalog[egg.eggType];
        const pct = Math.min(100, Math.floor((egg.progress / egg.requiredSteps) * 100));
        const ready = egg.progress >= egg.requiredSteps;
        html += `
          <div class="incubator-card rarity-${def.rarity} ${ready ? 'ready' : 'active-pod'}" data-inc-slot="${i}">
            <div class="inc-top-meta">
              <span class="inc-unit-tag"><span class="inc-led"></span>UNITÉ #0${i + 1}</span>
              <span class="rarity-tag" style="${rarityStyle(def.rarity)}">${snap.rarityMeta[def.rarity].label}</span>
            </div>
            <div class="inc-dome-assembly">
              <div class="inc-dome-crown" aria-hidden="true">
                <span class="inc-crown-vent"></span>
                <span class="inc-crown-led"></span>
                <span class="inc-crown-vent"></span>
              </div>
              <div class="inc-dome-glass">
                <div class="inc-dome-glare" aria-hidden="true"></div>
                <div class="inc-scanlines" aria-hidden="true"></div>
                <div class="inc-motes" aria-hidden="true">
                  <span class="mote m1"></span>
                  <span class="mote m2"></span>
                  <span class="mote m3"></span>
                  <span class="mote m4"></span>
                  <span class="mote m5"></span>
                </div>
                <div class="inc-energy-glow" aria-hidden="true"></div>
                <div class="inc-egg-stage">
                  <img src="${eggSprites[egg.eggType] || ''}" class="egg-sprite pixel" alt="${def.name}" />
                </div>
                <div class="inc-dome-back-rim" aria-hidden="true"></div>
              </div>
              <div class="inc-dome-pedestal" aria-hidden="true">
                <div class="inc-pedestal-top">
                  <div class="inc-pedestal-ring"></div>
                </div>
                <div class="inc-pedestal-skirt">
                  <div class="inc-pedestal-band"></div>
                </div>
              </div>
              <div class="inc-floor-shadow" aria-hidden="true"></div>
            </div>
            <div class="inc-base">
              <div class="inc-egg-title-row">
                <strong>${def.name}</strong>
                <span class="inc-pct-readout">${pct}%</span>
              </div>
              <div class="inc-progress-track">
                <div class="inc-progress-fill" style="width:${pct}%"></div>
              </div>
              <div class="inc-steps-row">
                <span class="inc-steps-val">${egg.progress.toLocaleString('fr-FR')} / ${egg.requiredSteps.toLocaleString('fr-FR')} pas</span>
                <span>${ready ? 'PRÊT !' : 'INCUBATION'}</span>
              </div>
              ${ready
                ? `<button class="btn-hatch-ready" data-hatch="${egg.uid}">Faire éclore !</button>`
                : `<div class="inc-status-pill">Incubation en cours...</div>`
              }
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="incubator-card empty" data-inc-slot="${i}">
            <div class="inc-top-meta">
              <span class="inc-unit-tag"><span class="inc-led led-standby"></span>UNITÉ #0${i + 1}</span>
              <span class="inc-standby-chip">VEILLE</span>
            </div>
            <div class="inc-dome-assembly">
              <div class="inc-dome-crown crown-standby" aria-hidden="true">
                <span class="inc-crown-vent"></span>
                <span class="inc-crown-led"></span>
                <span class="inc-crown-vent"></span>
              </div>
              <div class="inc-dome-glass chamber-empty">
                <div class="inc-dome-glare" aria-hidden="true"></div>
                <div class="inc-scanlines" aria-hidden="true"></div>
                <div class="inc-empty-reticle"></div>
                <div class="inc-dome-back-rim" aria-hidden="true"></div>
              </div>
              <div class="inc-dome-pedestal pedestal-empty" aria-hidden="true">
                <div class="inc-pedestal-top">
                  <div class="inc-pedestal-ring"></div>
                </div>
                <div class="inc-pedestal-skirt">
                  <div class="inc-pedestal-band"></div>
                </div>
              </div>
              <div class="inc-floor-shadow" aria-hidden="true"></div>
            </div>
            <div class="inc-base">
              <div class="inc-egg-title-row">
                <strong style="color:#94a3b8;">Capsule libre</strong>
                <span class="inc-pct-readout" style="color:#64748b;">--%</span>
              </div>
              <div class="inc-steps-row" style="justify-content:center;">
                <span>Choisis un œuf dans le sac ci-dessous</span>
              </div>
            </div>
          </div>
        `;
      }
    }

    // Add the Fossil DNA Revival Capsule right alongside the Egg Capsules (same 3D dome, distinct DNA glow!)
    if (fr.status === 'reviving') {
      const isGalar = Boolean(fr.fossil2Id);
      const podCls = fr.ready
        ? 'fossil-pod ready'
        : (isGalar ? 'fossil-pod fossil-galar-reviving active-pod' : 'fossil-pod fossil-reviving active-pod');
      const chipLabel = isGalar ? 'CHIMÈRE GALAR' : 'ADN FOSSILE';
      const titleLabel = isGalar
        ? `${fr.fossil1?.name?.replace('Fossile ', '') || ''} + ${fr.fossil2?.name?.replace('Fossile ', '') || ''}`
        : (fr.fossil1?.name || 'Fossile');
      const stageImg = isGalar
        ? `<div class="fossil-duo-stage">
             <img src="${fr.fossil1?.spriteUrl || ''}" class="fossil-sprite-in-dome pixel" alt="" />
             <span class="fossil-duo-plus">+</span>
             <img src="${fr.fossil2?.spriteUrl || ''}" class="fossil-sprite-in-dome pixel" alt="" />
           </div>`
        : `<img src="${fr.fossil1?.spriteUrl || ''}" class="fossil-sprite-in-dome pixel" alt="" />`;

      html += `
        <div class="incubator-card ${podCls}" data-fossil-pod="1">
          <div class="inc-top-meta">
            <span class="inc-unit-tag"><span class="inc-led"></span>MACHINE ADN</span>
            <span class="rarity-tag" style="background:rgba(20,184,166,0.18);color:#5eead4;border:1px solid rgba(45,212,191,0.6);">${chipLabel}</span>
          </div>
          <div class="inc-dome-assembly">
            <div class="inc-dome-crown" aria-hidden="true">
              <span class="inc-crown-vent"></span>
              <span class="inc-crown-led"></span>
              <span class="inc-crown-vent"></span>
            </div>
            <div class="inc-dome-glass">
              <div class="inc-dome-glare" aria-hidden="true"></div>
              <div class="inc-scanlines" aria-hidden="true"></div>
              <div class="inc-motes" aria-hidden="true">
                <span class="mote m1"></span>
                <span class="mote m2"></span>
                <span class="mote m3"></span>
                <span class="mote m4"></span>
                <span class="mote m5"></span>
              </div>
              <div class="inc-energy-glow" aria-hidden="true"></div>
              <div class="inc-egg-stage">${stageImg}</div>
              <div class="inc-dome-back-rim" aria-hidden="true"></div>
            </div>
            <div class="inc-dome-pedestal" aria-hidden="true">
              <div class="inc-pedestal-top"><div class="inc-pedestal-ring"></div></div>
              <div class="inc-pedestal-skirt"><div class="inc-pedestal-band"></div></div>
            </div>
            <div class="inc-floor-shadow" aria-hidden="true"></div>
          </div>
          <div class="inc-base">
            <div class="inc-egg-title-row">
              <strong>${titleLabel}</strong>
              <span class="inc-pct-readout">${fr.pct}%</span>
            </div>
            <div class="inc-progress-track">
              <div class="inc-progress-fill" style="width:${fr.pct}%"></div>
            </div>
            <div class="inc-steps-row">
              <span class="inc-steps-val">${(fr.progress || 0).toLocaleString('fr-FR')} / ${(fr.requiredSteps || 0).toLocaleString('fr-FR')} pas</span>
              <span>${fr.ready ? 'PRÊT !' : 'RÉGÉNÉRATION'}</span>
            </div>
            ${fr.ready
              ? `<button class="btn-hatch-ready" id="btn-claim-fossil">Extraire le Pokémon !</button>`
              : `<div class="inc-status-pill">Reconstruction ADN en cours...</div>`
            }
          </div>
        </div>
      `;
    } else if (fr.status === 'awaiting_pair') {
      const needTxt = fr.needsPart === 'bottom'
        ? 'Insère un 2ᵉ fossile Bas (Dragon ou Aileron) pour lancer la machine !'
        : 'Insère un 2ᵉ fossile Haut (Oiseau ou Poisson) pour lancer la machine !';
      html += `
        <div class="incubator-card fossil-pod fossil-awaiting active-pod" data-fossil-pod="1">
          <div class="inc-top-meta">
            <span class="inc-unit-tag"><span class="inc-led"></span>MACHINE ADN</span>
            <span class="rarity-tag" style="background:rgba(168,85,247,0.22);color:#e9d5ff;border:1px solid rgba(192,132,252,0.7);">GALAR 1/2</span>
          </div>
          <div class="inc-dome-assembly">
            <div class="inc-dome-crown" aria-hidden="true">
              <span class="inc-crown-vent"></span>
              <span class="inc-crown-led"></span>
              <span class="inc-crown-vent"></span>
            </div>
            <div class="inc-dome-glass">
              <div class="inc-dome-glare" aria-hidden="true"></div>
              <div class="inc-scanlines" aria-hidden="true"></div>
              <div class="inc-motes" aria-hidden="true">
                <span class="mote m1"></span>
                <span class="mote m2"></span>
                <span class="mote m3"></span>
              </div>
              <div class="inc-energy-glow" aria-hidden="true"></div>
              <div class="inc-egg-stage">
                <div class="fossil-duo-stage">
                  <img src="${fr.fossil1?.spriteUrl || ''}" class="fossil-sprite-in-dome pixel" alt="" />
                  <span class="fossil-duo-plus">+ ?</span>
                </div>
              </div>
              <div class="inc-dome-back-rim" aria-hidden="true"></div>
            </div>
            <div class="inc-dome-pedestal" aria-hidden="true">
              <div class="inc-pedestal-top"><div class="inc-pedestal-ring"></div></div>
              <div class="inc-pedestal-skirt"><div class="inc-pedestal-band"></div></div>
            </div>
            <div class="inc-floor-shadow" aria-hidden="true"></div>
          </div>
          <div class="inc-base">
            <div class="inc-egg-title-row">
              <strong>${fr.fossil1?.name || 'Demi-fossile'}</strong>
              <span class="inc-pct-readout" style="color:#e9d5ff;">1/2</span>
            </div>
            <div class="fossil-pair-prompt">${needTxt}</div>
            <button class="fossil-cancel-btn" id="btn-cancel-fossil">Retirer le fossile</button>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="incubator-card fossil-pod empty" data-fossil-pod="1">
          <div class="inc-top-meta">
            <span class="inc-unit-tag"><span class="inc-led led-standby"></span>MACHINE ADN</span>
            <span class="inc-standby-chip" style="border-color:#0f766e;color:#5eead4;">FOSSILES</span>
          </div>
          <div class="inc-dome-assembly">
            <div class="inc-dome-crown crown-standby" aria-hidden="true">
              <span class="inc-crown-vent"></span>
              <span class="inc-crown-led"></span>
              <span class="inc-crown-vent"></span>
            </div>
            <div class="inc-dome-glass chamber-empty">
              <div class="inc-dome-glare" aria-hidden="true"></div>
              <div class="inc-scanlines" aria-hidden="true"></div>
              <div class="inc-empty-reticle" style="border-color:rgba(45,212,191,0.45);"></div>
              <div class="inc-dome-back-rim" aria-hidden="true"></div>
            </div>
            <div class="inc-dome-pedestal pedestal-empty" aria-hidden="true">
              <div class="inc-pedestal-top"><div class="inc-pedestal-ring"></div></div>
              <div class="inc-pedestal-skirt"><div class="inc-pedestal-band"></div></div>
            </div>
            <div class="inc-floor-shadow" aria-hidden="true"></div>
          </div>
          <div class="inc-base">
            <div class="inc-egg-title-row">
              <strong style="color:#99f6e4;">Résurrection ADN</strong>
              <span class="inc-pct-readout" style="color:#64748b;">--%</span>
            </div>
            <div class="inc-steps-row" style="justify-content:center;">
              <span>Insère un Fossile ci-dessous</span>
            </div>
          </div>
        </div>
      `;
    }

    slotsEl.innerHTML = html;

    slotsEl.querySelectorAll('[data-hatch]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pocketDesk.hatchEgg(btn.dataset.hatch);
        if (!res.ok) showToast(res.error);
      });
    });

    document.getElementById('btn-claim-fossil')?.addEventListener('click', async () => {
      const res = await window.pocketDesk.claimRevivedFossil();
      if (!res.ok) showToast(res.error);
    });

    document.getElementById('btn-cancel-fossil')?.addEventListener('click', async () => {
      const res = await window.pocketDesk.cancelPendingFossil();
      if (!res.ok) showToast(res.error);
      else showToast('Fossile remis dans ton Sac.');
    });
  } else {
    // Smooth in-place progress update so glass motes & egg/fossil bobbing never reset on keypresses
    for (let i = 0; i < limits.maxIncubatorSlots; i++) {
      const egg = state.incubators[i];
      if (!egg) continue;
      const card = slotsEl.querySelector(`[data-inc-slot="${i}"]`);
      if (!card) continue;
      const pct = Math.min(100, Math.floor((egg.progress / egg.requiredSteps) * 100));
      const pctEl = card.querySelector('.inc-pct-readout');
      const fillEl = card.querySelector('.inc-progress-fill');
      const stepsEl = card.querySelector('.inc-steps-val');
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (stepsEl) stepsEl.textContent = `${egg.progress.toLocaleString('fr-FR')} / ${egg.requiredSteps.toLocaleString('fr-FR')} pas`;
    }
    if (fr.status === 'reviving') {
      const fCard = slotsEl.querySelector('[data-fossil-pod="1"]');
      if (fCard) {
        const pctEl = fCard.querySelector('.inc-pct-readout');
        const fillEl = fCard.querySelector('.inc-progress-fill');
        const stepsEl = fCard.querySelector('.inc-steps-val');
        if (pctEl) pctEl.textContent = `${fr.pct}%`;
        if (fillEl) fillEl.style.width = `${fr.pct}%`;
        if (stepsEl) stepsEl.textContent = `${(fr.progress || 0).toLocaleString('fr-FR')} / ${(fr.requiredSteps || 0).toLocaleString('fr-FR')} pas`;
      }
    }
  }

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

  // Fossils Inventory Grid (right below Sac d'Œufs)
  const fossilEl = document.getElementById('fossil-inventory');
  const fossilCountEl = document.getElementById('fossil-inv-count');
  if (fossilEl) {
    const ownedFossils = (snap.fossils || []).filter((f) => (state.itemInventory?.[f.id] || 0) > 0);
    const totalOwnedFossils = ownedFossils.reduce((acc, f) => acc + (state.itemInventory?.[f.id] || 0), 0);
    if (fossilCountEl) fossilCountEl.textContent = `(${totalOwnedFossils})`;

    if (ownedFossils.length === 0) {
      fossilEl.innerHTML = `<div class="muted small" style="grid-column:1/-1;">Aucun Fossile en stock — trouve-les via le Ramassage sur le bureau, les Boss de Route, l’Éleveur ou le Casino !</div>`;
    } else {
      fossilEl.innerHTML = ownedFossils.map((f) => {
        const qty = state.itemInventory?.[f.id] || 0;
        const isPairMatch = fr.status === 'awaiting_pair' && f.galarPart === fr.needsPart;
        const canInsert = (fr.status === 'idle') || isPairMatch;
        const partPill = f.galarPart === 'top'
          ? '<span class="fossil-part-pill part-top">Galar Haut</span>'
          : (f.galarPart === 'bottom'
            ? '<span class="fossil-part-pill part-bottom">Galar Bas</span>'
            : '<span class="fossil-part-pill part-classic">Classique</span>');
        const btnLabel = isPairMatch
          ? 'Combiner (2/2)'
          : (f.galarPart ? 'Insérer (1/2)' : 'Régénérer');
        return `
          <div class="egg-inv-card ${isPairMatch ? 'fossil-highlight' : ''}">
            <img src="${f.spriteUrl || ''}" class="pixel" alt="${f.name}" />
            <div style="flex:1; min-width:0;">
              <div style="font-weight:700; font-size:12.5px;">${f.name}${partPill}</div>
              <div class="muted small">Stock : <strong>${qty}</strong> • ${f.steps.toLocaleString('fr-FR')} pas</div>
            </div>
            <button class="${isPairMatch ? 'btn-accent' : 'btn-mini'}" data-insert-fossil="${f.id}" ${canInsert ? '' : 'disabled'}>${btnLabel}</button>
          </div>
        `;
      }).join('');

      fossilEl.querySelectorAll('[data-insert-fossil]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const fId = btn.dataset.insertFossil;
          if (fr.status === 'awaiting_pair') {
            const f2 = (snap.fossils || []).find((x) => x.id === fId);
            const ok = await confirmAction({
              badge: 'ASSEMBLAGE GALAR (2/2)',
              title: `Combiner ${fr.fossil1?.name || 'Fossile'} + ${f2?.name || 'Fossile'} ?`,
              message: 'Les 2 demi-fossiles de Galar seront définitivement assemblés pour lancer la régénération de cette chimère.',
              spriteUrl: f2?.spriteUrl || null,
              confirmLabel: 'Combiner & Lancer',
              danger: false
            });
            if (!ok) return;
          }
          const res = await window.pocketDesk.insertFossil(fId);
          if (!res.ok) showToast(res.error);
          else if (res.status === 'awaiting_pair') {
            showToast(res.needsPart === 'bottom'
              ? 'Demi-fossile inséré (1/2) ! Ajoute un Fossile Dragon ou Aileron pour démarrer la machine.'
              : 'Demi-fossile inséré (1/2) ! Ajoute un Fossile Oiseau ou Poisson pour démarrer la machine.');
          } else {
            showToast('Résurrection ADN lancée ! Tes clics et touches clavier reconstruisent le Pokémon.');
          }
        });
      });
    }
  }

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
  const quickFlavorIds = ['cheri-berry', 'chesto-berry', 'pecha-berry', 'rawst-berry', 'aspear-berry', 'sitrus-berry'];
  const quickBerries = quickFlavorIds
    .map((id) => (snap.berries || []).find((b) => b.id === id))
    .filter(Boolean);
  const combinedCare = [...(snap.trainingItems || []), ...quickBerries];

  itemsGrid.innerHTML = combinedCare.map((it) => {
    const owned = snap.state.itemInventory?.[it.id] || 0;
    const isBerry = it.category === 'berry';
    const canUse = target && (owned > 0 || snap.state.coins >= it.cost);
    const btnLabel = owned > 0 ? `Donner (Sac : ${owned})` : `Donner (${it.cost} ₽)`;
    let tasteBadge = '';
    if (isBerry && target?.natureInfo) {
      const n = target.natureInfo;
      const fl = it.flavors || {};
      const likeP = n.likes ? (fl[n.likes] || 0) : 0;
      const disP = n.dislikes ? (fl[n.dislikes] || 0) : 0;
      if (likeP > 0 && likeP >= disP) tasteBadge = '<span class="taste-pill" style="background:#16a34a;">Adore !</span>';
      else if (disP > 0 && disP > likeP) tasteBadge = '<span class="taste-pill" style="background:#dc2626;">Grimace</span>';
    }
    return `
      <div class="item-card">
        <div class="item-top">
          <img class="pixel" src="${it.spriteUrl}" alt="" />
          <div>
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <strong style="font-size:12.5px;">${it.name}</strong>
              ${tasteBadge}
            </div>
            <div class="muted" style="font-size:11px;">${it.description}</div>
          </div>
        </div>
        <button class="btn-accent" style="width:100%;" data-use-train="${it.id}" data-is-berry="${isBerry ? '1' : '0'}" ${canUse ? '' : 'disabled'}>${btnLabel}</button>
      </div>
    `;
  }).join('');

  itemsGrid.querySelectorAll('[data-use-train]').forEach((b) => b.addEventListener('click', async () => {
    if (!target) return;
    if (b.dataset.isBerry === '1') {
      const res = await window.pocketDesk.feedBerry(target.uid, b.dataset.useTrain, true);
      if (res.ok) {
        showToast(`${res.berry.name} : +${res.energyGained} Énergie, +${res.happinessGained} Bonheur — ${res.tasteNote}`);
      } else {
        showToast(res.error);
      }
      return;
    }
    const res = await window.pocketDesk.useTrainingItem(target.uid, b.dataset.useTrain, true);
    if (res.ok) {
      const lvlMsg = res.levelsGained > 0 ? ` (+${res.levelsGained} Niv.)` : '';
      showToast(`${res.item.name} utilisé sur ${target.nickname || target.species.name}${lvlMsg}`);
    } else {
      showToast(res.error);
    }
  }));
}

function renderDormitoryAndVoyages() {
  const maxBeds = snap.limits?.maxRestBeds || 1;
  const bedPets = (snap.pets || []).filter((p) => p.inBed);
  const countEl = document.getElementById('dorm-beds-count');
  if (countEl) countEl.textContent = `${bedPets.length} / ${maxBeds} lit${maxBeds > 1 ? 's' : ''}`;
  const autoRestOn = Boolean(snap.state.settings?.autoRestEnabled);
  const autoSwapOn = snap.state.settings?.autoRestAllowTeamSwap !== false;
  const autoDormBtn = document.getElementById('btn-toggle-autorest-dorm');
  if (autoDormBtn) {
    autoDormBtn.classList.toggle('active', autoRestOn);
    autoDormBtn.textContent = autoRestOn ? 'Repos Auto : ON' : 'Repos Auto : OFF';
  }
  const autoSwapDormBtn = document.getElementById('btn-toggle-autoswap-dorm');
  if (autoSwapDormBtn) {
    autoSwapDormBtn.classList.toggle('active', autoSwapOn);
    autoSwapDormBtn.textContent = autoSwapOn ? 'Swap PC : ON' : 'Swap PC : OFF';
  }

  const tuckSel = document.getElementById('dorm-tuck-select');
  const tuckBtn = document.getElementById('btn-dorm-tuck');
  const buyBedBtn = document.getElementById('btn-dorm-buy-bed');
  if (tuckSel && tuckBtn) {
    const candidates = (snap.pets || [])
      .filter((p) => !p.inBed && !p.voyage)
      .sort((a, b) => (a.energy ?? 100) - (b.energy ?? 100) || Number(b.inTeam) - Number(a.inTeam));
    tuckSel.innerHTML = candidates.length > 0
      ? candidates.map((p) => `<option value="${p.uid}">${p.nickname || p.species.name} — Énergie ${p.energy ?? 100}%</option>`).join('')
      : '<option value="">Aucun Pokémon disponible</option>';
    tuckBtn.disabled = candidates.length === 0 || bedPets.length >= maxBeds;
  }
  if (buyBedBtn) {
    buyBedBtn.classList.toggle('hidden', maxBeds >= 6);
  }

  const bedsGrid = document.getElementById('dorm-beds-grid');
  if (bedsGrid) {
    let html = '';
    for (let i = 0; i < 6; i++) {
      if (i < maxBeds) {
        const pet = bedPets[i];
        if (pet) {
          const e = pet.energy ?? 100;
          const eClass = e <= 0 ? 'energy-exhausted' : (e < 25 ? 'energy-tired' : 'energy-fresh');
          html += `
            <div class="dorm-bed-slot occupied">
              <div class="dorm-bed-visual">
                <img class="dorm-bed-bg" src="../sprites/items/rest-bed.svg" alt="" />
                <img class="dorm-bed-pet pixel" src="${pet.shiny ? (pet.species.shinySpriteUrl || pet.species.spriteUrl) : pet.species.spriteUrl}" alt="" />
                <span class="dorm-zzz">Zzz</span>
              </div>
              <strong style="font-size:12px;">${shinyBadge(pet.shiny)}${pet.nickname || pet.species.name}</strong>
              <div style="width:100%;">
                <div class="muted" style="font-size:10px; margin-bottom:2px;">Énergie : <strong>${e}%</strong></div>
                <div class="progress-track" style="height:6px;"><div class="progress-fill ${eClass}" style="width:${e}%"></div></div>
              </div>
              <button class="btn-mini" style="width:100%;" data-wake-bed="${pet.uid}">Réveiller</button>
            </div>
          `;
        } else {
          html += `
            <div class="dorm-bed-slot">
              <div class="dorm-bed-visual">
                <img class="dorm-bed-bg" src="../sprites/items/rest-bed.svg" alt="" />
              </div>
              <strong style="font-size:11.5px; color:#475569;">Lit #${i + 1} libre</strong>
              <span class="muted" style="font-size:10px;">Sélectionne un Pokémon ci-dessus</span>
            </div>
          `;
        }
      } else {
        html += `
          <div class="dorm-bed-slot locked">
            <div class="dorm-bed-visual" style="opacity:0.45;">
              <img class="dorm-bed-bg" src="../sprites/items/rest-bed.svg" alt="" />
            </div>
            <strong style="font-size:11px; color:#64748b;">Lit #${i + 1} verrouillé</strong>
            <button class="btn-mini" data-goto-buy-bed="1" style="font-size:10px;">Acheter chez l’Éleveur</button>
          </div>
        `;
      }
    }
    bedsGrid.innerHTML = html;
    bedsGrid.querySelectorAll('[data-wake-bed]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.toggleRestBed(b.dataset.wakeBed);
      if (res.ok) showToast('Pokémon réveillé et prêt !');
    }));
    bedsGrid.querySelectorAll('[data-goto-buy-bed]').forEach((b) => b.addEventListener('click', () => {
      switchTab('shop');
      switchBreederSubtab('eggs');
    }));
  }

  // Active Regional Voyages
  const voyPets = (snap.pets || []).filter((p) => p.voyage);
  const voyCard = document.getElementById('voyages-section-card');
  const voyList = document.getElementById('voyages-list');
  if (voyCard && voyList) {
    voyCard.classList.toggle('hidden', voyPets.length === 0);
    voyList.innerHTML = voyPets.map((p) => {
      const v = p.voyage;
      const ready = Date.now() >= v.arrivesAt;
      const remMs = Math.max(0, v.arrivesAt - Date.now());
      return `
        <div class="voyage-card ${ready ? 'ready' : ''}">
          <div class="voyage-sea-scene" aria-hidden="true">
            <div class="voyage-waves"></div>
            <div class="voyage-ferry-wrap">
              <span class="voyage-wake"></span>
              <img class="voyage-ferry pixel" src="../sprites/ui/voyage-ferry.png" alt="" />
            </div>
          </div>
          <div class="voyage-info" style="display:flex; align-items:center; gap:8px;">
            ${getSpriteTag(p.species, p.shiny, '', true)}
            <div>
              <div style="font-size:12px; font-weight:800; color:#0f172a;">
                ${p.nickname || p.species.name} → ${v.targetSpecies?.name || v.targetSpeciesId}
              </div>
              <div style="display:flex; align-items:center; gap:5px; margin-top:2px;">
                <span class="region-badge" style="background:${v.regionMeta?.color || '#0284c7'};">${v.regionMeta?.name || v.region}</span>
                <span class="voyage-timer-txt" data-voyage-timer="${v.arrivesAt}">${ready ? 'De retour !' : formatMegaRemaining(remMs)}</span>
              </div>
            </div>
          </div>
          <button class="${ready ? 'btn-accent' : 'btn-mini'} voyage-action-btn" data-claim-voyage="${p.uid}" ${ready ? '' : 'disabled'}>
            ${ready ? 'Accueillir & Évoluer' : 'En voyage...'}
          </button>
        </div>
      `;
    }).join('');
    voyList.querySelectorAll('[data-claim-voyage]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.claimRegionalVoyage(b.dataset.claimVoyage);
      if (!res.ok) showToast(res.error);
    }));
  }
}

function renderDaycare(force = false) {
  const list = snap.daycare || [];
  const bedSig = (snap.pets || []).filter((p) => p.inBed).map((p) => `${p.uid}:${p.energy}`).join(',');
  const voySig = (snap.pets || []).filter((p) => p.voyage).map((p) => `${p.uid}:${p.voyage.arrivesAt}:${p.voyage.ready}`).join(',');
  const sig = `${snap.limits?.maxRestBeds}|${Boolean(snap.state.settings?.autoRestEnabled)}|${snap.state.settings?.autoRestAllowTeamSwap !== false}|${bedSig}|${voySig}|` + list.map((p) => `${p.uid}:${p.speciesId}:${p.level}:${p.happiness}:${p.shiny}:${p.isNewDex}`).join('|');
  if (!force && sig === lastDaycareKey) return;
  lastDaycareKey = sig;

  ensurePastureLoop();
  renderDormitoryAndVoyages();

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
            ${p.title ? `<div class="title-pill-inline" style="--tcol:${p.title.color};" title="${p.title.markName} : ${p.title.bonusLabel}">${p.title.label}</div>` : ''}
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
    const uid = b.dataset.dcRelease;
    const pet = (snap?.daycare || []).find((p) => p.uid === uid);
    const pName = pet ? (pet.nickname || pet.species?.name || 'ce Pokémon') : 'ce Pokémon';
    const warns = [];
    if (pet?.shiny) warns.push('SHINY');
    if (pet?.title) warns.push(`Titré (${pet.title.label})`);
    if (pet?.isNewDex) warns.push('Nouveau Pokédex');
    if (['legendary', 'mythic'].includes(pet?.species?.rarity)) warns.push(snap?.rarityMeta?.[pet.species.rarity]?.label || 'Rare');
    const ok = await confirmAction({
      badge: 'RELÂCHER (PENSION)',
      title: `Relâcher ${pName} ?`,
      message: `Ce Pokémon quittera définitivement la Pension${pet?.sellValue ? ` (+${pet.sellValue} ₽)` : ''}.`,
      warning: warns.length > 0 ? `Attention : ${warns.join(' • ')} ! Cette action est irréversible.` : 'Cette action est définitive et irréversible.',
      spriteUrl: pet?.species ? (pet.shiny ? (pet.species.shinySpriteUrl || pet.species.spriteUrl) : pet.species.spriteUrl) : null,
      confirmLabel: 'Relâcher définitivement',
      danger: true
    });
    if (!ok) return;
    const res = await window.pocketDesk.releaseDaycarePet(uid);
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
  if (pet.voyage) {
    const v = pet.voyage;
    const ready = Date.now() >= v.arrivesAt;
    const remMs = Math.max(0, v.arrivesAt - Date.now());
    evoHtml = `
      <div class="voyage-card ${ready ? 'ready' : ''}" style="margin-top:4px;">
        <div class="voyage-sea-scene" aria-hidden="true">
          <div class="voyage-waves"></div>
          <div class="voyage-ferry-wrap">
            <span class="voyage-wake"></span>
            <img class="voyage-ferry pixel" src="../sprites/ui/voyage-ferry.png" alt="" />
          </div>
        </div>
        <div class="voyage-info">
          <span class="region-badge" style="background:${v.regionMeta?.color || '#0284c7'};">Voyage ${v.regionMeta?.name || v.region}</span>
          <div style="font-size:11.5px; font-weight:800; color:#0f172a; margin-top:3px;">→ ${v.targetSpecies?.name || v.targetSpeciesId}</div>
          <div class="voyage-timer-txt" data-voyage-timer="${v.arrivesAt}">${ready ? 'De retour !' : `Retour dans ${formatMegaRemaining(remMs)}`}</div>
        </div>
        <button class="${ready ? 'btn-accent' : 'btn-mini'} voyage-action-btn" data-sum-claim-voyage="${pet.uid}" ${ready ? '' : 'disabled'}>
          ${ready ? 'Accueillir !' : 'En route...'}
        </button>
      </div>
    `;
  } else if (pet.evolutionsChecked && pet.evolutionsChecked.length > 0) {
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
    if (ev.region) {
      const rMeta = snap.regionVoyageMeta?.[ev.region] || { name: ev.region, color: '#0284c7' };
      const vt = getVoyageTerms(ev.region);
      chips.push(vt.isLocal
        ? `<span class="region-badge" style="background:#16a34a;">Sur place (${rMeta.name}) • 0 ₽ !</span>`
        : `<span class="region-badge" style="background:${rMeta.color};">Voyage ${rMeta.name} • ${vt.durationMin} min • ${vt.cost} ₽</span>`);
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
    const vtBtn = ev.region ? getVoyageTerms(ev.region) : null;
    const actionLabel = ev.region ? (vtBtn?.isLocal ? 'Évoluer (0 ₽)' : `Voyager (${vtBtn.cost} ₽)`) : 'Évoluer';

    evoHtml = `
      ${branchPicker}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px;">
        <div style="display:flex; align-items:center; gap:6px;">
          ${target ? `<img class="pixel" src="${pet.shiny ? (target.shinySpriteUrl || target.spriteUrl) : target.spriteUrl}" style="max-width:34px;max-height:34px;object-fit:contain;" />` : ''}
          <strong>→ ${target?.name || ev.to}</strong>
        </div>
        <button class="${ev.canEvolve ? 'btn-accent' : 'btn-primary'}" style="padding:5px 10px; font-size:11.5px;" data-sum-evo="${pet.uid}" data-sum-evo-to="${ev.to}" ${ev.canEvolve ? '' : 'disabled'}>${actionLabel}</button>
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

  const titleBoxHtml = pet.title
    ? `<div class="summary-title-ribbon" style="--tcol:${pet.title.color};">
         <div class="summary-title-top">
           <span class="title-ribbon-tag">${pet.title.markName}</span>
           <strong>${pet.nickname || sp.name} ${pet.title.label}</strong>
         </div>
         <div class="summary-title-bonus">${pet.title.bonusLabel}</div>
       </div>`
    : '';

  const megaStatus = snap.megaStatus || { active: null, canUseToday: true };
  let megaBoxHtml = '';
  if (pet.megaOptions && pet.megaOptions.length > 0) {
    const rows = pet.megaOptions.map((opt) => {
      const remMs = opt.isActive && megaStatus.active ? Math.max(0, megaStatus.active.expiresAt - Date.now()) : 0;
      const canTrigger = opt.owned && !megaStatus.active && megaStatus.canUseToday;
      let btnLabel = opt.isPrimal ? 'Primo-Résurgence (1h)' : 'Méga-Évoluer (1h)';
      if (opt.isActive) btnLabel = `Actif • ${formatMegaRemaining(remMs)}`;
      else if (!opt.owned) btnLabel = `${opt.stoneName} requise`;
      else if (megaStatus.active) btnLabel = 'Une Méga déjà active';
      else if (!megaStatus.canUseToday) btnLabel = 'Rechargé à minuit';
      return `
        <div class="summary-mega-row ${opt.isActive ? 'is-active' : ''}">
          <div class="summary-mega-left">
            ${opt.stoneSpriteUrl ? `<img src="${opt.stoneSpriteUrl}" alt="${opt.stoneName}" />` : ''}
            <div>
              <div style="font-size:11.5px; font-weight:800; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span>${opt.name}</span>
                ${!opt.animated ? '<span class="mega-static-warn" title="Sprite 2D fixe (style 5G non animé)">Non animé</span>' : ''}
              </div>
              <div class="muted" style="font-size:10px;">${opt.stoneName} ${opt.owned ? '• Dans le Sac' : '• Manquante'}</div>
            </div>
          </div>
          <button class="btn-mega-evolve ${opt.isActive ? 'active' : ''}" data-sum-mega="${pet.uid}" data-sum-mega-id="${opt.megaId}" ${canTrigger ? '' : 'disabled'}>${btnLabel}</button>
        </div>
      `;
    }).join('');

    megaBoxHtml = `
      <div class="summary-mega-box">
        <div class="summary-mega-head">
          <span>Méga-Évolution (1h / jour)</span>
          <span class="muted" style="font-size:9.5px;">+25% Stats • +35% ₽/XP • +1 pas • +50% Loot</span>
        </div>
        ${rows}
      </div>
    `;
  }

  let fusionFormHtml = '';
  if (pet.isFused) {
    fusionFormHtml = `
      <div class="summary-fusion-box">
        <div class="summary-mega-head" style="color:#3730a3;">
          <span>Fusion Légendaire active</span>
          <span class="muted" style="font-size:9.5px;">Partenaire fusionné : ${pet.fusedPartnerName || 'Légendaire'} (intact)</span>
        </div>
        <button class="btn-secondary" id="btn-sum-unfuse" style="width:100%;">Séparer (rendre ${pet.fusedPartnerName || 'le partenaire'})</button>
      </div>
    `;
  } else if (pet.fusionOptions && pet.fusionOptions.length > 0) {
    const fRows = pet.fusionOptions.map((fo) => {
      const canFuse = fo.hasItem && fo.partners.length > 0;
      const partnerSel = fo.partners.length > 0
        ? `<select class="evo-branch-select" data-fusion-partner="${fo.id}" style="margin-top:3px; width:100%;">
             ${fo.partners.map((pt) => `<option value="${pt.uid}">${pt.shiny ? '★ ' : ''}${pt.name} (N.${pt.level})</option>`).join('')}
           </select>`
        : `<div class="muted" style="font-size:10px;">Partenaire manquant en Boîte PC</div>`;
      return `
        <div class="summary-fusion-row">
          <div style="flex:1; min-width:0;">
            <div style="font-size:11px; font-weight:800;">${fo.label}</div>
            <div class="muted" style="font-size:10px;">${fo.itemName} : ${fo.hasItem ? 'Acquis' : 'Manquant'}</div>
            ${partnerSel}
          </div>
          <button class="btn-accent" style="padding:5px 9px; font-size:11px;" data-sum-fuse="${fo.id}" ${canFuse ? '' : 'disabled'}>Fusionner</button>
        </div>
      `;
    }).join('');
    fusionFormHtml = `
      <div class="summary-fusion-box">
        <div class="summary-mega-head" style="color:#3730a3;"><span>Fusion Légendaire (Réversible)</span></div>
        ${fRows}
      </div>
    `;
  } else if (pet.formOptions && pet.formOptions.length > 0) {
    const isRotom = pet.formOptions[0]?.kitchenEasterEgg;
    if (isRotom) {
      const backBtn = pet.speciesId !== 'rotom'
        ? `<button class="btn-mini" data-sum-form="rotom" style="width:100%; margin-top:4px;">Revenir en Motisma Normal</button>`
        : '';
      fusionFormHtml = `
        <div class="summary-fusion-box">
          <div class="summary-mega-head" style="color:#3730a3;"><span>Formes Électroménager</span></div>
          <div class="muted" style="font-size:10.5px;">Astuce : inspecte les appareils de la <strong>Poffinerie</strong> et du <strong>Verger</strong> !</div>
          ${backBtn}
        </div>
      `;
    } else {
      const formBtns = pet.formOptions.map((fo) => `
        <button class="btn-mini ${fo.hasItem ? '' : 'muted'}" data-sum-form="${fo.targetSpeciesId}" ${fo.hasItem ? '' : 'disabled'} title="${fo.itemName ? `Requiert ${fo.itemName}` : 'Changement libre'}">
          ${fo.name}${fo.itemName && !fo.hasItem ? ` (${fo.itemName})` : ''}
        </button>
      `).join('');
      fusionFormHtml = `
        <div class="summary-fusion-box">
          <div class="summary-mega-head" style="color:#3730a3;"><span>Changement de Forme</span></div>
          <div style="display:flex; flex-wrap:wrap; gap:5px;">${formBtns}</div>
        </div>
      `;
    }
  }

  const nat = pet.natureInfo;
  const natureTasteHtml = nat
    ? `<div class="nature-taste-row">
         <span class="muted" style="font-weight:700;">Nature ${nat.name}</span>
         ${nat.likesMeta ? `<span class="taste-pill" style="background:${nat.likesMeta.color};">Adore : ${nat.likesMeta.label}</span>` : '<span class="taste-pill" style="background:#64748b;">Aime tout</span>'}
         ${nat.dislikesMeta ? `<span class="taste-pill dislike" style="background:${nat.dislikesMeta.color};">${nat.dislikesMeta.label}</span>` : ''}
       </div>`
    : '';
  const energyVal = typeof pet.energy === 'number' ? pet.energy : 100;
  const eStatus = pet.energyStatus || { state: 'fresh', label: 'En forme' };
  const energyCls = eStatus.state === 'exhausted' ? 'energy-exhausted' : (eStatus.state === 'tired' ? 'energy-tired' : 'energy-fresh');

  pane.innerHTML = `
    <div class="summary-top">
      <div class="summary-header-row">
        <span class="muted small" style="font-weight:800;">#${String(sp.dexNumber).padStart(4, '0')}${isLeader ? ' • LEADER #1' : ''}${pet.isMegaActive ? ' • MÉGA' : ''}${pet.inBed ? ' • AU LIT' : ''}</span>
        <span class="rarity-tag" style="${rarityStyle(sp.rarity)}">${snap.rarityMeta[sp.rarity].label}</span>
      </div>
      <div class="summary-stage ${pet.isMegaActive ? 'mega-stage-active' : ''}">
        ${getSpriteTag(sp, pet.shiny)}
      </div>
      ${nameBlock}
      ${titleBoxHtml}
      <div>${renderTypeBadges(sp)}</div>
      ${natureTasteHtml}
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

      <div class="meter-row">
        <div class="meter-labels">
          <span>Énergie (${pet.inBed ? 'Dort au lit Zzz' : (pet.deskNapping ? 'Sieste bureau Zzz' : eStatus.label)})</span>
          <span>${energyVal} / 100</span>
        </div>
        <div class="progress-track"><div class="progress-fill ${energyCls}" style="width:${energyVal}%"></div></div>
      </div>

      ${renderStatBars(pet.stats, Math.max(180, pet.stats.hp * 1.15))}

      ${megaBoxHtml}
      ${fusionFormHtml}

      <div class="summary-evo-box">
        <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; color:#475569; margin-bottom:2px;">Évolution</div>
        ${evoHtml}
      </div>

      <div class="summary-actions">
        <button class="btn-mini ${pet.onDesk ? 'active' : ''}" data-sum-desk="${pet.uid}">${pet.onDesk ? 'Retirer du bureau' : 'Mettre sur bureau'}</button>
        <button class="btn-mini" data-sum-solo="${pet.uid}">Solo sur bureau</button>
        <button class="btn-mini ${pet.inBed ? 'active' : ''}" data-sum-bed="${pet.uid}">${pet.inBed ? 'Réveiller du Lit' : 'Mettre au Lit (Repos)'}</button>
        <button class="btn-mini" data-sum-berries="${pet.uid}">Donner une Baie</button>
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

  pane.querySelector('#btn-sum-unfuse')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.unfuseLegendaryPet(pet.uid);
    if (res.ok) showToast('Fusion séparée ! Les deux Pokémon sont de retour intacts dans ta Boîte PC.');
    else showToast(res.error);
  });
  pane.querySelectorAll('[data-sum-fuse]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sel = pane.querySelector(`[data-fusion-partner="${btn.dataset.sumFuse}"]`);
      if (!sel?.value) return;
      const res = await window.pocketDesk.fuseLegendaryPet(pet.uid, sel.value);
      if (res.ok) showToast(`Fusion réussie : ${res.to.name} !`);
      else showToast(res.error);
    });
  });
  pane.querySelectorAll('[data-sum-form]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.changePetForm(pet.uid, btn.dataset.sumForm);
      if (res.ok && res.to) showToast(`Forme changée : ${res.to.name} !`);
      else if (!res.ok) showToast(res.error);
    });
  });

  pane.querySelectorAll('[data-sum-mega]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.activateMegaEvolution(btn.dataset.sumMega, btn.dataset.sumMegaId);
      if (res.ok) showToast(`${res.mega.name} activé pour 1 heure !`);
      else showToast(res.error);
    });
  });

  pane.querySelector('[data-sum-leader]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.setTeamLeader(pet.uid);
    if (res.ok) showToast(`${pet.nickname || sp.name} est maintenant Leader #1 (+1 XP / interaction).`);
    else showToast(res.error);
  });

  pane.querySelector('[data-sum-desk]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.toggleDesk(pet.uid);
    if (!res.ok) showToast(res.error);
  });
  pane.querySelector('[data-sum-bed]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.toggleRestBed(pet.uid);
    if (res.ok) showToast(res.inBed ? `${pet.nickname || sp.name} s’installe dans son Lit de Repos Zzz` : `${pet.nickname || sp.name} est réveillé !`);
    else showToast(res.error);
  });
  pane.querySelector('[data-sum-berries]')?.addEventListener('click', () => {
    selectedBagTargetUid = pet.uid;
    switchTab('bag');
    switchBagPocket('berries');
  });
  pane.querySelector('[data-sum-claim-voyage]')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.claimRegionalVoyage(pet.uid);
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
    const pName = pet.nickname || sp?.name || 'ce Pokémon';
    const warns = [];
    if (pet.shiny) warns.push('SHINY');
    if (pet.title) warns.push(`Titré (${pet.title.label})`);
    if (['legendary', 'mythic'].includes(sp?.rarity)) warns.push(snap?.rarityMeta?.[sp.rarity]?.label || 'Légendaire');
    if (pet.level >= 20) warns.push(`Niveau ${pet.level}`);
    const ok = await confirmAction({
      badge: 'RELÂCHER DÉFINITIVEMENT',
      title: `Relâcher ${pName} (Niv. ${pet.level}) ?`,
      message: `${pName} sera définitivement libéré dans la nature en échange de +${pet.sellValue} ₽.`,
      warning: warns.length > 0 ? `Attention : ${warns.join(' • ')} ! Impossible d’annuler ensuite.` : 'Cette action est définitive et irréversible.',
      spriteUrl: sp ? (pet.shiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl) : null,
      confirmLabel: `Relâcher (+${pet.sellValue} ₽)`,
      danger: true
    });
    if (!ok) return;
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
      const ok = await confirmEvolutionIfBranching(btn.dataset.sumEvo, btn.dataset.sumEvoTo);
      if (!ok) return;
      const res = await window.pocketDesk.evolvePet(btn.dataset.sumEvo, btn.dataset.sumEvoTo);
      if (!res.ok) showToast(res.error);
      else if (res.voyage) {
        const rName = snap.regionVoyageMeta?.[res.voyage.region]?.name || res.voyage.region;
        const mins = res.terms?.durationMin || getVoyageTerms(res.voyage.region).durationMin;
        showToast(`Bon voyage vers ${rName} ! Retour dans ${mins} min.`);
      }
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
    autoRestOn: Boolean(snap.state.settings?.autoRestEnabled),
    autoSwapOn: snap.state.settings?.autoRestAllowTeamSwap !== false,
    maxDesk: snap.limits.maxDeskSlots,
    megaActive: snap.megaStatus?.active?.megaId || null,
    megaPet: snap.megaStatus?.active?.petUid || null,
    megaCan: snap.megaStatus?.canUseToday,
    pets: snap.pets.map((p) => `${p.uid}:${p.speciesId}:${p.nickname || ''}:${p.level}:${p.xp}:${p.happiness}:${p.energy}:${p.onDesk}:${p.inTeam}:${p.inBed}:${Boolean(p.voyage)}:${p.locked}:${p.shiny}:${p.canAnyEvolve}:${p.isMegaActive}`)
  });
  if (!force && (sig === lastCollectionKey || renamingPetUid || draggingPetUid)) return;
  lastCollectionKey = sig;

  const onDeskCount = snap.pets.filter((p) => p.onDesk).length;
  const teamPets = snap.pets.filter((p) => p.inTeam).slice(0, 6);

  document.getElementById('collection-summary').textContent =
    `${snap.pets.length} Pokémon — ${onDeskCount}/${snap.limits.maxDeskSlots} sur le bureau — ${teamPets.length}/6 en équipe`;
  document.getElementById('team-bar-count').textContent = `${teamPets.length} / 6`;

  const autoRestOn = Boolean(snap.state.settings?.autoRestEnabled);
  const autoSwapOn = snap.state.settings?.autoRestAllowTeamSwap !== false;
  const autoTeamBtn = document.getElementById('btn-toggle-autorest-team');
  if (autoTeamBtn) {
    autoTeamBtn.classList.toggle('active', autoRestOn);
    autoTeamBtn.textContent = autoRestOn ? 'Repos Auto : ON' : 'Repos Auto : OFF';
  }
  const autoSwapTeamBtn = document.getElementById('btn-toggle-autoswap-team');
  if (autoSwapTeamBtn) {
    autoSwapTeamBtn.classList.toggle('active', autoSwapOn);
    autoSwapTeamBtn.textContent = autoSwapOn ? 'Swap PC : ON' : 'Swap PC : OFF';
  }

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
      <div class="pc-tile ${isSel ? 'selected' : ''}" draggable="true" data-pick-pet="${p.uid}" title="${p.nickname || sp.name}${p.title ? ` ${p.title.label}` : ''} (Niv.${p.level}) — glisser vers l’équipe">
        <div class="pc-tile-dots">
          ${p.onDesk ? '<span class="dot dot-desk" title="Sur le bureau"></span>' : ''}
          ${p.inTeam ? '<span class="dot dot-team" title="Dans l’équipe"></span>' : ''}
          ${p.inBed ? '<span class="dot dot-bed" title="Au Lit (Repos)"></span>' : ''}
          ${p.voyage ? '<span class="dot dot-voyage" title="En voyage régional"></span>' : ''}
          ${(p.energy ?? 100) < 25 && !p.inBed ? '<span class="dot dot-tired" title="Fatigué — besoin de repos ou de Baies"></span>' : ''}
          ${p.canAnyEvolve ? '<span class="dot dot-evo" title="Prêt à évoluer"></span>' : ''}
          ${p.isMegaActive ? '<span class="dot dot-mega" title="Méga-Évolution active (1h)"></span>' : ''}
          ${p.title ? `<span class="dot dot-title" style="background:${p.title.color};" title="Titre : ${p.title.label} (${p.title.bonusLabel})"></span>` : ''}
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

// --- Tab: Bag (Sac Pokémon) ---
const BAG_POCKET_META = {
  all: {
    title: 'Toutes les Poches',
    subtitle: 'Pierres d’évolution, Bonbons Exp., Œufs et Objets Rares — utilisables directement ici.'
  },
  evo: {
    title: 'Poche Pierres & Évolution',
    subtitle: 'Pierres évolutives, objets spéciaux et Fil de Liaison pour faire évoluer tes Pokémon.'
  },
  training: {
    title: 'Poche Soins & Bonbons',
    subtitle: 'Bonbons Exp., Super Bonbon et soins utilisables sur ton équipe ou ta Boîte PC.'
  },
  berries: {
    title: 'Poche Baies & Poffins',
    subtitle: 'Les 68 Baies officielles et tes Poffins artisanaux : régénèrent l’Énergie et boostent le Bonheur ×2 selon les goûts !'
  },
  eggs: {
    title: 'Poche Œufs',
    subtitle: 'Tous tes œufs en réserve prêts à être placés en couveuse.'
  },
  megas: {
    title: 'Poche Méga-Gemmes',
    subtitle: 'Objets permanents très prisés permettant une Méga-Évolution (1h/jour) aux bonus massifs.'
  },
  key: {
    title: 'Poche Objets Rares',
    subtitle: 'Équipement permanent d’Éleveur : Multi Exp, Charme Chroma, Charme Ovale et Pièce Rune.'
  }
};

function buildBagEntries() {
  const inv = snap.state.itemInventory || {};
  const eggInv = snap.state.eggInventory || {};
  const entries = [];

  // Map evolution item id -> compatible species list
  const speciesByItem = new Map();
  for (const sp of snap.creatures || []) {
    for (const ev of sp.evolutions || []) {
      if (!ev.item) continue;
      if (!speciesByItem.has(ev.item)) speciesByItem.set(ev.item, []);
      const arr = speciesByItem.get(ev.item);
      if (!arr.some((x) => x.id === sp.id)) arr.push(sp);
    }
  }

  // 1. Evolution Stones & Items
  for (const it of snap.evolutionItems || []) {
    const qty = Math.max(0, Number(inv[it.id]) || 0);
    const compatPets = [];
    for (const p of snap.pets || []) {
      for (const ev of p.evolutionsChecked || []) {
        if (ev.item === it.id) {
          compatPets.push({ pet: p, evo: ev });
        }
      }
    }
    const readyCount = qty > 0 ? compatPets.filter((x) => x.evo.canEvolve).length : 0;
    const catLabel = it.category === 'stone' ? 'Pierre évolutive' : (it.category === 'trade' ? 'Objet de liaison' : 'Objet d’évolution');
    entries.push({
      key: `evo:${it.id}`,
      pocket: 'evo',
      id: it.id,
      name: it.name,
      categoryLabel: catLabel,
      description: it.description,
      spriteUrl: it.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount,
      item: it,
      compatPets,
      compatSpecies: speciesByItem.get(it.id) || []
    });
  }

  // 2. Training & Care Items
  for (const it of snap.trainingItems || []) {
    const qty = Math.max(0, Number(inv[it.id]) || 0);
    entries.push({
      key: `training:${it.id}`,
      pocket: 'training',
      id: it.id,
      name: it.name,
      categoryLabel: it.category === 'care' ? 'Soin & Bonheur' : 'Bonbon Exp.',
      description: it.description,
      spriteUrl: it.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount: 0,
      item: it
    });
  }

  // 2b. Berries (All 68 official Berries with flavors!)
  for (const b of snap.berries || []) {
    const qty = Math.max(0, Number(inv[b.id]) || 0);
    const flMeta = snap.flavorMeta?.[b.dominantFlavor];
    entries.push({
      key: `berries:${b.id}`,
      pocket: 'berries',
      id: b.id,
      name: b.name,
      categoryLabel: flMeta ? `Baie • ${flMeta.label}` : 'Baie',
      description: b.description,
      spriteUrl: b.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount: 0,
      berry: b
    });
  }

  // 2c. Poffins (Cooked in the Poffinerie!)
  for (const pf of snap.poffins || []) {
    const qty = Math.max(0, Number(inv[pf.id]) || 0);
    const flMeta = snap.flavorMeta?.[pf.flavor];
    entries.push({
      key: `poffins:${pf.id}`,
      pocket: 'berries',
      id: pf.id,
      name: pf.name,
      categoryLabel: pf.flavor === 'rich' ? 'Poffin • Suprême' : `Poffin • ${flMeta?.label || ''}`,
      description: pf.description,
      spriteUrl: pf.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount: 0,
      poffin: pf
    });
  }

  // 3. Eggs
  for (const def of Object.values(snap.eggCatalog || {})) {
    const qty = Math.max(0, Number(eggInv[def.id]) || 0);
    entries.push({
      key: `eggs:${def.id}`,
      pocket: 'eggs',
      id: def.id,
      name: def.name,
      categoryLabel: `Œuf • ${snap.rarityMeta?.[def.rarity]?.label || def.rarity}`,
      description: `${def.description} (${def.requiredSteps.toLocaleString('fr-FR')} pas requis)`,
      spriteUrl: snap.eggSprites?.[def.id] || '',
      isPixelIcon: true,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount: 0,
      egg: def
    });
  }

  // 3b. Mega Stones (Permanent prized items)
  for (const ms of snap.megaStones || []) {
    const qty = Math.max(0, Number(inv[ms.id]) || 0);
    const compatPets = (snap.pets || []).filter((p) => p.speciesId === ms.baseSpeciesId);
    const canActivate = qty > 0 && compatPets.length > 0 && !snap.megaStatus?.active && snap.megaStatus?.canUseToday;
    entries.push({
      key: `megas:${ms.id}`,
      pocket: 'megas',
      id: ms.id,
      name: ms.name,
      categoryLabel: ms.animated ? 'Méga-Gemme (5G animé)' : 'Méga-Gemme (Non animé)',
      description: ms.description,
      spriteUrl: ms.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: qty > 0 ? 'Acquise' : '×0',
      readyCount: canActivate ? compatPets.length : 0,
      animated: ms.animated,
      megaStone: ms,
      compatPets
    });
  }

  // 4. Key Items (Permanent Breeder Equipment)
  for (const u of snap.upgrades || []) {
    entries.push({
      key: `key:${u.id}`,
      pocket: 'key',
      id: u.id,
      name: u.name,
      categoryLabel: 'Objet Rare',
      description: u.description,
      spriteUrl: u.icon || '',
      isPixelIcon: !/\.svg(\?|$)/i.test(u.icon || ''),
      qty: u.level,
      owned: u.level > 0,
      qtyText: u.level > 0 ? `N.${u.level}/${u.maxLevel}` : 'Non acquis',
      readyCount: 0,
      upgrade: u
    });
  }

  // 4b. Form & Fusion Key Items (Permanent)
  for (const fi of snap.formItems || []) {
    const qty = Math.max(0, Number(inv[fi.id]) || 0);
    entries.push({
      key: `formitem:${fi.id}`,
      pocket: 'key',
      id: fi.id,
      name: fi.name,
      categoryLabel: 'Objet Clé (Fusion / Forme)',
      description: fi.description,
      spriteUrl: fi.spriteUrl,
      isPixelIcon: false,
      qty,
      owned: qty > 0,
      qtyText: qty > 0 ? 'Acquis' : '×0',
      readyCount: 0,
      formItem: fi
    });
  }

  // 4c. Prehistoric Fossils (Classic & Galar 2-Half Fossils)
  for (const f of snap.fossils || []) {
    const qty = Math.max(0, Number(inv[f.id]) || 0);
    const catLbl = f.galarPart === 'top'
      ? 'Fossile Galar (Moitié Haute)'
      : (f.galarPart === 'bottom' ? 'Fossile Galar (Moitié Basse)' : 'Fossile Préhistorique');
    entries.push({
      key: `fossil:${f.id}`,
      pocket: 'key',
      id: f.id,
      name: f.name,
      categoryLabel: catLbl,
      description: `${f.description} (${f.steps.toLocaleString('fr-FR')} pas dans la Machine ADN)`,
      spriteUrl: f.spriteUrl,
      isPixelIcon: true,
      qty,
      owned: qty > 0,
      qtyText: `×${qty}`,
      readyCount: qty > 0 && snap.fossilReviver?.status !== 'reviving' ? 1 : 0,
      fossil: f
    });
  }

  return entries;
}

function renderBagDetail(entry) {
  const pane = document.getElementById('bag-detail-pane');
  if (!entry) {
    pane.innerHTML = '<div class="bag-detail-empty">Sélectionne un objet dans ton Sac pour voir sa description et l’utiliser.</div>';
    return;
  }

  const creatureById = new Map(snap.creatures.map((c) => [c.id, c]));
  let actionHtml = '';

  if (entry.pocket === 'evo') {
    if (entry.qty <= 0) {
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Stock épuisé</div>
          <div class="muted small">Tu n’as pas de <strong>${entry.name}</strong> dans ton Sac. Guette l’étal journalier de l’Éleveur ou les Boss de Route !</div>
          <button class="btn-primary" id="btn-bag-goto-evo-shop">Aller à l’étal Pierres & Objets</button>
        </div>
      `;
    } else if (entry.compatPets.length > 0) {
      const sortedCompat = [...entry.compatPets].sort((a, b) => Number(b.evo.canEvolve) - Number(a.evo.canEvolve) || b.pet.level - a.pet.level);
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Utiliser sur un Pokémon (${sortedCompat.length})</div>
          <div class="bag-compat-list">
            ${sortedCompat.map(({ pet, evo }) => {
              const targetSp = creatureById.get(evo.to);
              const reason = !evo.canEvolve && evo.reasons?.length ? evo.reasons[0] : '';
              const rMeta = evo.region ? (snap.regionVoyageMeta?.[evo.region] || { name: evo.region, color: '#0284c7' }) : null;
              const vt = evo.region ? getVoyageTerms(evo.region) : null;
              const readyText = rMeta
                ? (vt?.isLocal
                  ? `Pierre + sur place à ${rMeta.name} (0 ₽ & immédiat !)`
                  : `Pierre + Voyage ${rMeta.name} (${vt.durationMin} min • ${vt.cost} ₽)`)
                : 'Prêt à évoluer !';
              const btnText = rMeta ? (vt?.isLocal ? 'Évoluer (0 ₽)' : `Voyager (${vt.cost} ₽)`) : 'Évoluer';
              return `
                <div class="bag-compat-row ${evo.canEvolve ? 'ready' : ''}">
                  ${getSpriteTag(pet.species, pet.shiny)}
                  <div class="bag-compat-info">
                    <div class="bag-compat-name">${shinyBadge(pet.shiny)}${pet.nickname || pet.species.name} → ${targetSp?.name || evo.to}</div>
                    <div class="muted" style="font-size:10.5px;">${evo.canEvolve ? readyText : (reason || evo.label)}</div>
                  </div>
                  <button class="${evo.canEvolve ? 'btn-accent' : 'btn-mini'}" style="padding:4px 9px; font-size:11px;" data-bag-evolve="${pet.uid}" data-bag-evolve-to="${evo.to}" ${evo.canEvolve ? '' : 'disabled'}>${btnText}</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Aucun Pokémon compatible en Boîte PC</div>
          <div class="muted small">Conserve cet objet dans ton Sac : il servira dès que tu obtiendras un Pokémon compatible.</div>
        </div>
      `;
    }

    if (entry.compatSpecies.length > 0) {
      const shown = entry.compatSpecies.slice(0, 10);
      const extra = entry.compatSpecies.length - shown.length;
      actionHtml += `
        <div class="bag-action-section">
          <div class="bag-action-title">Espèces compatibles (${entry.compatSpecies.length})</div>
          <div class="bag-species-pills">
            ${shown.map((sp) => {
              const seen = Boolean(snap.state.dex?.[sp.id]?.discovered);
              return `<span class="bag-species-pill">${seen ? sp.name : `#${sp.dexNumber} ???`}</span>`;
            }).join('')}
            ${extra > 0 ? `<span class="bag-species-pill">+${extra} autres</span>` : ''}
          </div>
        </div>
      `;
    }
  } else if (entry.pocket === 'training') {
    const sortedPets = [...snap.pets].sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.level - a.level);
    if (!selectedBagTargetUid || !sortedPets.some((p) => p.uid === selectedBagTargetUid)) {
      selectedBagTargetUid = sortedPets[0]?.uid || null;
    }
    const target = sortedPets.find((p) => p.uid === selectedBagTargetUid) || sortedPets[0];

    if (entry.qty <= 0) {
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Plus de stock dans le Sac</div>
          <div class="muted small">Tu peux acheter et donner des ${entry.name} directement au Dojo.</div>
          <button class="btn-primary" id="btn-bag-goto-dojo">Aller au Dojo</button>
        </div>
      `;
    } else if (!target) {
      actionHtml = `<div class="bag-action-section"><div class="muted small">Aucun Pokémon disponible.</div></div>`;
    } else {
      const xpPct = Math.min(100, Math.floor((target.xp / target.xpNext) * 100));
      const hPct = Math.min(100, Math.floor((target.happiness / 255) * 100));
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Donner à un Pokémon</div>
          <select id="bag-target-pet-select" class="bag-target-select">
            ${sortedPets.map((p) => `<option value="${p.uid}" ${p.uid === target.uid ? 'selected' : ''}>${p.inTeam ? '[Équipe] ' : ''}${p.nickname || p.species.name} — Niv.${p.level} (Bonheur ${p.happiness})</option>`).join('')}
          </select>
          <div style="display:flex; align-items:center; gap:9px; padding:5px 0;">
            ${getSpriteTag(target.species, target.shiny)}
            <div style="flex:1; min-width:0;">
              <div style="font-size:12px; font-weight:800;">${shinyBadge(target.shiny)}${target.nickname || target.species.name} — Niv.${target.level}</div>
              <div class="muted" style="font-size:10.5px; margin:2px 0;">XP ${target.xp}/${target.xpNext} • Bonheur ${target.happiness}/255</div>
              <div class="progress-track" style="height:6px; margin-bottom:3px;"><div class="progress-fill" style="width:${xpPct}%"></div></div>
              <div class="progress-track" style="height:6px;"><div class="progress-fill happy" style="width:${hPct}%"></div></div>
            </div>
          </div>
          <button class="btn-accent" id="btn-bag-use-training" style="width:100%;">Utiliser sur ${target.nickname || target.species.name} (×${entry.qty})</button>
        </div>
      `;
    }
  } else if (entry.pocket === 'berries' && entry.poffin) {
    const pf = entry.poffin;
    const sortedPets = [...snap.pets].sort((a, c) => (a.energy ?? 100) - (c.energy ?? 100) || Number(c.inTeam) - Number(a.inTeam));
    if (!selectedBagTargetUid || !sortedPets.some((p) => p.uid === selectedBagTargetUid)) {
      selectedBagTargetUid = sortedPets[0]?.uid || null;
    }
    const target = sortedPets.find((p) => p.uid === selectedBagTargetUid) || sortedPets[0];
    const pfMatch = (pet) => {
      if (pf.flavor === 'rich') return ' [RAFFOLE !]';
      const n = pet.natureInfo;
      if (n?.likes === pf.flavor) return ' [ADORE ! ×2 ♥]';
      if (n?.dislikes === pf.flavor) return ' [Grimace]';
      return '';
    };
    if (entry.qty <= 0) {
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Aucun ${pf.name} dans ton Sac</div>
          <div class="muted small">Cuisine des Baies à la Poffinerie pour en préparer !</div>
          <button class="btn-primary" id="btn-bag-goto-poffinerie">Aller à la Poffinerie</button>
        </div>
      `;
    } else if (target) {
      const eVal = target.energy ?? 100;
      const eCls = eVal <= 0 ? 'energy-exhausted' : (eVal < 25 ? 'energy-tired' : 'energy-fresh');
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Offrir ce Poffin (+${pf.energyGain} Énergie, +${pf.happinessGain} Bonheur)</div>
          <select id="bag-target-pet-select" class="bag-target-select">
            ${sortedPets.map((p) => `<option value="${p.uid}" ${p.uid === target.uid ? 'selected' : ''}>${p.nickname || p.species.name} — Én. ${p.energy ?? 100}%${pfMatch(p)}</option>`).join('')}
          </select>
          <div style="display:flex; align-items:center; gap:9px; padding:5px 0;">
            ${getSpriteTag(target.species, target.shiny)}
            <div style="flex:1; min-width:0;">
              <div style="font-size:12px; font-weight:800;">${shinyBadge(target.shiny)}${target.nickname || target.species.name} (${target.natureInfo?.name || 'Hardi'})</div>
              <div class="muted" style="font-size:10.5px; margin:2px 0;">Énergie ${eVal}/100 • Bonheur ${target.happiness}/255</div>
              <div class="progress-track" style="height:6px;"><div class="progress-fill ${eCls}" style="width:${eVal}%"></div></div>
            </div>
          </div>
          <button class="btn-accent" id="btn-bag-feed-poffin" style="width:100%;">Offrir ${pf.name} (×${entry.qty})</button>
        </div>
      `;
    }
  } else if (entry.pocket === 'berries') {
    const b = entry.berry;
    const sortedPets = [...snap.pets].sort((a, c) => (a.energy ?? 100) - (c.energy ?? 100) || Number(c.inTeam) - Number(a.inTeam));
    if (!selectedBagTargetUid || !sortedPets.some((p) => p.uid === selectedBagTargetUid)) {
      selectedBagTargetUid = sortedPets[0]?.uid || null;
    }
    const target = sortedPets.find((p) => p.uid === selectedBagTargetUid) || sortedPets[0];

    const flavorPills = Object.entries(b.flavors || {})
      .filter(([, pot]) => pot > 0)
      .sort((a, c) => c[1] - a[1])
      .map(([fk, pot]) => {
        const fm = snap.flavorMeta?.[fk];
        return fm ? `<span class="taste-pill" style="background:${fm.color};">${fm.label} ${pot}</span>` : '';
      }).join('');

    const tasteMatchLabel = (pet) => {
      const n = pet.natureInfo;
      if (!n) return '';
      const fl = b.flavors || {};
      const lp = n.likes ? (fl[n.likes] || 0) : 0;
      const dp = n.dislikes ? (fl[n.dislikes] || 0) : 0;
      if (lp > 0 && lp >= dp) return ' [ADORE ! ×2 ♥]';
      if (dp > 0 && dp > lp) return ' [Grimace]';
      return '';
    };

    if (entry.qty <= 0) {
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Saveurs de cette Baie</div>
          <div class="berry-flavors-row">${flavorPills || '<span class="muted small">Douce</span>'}</div>
          <div class="muted small" style="margin-top:6px;">Lootable par tes Pokémon sur le bureau (Ramassage) et en fin de combat de Route !</div>
        </div>
      `;
    } else if (target) {
      const eVal = target.energy ?? 100;
      const eCls = eVal <= 0 ? 'energy-exhausted' : (eVal < 25 ? 'energy-tired' : 'energy-fresh');
      actionHtml = `
        <div class="bag-action-section">
          <div class="bag-action-title">Saveurs :</div>
          <div class="berry-flavors-row">${flavorPills || '<span class="muted small">Douce</span>'}</div>
          <div class="bag-action-title" style="margin-top:8px;">Nourrir un Pokémon (+${b.energyGain} Énergie)</div>
          <select id="bag-target-pet-select" class="bag-target-select">
            ${sortedPets.map((p) => `<option value="${p.uid}" ${p.uid === target.uid ? 'selected' : ''}>${p.nickname || p.species.name} — Én. ${p.energy ?? 100}%${tasteMatchLabel(p)}</option>`).join('')}
          </select>
          <div style="display:flex; align-items:center; gap:9px; padding:5px 0;">
            ${getSpriteTag(target.species, target.shiny)}
            <div style="flex:1; min-width:0;">
              <div style="font-size:12px; font-weight:800;">${shinyBadge(target.shiny)}${target.nickname || target.species.name} (${target.natureInfo?.name || 'Hardi'})</div>
              <div class="muted" style="font-size:10.5px; margin:2px 0;">Énergie ${eVal}/100 • Bonheur ${target.happiness}/255</div>
              <div class="progress-track" style="height:6px;"><div class="progress-fill ${eCls}" style="width:${eVal}%"></div></div>
            </div>
          </div>
          <button class="btn-accent" id="btn-bag-feed-berry" style="width:100%;">Donner ${b.name} à ${target.nickname || target.species.name} (×${entry.qty})</button>
        </div>
      `;
    }
  } else if (entry.pocket === 'eggs') {
    const freeSlots = Math.max(0, snap.limits.maxIncubatorSlots - snap.state.incubators.length);
    const canIncubate = entry.qty > 0 && freeSlots > 0;
    actionHtml = `
      <div class="bag-action-section">
        <div class="bag-action-title">Couveuses (${freeSlots} / ${snap.limits.maxIncubatorSlots} libre${freeSlots > 1 ? 's' : ''})</div>
        ${entry.qty > 0
          ? `<button class="btn-primary" id="btn-bag-incubate" style="width:100%;" ${canIncubate ? '' : 'disabled'}>${canIncubate ? 'Mettre en couveuse' : 'Toutes les couveuses sont occupées'}</button>`
          : `<button class="btn-secondary" id="btn-bag-goto-eggs-shop" style="width:100%;">Adopter des œufs chez l’Éleveur</button>`
        }
      </div>
    `;
  } else if (entry.pocket === 'megas') {
    const ms = entry.megaStone;
    const megaStatus = snap.megaStatus || { active: null, canUseToday: true };
    const staticNote = !ms.animated
      ? '<div class="mega-static-banner">Sprite 2D fixe (non animé) pour cette Méga-Évolution.</div>'
      : '';
    if (!entry.owned) {
      actionHtml = `
        ${staticNote}
        <div class="bag-action-section">
          <div class="bag-action-title">Méga-Gemme non possédée</div>
          <div class="muted small">Objet très prisé trouvable à l’étal journalier de l’Éleveur, au Comptoir du Casino de Voilaroc, sur les Boss (Route 10+) et très rarement au Ramassage !</div>
          <button class="btn-primary" id="btn-bag-goto-evo-shop">Voir l’étal Pierres & Objets</button>
        </div>
      `;
    } else if (entry.compatPets.length > 0) {
      actionHtml = `
        ${staticNote}
        <div class="bag-action-section">
          <div class="bag-action-title">Activer la Méga-Évolution (1h / jour — non consommée)</div>
          <div class="muted small" style="margin-bottom:6px;">Bonus actifs 1h : +25 % Stats, +35 % ₽ & XP, +1 pas couveuse, +50 % Ramassage.</div>
          <div class="bag-compat-list">
            ${entry.compatPets.map((pet) => {
              const canGo = !megaStatus.active && megaStatus.canUseToday;
              const isAct = megaStatus.active && megaStatus.active.petUid === pet.uid && megaStatus.active.megaId === ms.megaId;
              const lbl = isAct ? 'Méga Actif' : (!megaStatus.canUseToday ? 'Demain' : (megaStatus.active ? 'Occupé' : 'Méga-Évoluer'));
              return `
                <div class="bag-compat-row ${canGo ? 'ready' : ''}">
                  ${getSpriteTag(pet.species, pet.shiny)}
                  <div class="bag-compat-info">
                    <div class="bag-compat-name">${shinyBadge(pet.shiny)}${pet.nickname || pet.species.name} → ${ms.megaName}</div>
                    <div class="muted" style="font-size:10.5px;">Niv. ${pet.level}</div>
                  </div>
                  <button class="btn-mega-evolve" data-bag-mega="${pet.uid}" data-bag-mega-id="${ms.megaId}" ${canGo ? '' : 'disabled'}>${lbl}</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      const spName = creatureById.get(ms.baseSpeciesId)?.name || ms.baseSpeciesId;
      actionHtml = `
        ${staticNote}
        <div class="bag-action-section">
          <div class="bag-action-title">Aucun ${spName} en Boîte PC</div>
          <div class="muted small">Cette Méga-Gemme est permanente : dès que tu auras un <strong>${spName}</strong>, tu pourras le faire Méga-Évoluer en <strong>${ms.megaName}</strong> 1h par jour !</div>
        </div>
      `;
    }
  } else if (entry.pocket === 'key' && entry.fossil) {
    const f = entry.fossil;
    const fr = snap.fossilReviver || { status: 'idle' };
    const canIns = entry.qty > 0 && (fr.status === 'idle' || (fr.status === 'awaiting_pair' && f.galarPart === fr.needsPart));
    actionHtml = `
      <div class="bag-action-section">
        <div class="bag-action-title">Machine de Résurrection ADN</div>
        <div class="muted small">${entry.qty > 0
          ? (f.galarPart
            ? 'Demi-fossile de Galar : nécessite un second demi-fossile complémentaire dans la Machine ADN.'
            : 'Insère ce fossile dans la Machine ADN (onglet Couveuse) pour ressusciter ce Pokémon éteint !')
          : 'Trouvable via Ramassage sur le bureau, Boss de Route, l’Éleveur ou le Casino.'
        }</div>
        ${canIns
          ? `<button class="btn-accent" id="btn-bag-insert-fossil" data-bag-fossil="${f.id}" style="width:100%;">Insérer dans la Machine ADN</button>`
          : `<button class="btn-primary" id="btn-bag-goto-incubator" style="width:100%;">Voir la Machine ADN</button>`
        }
      </div>
    `;
  } else if (entry.pocket === 'key' && entry.formItem) {
    actionHtml = `
      <div class="bag-action-section">
        <div class="bag-action-title">${entry.owned ? 'Objet permanent acquis' : 'Objet clé rare'}</div>
        <div class="muted small">${entry.owned ? 'S’utilise directement depuis la fiche du Pokémon concerné dans ta Boîte PC (jamais consommé).' : 'Apparaît rarement sur l’étal journalier de l’Éleveur.'}</div>
      </div>
    `;
  } else if (entry.pocket === 'key') {
    const u = entry.upgrade;
    const isExpShare = u.id === 'expShare' && u.level > 0;
    const expOn = snap.limits.expShareActive;
    actionHtml = `
      <div class="bag-action-section">
        <div class="bag-action-title">Équipement d’Éleveur — Niv. ${u.level} / ${u.maxLevel}</div>
        ${isExpShare
          ? `<button class="${expOn ? 'btn-accent' : 'btn-secondary'}" id="btn-bag-toggle-expshare" style="width:100%;">${expOn ? 'Multi Exp : ACTIVÉ (Cliquer pour couper)' : 'Multi Exp : DÉSACTIVÉ (Cliquer pour activer)'}</button>`
          : ''
        }
        ${u.level < u.maxLevel
          ? `<button class="btn-primary" id="btn-bag-goto-upgrades" style="width:100%;">${u.level === 0 ? `Obtenir chez l’Éleveur (${u.cost.toLocaleString('fr-FR')} ₽)` : `Améliorer chez l’Éleveur (${u.cost.toLocaleString('fr-FR')} ₽)`}</button>`
          : '<div class="muted small">Niveau maximum atteint — effet actif en permanence.</div>'
        }
      </div>
    `;
  }

  pane.innerHTML = `
    <div class="bag-detail-head">
      <strong>${entry.name}</strong>
      <span class="bag-detail-qty-pill">${entry.qtyText}</span>
    </div>
    <div class="bag-detail-stage">
      <img src="${entry.spriteUrl || ''}" class="${entry.isPixelIcon ? 'is-pixel-icon' : ''}" alt="${entry.name}" />
      <span class="bag-detail-cat">${entry.categoryLabel}</span>
    </div>
    <div class="bag-detail-body">
      <div class="bag-desc-box">${entry.description || 'Objet de Dresseur.'}</div>
      ${actionHtml}
    </div>
  `;

  pane.querySelectorAll('[data-bag-mega]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await window.pocketDesk.activateMegaEvolution(btn.dataset.bagMega, btn.dataset.bagMegaId);
      if (res.ok) showToast(`${res.mega.name} activé pour 1 heure !`);
      else showToast(res.error);
    });
  });

  pane.querySelectorAll('[data-bag-evolve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmEvolutionIfBranching(btn.dataset.bagEvolve, btn.dataset.bagEvolveTo);
      if (!ok) return;
      const res = await window.pocketDesk.evolvePet(btn.dataset.bagEvolve, btn.dataset.bagEvolveTo);
      if (!res.ok) showToast(res.error);
      else if (res.voyage) {
        const rName = snap.regionVoyageMeta?.[res.voyage.region]?.name || res.voyage.region;
        const mins = res.terms?.durationMin || getVoyageTerms(res.voyage.region).durationMin;
        showToast(`Bon voyage vers ${rName} ! Retour dans ${mins} min.`);
      }
    });
  });

  document.getElementById('btn-bag-insert-fossil')?.addEventListener('click', async (e) => {
    const fId = e.currentTarget.dataset.bagFossil;
    const fr = snap?.fossilReviver || { status: 'idle' };
    if (fr.status === 'awaiting_pair') {
      const f2 = (snap?.fossils || []).find((x) => x.id === fId);
      const ok = await confirmAction({
        badge: 'ASSEMBLAGE GALAR (2/2)',
        title: `Combiner ${fr.fossil1?.name || 'Fossile'} + ${f2?.name || 'Fossile'} ?`,
        message: 'Les 2 demi-fossiles de Galar seront définitivement assemblés pour lancer la régénération de cette chimère.',
        spriteUrl: f2?.spriteUrl || null,
        confirmLabel: 'Combiner & Lancer',
        danger: false
      });
      if (!ok) return;
    }
    const res = await window.pocketDesk.insertFossil(fId);
    if (!res.ok) showToast(res.error);
    else {
      switchTab('incubator');
      showToast(res.status === 'awaiting_pair'
        ? 'Demi-fossile inséré (1/2) ! Ajoute le 2ᵉ demi-fossile complémentaire.'
        : 'Résurrection ADN lancée !');
    }
  });

  document.getElementById('btn-bag-goto-incubator')?.addEventListener('click', () => {
    switchTab('incubator');
  });

  document.getElementById('btn-bag-goto-evo-shop')?.addEventListener('click', () => {
    switchTab('shop');
    switchBreederSubtab('items');
  });

  document.getElementById('btn-bag-goto-dojo')?.addEventListener('click', () => {
    switchTab('gym');
  });

  document.getElementById('btn-bag-goto-eggs-shop')?.addEventListener('click', () => {
    switchTab('shop');
    switchBreederSubtab('eggs');
  });

  document.getElementById('btn-bag-goto-upgrades')?.addEventListener('click', () => {
    switchTab('shop');
    switchBreederSubtab('eggs');
  });

  document.getElementById('bag-target-pet-select')?.addEventListener('change', (e) => {
    selectedBagTargetUid = e.target.value;
    renderBag(true);
  });

  document.getElementById('btn-bag-feed-poffin')?.addEventListener('click', async () => {
    if (!selectedBagTargetUid) return;
    const res = await window.pocketDesk.feedPoffin(selectedBagTargetUid, entry.id);
    if (res.ok) {
      showToast(`${res.poffin.name} : +${res.energyGained} Énergie, +${res.happinessGained} Bonheur — ${res.tasteNote}`);
    } else showToast(res.error);
  });
  document.getElementById('btn-bag-goto-poffinerie')?.addEventListener('click', () => {
    switchTab('poffinerie');
  });

  document.getElementById('btn-bag-feed-berry')?.addEventListener('click', async () => {
    if (!selectedBagTargetUid) return;
    const res = await window.pocketDesk.feedBerry(selectedBagTargetUid, entry.id, false);
    if (res.ok) {
      showToast(`${res.berry.name} : +${res.energyGained} Énergie, +${res.happinessGained} Bonheur — ${res.tasteNote}`);
    } else {
      showToast(res.error);
    }
  });

  document.getElementById('btn-bag-use-training')?.addEventListener('click', async () => {
    if (!selectedBagTargetUid) return;
    const res = await window.pocketDesk.useTrainingItem(selectedBagTargetUid, entry.id, false);
    if (res.ok) {
      const lvlMsg = res.levelsGained > 0 ? ` (+${res.levelsGained} Niv.)` : '';
      showToast(`${entry.name} utilisé${lvlMsg} !`);
    } else {
      showToast(res.error);
    }
  });

  document.getElementById('btn-bag-incubate')?.addEventListener('click', async () => {
    const res = await window.pocketDesk.startIncubating(entry.id);
    if (res.ok) showToast(`${entry.name} placé en couveuse !`);
    else showToast(res.error);
  });

  document.getElementById('btn-bag-toggle-expshare')?.addEventListener('click', () => {
    const next = !(snap.state.settings?.expShareEnabled !== false);
    window.pocketDesk.updateSettings({ expShareEnabled: next });
    showToast(next ? 'Multi Exp activé !' : 'Multi Exp désactivé.');
  });
}

function renderBag(force = false) {
  const search = (document.getElementById('search-bag')?.value || '').trim().toLowerCase();
  const sig = JSON.stringify({
    pocket: activeBagPocket,
    selectedBagKey,
    selectedBagTargetUid,
    bagShowEmpty,
    search,
    inv: snap.state.itemInventory,
    eggs: snap.state.eggInventory,
    inc: snap.state.incubators.length,
    upgrades: snap.state.upgrades,
    expShareOn: snap.limits.expShareActive,
    megaActive: snap.megaStatus?.active?.megaId || null,
    megaCan: snap.megaStatus?.canUseToday,
    time: snap.timeInfo?.phase,
    pets: snap.pets.map((p) => `${p.uid}:${p.speciesId}:${p.level}:${p.xp}:${p.happiness}:${p.canAnyEvolve}`)
  });
  if (!force && sig === lastBagKey) return;
  lastBagKey = sig;

  const chassis = document.getElementById('bag-chassis');
  if (chassis) chassis.dataset.pocket = activeBagPocket;

  const meta = BAG_POCKET_META[activeBagPocket] || BAG_POCKET_META.all;
  document.getElementById('bag-pocket-title').textContent = meta.title;
  document.getElementById('bag-pocket-subtitle').textContent = meta.subtitle;

  const allEntries = buildBagEntries();

  const countByPocket = {
    evo: allEntries.filter((e) => e.pocket === 'evo').reduce((a, e) => a + e.qty, 0),
    training: allEntries.filter((e) => e.pocket === 'training').reduce((a, e) => a + e.qty, 0),
    berries: allEntries.filter((e) => e.pocket === 'berries').reduce((a, e) => a + e.qty, 0),
    eggs: allEntries.filter((e) => e.pocket === 'eggs').reduce((a, e) => a + e.qty, 0),
    megas: allEntries.filter((e) => e.pocket === 'megas' && e.owned).length,
    key: allEntries.filter((e) => e.pocket === 'key' && e.owned).length
  };
  const totalConsumables = countByPocket.evo + countByPocket.training + countByPocket.berries + countByPocket.eggs + countByPocket.megas + countByPocket.key;

  document.getElementById('bag-count-all').textContent = totalConsumables;
  document.getElementById('bag-count-evo').textContent = countByPocket.evo;
  document.getElementById('bag-count-training').textContent = countByPocket.training;
  const berryCntEl = document.getElementById('bag-count-berries');
  if (berryCntEl) berryCntEl.textContent = countByPocket.berries;
  document.getElementById('bag-count-eggs').textContent = countByPocket.eggs;
  const megaCntEl = document.getElementById('bag-count-megas');
  if (megaCntEl) megaCntEl.textContent = countByPocket.megas;
  document.getElementById('bag-count-key').textContent = countByPocket.key;
  document.getElementById('bag-total-chip').textContent = `${totalConsumables} objet${totalConsumables > 1 ? 's' : ''}`;

  let list = allEntries;
  if (activeBagPocket !== 'all') {
    list = list.filter((e) => e.pocket === activeBagPocket);
  }
  if (!bagShowEmpty) {
    list = list.filter((e) => e.owned);
  }
  if (search) {
    list = list.filter((e) =>
      e.name.toLowerCase().includes(search) ||
      e.categoryLabel.toLowerCase().includes(search)
    );
  }

  // Sort: owned first, ready-to-evolve first, then pocket order, then name
  const pocketOrder = { megas: 1, evo: 2, berries: 3, training: 4, eggs: 5, key: 6 };
  list.sort((a, b) =>
    Number(b.owned) - Number(a.owned) ||
    Number(b.readyCount > 0) - Number(a.readyCount > 0) ||
    (pocketOrder[a.pocket] - pocketOrder[b.pocket]) ||
    a.name.localeCompare(b.name, 'fr')
  );

  document.getElementById('bag-list-meta').textContent = `${list.length} affiché(s)`;

  if (!selectedBagKey || !list.some((e) => e.key === selectedBagKey)) {
    selectedBagKey = list[0]?.key || null;
  }

  const listEl = document.getElementById('bag-items-list');
  if (list.length === 0) {
    listEl.innerHTML = `
      <div class="bag-empty-state">
        <div>Cette poche est vide pour le moment.</div>
        <div class="btn-row">
          <button class="btn-primary" id="btn-bag-empty-shop">Visiter l’Éleveur</button>
          ${!bagShowEmpty ? '<button class="btn-secondary" id="btn-bag-empty-showall">Voir les objets manquants</button>' : ''}
        </div>
      </div>
    `;
    document.getElementById('btn-bag-empty-shop')?.addEventListener('click', () => {
      switchTab('shop');
      if (activeBagPocket === 'evo') switchBreederSubtab('items');
      else if (activeBagPocket === 'eggs' || activeBagPocket === 'key') switchBreederSubtab('eggs');
    });
    document.getElementById('btn-bag-empty-showall')?.addEventListener('click', () => {
      bagShowEmpty = true;
      const chk = document.getElementById('opt-bag-show-empty');
      if (chk) chk.checked = true;
      renderBag(true);
    });
    renderBagDetail(null);
    return;
  }

  listEl.innerHTML = list.map((e) => {
    const isSel = e.key === selectedBagKey;
    return `
      <div class="bag-row ${isSel ? 'selected' : ''} ${e.owned ? '' : 'is-zero'}" data-bag-pick="${e.key}">
        <span class="bag-row-pointer">▶</span>
        <div class="bag-row-icon-well">
          <img src="${e.spriteUrl || ''}" class="${e.isPixelIcon ? 'is-pixel-icon' : ''}" alt="" />
        </div>
        <div class="bag-row-main">
          <div class="bag-row-name">${e.name}</div>
          <div class="bag-row-sub">
            <span>${e.categoryLabel}</span>
            ${e.readyCount > 0 ? `<span class="bag-ready-pill">Évo prête (${e.readyCount})</span>` : ''}
          </div>
        </div>
        <span class="bag-row-qty">${e.qtyText}</span>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-bag-pick]').forEach((row) => {
    row.addEventListener('click', () => {
      selectedBagKey = row.dataset.bagPick;
      renderBag(true);
    });
  });

  renderBagDetail(list.find((e) => e.key === selectedBagKey) || list[0]);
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
    const spriteTag = u.spriteUrl
      ? `<img class="pixel ${u.shiny ? 'shiny-img' : ''}" src="${u.spriteUrl}" alt="${u.name}" />`
      : getSpriteTag(sp, u.shiny);
    return `
      <div class="fighter-row ${u.hp <= 0 ? 'ko' : ''} ${isHit ? 'hit' : ''} ${u.isMegaForm ? 'is-mega-fighter' : ''}">
        ${spriteTag}
        <div class="fighter-info">
          <div class="fighter-top">
            <span>${u.isMegaForm ? '<span class="mega-mini-tag">MÉGA</span>' : ''}${shinyBadge(u.shiny)}${u.name} <small class="muted">N.${u.level}</small></span>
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
    if (evo.region) {
      const rMeta = snap.regionVoyageMeta?.[evo.region] || { name: evo.region, color: '#0284c7' };
      const vt = getVoyageTerms(evo.region);
      chips.push(vt.isLocal
        ? `<span class="region-badge" style="background:#16a34a;">Sur place (${rMeta.name}) • 0 ₽ !</span>`
        : `<span class="region-badge" style="background:${rMeta.color};">Voyage ${rMeta.name} • ${vt.durationMin} min • ${vt.cost} ₽</span>`);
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
    const vtBtn = evo.region ? getVoyageTerms(evo.region) : null;
    const actionLabel = evo.region ? (vtBtn?.isLocal ? 'Évoluer (0 ₽)' : `Voyager (${vtBtn.cost} ₽)`) : 'Évoluer';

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
            ${actionLabel}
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
    const ok = await confirmEvolutionIfBranching(b.dataset.evolve, b.dataset.evolveTarget);
    if (!ok) return;
    const res = await window.pocketDesk.evolvePet(b.dataset.evolve, b.dataset.evolveTarget);
    if (!res.ok) showToast(res.error);
    else if (res.voyage) {
      const rName = snap.regionVoyageMeta?.[res.voyage.region]?.name || res.voyage.region;
      showToast(`Bon voyage vers ${rName} ! Retour dans ${snap.voyageDurationMin || 10} min.`);
    }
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
    dailyItems: daily.items.map((it) => `${it.speciesId}:${it.shiny}:${it.purchased}:${it.reserved}:${it.isNewDex}`),
    dailyEvo: dailyItems.items.map((e) => `${e.itemId}:${e.stock}:${e.reserved}:${e.owned}`),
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
      const isRes = Boolean(it.reserved && !it.purchased);
      return `
        <div class="daily-card ${it.purchased ? 'purchased' : ''} ${isRes ? 'is-reserved' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <span class="rarity-tag" style="${rarityStyle(sp.rarity)}">${snap.rarityMeta[sp.rarity].label}</span>
            ${isRes ? '<span class="reserved-pill">Réservé</span>' : renderTypeBadges(sp)}
          </div>
          <div class="daily-sprite-box">
            ${it.isNewDex && !it.purchased ? '<span class="daily-new-badge">NOUVEAU</span>' : ''}
            ${getSpriteTag(sp, it.shiny, '', true)}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:baseline;">
            <strong>${shinyBadge(it.shiny)}${sp.name}${genderBadge(it.gender)}</strong>
            <span class="muted small">#${String(sp.dexNumber).padStart(4, '0')}</span>
          </div>
          <div class="shop-card-actions">
            <button class="btn-primary" data-buy-daily="${it.slot}" ${canBuy ? '' : 'disabled'}>
              ${it.purchased ? 'Adopté' : `Adopter — ${it.price.toLocaleString('fr-FR')} ₽`}
            </button>
            ${renderReserveLockBtn('dailyPokemon', it.slot, isRes, it.purchased)}
          </div>
        </div>
      `;
    }).join('');

    dailyEl.querySelectorAll('[data-buy-daily]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyDailyPokemon(Number(b.dataset.buyDaily));
      if (!res.ok) showToast(res.error);
    }));
    dailyEl.querySelectorAll('[data-reserve-shop]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.toggleShopReserve(b.dataset.reserveShop, Number(b.dataset.reserveSlot));
      if (res.ok) showToast(res.reserved ? 'Compagnon réservé : protégé de la rotation !' : 'Réservation retirée.');
      else showToast(res.error);
    }));
  }

  // Subtab 2: Daily Rotating Evolution Stones & Items + Bag
  if (activeBreederSubtab === 'items') {
    const itemsEl = document.getElementById('shop-evo-items');
    itemsEl.innerHTML = (dailyItems.items || []).map((entry) => {
      const it = entry.item;
      const soldOut = entry.stock <= 0;
      const canBuy = !soldOut && snap.state.coins >= entry.cost;
      const isRes = Boolean(entry.reserved && !soldOut);
      const isMegaStone = it.category === 'mega-stone';
      return `
        <div class="item-card ${soldOut ? 'sold-out' : ''} ${isRes ? 'is-reserved' : ''} ${isMegaStone ? 'is-mega-item' : ''}">
          <div class="item-top">
            <img class="pixel" src="${it.spriteUrl}" alt="" />
            <div style="flex:1; min-width:0;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap;">
                <strong style="font-size:13px;">${it.name}</strong>
                <div style="display:flex; gap:3px; align-items:center;">
                  ${isMegaStone ? '<span class="mega-stone-badge">MÉGA</span>' : ''}
                  ${isMegaStone && !it.animated ? '<span class="mega-static-warn">Non animé</span>' : ''}
                  ${isRes ? '<span class="reserved-pill">Réservé</span>' : ''}
                </div>
              </div>
              <div class="muted" style="font-size:11px;">Stock jour : <strong>${entry.stock}</strong> • Sac : <strong>${entry.owned}</strong></div>
            </div>
          </div>
          <p class="muted" style="font-size:11px;">${it.description}</p>
          <div class="shop-card-actions">
            <button class="btn-primary" data-buy-daily-item="${entry.slot}" ${canBuy ? '' : 'disabled'}>
              ${soldOut ? 'Épuisé aujourd’hui' : `Acheter — ${entry.cost.toLocaleString('fr-FR')} ₽`}
            </button>
            ${renderReserveLockBtn('dailyItems', entry.slot, isRes, soldOut)}
          </div>
        </div>
      `;
    }).join('');

    itemsEl.querySelectorAll('[data-buy-daily-item]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.buyDailyEvoItem(Number(b.dataset.buyDailyItem));
      if (res.ok) showToast(`${res.item.name} ajouté au Sac.`);
      else showToast(res.error);
    }));
    itemsEl.querySelectorAll('[data-reserve-shop]').forEach((b) => b.addEventListener('click', async () => {
      const res = await window.pocketDesk.toggleShopReserve(b.dataset.reserveShop, Number(b.dataset.reserveSlot));
      if (res.ok) showToast(res.reserved ? 'Objet réservé : protégé de la rotation !' : 'Réservation retirée.');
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

// --- Tab: Casino de Voilaroc (4G DPPt Slot Machine & Comptoir des Lots) ---
const SLOT_CYCLE_SYMBOLS = ['7', 'G', 'moon', 'pikachu', 'replay', 'berry'];
const slotUi = {
  spinning: [false, false, false],
  intervals: [null, null, null],
  grid: [
    ['moon', '7', 'pikachu'],
    ['7', '7', '7'],
    ['berry', 'G', 'replay']
  ],
  pendingSpin: null,
  resolvedResult: null,
  firstStopped: null,
  lastPayout: 0,
  resolving: false
};

function renderSlotSymbolHtml(sym) {
  if (sym === '7') return '<span class="slot-sym"><img class="is-wide-sym" src="../sprites/casino/slot-7.svg" alt="7" /></span>';
  if (sym === 'G') return '<span class="slot-sym"><img class="is-galactic" src="../sprites/casino/team-galactic.png" alt="Team Galaxie" /></span>';
  if (sym === 'replay') return '<span class="slot-sym"><img class="is-wide-sym" src="../sprites/casino/slot-replay.svg" alt="REPLAY" /></span>';
  if (sym === 'moon') return '<span class="slot-sym"><img src="../sprites/items/moon-stone.png" alt="Pierre Lune" /></span>';
  if (sym === 'pikachu') return '<span class="slot-sym"><img class="is-pika" src="../sprites/pets/pikachu.gif" alt="Pikachu" /></span>';
  return '<span class="slot-sym"><img src="../sprites/items/sitrus-berry.png" alt="Baie" /></span>';
}

function paintSlotReel(col, syms) {
  const reelEl = document.getElementById(`slot-reel-${col}`);
  if (!reelEl) return;
  for (let row = 0; row < 3; row++) {
    const cell = reelEl.querySelector(`[data-row="${row}"]`);
    if (cell) cell.innerHTML = renderSlotSymbolHtml(syms[row]);
  }
}

function paintSlotGrid(grid, winningLines = []) {
  const winSet = new Set();
  const hitLineIds = new Set();
  for (const wl of winningLines) {
    hitLineIds.add(wl.id);
    for (const [r, c] of wl.cells) winSet.add(`${r}:${c}`);
  }
  for (let c = 0; c < 3; c++) {
    const reelEl = document.getElementById(`slot-reel-${c}`);
    if (!reelEl) continue;
    for (let r = 0; r < 3; r++) {
      const cell = reelEl.querySelector(`[data-row="${r}"]`);
      if (!cell) continue;
      cell.innerHTML = renderSlotSymbolHtml(grid[r][c]);
      cell.classList.toggle('win-cell', winSet.has(`${r}:${c}`));
    }
  }
  document.querySelectorAll('.pl-lamp').forEach((d) => {
    d.classList.toggle('win-hit', hitLineIds.has(d.dataset.pl));
    d.classList.toggle('active', true);
  });
}

function updateSlotNightStage(opts = {}) {
  const stage = document.getElementById('voilaroc-night-stage');
  const bonusPill = document.getElementById('slot-bonus-pill');
  const moonPill = document.getElementById('slot-moon-pill');
  const speech = document.getElementById('slot-clefairy-speech');
  const sprite = document.getElementById('slot-stage-sprite');
  if (!stage) return;

  const cs = snap?.casino?.stats || {};
  const moon = opts.moonColor || cs.moonColor || 'gold';
  const inBonus = typeof opts.inBonus === 'boolean' ? opts.inBonus : (cs.bonusSpinsLeft > 0);
  const variant = opts.clefairyVariant !== undefined ? opts.clefairyVariant : cs.clefairyVariant;
  const spinsLeft = typeof opts.bonusSpinsLeft === 'number' ? opts.bonusSpinsLeft : (cs.bonusSpinsLeft || 0);
  const streak = typeof opts.bonusStreak === 'number' ? opts.bonusStreak : (cs.bonusStreak || 0);

  stage.dataset.moon = moon;
  const moonNames = { gold: 'Lune Dorée', white: 'Lune Blanche ✦', red: 'Lune Rouge !' };
  moonPill.textContent = moonNames[moon] || 'Lune Dorée';

  if (inBonus && spinsLeft > 0) {
    const varLbl = variant === 'shiny' ? 'MÉLOFÉE SHINY' : (variant === 'ditto' ? 'MÉTAMORPH' : 'BONUS MÉLOFÉE');
    bonusPill.textContent = `${varLbl} • ${spinsLeft} TOUR${spinsLeft > 1 ? 'S' : ''}${streak > 1 ? ` (×${streak})` : ''}`;
    bonusPill.classList.add('is-bonus');
    sprite.src = variant === 'shiny' ? '../sprites/pets/clefairy_shiny.gif' : '../sprites/pets/clefairy.gif';
    sprite.className = 'night-actor-img pixel clefairy-dance';
  } else {
    bonusPill.textContent = cs.freeReplay ? 'REPLAY GRATUIT !' : 'MODE NORMAL';
    bonusPill.classList.toggle('is-bonus', Boolean(cs.freeReplay));
    sprite.src = '../sprites/items/poke-ball.png';
    sprite.className = `night-actor-img pixel is-ball ${opts.pokeballRolled ? 'ball-roll' : ''}`;
  }

  // Clefairy directional hint during active spin
  const reelMap = { L: { idx: 0, label: 'GAUCHE (Y)' }, M: { idx: 1, label: 'MILIEU (B)' }, R: { idx: 2, label: 'DROITE (A)' } };
  document.querySelectorAll('.ds-stop-btn').forEach((b) => b.classList.remove('hint-glow', 'hint-danger'));

  if (opts.hintReel && inBonus && slotUi.spinning.some(Boolean) && !slotUi.firstStopped) {
    const info = reelMap[opts.hintReel];
    speech.classList.remove('hidden');
    const isRed = moon === 'red';
    speech.classList.toggle('is-red-alert', isRed);
    speech.textContent = isRed
      ? `LUNE ROUGE ! Évite ${info.label} en 1er !`
      : `Mélofée pointe : stoppe ${info.label} en 1er !`;
    const btn = document.getElementById(`btn-slot-stop-${info.idx}`);
    if (btn) btn.classList.add(isRed ? 'hint-danger' : 'hint-glow');
  } else if (opts.speechText) {
    speech.classList.remove('hidden');
    speech.classList.remove('is-red-alert');
    speech.textContent = opts.speechText;
  } else {
    speech.classList.add('hidden');
  }
}

function updateSlotButtonsUi() {
  const anySpin = slotUi.spinning.some(Boolean);
  const cs = snap?.casino?.stats || {};
  const tokens = snap?.casino?.tokens || 0;
  const isFree = Boolean(cs.freeReplay || cs.bonusSpinsLeft > 0);

  for (let i = 0; i < 3; i++) {
    const btn = document.getElementById(`btn-slot-stop-${i}`);
    if (btn) btn.disabled = !slotUi.spinning[i];
  }
  const stopAll = document.getElementById('btn-slot-stop-all');
  if (stopAll) stopAll.disabled = !anySpin;

  const spinBtn = document.getElementById('btn-slot-spin');
  if (spinBtn) {
    spinBtn.disabled = anySpin || (!isFree && tokens < (snap?.casino?.spinCost || 3));
    spinBtn.classList.toggle('is-bonus', cs.bonusSpinsLeft > 0);
    if (anySpin) spinBtn.textContent = 'ROULEAUX EN COURS...';
    else if (cs.bonusSpinsLeft > 0) spinBtn.textContent = `TOUR BONUS MÉLOFÉE (GRATUIT • ${cs.bonusSpinsLeft})`;
    else if (cs.freeReplay) spinBtn.textContent = 'REPLAY GRATUIT • LANCER !';
    else spinBtn.textContent = `MISER ${snap?.casino?.spinCost || 3} JETONS • LANCER`;
  }
}

async function handleStartSlotSpin() {
  if (slotUi.spinning.some(Boolean)) return;
  const res = await window.pocketDesk.startSlotSpin();
  if (!res.ok) {
    showToast(res.error);
    return;
  }

  slotUi.pendingSpin = res;
  slotUi.resolvedResult = null;
  slotUi.firstStopped = null;
  slotUi.resolving = false;

  const banner = document.getElementById('slot-result-banner');
  banner.classList.remove('is-win');
  if (res.inBonus) {
    banner.textContent = res.moonColor === 'red'
      ? 'LUNE ROUGE ! Évite le rouleau pointé par Mélofée en premier !'
      : 'Bonus Mélofée ! Stoppe le rouleau indiqué en premier pour ×2 gains !';
  } else if (res.pokeballRolled) {
    banner.textContent = 'Une Poké Ball roule sur la falaise... Bonne chance ! (Y / B / A)';
  } else {
    banner.textContent = 'Rouleaux lancés ! Stoppe avec Y (Gauche), B (Milieu), A (Droite).';
  }

  document.getElementById('slot-led-payout').textContent = '0000';
  document.querySelector('.slot-mini-led.led-win')?.classList.remove('flashing');
  document.querySelectorAll('.reel-cell').forEach((c) => c.classList.remove('win-cell'));
  document.querySelectorAll('.pl-lamp').forEach((d) => d.classList.remove('win-hit'));

  for (let col = 0; col < 3; col++) {
    slotUi.spinning[col] = true;
    const reelEl = document.getElementById(`slot-reel-${col}`);
    reelEl?.classList.remove('locked-snap');
    reelEl?.classList.add('spinning');
    let offset = Math.floor(Math.random() * SLOT_CYCLE_SYMBOLS.length);
    clearInterval(slotUi.intervals[col]);
    slotUi.intervals[col] = setInterval(() => {
      offset = (offset + 1) % SLOT_CYCLE_SYMBOLS.length;
      paintSlotReel(col, [
        SLOT_CYCLE_SYMBOLS[offset % 6],
        SLOT_CYCLE_SYMBOLS[(offset + 2) % 6],
        SLOT_CYCLE_SYMBOLS[(offset + 4) % 6]
      ]);
    }, 68 + col * 10);
  }

  updateSlotNightStage(res);
  updateSlotButtonsUi();
}

async function handleStopSlotReel(col) {
  if (!slotUi.spinning[col]) return;
  const colNames = ['L', 'M', 'R'];

  // First reel stopped triggers authoritative server resolution!
  if (!slotUi.firstStopped) {
    slotUi.firstStopped = colNames[col];
    document.querySelectorAll('.ds-stop-btn').forEach((b) => b.classList.remove('hint-glow', 'hint-danger'));
    if (!slotUi.resolving && !slotUi.resolvedResult) {
      slotUi.resolving = true;
      const res = await window.pocketDesk.resolveSlotSpin(slotUi.firstStopped);
      slotUi.resolving = false;
      if (res.ok) {
        slotUi.resolvedResult = res;
        slotUi.grid = res.grid;
      }
    }
  } else if (slotUi.resolving) {
    // Wait briefly if the 1st IPC resolution is still in flight
    await new Promise((r) => setTimeout(r, 40));
  }

  clearInterval(slotUi.intervals[col]);
  slotUi.intervals[col] = null;
  slotUi.spinning[col] = false;

  const reelEl = document.getElementById(`slot-reel-${col}`);
  reelEl?.classList.remove('spinning');
  reelEl?.classList.add('locked-snap');

  const finalGrid = slotUi.resolvedResult?.grid || slotUi.grid;
  paintSlotReel(col, [finalGrid[0][col], finalGrid[1][col], finalGrid[2][col]]);

  updateSlotButtonsUi();

  // If all 3 reels are stopped, reveal winnings & celebrations!
  if (!slotUi.spinning.some(Boolean) && slotUi.resolvedResult) {
    const r = slotUi.resolvedResult;
    paintSlotGrid(r.grid, r.winningLines || []);
    slotUi.lastPayout = r.payout || 0;

    const payoutEl = document.getElementById('slot-led-payout');
    if (payoutEl) payoutEl.textContent = String(r.payout || 0).padStart(4, '0');
    const winLed = document.querySelector('.slot-mini-led.led-win');
    if (winLed) winLed.classList.toggle('flashing', r.payout > 0);

    const banner = document.getElementById('slot-result-banner');
    const parts = [];
    if (r.payout > 0) parts.push(`+${r.payout} Jetons !`);
    if (r.triggeredReplay) parts.push('REPLAY gratuit !');
    if (r.directDrop) parts.push(`LOT BONUS : +1 ${r.directDrop.name} !`);
    if (r.bonusStarted) parts.push(r.bonusStreak > 1 ? `SÉRIE MÉLOFÉE ×${r.bonusStreak} !` : 'MODE BONUS MÉLOFÉE DÉCLENCHÉ !');
    else if (r.bonusPenalty) parts.push('Piège Lune Rouge !');

    if (parts.length > 0) {
      banner.textContent = parts.join(' • ');
      banner.classList.add('is-win');
    } else {
      banner.textContent = 'Pas de ligne gagnante… Retente ta chance !';
      banner.classList.remove('is-win');
    }

    if (r.directDrop) {
      showToast(`JACKPOT VOILAROC : +1 ${r.directDrop.name} ajouté !`);
    } else if (r.bonusStarted) {
      showToast('Mode Bonus Mélofée déclenché ! (5 tours gratuits dopés)');
    }

    updateSlotNightStage({
      inBonus: r.bonusSpinsLeft > 0,
      clefairyVariant: r.clefairyVariant,
      bonusSpinsLeft: r.bonusSpinsLeft,
      bonusStreak: r.bonusStreak,
      speechText: r.bonusStarted ? 'Mélofée apparaît ! Suis ses signes !' : (r.bonusEnded ? 'Mélofée s’en va… Merci !' : '')
    });
    updateSlotButtonsUi();
  }
}

function handleStopAllReels() {
  const order = [0, 1, 2].filter((c) => slotUi.spinning[c]);
  order.forEach((col, i) => {
    setTimeout(() => handleStopSlotReel(col), i * 160);
  });
}

function renderCasino(force = false) {
  const cas = snap.casino;
  if (!cas) return;
  const tokStr = String(cas.tokens || 0).padStart(4, '0');
  document.getElementById('casino-tokens-banner').textContent = tokStr;
  document.getElementById('slot-led-credit').textContent = tokStr;
  document.getElementById('casino-prizes-wallet').textContent = `${(cas.tokens || 0).toLocaleString('fr-FR')} Jetons`;
  document.getElementById('casino-prizes-timer').textContent = formatResetCountdown(cas.msUntilReset);
  document.getElementById('casino-stat-spins').textContent = (cas.stats?.spins || 0).toLocaleString('fr-FR');
  document.getElementById('casino-stat-jackpots').textContent = cas.stats?.jackpots || 0;
  document.getElementById('casino-stat-streak').textContent = cas.stats?.bestBonusStreak || 0;

  const rerollPrizesBtn = document.getElementById('btn-reroll-casino-prizes');
  if (rerollPrizesBtn) {
    rerollPrizesBtn.textContent = `Renouveler les lots (${cas.prizesRerollCost} ₽)`;
    rerollPrizesBtn.disabled = snap.state.coins < cas.prizesRerollCost;
  }

  const autoSlotBtn = document.getElementById('btn-slot-auto');
  if (autoSlotBtn) {
    const autoOn = Boolean(snap.state.settings?.autoCasinoEnabled);
    autoSlotBtn.classList.toggle('active', autoOn);
    autoSlotBtn.textContent = autoOn ? 'AUTO : ON' : 'AUTO : OFF';
  }

  document.querySelectorAll('[data-buy-tokens]').forEach((btn) => {
    const qty = Number(btn.dataset.buyTokens);
    btn.disabled = snap.state.coins < qty * cas.tokenPrice;
  });

  if (!slotUi.spinning.some(Boolean)) {
    updateSlotButtonsUi();
    updateSlotNightStage({});
  }

  const sig = JSON.stringify({
    sub: activeCasinoSubtab,
    tokens: cas.tokens,
    coins: snap.state.coins,
    bonusLeft: cas.stats?.bonusSpinsLeft,
    freeReplay: cas.stats?.freeReplay,
    prizes: (cas.prizes || []).map((p) => `${p.slot}:${p.kind}:${p.targetId}:${p.stock}:${p.reserved}`)
  });
  if (!force && sig === lastCasinoKey) return;
  lastCasinoKey = sig;

  if (!slotUi.spinning.some(Boolean)) {
    paintSlotGrid(slotUi.grid, slotUi.resolvedResult?.winningLines || []);
  }

  if (activeCasinoSubtab === 'prizes') {
    const grid = document.getElementById('casino-prizes-grid');
    const megaStoneMap = new Map((snap.megaStones || []).map((m) => [m.id, m]));
    grid.innerHTML = (cas.prizes || []).map((p) => {
      const soldOut = p.stock <= 0;
      const canAfford = !soldOut && (cas.tokens || 0) >= p.cost;
      const isRes = Boolean(p.reserved && !soldOut);
      const isPixel = p.kind === 'egg' || p.kind === 'pokemon';
      const msInfo = p.kind === 'item' ? megaStoneMap.get(p.targetId) : null;
      return `
        <div class="casino-prize-card ${soldOut ? 'sold-out' : ''} ${isRes ? 'is-reserved' : ''} ${msInfo ? 'is-mega-item' : ''}">
          <div class="casino-prize-top">
            <div class="casino-prize-icon">
              <img src="${p.spriteUrl || ''}" class="${isPixel ? 'pixel' : ''}" alt="${p.name}" />
            </div>
            <div style="min-width:0; flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap;">
                <strong style="font-size:13px;">${p.name}</strong>
                <div style="display:flex; gap:3px; align-items:center;">
                  ${msInfo ? '<span class="mega-stone-badge">MÉGA</span>' : ''}
                  ${msInfo && !msInfo.animated ? '<span class="mega-static-warn">Non animé</span>' : ''}
                  ${isRes ? '<span class="reserved-pill">Réservé</span>' : (p.isNewDex && !soldOut ? '<span class="rarity-tag" style="background:#dc2626;color:#fff;">NEW</span>' : '')}
                </div>
              </div>
              <div style="font-size:11.5px; font-weight:800; color:#b45309; font-family:'Consolas',monospace;">
                ${p.cost.toLocaleString('fr-FR')} Jetons • <span class="muted" style="font-size:10.5px;">Stock : ${p.stock}</span>
              </div>
            </div>
          </div>
          <p class="muted small">${p.description}</p>
          <div class="shop-card-actions">
            <button class="btn-primary" data-buy-prize="${p.slot}" ${canAfford ? '' : 'disabled'}>
              ${soldOut ? 'Épuisé aujourd’hui' : `Échanger — ${p.cost.toLocaleString('fr-FR')} J.`}
            </button>
            ${renderReserveLockBtn('casinoPrizes', p.slot, isRes, soldOut)}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-buy-prize]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pocketDesk.buyCasinoPrize(Number(btn.dataset.buyPrize));
        if (res.ok) showToast(res.label || 'Lot récupéré !');
        else showToast(res.error);
      });
    });
    grid.querySelectorAll('[data-reserve-shop]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pocketDesk.toggleShopReserve(btn.dataset.reserveShop, Number(btn.dataset.reserveSlot));
        if (res.ok) showToast(res.reserved ? 'Lot réservé : protégé de la rotation !' : 'Réservation retirée.');
        else showToast(res.error);
      });
    });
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

  const heightStr = `${((species.heightDm || 10) / 10).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
  const weightStr = formatWeightKg(species.weightHg);
  const weightClass = getWeightClassLabel(species.weightHg);

  const footprintHtml = seen && species.footprintUrl
    ? `<img src="${species.footprintUrl}" alt="Empreinte de ${species.name}" />`
    : `<span class="dex-fp-none">${seen ? 'Aucune' : '?'}</span>`;

  pane.innerHTML = `
    <div class="dex-detail-head">
      <div>
        <strong>#${String(species.dexNumber).padStart(4, '0')} ${seen ? species.name : '???'}</strong>
        <div class="dex-genus-sub">${seen ? (species.genus || 'Pokémon') : 'Pokémon ???'}</div>
      </div>
      <span class="dex-gen-pill">Gen ${species.generation}</span>
    </div>
    <div class="dex-detail-stage ${seen ? '' : 'undiscovered'}">
      ${canShowShiny ? `<button class="dex-shiny-toggle" id="btn-dex-toggle-shiny">${showShinyNow ? 'Voir Normal' : 'Voir Shiny'}</button>` : ''}
      ${getSpriteTag(species, showShinyNow)}
    </div>
    <div class="dex-detail-body">
      <div class="dex-specs-row">
        <div class="dex-specs-info">
          <div style="margin-bottom:5px;">${seen ? renderTypeBadges(species) : '<span class="muted small">Type inconnu</span>'}</div>
          <div class="dex-metric-grid">
            <div class="dex-metric"><span>Taille</span><strong>${seen ? heightStr : '???'}</strong></div>
            <div class="dex-metric"><span>Poids</span><strong>${seen ? `${weightStr} <small>(${weightClass})</small>` : '???'}</strong></div>
            <div class="dex-metric"><span>Genre</span><strong>${seen ? formatGenderRate(species.genderRate) : '???'}</strong></div>
          </div>
        </div>
        <div class="dex-footprint-box" title="Empreinte officielle">
          <span class="dex-fp-label">EMPREINTE</span>
          <div class="dex-fp-well">${footprintHtml}</div>
        </div>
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
  else if (activeTab === 'bag') renderBag();
  else if (activeTab === 'battle') renderBattle();
  else if (activeTab === 'shop') renderShop();
  else if (activeTab === 'casino') renderCasino();
  else if (activeTab === 'poffinerie') renderPoffinerie();
  else if (activeTab === 'world') renderWorldMap();
  else if (activeTab === 'dex') renderDex();
  else if (activeTab === 'sprites') renderSettings();
}

// --- Static Control Wiring ---
document.querySelectorAll('.nav-btn, #btn-header-options').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
document.querySelectorAll('[data-breeder]').forEach((btn) => {
  btn.addEventListener('click', () => switchBreederSubtab(btn.dataset.breeder));
});
document.querySelectorAll('[data-casino-sub]').forEach((btn) => {
  btn.addEventListener('click', () => switchCasinoSubtab(btn.dataset.casinoSub));
});
document.getElementById('btn-reroll-casino-prizes')?.addEventListener('click', async () => {
  const res = await window.pocketDesk.rerollDailyCasinoPrizes();
  if (res.ok) showToast('Nouveaux lots au Comptoir de Voilaroc !');
  else showToast(res.error);
});
document.querySelectorAll('[data-buy-tokens]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const qty = Number(btn.dataset.buyTokens);
    const res = await window.pocketDesk.buyCasinoTokens(qty);
    if (res.ok) showToast(`+${res.qty} Jetons ajoutés à ta Boîte Jetons !`);
    else showToast(res.error);
  });
});
document.getElementById('btn-slot-spin')?.addEventListener('click', handleStartSlotSpin);
document.getElementById('btn-slot-stop-0')?.addEventListener('click', () => handleStopSlotReel(0));
document.getElementById('btn-slot-stop-1')?.addEventListener('click', () => handleStopSlotReel(1));
document.getElementById('btn-slot-stop-2')?.addEventListener('click', () => handleStopSlotReel(2));
document.getElementById('btn-slot-stop-all')?.addEventListener('click', handleStopAllReels);

window.addEventListener('keydown', (e) => {
  if (activeTab !== 'casino' || activeCasinoSubtab !== 'slots') return;
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === ' ') {
    e.preventDefault();
    if (!slotUi.spinning.some(Boolean)) handleStartSlotSpin();
    else {
      const next = [0, 1, 2].find((c) => slotUi.spinning[c]);
      if (next !== undefined) handleStopSlotReel(next);
    }
  } else if (k === 'y') {
    handleStopSlotReel(0);
  } else if (k === 'b') {
    handleStopSlotReel(1);
  } else if (k === 'a') {
    handleStopSlotReel(2);
  }
});
document.querySelectorAll('[data-bag-pocket]').forEach((btn) => {
  btn.addEventListener('click', () => switchBagPocket(btn.dataset.bagPocket));
});
document.getElementById('opt-bag-show-empty')?.addEventListener('change', (e) => {
  bagShowEmpty = e.target.checked;
  renderBag(true);
});
document.getElementById('search-bag')?.addEventListener('input', () => snap && renderBag(true));
document.getElementById('btn-open-bag-from-shop')?.addEventListener('click', () => {
  switchTab('bag');
  switchBagPocket('evo');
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
  const list = snap?.daycare || [];
  if (list.length === 0) { showToast('La Pension est vide.'); return; }
  const owned = new Set((snap?.pets || []).map((p) => p.speciesId));
  let count = 0;
  let totalCoins = 0;
  for (const p of list) {
    const isValuable = p.shiny || p.isNewDex || Boolean(p.title) || ['legendary', 'mythic'].includes(p.species?.rarity);
    if (!isValuable && owned.has(p.speciesId)) {
      count += 1;
      totalCoins += (p.sellValue || 0);
    } else {
      owned.add(p.speciesId);
    }
  }
  if (count === 0) {
    showToast('Aucun doublon commun/rare à relâcher (Shiny, Titrés, Nouveaux et Légendaires sont protégés).');
    return;
  }
  const ok = await confirmAction({
    badge: 'RELÂCHE EN MASSE',
    title: `Relâcher ${count} doublon${count > 1 ? 's' : ''} de la Pension ?`,
    message: `Tu recevras +${totalCoins.toLocaleString('fr-FR')} ₽. Les Shiny, Titrés, Nouveaux Pokédex et Légendaires/Fabuleux restent protégés.`,
    warning: 'Cette action est définitive et irréversible.',
    confirmLabel: `Relâcher (${count})`,
    danger: true
  });
  if (!ok) return;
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
  if (type === 'pickup' && payload?.item) {
    showToast(`${payload.petName || 'Ton Pokémon'} a trouvé : +1 ${payload.item.name} (ajouté au Sac) !`);
  } else if (type === 'hatched' && payload?.species) {
    const sp = payload.species;
    if (payload.auto) {
      const dest = payload.inDaycare ? ' → Pension' : '';
      const tStr = payload.title ? ` ${payload.title.label}` : '';
      showToast(`Éclosion : ${payload.pet?.shiny ? '[SHINY] ' : ''}${sp.name}${tStr}${payload.isNewDex ? ' (Nouveau)' : ''}${dest}`);
      return;
    }
    const tags = [snap?.rarityMeta?.[sp.rarity]?.label || sp.rarity];
    if (payload.pet?.gender === 'M') tags.push('Mâle ♂');
    else if (payload.pet?.gender === 'F') tags.push('Femelle ♀');
    if (payload.title) tags.push(`${payload.title.markName} : ${payload.title.bonusLabel}`);
    if (payload.pet?.shiny) tags.push('SHINY');
    if (payload.isNewDex) tags.push('NOUVEAU DEX');
    showRevealModal({
      badge: payload.fromCasino ? 'LOT DU CASINO DE VOILAROC' : (payload.fromShop ? 'NOUVEAU COMPAGNON' : 'ÉCLOSION'),
      title: payload.title ? `${sp.name} ${payload.title.label}` : sp.name,
      species: sp,
      shiny: payload.pet?.shiny,
      desc: sp.description,
      metaTags: tags
    });
  } else if (type === 'mega-evolved' && payload?.mega && payload?.species) {
    showRevealModal({
      badge: payload.mega.isPrimal ? 'PRIMO-RÉSURGENCE (1H)' : 'MÉGA-ÉVOLUTION (1H)',
      title: payload.mega.name,
      species: payload.species,
      shiny: payload.pet?.shiny,
      desc: `${payload.mega.stoneName} brille de mille feux ! Bonus actifs pendant 1 heure entière.`,
      metaTags: ['+25 % Stats', '+35 % ₽ & XP', '+1 Pas couveuse', '+50 % Ramassage']
    });
  } else if (type === 'poffin-auto-cooked' && payload?.poffin) {
    showToast(`Poffinerie Auto : +${payload.qty} ${payload.poffin.name} (Niv.${payload.level}) ajouté(s) au Sac !`);
  } else if (type === 'auto-notice' && payload?.message) {
    showToast(payload.message);
  } else if (type === 'casino-auto-step' && payload) {
    handleAutoCasinoVisualStep(payload);
  } else if (type === 'fossil-revived' && payload?.species) {
    const sp = payload.species;
    const tags = [snap?.rarityMeta?.[sp.rarity]?.label || sp.rarity];
    if (payload.pet?.gender === 'M') tags.push('Mâle ♂');
    else if (payload.pet?.gender === 'F') tags.push('Femelle ♀');
    if (payload.title) tags.push(`${payload.title.markName} : ${payload.title.bonusLabel}`);
    if (payload.pet?.shiny) tags.push('SHINY');
    if (payload.isNewDex) tags.push('NOUVEAU DEX');
    showRevealModal({
      badge: payload.isGalarChimera ? 'CHIMÈRE DE GALAR RÉANIMÉE' : 'RÉSURRECTION ADN RÉUSSIE',
      title: payload.title ? `${sp.name} ${payload.title.label}` : sp.name,
      species: sp,
      shiny: payload.pet?.shiny,
      desc: sp.description,
      metaTags: tags
    });
  } else if (type === 'evolved' && payload?.to) {
    playEvolutionCeremony(payload);
  }
});

// --- Gen 5 Pokémon Evolution Ceremony (Canvas Light Vortex + Elastic Silhouette Morph + Supernova) ---
let evoCeremonyRaf = null;
let evoCeremonyFinishFn = null;

function stopEvolutionCeremony() {
  if (evoCeremonyRaf) {
    cancelAnimationFrame(evoCeremonyRaf);
    evoCeremonyRaf = null;
  }
  evoCeremonyFinishFn = null;
  document.getElementById('evo-ceremony-overlay')?.classList.add('hidden');
}

document.getElementById('btn-close-evo')?.addEventListener('click', stopEvolutionCeremony);
document.getElementById('btn-evo-skip')?.addEventListener('click', () => {
  if (typeof evoCeremonyFinishFn === 'function') evoCeremonyFinishFn();
});

function playEvolutionCeremony(payload) {
  const overlay = document.getElementById('evo-ceremony-overlay');
  const canvas = document.getElementById('evo-canvas');
  const badgeEl = document.getElementById('evo-stage-badge');
  const skipBtn = document.getElementById('btn-evo-skip');
  const fromImg = document.getElementById('evo-sprite-from');
  const toImg = document.getElementById('evo-sprite-to');
  const flashEl = document.getElementById('evo-flash-veil');
  const textEl = document.getElementById('evo-dialogue-text');
  const footerEl = document.getElementById('evo-reveal-footer');
  const metaEl = document.getElementById('evo-reveal-meta');

  if (!overlay || !canvas || !fromImg || !toImg) return;
  if (evoCeremonyRaf) cancelAnimationFrame(evoCeremonyRaf);

  const fromSp = payload.from || payload.to;
  const toSp = payload.to;
  const isShiny = Boolean(payload.pet?.shiny);
  const petGender = payload.pet?.gender;

  const pickSpriteUrl = (sp) => {
    if (!sp) return '';
    if (petGender === 'F' && sp.hasFemaleForm && sp.femaleSpriteUrl) {
      return isShiny ? (sp.femaleShinySpriteUrl || sp.femaleSpriteUrl) : sp.femaleSpriteUrl;
    }
    return isShiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl;
  };

  fromImg.src = pickSpriteUrl(fromSp);
  toImg.src = pickSpriteUrl(toSp);

  // Respect true Pokédex height proportions between pre-evolution and evolved form!
  const rawFromM = Math.max(0.15, (fromSp?.heightDm || 8) / 10);
  const rawToM = Math.max(0.15, (toSp?.heightDm || 12) / 10);
  const maxM = Math.max(rawFromM, rawToM);
  const targetMaxH = maxM >= 1.4 ? 146 : (maxM >= 0.9 ? 132 : 116);
  const scaleEvoSpriteH = (sp, m) => {
    let h = Math.max(66, Math.round(targetMaxH * (m / maxM)));
    if (sp?.spriteStyle === 'gen5') h = Math.min(162, Math.round(h * 1.24));
    return Math.min(162, h);
  };
  fromImg.style.height = `${scaleEvoSpriteH(fromSp, rawFromM)}px`;
  toImg.style.height = `${scaleEvoSpriteH(toSp, rawToM)}px`;

  const regionName = payload.fromVoyage
    ? (snap?.regionVoyageMeta?.[payload.fromVoyage]?.name || String(payload.fromVoyage))
    : null;

  badgeEl.textContent = payload.fromFusion
    ? 'FUSION LÉGENDAIRE'
    : (regionName
      ? (payload.localEvolution ? `ÉVOLUTION LOCALE • ${regionName.toUpperCase()}` : `VOYAGE ${regionName.toUpperCase()} • ÉVOLUTION`)
      : 'ÉVOLUTION');

  const petLabel = payload.pet?.nickname || fromSp.name;
  textEl.textContent = payload.fromFusion
    ? `L’énergie résonne… ${fromSp.name} entame sa fusion !`
    : (regionName
      ? (payload.localEvolution
        ? `À ${regionName} ! Quoi ? ${petLabel} évolue !`
        : `De retour de ${regionName} ! Quoi ? ${petLabel} évolue !`)
      : `Quoi ? ${petLabel} évolue !`);

  footerEl.classList.add('hidden');
  skipBtn.classList.remove('hidden');
  flashEl.style.opacity = '0';

  const rarityLabel = snap?.rarityMeta?.[toSp.rarity]?.label || toSp.rarity;
  const typeTags = (toSp.types || [toSp.type]).map((t) => {
    const tm = snap?.typeMeta?.[t];
    return `<span class="type-pill" style="background:${tm?.color || '#64748b'};">${tm?.label || t}</span>`;
  }).join('');
  metaEl.innerHTML = `${typeTags}<span class="meta-tag">${rarityLabel}</span>${isShiny ? '<span class="meta-tag" style="background:#fef08a;color:#854d0e;border-color:#eab308;">★ SHINY</span>' : ''}`;

  overlay.classList.remove('hidden');

  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const CX = W / 2;
  const CY = H / 2 - 6;

  // Ambient cosmic stars
  const stars = Array.from({ length: 42 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 0.8 + Math.random() * 1.8,
    tw: Math.random() * Math.PI * 2,
    sp: 0.03 + Math.random() * 0.05
  }));

  // Inward-spiraling Gen 5 energy orbs
  const spiralOrbs = Array.from({ length: 44 }, (_, i) => ({
    angle: (i / 44) * Math.PI * 2 + Math.random() * 0.4,
    dist: 110 + Math.random() * 140,
    speed: 1.6 + Math.random() * 1.8,
    angVel: 0.035 + Math.random() * 0.03,
    size: 2.2 + Math.random() * 3.8,
    hue: i % 3 === 0 ? '#fde047' : (i % 2 === 0 ? '#7dd3fc' : '#ffffff')
  }));

  // Supernova burst particles (spawned at burst moment)
  const burstParticles = [];
  let burstSpawned = false;
  let revealed = false;
  let revealStartedAt = 0;

  const spawnBurst = () => {
    if (burstSpawned) return;
    burstSpawned = true;
    for (let i = 0; i < 68; i++) {
      const ang = (i / 68) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 2.4 + Math.random() * 7.8;
      burstParticles.push({
        x: CX,
        y: CY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 5.2,
        life: 1.0,
        decay: 0.011 + Math.random() * 0.014,
        diamond: i % 2 === 0,
        color: i % 4 === 0 ? '#fde047' : (i % 3 === 0 ? '#38bdf8' : '#ffffff')
      });
    }
  };

  const showFinalState = (instant = false) => {
    if (revealed) return;
    revealed = true;
    revealStartedAt = instant ? 0 : performance.now();
    spawnBurst();
    if (instant) flashEl.style.opacity = '0';
    fromImg.style.opacity = '0';
    toImg.style.opacity = '1';
    toImg.style.filter = isShiny
      ? 'drop-shadow(0 0 14px rgba(250, 204, 21, 0.85))'
      : 'drop-shadow(0 0 12px rgba(125, 211, 252, 0.65))';
    toImg.style.transform = 'scale(1.12) translateY(-8px)';
    setTimeout(() => {
      toImg.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
      toImg.style.transform = 'scale(1) translateY(0)';
    }, 50);

    skipBtn.classList.add('hidden');
    footerEl.classList.remove('hidden');
    textEl.innerHTML = payload.fromFusion
      ? `Fusion réussie ! <strong>${toSp.name}</strong> s’éveille !`
      : (regionName
        ? (payload.localEvolution
          ? `Félicitations ! À ${regionName}, <strong>${petLabel}</strong> a évolué en <strong>${toSp.name}</strong> !`
          : `Félicitations ! De retour de ${regionName}, <strong>${petLabel}</strong> a évolué en <strong>${toSp.name}</strong> !`)
        : `Félicitations ! Votre <strong>${petLabel}</strong> a évolué en <strong>${toSp.name}</strong> !`);
  };

  toImg.style.transition = 'none';
  fromImg.style.transition = 'none';

  const T_AWAKEN = 1050;
  const T_MORPH_END = 4550;
  const T_FLASH_PEAK = 4800;
  const startedAt = performance.now();

  evoCeremonyFinishFn = () => {
    showFinalState(true);
  };

  const drawDiamond = (x, y, s, color, alpha) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.62, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.62, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const renderFrame = (now) => {
    const t = now - startedAt;
    const morphProgress = revealed ? 1 : Math.max(0, Math.min(1, (t - T_AWAKEN) / (T_MORPH_END - T_AWAKEN)));

    // 1. Background cosmic radial vortex
    const bgGrad = ctx.createRadialGradient(CX, CY, 12, CX, CY, 250);
    if (revealed) {
      bgGrad.addColorStop(0, '#0284c7');
      bgGrad.addColorStop(0.45, '#1e3a8a');
      bgGrad.addColorStop(1, '#070b1a');
    } else {
      bgGrad.addColorStop(0, morphProgress > 0.65 ? '#38bdf8' : '#1d4ed8');
      bgGrad.addColorStop(0.5, '#1e1b4b');
      bgGrad.addColorStop(1, '#050814');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Twinkling starfield
    for (const st of stars) {
      st.tw += st.sp;
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(st.tw));
      ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Rotating Gen 5 light shafts / starburst rays
    const rayAlpha = revealed ? 0.18 : (0.10 + morphProgress * 0.42);
    const rayRot = (now * 0.00055) * (1 + (revealed ? 0.3 : morphProgress * 3.8));
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(rayRot);
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate((Math.PI * 2) / rayCount);
      const rg = ctx.createLinearGradient(0, 0, 0, -250);
      rg.addColorStop(0, `rgba(186, 230, 253, ${rayAlpha.toFixed(2)})`);
      rg.addColorStop(0.55, `rgba(56, 189, 248, ${(rayAlpha * 0.35).toFixed(2)})`);
      rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-15, -250);
      ctx.lineTo(15, -250);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4. Phase-specific canvas energy (inward spiraling orbs + twin orbiting light ribbons)
    if (!revealed) {
      // Expanding pulse ring
      const ringPhase = (now * (0.0012 + morphProgress * 0.0025)) % 1;
      ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - ringPhase) * (0.35 + morphProgress * 0.5)).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(CX, CY, 22 + ringPhase * 138, 0, Math.PI * 2);
      ctx.stroke();

      // Inward-converging Gen 5 light orbs
      for (const orb of spiralOrbs) {
        orb.angle += orb.angVel * (1 + morphProgress * 2.4);
        orb.dist -= orb.speed * (0.7 + morphProgress * 2.2);
        if (orb.dist < 10) {
          orb.dist = 155 + Math.random() * 85;
          orb.angle = Math.random() * Math.PI * 2;
        }
        const ox = CX + Math.cos(orb.angle) * orb.dist;
        const oy = CY + Math.sin(orb.angle) * orb.dist * 0.78;
        const alpha = Math.min(1, orb.dist / 45) * (0.55 + morphProgress * 0.45);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = orb.hue;
        ctx.shadowColor = orb.hue;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.size * (0.65 + (1 - orb.dist / 240) * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Twin glowing Gen 5 DNA-like orbiting ribbons during morph
      if (morphProgress > 0.05) {
        const ribbonRadius = 82 * (1 - morphProgress * 0.45);
        for (let strand = 0; strand < 2; strand++) {
          ctx.save();
          ctx.beginPath();
          const baseAng = now * 0.0065 + strand * Math.PI;
          for (let step = 0; step <= 14; step++) {
            const a = baseAng - step * 0.14;
            const r = ribbonRadius + Math.sin(step * 0.5) * 8;
            const px = CX + Math.cos(a) * r;
            const py = CY + Math.sin(a) * r * 0.44 + (step - 7) * 4.5;
            if (step === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.strokeStyle = strand === 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(253, 224, 71, 0.85)';
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          ctx.shadowColor = strand === 0 ? '#38bdf8' : '#facc15';
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 5. Supernova burst particles
    for (const bp of burstParticles) {
      if (bp.life <= 0) continue;
      bp.x += bp.vx;
      bp.y += bp.vy;
      bp.vx *= 0.965;
      bp.vy *= 0.965;
      bp.life -= bp.decay;
      if (bp.diamond) {
        drawDiamond(bp.x, bp.y, bp.size, bp.color, bp.life);
      } else {
        ctx.save();
        ctx.globalAlpha = Math.max(0, bp.life);
        ctx.fillStyle = bp.color;
        ctx.shadowColor = bp.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Drive the 2 Sprites (Awaken -> Luminous Elastic Silhouette Cross-Morph -> Supernova -> Reveal)
    if (!revealed) {
      if (t < T_AWAKEN) {
        const p = t / T_AWAKEN;
        const glowAmt = Math.min(1, p * 1.15);
        fromImg.style.opacity = '1';
        toImg.style.opacity = '0';
        fromImg.style.transform = `scale(${(1 + Math.sin(p * Math.PI * 3) * 0.04).toFixed(3)})`;
        fromImg.style.filter = `brightness(${(1 + glowAmt * 2.5).toFixed(2)}) drop-shadow(0 0 ${Math.round(8 + glowAmt * 18)}px #7dd3fc)`;
        flashEl.style.opacity = '0';
      } else if (t < T_MORPH_END) {
        // Accelerating phase integral: phi(u) = 2*pi*(1.1*u + 4.4*u^2.2) -> smooth crescendo!
        const u = morphProgress;
        const phi = Math.PI * 2 * (1.2 * u + 4.5 * Math.pow(u, 2.2));
        // Smooth wave in [0, 1]: 0 = FROM silhouette, 1 = TO silhouette
        const blend = 0.5 - 0.5 * Math.cos(phi);
        const squash = Math.sin(phi) * (0.14 + u * 0.08);
        const swell = 1 + u * 0.14;

        const fromOp = Math.pow(1 - blend, 0.72);
        const toOp = Math.pow(blend, 0.72);
        const fromSx = (swell * (1 - squash)).toFixed(3);
        const fromSy = (swell * (1 + squash)).toFixed(3);
        const toSx = (swell * (1 + squash)).toFixed(3);
        const toSy = (swell * (1 - squash)).toFixed(3);

        const silFilter = `brightness(0) invert(1) drop-shadow(0 0 ${Math.round(14 + u * 18)}px #38bdf8) drop-shadow(0 0 6px #ffffff)`;
        fromImg.style.opacity = fromOp.toFixed(3);
        fromImg.style.transform = `scale(${fromSx}, ${fromSy})`;
        fromImg.style.filter = silFilter;

        toImg.style.opacity = toOp.toFixed(3);
        toImg.style.transform = `scale(${toSx}, ${toSy})`;
        toImg.style.filter = silFilter;

        flashEl.style.opacity = u > 0.88 ? (((u - 0.88) / 0.12) * 0.45).toFixed(3) : '0';
      } else if (t < T_FLASH_PEAK) {
        const p = (t - T_FLASH_PEAK + 250) / 250;
        fromImg.style.opacity = '0';
        toImg.style.opacity = '1';
        toImg.style.transform = `scale(${(1.16 + p * 0.28).toFixed(3)})`;
        toImg.style.filter = 'brightness(0) invert(1) drop-shadow(0 0 28px #ffffff)';
        flashEl.style.opacity = Math.min(1, 0.45 + p * 0.65).toFixed(3);
      } else {
        showFinalState(false);
      }
    } else if (revealStartedAt > 0) {
      const fadeP = (now - revealStartedAt) / 680;
      if (fadeP < 1) {
        flashEl.style.opacity = Math.max(0, 1 - fadeP).toFixed(3);
      } else if (flashEl.style.opacity !== '0') {
        flashEl.style.opacity = '0';
      }
    }

    evoCeremonyRaf = requestAnimationFrame(renderFrame);
  };

  evoCeremonyRaf = requestAnimationFrame(renderFrame);
}

// Auto-Casino & Auto-Rest toggle handlers
function handleAutoCasinoVisualStep(payload) {
  if (payload.step === 'spin' && payload.spinData) {
    const res = payload.spinData;
    slotUi.firstStopped = null;
    slotUi.resolvedResult = null;
    slotUi.resolving = false;
    slotUi.lastPayout = 0;

    const banner = document.getElementById('slot-result-banner');
    if (banner) {
      banner.classList.remove('is-win');
      banner.textContent = res.inBonus
        ? 'AUTO — Mode Bonus Mélofée ! Tes clics/touches stoppent les rouleaux…'
        : 'AUTO — Rouleaux lancés ! Continue de cliquer/taper pour stopper Y → B → A…';
    }
    const payoutEl = document.getElementById('slot-led-payout');
    if (payoutEl) payoutEl.textContent = '0000';
    document.querySelector('.slot-mini-led.led-win')?.classList.remove('flashing');
    document.querySelectorAll('.reel-cell').forEach((c) => c.classList.remove('win-cell'));
    document.querySelectorAll('.pl-lamp').forEach((d) => d.classList.remove('win-hit'));

    for (let col = 0; col < 3; col++) {
      slotUi.spinning[col] = true;
      const reelEl = document.getElementById(`slot-reel-${col}`);
      reelEl?.classList.remove('locked-snap');
      reelEl?.classList.add('spinning');
      let offset = Math.floor(Math.random() * SLOT_CYCLE_SYMBOLS.length);
      clearInterval(slotUi.intervals[col]);
      slotUi.intervals[col] = setInterval(() => {
        offset = (offset + 1) % SLOT_CYCLE_SYMBOLS.length;
        paintSlotReel(col, [
          SLOT_CYCLE_SYMBOLS[offset % 6],
          SLOT_CYCLE_SYMBOLS[(offset + 2) % 6],
          SLOT_CYCLE_SYMBOLS[(offset + 4) % 6]
        ]);
      }, 68 + col * 10);
    }
    updateSlotNightStage(res);
    updateSlotButtonsUi();
    return;
  }

  if (payload.step === 'stop' && typeof payload.col === 'number') {
    const col = payload.col;
    clearInterval(slotUi.intervals[col]);
    slotUi.intervals[col] = null;
    slotUi.spinning[col] = false;
    const reelEl = document.getElementById(`slot-reel-${col}`);
    reelEl?.classList.remove('spinning');
    reelEl?.classList.add('locked-snap');
    if (payload.grid) {
      slotUi.grid = payload.grid;
      paintSlotReel(col, [payload.grid[0][col], payload.grid[1][col], payload.grid[2][col]]);
    }
    updateSlotButtonsUi();
    return;
  }

  if (payload.step === 'finish' && payload.result) {
    const r = payload.result;
    for (let col = 0; col < 3; col++) {
      clearInterval(slotUi.intervals[col]);
      slotUi.intervals[col] = null;
      slotUi.spinning[col] = false;
      const reelEl = document.getElementById(`slot-reel-${col}`);
      reelEl?.classList.remove('spinning');
      if (col === 2) reelEl?.classList.add('locked-snap');
    }
    slotUi.resolvedResult = r;
    slotUi.grid = r.grid;
    slotUi.lastPayout = r.payout || 0;
    paintSlotGrid(r.grid, r.winningLines || []);

    const payoutEl = document.getElementById('slot-led-payout');
    if (payoutEl) payoutEl.textContent = String(r.payout || 0).padStart(4, '0');
    const winLed = document.querySelector('.slot-mini-led.led-win');
    if (winLed) winLed.classList.toggle('flashing', r.payout > 0);

    const banner = document.getElementById('slot-result-banner');
    if (banner) {
      const parts = [];
      if (r.payout > 0) parts.push(`+${r.payout} Jetons !`);
      if (r.triggeredReplay) parts.push('REPLAY gratuit !');
      if (r.directDrop) parts.push(`LOT BONUS : +1 ${r.directDrop.name} !`);
      if (r.bonusStarted) parts.push('MODE BONUS MÉLOFÉE !');
      if (parts.length > 0) {
        banner.textContent = `AUTO — ${parts.join(' • ')}`;
        banner.classList.add('is-win');
      } else {
        banner.textContent = 'AUTO — Prochain tour au prochain clic/touche…';
        banner.classList.remove('is-win');
      }
    }
    if (r.directDrop) {
      showToast(`AUTO-SPIN JACKPOT : +1 ${r.directDrop.name} !`);
    }
    updateSlotNightStage({
      inBonus: r.bonusSpinsLeft > 0,
      clefairyVariant: r.clefairyVariant,
      bonusSpinsLeft: r.bonusSpinsLeft,
      bonusStreak: r.bonusStreak,
      moonColor: 'gold'
    });
    updateSlotButtonsUi();
  }
}

document.getElementById('btn-slot-auto')?.addEventListener('click', async () => {
  const next = !Boolean(snap?.state?.settings?.autoCasinoEnabled);
  await window.pocketDesk.updateSettings({ autoCasinoEnabled: next });
  showToast(next
    ? 'Auto-Spin Casino ACTIVÉ : tes clics & touches clavier jouent automatiquement !'
    : 'Auto-Spin Casino désactivé.');
});

const toggleAutoRestHandler = async () => {
  const next = !Boolean(snap?.state?.settings?.autoRestEnabled);
  await window.pocketDesk.updateSettings({ autoRestEnabled: next });
  showToast(next
    ? 'Repos & Rotation Auto ACTIVÉ : repos automatique ≤15 % et relais Équipe → PC !'
    : 'Repos & Rotation Auto désactivé.');
};
document.getElementById('btn-toggle-autorest-dorm')?.addEventListener('click', toggleAutoRestHandler);
document.getElementById('btn-toggle-autorest-team')?.addEventListener('click', toggleAutoRestHandler);

const toggleAutoSwapHandler = async () => {
  const next = !(snap?.state?.settings?.autoRestAllowTeamSwap !== false);
  await window.pocketDesk.updateSettings({ autoRestAllowTeamSwap: next });
  showToast(next
    ? 'Swap PC Auto ACTIVÉ : la Boîte PC prend le relais quand toute l’équipe est fatiguée.'
    : 'Swap PC Auto DÉSACTIVÉ : tes Pokémon font leur sieste sur le bureau sans être remplacés.');
};
document.getElementById('btn-toggle-autoswap-dorm')?.addEventListener('click', toggleAutoSwapHandler);
document.getElementById('btn-toggle-autoswap-team')?.addEventListener('click', toggleAutoSwapHandler);

// ============================================================================
// LA POFFINERIE (CUISINE À POFFINS + EASTER EGG MOTISMA + VERGER 6 PARCELLES)
// ============================================================================
function switchPoffinSubtab(name) {
  activePoffinSubtab = name;
  document.querySelectorAll('[data-poffin-sub]').forEach((b) => b.classList.toggle('active', b.dataset.poffinSub === name));
  document.querySelectorAll('#tab-poffinerie .subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `poffin-sub-${name}`));
  lastPoffinKey = '';
  if (snap) renderPoffinerie(true);
}

document.querySelectorAll('[data-poffin-sub]').forEach((b) => {
  b.addEventListener('click', () => switchPoffinSubtab(b.dataset.poffinSub));
});

// Hidden Kitchen Appliances Easter Egg -> Transform Rotom!
const ROTOM_APPLIANCE_META = {
  'rotom-heat':  { label: 'le four micro-ondes', formName: 'Motisma Chaleur' },
  'rotom-wash':  { label: 'le lave-linge',       formName: 'Motisma Lavage' },
  'rotom-frost': { label: 'le réfrigérateur',    formName: 'Motisma Froid' },
  'rotom-fan':   { label: 'le ventilateur',      formName: 'Motisma Hélice' },
  'rotom-mow':   { label: 'la tondeuse',         formName: 'Motisma Tonte' }
};
const ROTOM_IDS = ['rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow'];

document.querySelectorAll('[data-rotom-appliance]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const targetForm = btn.dataset.rotomAppliance;
    const info = ROTOM_APPLIANCE_META[targetForm];
    const rotoms = (snap?.pets || []).filter((p) => ROTOM_IDS.includes(p.speciesId));
    if (rotoms.length === 0) {
      showInlineClueBubble(btn, `Cela devrait intéresser un Pokémon en particulier…`);
      return;
    }
    // Prefer the Rotom on desk/team, or first owned Rotom
    const rotom = rotoms.find((p) => p.onDesk) || rotoms.find((p) => p.inTeam) || rotoms[0];
    const nextForm = rotom.speciesId === targetForm ? 'rotom' : targetForm;
    const res = await window.pocketDesk.changePetForm(rotom.uid, nextForm);
    if (res.ok && res.to) {
      const desc = nextForm === 'rotom'
        ? `Motisma sort de ${info?.label || 'l’appareil'} et retrouve sa forme normale !`
        : `Bzzzt ! Motisma s’est glissé dans ${info?.label || 'l’appareil'} et prend la forme ${res.to.name} !`;
      showRevealModal({
        badge: 'CHANGEMENT DE FORME • MOTISMA',
        title: res.to.name,
        species: res.to,
        fromSpecies: res.from,
        shiny: rotom.shiny,
        desc
      });
    } else if (!res.ok) {
      showToast(res.error);
    }
  });
});

// Crashed Meteorite Easter Egg in the Pension Pasture -> Transform Deoxys!
const DEOXYS_CYCLE = ['deoxys', 'deoxys-attack', 'deoxys-defense', 'deoxys-speed'];
const meteorBtn = document.getElementById('btn-deoxys-meteorite');
meteorBtn?.addEventListener('click', async () => {
  const deoxysList = (snap?.pets || []).filter((p) => DEOXYS_CYCLE.includes(p.speciesId));
  if (deoxysList.length === 0) {
    showInlineClueBubble(meteorBtn, 'Cela devrait intéresser un Pokémon en particulier…');
    return;
  }
  const deo = deoxysList.find((p) => p.onDesk) || deoxysList.find((p) => p.inTeam) || deoxysList[0];
  const curIdx = DEOXYS_CYCLE.indexOf(deo.speciesId);
  const nextForm = DEOXYS_CYCLE[(curIdx + 1) % DEOXYS_CYCLE.length];
  const res = await window.pocketDesk.changePetForm(deo.uid, nextForm);
  if (res.ok && res.to) {
    showRevealModal({
      badge: 'MÉTÉORITE • CHANGEMENT DE FORME',
      title: res.to.name,
      species: res.to,
      shiny: deo.shiny,
      desc: `La météorite vibre intensément ! Deoxys adopte sa forme ${res.to.name} !`
    });
  } else if (!res.ok) {
    showToast(res.error);
  }
});

function updatePoffinDoughColor() {
  const dough = document.getElementById('poffin-dough');
  if (!dough || !snap) return;
  const totals = { spicy: 0, dry: 0, sweet: 0, bitter: 0, sour: 0 };
  for (const id of poffinBowl) {
    const b = (snap.berries || []).find((x) => x.id === id);
    if (!b) continue;
    for (const k of Object.keys(totals)) totals[k] += (b.flavors?.[k] || 0);
  }
  let dom = null, best = 0;
  for (const [k, v] of Object.entries(totals)) {
    if (v > best) { best = v; dom = k; }
  }
  const palettes = {
    spicy:  'radial-gradient(circle at 38% 35%, #fecaca 0%, #f87171 58%, #b91c1c 100%)',
    dry:    'radial-gradient(circle at 38% 35%, #dbeafe 0%, #60a5fa 58%, #1d4ed8 100%)',
    sweet:  'radial-gradient(circle at 38% 35%, #fce7f3 0%, #f472b6 58%, #be185d 100%)',
    bitter: 'radial-gradient(circle at 38% 35%, #dcfce7 0%, #4ade80 58%, #15803d 100%)',
    sour:   'radial-gradient(circle at 38% 35%, #fef9c3 0%, #facc15 58%, #a16207 100%)'
  };
  dough.style.background = dom ? palettes[dom] : 'radial-gradient(circle at 38% 35%, #fef3c7 0%, #f5c97b 58%, #d97706 100%)';
}

function startPoffinCookingMinigame() {
  if (poffinCook.active) return;
  if (poffinBowl.length === 0) {
    showToast('Ajoute d’abord 1 à 4 Baies dans le bol !');
    return;
  }
  poffinCook.active = true;
  poffinCook.durationMs = 14000;
  poffinCook.berryIds = [...poffinBowl];
  poffinCook.startedAt = performance.now();
  poffinCook.dir = Math.random() < 0.5 ? 1 : -1;
  poffinCook.nextFlipAt = poffinCook.startedAt + 4600;
  poffinCook.speed = 50;
  poffinCook.angle = 0;
  poffinCook.wrongUntil = 0;
  poffinCook.goodTicks = 0;
  poffinCook.totalTicks = 0;

  const potEl = document.getElementById('poffin-pot-hit');
  const dirEl = document.getElementById('poffin-dir-badge');
  const cookHudEl = document.getElementById('poffin-cook-hud');
  const knobsEl = document.getElementById('stove-knobs-row');
  potEl?.classList.add('cooking');
  cookHudEl?.classList.remove('hidden');
  knobsEl?.classList.add('hidden');
  document.getElementById('btn-poffin-start').disabled = true;
  document.getElementById('poffin-kitchen-status').innerHTML =
    'Spamme <strong>Clic Gauche (↻ Horaire)</strong> ou <strong>Clic Droit (↺ Anti-horaire)</strong> sur la marmite selon le sens indiqué !';

  const updateDirBadge = (flipped = false) => {
    if (!dirEl) return;
    dirEl.textContent = poffinCook.dir > 0 ? 'Clic Gauche • ↻ Horaire' : 'Clic Droit • ↺ Anti-horaire';
    dirEl.classList.toggle('dir-cw', poffinCook.dir > 0);
    dirEl.classList.toggle('dir-ccw', poffinCook.dir < 0);
    if (flipped) {
      dirEl.classList.add('dir-flipped');
      setTimeout(() => dirEl.classList.remove('dir-flipped'), 260);
    }
  };
  updateDirBadge(false);

  const tickCook = async (now) => {
    if (!poffinCook.active) return;
    const elapsed = now - poffinCook.startedAt;
    const remSec = Math.max(0, Math.ceil((poffinCook.durationMs - elapsed) / 1000));

    if (now >= poffinCook.nextFlipAt && elapsed < poffinCook.durationMs - 2200) {
      poffinCook.dir *= -1;
      poffinCook.nextFlipAt = now + 4500;
      updateDirBadge(true);
    }

    // Smooth cooling when not clicking (~24/sec -> ~3 clicks/sec keeps you right in the sweet spot!)
    poffinCook.speed = Math.max(0, Math.min(100, poffinCook.speed - 0.40));
    poffinCook.angle += poffinCook.dir * (poffinCook.speed * 0.0055);
    poffinCook.totalTicks += 1;
    const inSweetSpot = poffinCook.speed >= 32 && poffinCook.speed <= 76;
    if (inSweetSpot) poffinCook.goodTicks += 1;

    const timEl = document.getElementById('poffin-timer-badge');
    const needleEl = document.getElementById('poffin-gauge-needle');
    const swirlEl = document.getElementById('poffin-swirl');
    const spoonEl = document.getElementById('poffin-spoon');
    const fxEl = document.getElementById('poffin-pot-fx');

    if (timEl) timEl.textContent = `${remSec}s`;
    if (needleEl) needleEl.style.left = `${Math.round(poffinCook.speed)}%`;
    // Side-profile elliptical stirring motion of the wooden spoon & simmering surface
    const swayX = Math.sin(poffinCook.angle) * 34;
    const tiltDeg = Math.sin(poffinCook.angle) * 18;
    if (spoonEl) spoonEl.style.transform = `translateX(${swayX.toFixed(1)}px) rotate(${tiltDeg.toFixed(1)}deg)`;
    if (swirlEl) swirlEl.style.transform = `translateX(${(Math.sin(poffinCook.angle) * 10).toFixed(1)}px)`;

    if (fxEl) {
      if (now < (poffinCook.wrongUntil || 0)) {
        fxEl.textContent = 'Mauvais clic !';
        fxEl.style.color = '#fca5a5';
      } else if (poffinCook.speed < 24) {
        fxEl.textContent = 'Clique plus vite !';
        fxEl.style.color = '#fbbf24';
      } else if (poffinCook.speed > 78) {
        fxEl.textContent = 'Doucement, ça déborde !';
        fxEl.style.color = '#f87171';
      } else {
        fxEl.textContent = 'Parfait !';
        fxEl.style.color = '#bbf7d0';
      }
    }

    if (elapsed >= poffinCook.durationMs) {
      poffinCook.active = false;
      potEl?.classList.remove('cooking');
      cookHudEl?.classList.add('hidden');
      knobsEl?.classList.remove('hidden');
      if (fxEl) fxEl.textContent = '';
      if (timEl) timEl.textContent = 'Prêt';

      const quality = poffinCook.totalTicks > 0 ? (poffinCook.goodTicks / poffinCook.totalTicks) : 0.75;
      const res = await window.pocketDesk.cookPoffin(poffinCook.berryIds, Math.max(0.35, Math.min(1.0, quality + 0.14)));
      poffinBowl = [];
      if (res.ok) {
        const msg = `Poffin réussi (${res.quality}%) : +${res.qty} ${res.poffin.name} (Niv.${res.level}) !`;
        document.getElementById('poffin-kitchen-status').textContent = msg;
        showToast(msg);
      } else {
        document.getElementById('poffin-kitchen-status').textContent = res.error;
        showToast(res.error);
      }
      renderPoffinerie(true);
      return;
    }

    poffinCook.rafId = requestAnimationFrame(tickCook);
  };
  poffinCook.rafId = requestAnimationFrame(tickCook);
}

const stoveClickZone = document.getElementById('poffin-stove-bay') || document.getElementById('poffin-pot-hit');
stoveClickZone?.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});
stoveClickZone?.addEventListener('mousedown', (e) => {
  if (!poffinCook.active) return;
  if (e.button !== 0 && e.button !== 2) return;
  e.preventDefault();
  const clickedDir = e.button === 0 ? 1 : -1;
  const potEl = document.getElementById('poffin-pot-hit');

  if (clickedDir === poffinCook.dir) {
    poffinCook.speed = Math.min(98, poffinCook.speed + 11.5);
    poffinCook.angle += poffinCook.dir * 0.85;
    if (potEl) {
      potEl.classList.add('pot-bump');
      setTimeout(() => potEl.classList.remove('pot-bump'), 80);
    }
  } else {
    poffinCook.speed = Math.max(0, poffinCook.speed - 6);
    poffinCook.wrongUntil = performance.now() + 420;
    if (potEl) {
      potEl.classList.remove('wrong-click');
      void potEl.offsetWidth;
      potEl.classList.add('wrong-click');
    }
  }
});

document.getElementById('btn-poffin-start')?.addEventListener('click', startPoffinCookingMinigame);
document.getElementById('btn-poffin-clear-bowl')?.addEventListener('click', () => {
  if (poffinCook.active) return;
  poffinBowl = [];
  renderPoffinerie(true);
});
document.getElementById('btn-poffin-goto-bag')?.addEventListener('click', () => {
  switchTab('bag');
  switchBagPocket('berries');
});
document.getElementById('btn-poffin-auto')?.addEventListener('click', async () => {
  const next = !Boolean(snap?.state?.settings?.autoPoffinEnabled);
  await window.pocketDesk.updateSettings({ autoPoffinEnabled: next });
  showToast(next
    ? 'Cuisine Auto ACTIVÉE : pioche tes Baies du Sac et cuisine automatiquement toutes les 40 actions !'
    : 'Cuisine Auto désactivée.');
});
document.getElementById('btn-orchard-auto')?.addEventListener('click', async () => {
  const next = !Boolean(snap?.state?.settings?.autoOrchardEnabled);
  await window.pocketDesk.updateSettings({ autoOrchardEnabled: next });
  showToast(next
    ? 'Verger Auto ACTIVÉ : récolte et replantation automatiques dès maturité !'
    : 'Verger Auto désactivé.');
});

function renderPoffinerie(force = false) {
  const inv = snap.state.itemInventory || {};
  const pStats = snap.poffinStats || { cooked: 0, autoProgress: 0 };
  const autoPoffinOn = Boolean(snap.state.settings?.autoPoffinEnabled);
  const autoOrchardOn = Boolean(snap.state.settings?.autoOrchardEnabled);

  document.getElementById('poffin-cooked-chip').textContent = `Poffins cuisinés : ${pStats.cooked || 0}`;

  const autoBtn = document.getElementById('btn-poffin-auto');
  if (autoBtn) {
    autoBtn.classList.toggle('active', autoPoffinOn);
    autoBtn.textContent = autoPoffinOn ? 'CUISINE AUTO : ON' : 'CUISINE AUTO : OFF';
  }
  const autoWrap = document.getElementById('poffin-auto-bar-wrap');
  if (autoWrap) {
    autoWrap.classList.toggle('hidden', !autoPoffinOn);
    const target = snap.autoPoffinTarget || 40;
    const prog = Math.min(target, pStats.autoProgress || 0);
    document.getElementById('poffin-auto-progress-txt').textContent = `${prog} / ${target}`;
    document.getElementById('poffin-auto-progress-fill').style.width = `${Math.round((prog / target) * 100)}%`;
  }

  const autoOrcBtn = document.getElementById('btn-orchard-auto');
  if (autoOrcBtn) {
    autoOrcBtn.classList.toggle('active', autoOrchardOn);
    autoOrcBtn.textContent = autoOrchardOn ? 'Verger Auto : ON' : 'Verger Auto : OFF';
  }

  const sig = JSON.stringify({
    sub: activePoffinSubtab,
    bowl: poffinBowl,
    cooking: poffinCook.active,
    autoPoffinOn,
    autoOrchardOn,
    inv,
    orchard: (snap.orchard || []).map((o) => `${o.slot}:${o.berryId}:${o.watered}:${o.ready}:${o.pct}`)
  });
  if (!force && sig === lastPoffinKey) return;
  lastPoffinKey = sig;

  if (activePoffinSubtab === 'kitchen') {
    // Validate bowl against current inventory
    const usedCounts = new Map();
    poffinBowl = poffinBowl.filter((id) => {
      const c = (usedCounts.get(id) || 0) + 1;
      if ((inv[id] || 0) >= c) { usedCounts.set(id, c); return true; }
      return false;
    });

    const bowlEl = document.getElementById('poffin-bowl-slots');
    let bowlHtml = '';
    for (let i = 0; i < 4; i++) {
      const bid = poffinBowl[i];
      const b = bid ? (snap.berries || []).find((x) => x.id === bid) : null;
      if (b) {
        bowlHtml += `<div class="poffin-bowl-slot filled" data-bowl-remove="${i}" title="Retirer ${b.name}"><img src="${b.spriteUrl}" alt="" /><span>${b.name.replace('Baie ', '')}</span></div>`;
      } else {
        bowlHtml += `<div class="poffin-bowl-slot"><span>+${i + 1}</span></div>`;
      }
    }
    bowlEl.innerHTML = bowlHtml;
    bowlEl.querySelectorAll('[data-bowl-remove]').forEach((el) => {
      el.addEventListener('click', () => {
        if (poffinCook.active) return;
        poffinBowl.splice(Number(el.dataset.bowlRemove), 1);
        renderPoffinerie(true);
      });
    });

    document.getElementById('btn-poffin-start').disabled = poffinCook.active || poffinBowl.length === 0;
    updatePoffinDoughColor();

    // Available berries picker
    const ownedBerries = (snap.berries || []).filter((b) => {
      const inBowl = poffinBowl.filter((id) => id === b.id).length;
      return (inv[b.id] || 0) - inBowl > 0;
    });
    document.getElementById('poffin-berries-avail-count').textContent = `${ownedBerries.length} variétés`;
    const pickerEl = document.getElementById('poffin-berry-picker');
    if (ownedBerries.length === 0) {
      pickerEl.innerHTML = '<div class="muted small" style="grid-column:1/-1;">Aucune Baie en stock — cultive ton Verger ou fais des combats/ramassages !</div>';
    } else {
      pickerEl.innerHTML = ownedBerries.map((b) => {
        const left = (inv[b.id] || 0) - poffinBowl.filter((id) => id === b.id).length;
        const fm = snap.flavorMeta?.[b.dominantFlavor];
        return `
          <button class="poffin-berry-chip" data-bowl-add="${b.id}" title="${b.description}">
            <img src="${b.spriteUrl}" alt="" />
            <div style="min-width:0; flex:1;">
              <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${b.name.replace('Baie ', '')}</div>
              <div style="font-size:9px; color:${fm?.color || '#78350f'};">${fm?.label || ''} • ×${left}</div>
            </div>
          </button>
        `;
      }).join('');
      pickerEl.querySelectorAll('[data-bowl-add]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (poffinCook.active) return;
          if (poffinBowl.length >= 4) { showToast('Le bol contient déjà 4 Baies !'); return; }
          poffinBowl.push(btn.dataset.bowlAdd);
          renderPoffinerie(true);
        });
      });
    }

    // Poffin basket summary
    const basketEl = document.getElementById('poffin-basket-grid');
    basketEl.innerHTML = (snap.poffins || []).map((pf) => `
      <div class="poffin-basket-item">
        <img src="${pf.spriteUrl}" alt="${pf.name}" />
        <span>${pf.name.replace('Poffin ', '')}</span>
        <strong style="color:#9a3412;">×${inv[pf.id] || 0}</strong>
      </div>
    `).join('');
  }

  if (activePoffinSubtab === 'orchard') {
    const seedSel = document.getElementById('orchard-seed-select');
    const prevSeed = seedSel?.value;
    const plantable = (snap.berries || []).filter((b) => (inv[b.id] || 0) > 0);
    if (seedSel) {
      seedSel.innerHTML = plantable.length > 0
        ? plantable.map((b) => `<option value="${b.id}" ${b.id === prevSeed ? 'selected' : ''}>${b.name} (×${inv[b.id]}) — ${snap.flavorMeta?.[b.dominantFlavor]?.label || ''}</option>`).join('')
        : '<option value="">Aucune Baie dans le Sac</option>';
    }

    const plotsEl = document.getElementById('orchard-plots-grid');
    plotsEl.innerHTML = (snap.orchard || []).map((pl) => {
      if (!pl.berryId) {
        return `
          <div class="orchard-plot">
            <div class="orchard-plant-stage">
              <span style="font-size:11px; opacity:0.75;">Terre libre</span>
            </div>
            <strong style="font-size:12px;">Parcelle #${pl.slot + 1}</strong>
            <button class="btn-primary" style="width:100%; font-size:11px; padding:5px 8px;" data-orchard-plant="${pl.slot}" ${plantable.length > 0 ? '' : 'disabled'}>Planter</button>
          </div>
        `;
      }
      const b = pl.berry;
      const flavorTreeMap = {
        spicy:  '../sprites/poffinerie/tree-berry-red.png',
        dry:    '../sprites/poffinerie/tree-berry-blue.png',
        sweet:  '../sprites/poffinerie/tree-berry-pink.png',
        bitter: '../sprites/poffinerie/tree-berry-green.png',
        sour:   '../sprites/poffinerie/tree-berry-yellow.png'
      };
      let treeSrc = '../sprites/poffinerie/tree-sprout.png';
      if (pl.ready) treeSrc = flavorTreeMap[b?.dominantFlavor] || '../sprites/poffinerie/tree-berry-yellow.png';
      else if (pl.pct >= 70) treeSrc = '../sprites/poffinerie/tree-bloom.png';
      else if (pl.pct >= 35) treeSrc = '../sprites/poffinerie/tree-taller.png';

      const plantHtml = `
        <img class="orchard-tree-sprite pixel" src="${treeSrc}" alt="" />
        ${pl.ready ? `<img class="orchard-ripe-berry" src="${b?.spriteUrl || ''}" alt="" />` : ''}
      `;
      const remMs = Math.max(0, pl.growsAt - Date.now());
      return `
        <div class="orchard-plot ${pl.watered ? 'watered' : ''} ${pl.ready ? 'ripe' : ''}">
          <div class="orchard-plant-stage">${plantHtml}</div>
          <strong style="font-size:12px;">${b?.name || pl.berryId}</strong>
          <div style="width:100%;">
            <div style="font-size:10px; margin-bottom:2px;" data-orchard-timer="${pl.growsAt}">${pl.ready ? 'Prêt à récolter !' : `${pl.pct}% • ${formatMegaRemaining(remMs)}`}</div>
            <div class="progress-track" style="height:6px;"><div class="progress-fill" style="width:${pl.pct}%; background:${pl.ready ? '#facc15' : '#4ade80'};"></div></div>
          </div>
          <div style="display:flex; gap:5px; width:100%;">
            ${pl.ready
              ? `<button class="btn-accent" style="flex:1; font-size:11px; padding:5px 8px;" data-orchard-harvest="${pl.slot}">Récolter !</button>`
              : `<button class="btn-secondary" style="flex:1; font-size:11px; padding:5px 8px;" data-orchard-water="${pl.slot}" ${pl.watered ? 'disabled' : ''}><img class="sprayduck-btn-icon pixel" src="../sprites/items/sprayduck.png" alt="" />${pl.watered ? 'Arrosé ✓' : 'Arroser (-25%)'}</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    plotsEl.querySelectorAll('[data-orchard-plant]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bid = document.getElementById('orchard-seed-select')?.value;
        if (!bid) return;
        const res = await window.pocketDesk.plantBerry(Number(btn.dataset.orchardPlant), bid);
        if (res.ok) showToast(`${res.berry.name} plantée !`);
        else showToast(res.error);
      });
    });
    plotsEl.querySelectorAll('[data-orchard-water]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pocketDesk.waterOrchardPlot(Number(btn.dataset.orchardWater));
        if (res.ok) showToast('Parcelle arrosée ! Pousse accélérée et récolte boostée !');
        else showToast(res.error);
      });
    });
    plotsEl.querySelectorAll('[data-orchard-harvest]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pocketDesk.harvestOrchardPlot(Number(btn.dataset.orchardHarvest));
        if (res.ok) showToast(`Récolte : +${res.qty} ${res.berry?.name || 'Baies'} !`);
        else showToast(res.error);
      });
    });
  }
}

// Dormitory button listeners
document.getElementById('btn-dorm-tuck')?.addEventListener('click', async () => {
  const uid = document.getElementById('dorm-tuck-select')?.value;
  if (!uid) return;
  const res = await window.pocketDesk.toggleRestBed(uid);
  if (res.ok) showToast('Pokémon installé dans un Lit de Repos Zzz');
  else showToast(res.error);
});
document.getElementById('btn-dorm-buy-bed')?.addEventListener('click', () => {
  switchTab('shop');
  switchBreederSubtab('eggs');
});

// ==========================================================================
// WORLD MAP TAB — TRAVEL BETWEEN REGIONS & REGIONAL SPAWN BIAS
// ==========================================================================
document.getElementById('stat-region-row')?.addEventListener('click', () => {
  switchTab('world');
});

// Territory highlight zones matching each region's landmass on sprites/ui/pokemon-world-map.jpg
const WORLD_REGION_ZONES = {
  sinnoh: { x: 1.5,  y: 1.0,  w: 23.0, h: 24.5, rx: 3.0 },
  johto:  { x: 7.0,  y: 52.5, w: 24.0, h: 22.0, rx: 3.0 },
  kanto:  { x: 31.5, y: 51.0, w: 18.5, h: 24.0, rx: 3.0 },
  hoenn:  { x: 1.5,  y: 76.0, w: 23.5, h: 23.0, rx: 3.0 },
  unova:  { x: 50.5, y: 24.0, w: 24.5, h: 26.0, rx: 3.0 },
  alola:  { x: 53.5, y: 51.0, w: 19.5, h: 47.0, rx: 3.5 },
  galar:  { x: 75.5, y: 2.0,  w: 17.5, h: 48.0, rx: 3.5 },
  kalos:  { x: 76.0, y: 50.5, w: 23.0, h: 23.5, rx: 3.0 },
  paldea: { x: 76.0, y: 74.5, w: 23.0, h: 24.5, rx: 3.0 }
};

function updateWorldMapHighlights() {
  const wm = snap?.worldMap;
  if (!wm) return;

  const cur = wm.regions.find((r) => r.id === wm.currentRegionId) || wm.regions[0];
  const sel = wm.regions.find((r) => r.id === selectedWorldRegionId) || cur;
  const hov = hoveredWorldRegionId ? wm.regions.find((r) => r.id === hoveredWorldRegionId) : null;

  // Active travel target shown on the map: hovered region (if different from current), else clicked target
  const target = (hov && hov.id !== cur.id)
    ? hov
    : (sel.id !== cur.id ? sel : null);
  const hasTarget = Boolean(target);

  // 1. Live Trip Status Bar above the map
  const tripBar = document.getElementById('world-trip-bar');
  if (tripBar) {
    if (target) {
      const isHoverPreview = Boolean(hov && hov.id === target.id && sel.id !== target.id);
      tripBar.innerHTML = `
        <span class="wtb-node wtb-cur">Position : ${cur.name}</span>
        <span class="wtb-arrow">⛵ ${target.travelCost.toLocaleString('fr-FR')} ₽</span>
        <span class="wtb-node wtb-target">${isHoverPreview ? 'Aperçu' : 'Cible'} : ${target.name}</span>
      `;
    } else {
      tripBar.innerHTML = `
        <span class="wtb-node wtb-cur">Position actuelle : ${cur.name}</span>
        <span class="wtb-hint">Survole une région pour voir le trajet • Clique pour préparer ton embarquement</span>
      `;
    }
  }

  // 2. Highlight territories on the SVG zone layer
  document.querySelectorAll('#world-zones-svg .world-zone').forEach((el) => {
    const rid = el.dataset.worldZone;
    const isCur = rid === cur.id;
    const isTarget = Boolean(target && rid === target.id);
    const isHover = Boolean(hov && rid === hov.id);
    el.classList.toggle('is-current', isCur);
    el.classList.toggle('is-target', isTarget);
    el.classList.toggle('is-hover', isHover);
    el.classList.toggle('is-dimmed', hasTarget && !isCur && !isTarget);
  });

  // 3. Highlight map labels / pins & update dynamic badges
  document.querySelectorAll('#world-map-pins .world-pin').forEach((btn) => {
    const rid = btn.dataset.worldRegion;
    const r = wm.regions.find((x) => x.id === rid);
    const isCur = rid === cur.id;
    const isTarget = Boolean(target && rid === target.id);
    const isHover = Boolean(hov && rid === hov.id);

    btn.classList.toggle('current', isCur);
    btn.classList.toggle('target', isTarget);
    btn.classList.toggle('is-hover', isHover);
    btn.classList.toggle('is-dimmed', hasTarget && !isCur && !isTarget);

    let badge = btn.querySelector('.world-pin-badge');
    if (isCur) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'world-pin-badge';
        btn.appendChild(badge);
      }
      badge.className = 'world-pin-badge badge-cur';
      badge.textContent = 'TU ES ICI';
    } else if (isTarget && r) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'world-pin-badge';
        btn.appendChild(badge);
      }
      badge.className = 'world-pin-badge badge-target';
      badge.textContent = `${r.travelCost.toLocaleString('fr-FR')} ₽`;
    } else if (badge) {
      badge.remove();
    }
  });

  // 4. Route arc + pulsing radar rings + midpoint fare pill
  const svgEl = document.getElementById('world-route-svg');
  const fareEl = document.getElementById('world-route-fare');
  if (svgEl) {
    let svgHtml = `<circle class="world-radar-cur" cx="${cur.x}" cy="${cur.y}" r="3.4" />`;
    if (target) {
      const dx = target.x - cur.x;
      const dy = target.y - cur.y;
      const dist = Math.hypot(dx, dy);
      const mx = (cur.x + target.x) / 2;
      const my = Math.max(5, Math.min(cur.y, target.y) - Math.min(15, dist * 0.24));
      const d = `M ${cur.x} ${cur.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${target.x} ${target.y}`;
      svgHtml += `
        <path class="world-route-glow" d="${d}" />
        <path class="world-route-line" d="${d}" />
        <circle class="world-radar-target" cx="${target.x}" cy="${target.y}" r="3.4" />
      `;
      if (fareEl) {
        // Quadratic Bezier midpoint at t=0.5: 0.25*P0 + 0.5*P1 + 0.25*P2
        const fx = 0.25 * cur.x + 0.5 * mx + 0.25 * target.x;
        const fy = 0.25 * cur.y + 0.5 * my + 0.25 * target.y;
        fareEl.style.left = `${fx.toFixed(1)}%`;
        fareEl.style.top = `${fy.toFixed(1)}%`;
        fareEl.textContent = `⛵ ${target.travelCost.toLocaleString('fr-FR')} ₽`;
        fareEl.classList.remove('hidden');
      }
    } else if (fareEl) {
      fareEl.classList.add('hidden');
    }
    svgEl.innerHTML = svgHtml;
  }
}

async function embarkToWorldRegion(regionId) {
  const wm = snap?.worldMap;
  if (!wm || regionId === wm.currentRegionId) return;
  const res = await window.pocketDesk.travelToRegion(regionId);
  if (res.ok) {
    hoveredWorldRegionId = null;
    selectedWorldRegionId = res.to.id;
    showToast(`Bienvenue à ${res.to.name} ! (+${wm.spawnBiasPct} % d’apparition pour les Pokémon de ${res.to.name})`);
    renderWorldMap(true);
  } else {
    showToast(res.error);
  }
}

function renderWorldMap(force = false) {
  const wm = snap?.worldMap;
  if (!wm) return;

  if (!selectedWorldRegionId || !wm.regions.some((r) => r.id === selectedWorldRegionId)) {
    selectedWorldRegionId = wm.currentRegionId;
  }

  const sig = `${wm.currentRegionId}:${selectedWorldRegionId}:${snap.state.coins}`;
  if (!force && sig === lastWorldKey) return;
  lastWorldKey = sig;

  const cur = wm.regions.find((r) => r.id === wm.currentRegionId) || wm.regions[0];
  const sel = wm.regions.find((r) => r.id === selectedWorldRegionId) || cur;

  const pill = document.getElementById('world-current-pill');
  if (pill) pill.textContent = `Position : ${cur.name} (+${wm.spawnBiasPct} % apparition)`;

  // Render interactive territory highlight zones over each region
  const zonesSvg = document.getElementById('world-zones-svg');
  if (zonesSvg) {
    zonesSvg.innerHTML = wm.regions.map((r) => {
      const z = WORLD_REGION_ZONES[r.id];
      if (!z) return '';
      return `<rect class="world-zone" data-world-zone="${r.id}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="${z.rx}" ry="${z.rx}"><title>${r.name} — ${r.tagline}</title></rect>`;
    }).join('');

    zonesSvg.querySelectorAll('[data-world-zone]').forEach((rect) => {
      const rid = rect.dataset.worldZone;
      rect.addEventListener('mouseenter', () => {
        hoveredWorldRegionId = rid;
        updateWorldMapHighlights();
      });
      rect.addEventListener('mouseleave', () => {
        if (hoveredWorldRegionId === rid) hoveredWorldRegionId = null;
        updateWorldMapHighlights();
      });
      rect.addEventListener('click', () => {
        selectedWorldRegionId = rid;
        renderWorldMap(true);
      });
      rect.addEventListener('dblclick', () => {
        if (rid !== wm.currentRegionId) embarkToWorldRegion(rid);
      });
    });
  }

  // Render bold cartographic region name labels / pins on the unified map
  const pinsEl = document.getElementById('world-map-pins');
  if (pinsEl) {
    pinsEl.innerHTML = wm.regions.map((r) => `
      <button class="world-pin" data-world-region="${r.id}" style="left:${r.x}%; top:${r.y}%;" title="${r.name} — ${r.tagline}${r.isCurrent ? ' (Position actuelle)' : ` (${r.travelCost.toLocaleString('fr-FR')} ₽)`}">
        ${r.isCurrent
          ? '<img class="world-pin-ferry pixel" src="../sprites/ui/voyage-ferry.png" alt="" />'
          : `<span class="world-pin-dot" style="background:${r.color};"></span>`
        }
        <span>${r.name}</span>
        ${r.regionalForm ? '<span class="world-pin-regstar" title="Formes régionales">★</span>' : ''}
      </button>
    `).join('');

    pinsEl.querySelectorAll('[data-world-region]').forEach((btn) => {
      const rid = btn.dataset.worldRegion;
      btn.addEventListener('mouseenter', () => {
        hoveredWorldRegionId = rid;
        updateWorldMapHighlights();
      });
      btn.addEventListener('mouseleave', () => {
        if (hoveredWorldRegionId === rid) hoveredWorldRegionId = null;
        updateWorldMapHighlights();
      });
      btn.addEventListener('click', () => {
        selectedWorldRegionId = rid;
        renderWorldMap(true);
      });
      btn.addEventListener('dblclick', () => {
        if (rid !== wm.currentRegionId) embarkToWorldRegion(rid);
      });
    });
  }

  // Apply current + target/hover highlights immediately
  updateWorldMapHighlights();

  // Render Region Inspection & Travel Ticket Panel
  const detailEl = document.getElementById('world-region-detail');
  if (detailEl) {
    const canAfford = snap.state.coins >= sel.travelCost;
    const regFormNote = sel.regionalFormsCount > 0
      ? `<br/><strong>+${sel.regionalFormsCount} formes régionales</strong> fortement favorisées !`
      : '';
    const evoLabel = sel.evoRegionName || sel.name;
    const evoNote = sel.evoTerms
      ? `<div class="world-perk-box evo-perk">
           <strong>Évolutions de ${evoLabel} :</strong><br/>
           ${sel.isCurrent
             ? `Tu es sur place ! Les évolutions régionales de ${evoLabel} sont <strong>GRATUITES (0 ₽) et immédiates</strong>.`
             : `Depuis ${cur.name} : billet d’évolution à <strong>${sel.evoTerms.cost} ₽ (${sel.evoTerms.durationMin} min)</strong> — ou <strong>0 ₽</strong> si tu t’y installes !`
           }
         </div>`
      : `<div class="world-perk-box evo-perk">
           <strong>Tarifs des voyages d’évolution depuis ${cur.name} :</strong><br/>
           Alola : <strong>${getVoyageTerms('alola').isLocal ? '0 ₽ (sur place)' : `${getVoyageTerms('alola').cost} ₽`}</strong> •
           Galar : <strong>${getVoyageTerms('galar').isLocal ? '0 ₽ (sur place)' : `${getVoyageTerms('galar').cost} ₽`}</strong> •
           Hisui : <strong>${getVoyageTerms('hisui').isLocal ? '0 ₽ (sur place)' : `${getVoyageTerms('hisui').cost} ₽`}</strong>
         </div>`;

    detailEl.innerHTML = `
      <div class="world-detail-head" style="background:linear-gradient(135deg, ${sel.color} 0%, #0f172a 135%);">
        <div>
          <h3>${sel.name}</h3>
          <div style="font-size:11px; opacity:0.9;">Génération ${sel.gen}${sel.regionalForm ? ' • ★ Formes régionales' : ''}</div>
        </div>
        ${sel.isCurrent
          ? '<span class="rarity-tag" style="background:#dc2626;color:#ffffff;border:1.5px solid #ffffff;">TU ES ICI</span>'
          : '<span class="rarity-tag" style="background:#facc15;color:#291500;border:1.5px solid #ffffff;">DESTINATION</span>'
        }
      </div>
      <div class="world-detail-body">
        <div class="muted small" style="font-weight:700; color:#334155;">${sel.tagline}</div>
        <div class="world-perk-box">
          <strong>Bonus de région (+${wm.spawnBiasPct} %)</strong><br/>
          Favorise les <strong>${sel.nativeCount} Pokémon</strong> natifs de ${sel.name} dans les Œufs et chez l’Éleveur.${regFormNote}
        </div>
        ${evoNote}
        <div>
          <div class="muted small" style="font-weight:800; margin-bottom:4px;">ESPÈCES EMBLÉMATIQUES</div>
          <div class="world-showcase-row">
            ${(sel.showcaseSprites || []).map((sp) => `
              <div class="world-showcase-item">
                <img class="pixel" src="${sp.spriteUrl || ''}" alt="${sp.name}" />
                <span>${sp.name.replace(/ d’Alola| de Galar| de Hisui| de Paldea/, '')}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="world-travel-footer">
          ${sel.isCurrent
            ? `<div class="muted small" style="text-align:center; font-weight:800; color:#15803d;">Tu te trouves actuellement à ${sel.name} !<br/><span style="font-weight:600; color:#475569;">Clique sur une autre région de la carte pour préparer un voyage.</span></div>`
            : `<div class="world-cost-row">
                 <span>Traversée ${cur.name} → ${sel.name}</span>
                 <span style="color:#0284c7;">${sel.travelCost.toLocaleString('fr-FR')} ₽</span>
               </div>
               <button class="${canAfford ? 'btn-accent' : 'btn-primary'}" id="btn-world-travel" style="width:100%;" ${canAfford ? '' : 'disabled'}>
                 ⛵ Embarquer vers ${sel.name} (${sel.travelCost.toLocaleString('fr-FR')} ₽)
               </button>`
          }
        </div>
      </div>
    `;

    document.getElementById('btn-world-travel')?.addEventListener('click', () => {
      embarkToWorldRegion(sel.id);
    });
  }
}

window.pocketDesk.onSwitchTab((tab) => switchTab(tab));

window.pocketDesk.getState().then((data) => {
  snap = data;
  renderActiveTab();
});

// Live 1s countdown refresh for active Mega Evolution & Regional Voyage timers
setInterval(() => {
  const activeMega = snap?.megaStatus?.active;
  if (activeMega) {
    const el = document.getElementById('sidebar-mega-timer');
    if (el) {
      el.textContent = formatMegaRemaining(Math.max(0, activeMega.expiresAt - Date.now()));
    }
  }
  document.querySelectorAll('[data-voyage-timer]').forEach((el) => {
    const arrivesAt = Number(el.dataset.voyageTimer) || 0;
    const rem = Math.max(0, arrivesAt - Date.now());
    el.textContent = rem === 0 ? 'De retour !' : formatMegaRemaining(rem);
  });
  document.querySelectorAll('[data-orchard-timer]').forEach((el) => {
    const growsAt = Number(el.dataset.orchardTimer) || 0;
    const rem = Math.max(0, growsAt - Date.now());
    if (rem === 0) el.textContent = 'Prêt à récolter !';
  });
}, 1000);
