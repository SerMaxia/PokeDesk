const stage = document.getElementById('stage');
const cornerHud = document.getElementById('corner-hud');
const eggPill = document.getElementById('egg-pill');
const hudEggImg = document.getElementById('hud-egg-img');
const hudEggLabel = document.getElementById('hud-egg-label');
const hudEggPct = document.getElementById('hud-egg-pct');
const hudEggTip = document.getElementById('hud-egg-tip');
const hudBarFill = document.getElementById('hud-bar-fill');
const hudCoins = document.getElementById('hud-coins');
const btnOpenHub = document.getElementById('btn-open-hub');

const GROUND_BOTTOM_PX = 4;
const GRAVITY = 2150;
const BOUNCE_RESTITUTION = 0.44;
const MIN_BOUNCE_SPEED = 240;
const WALL_RESTITUTION = 0.56;
const MAX_THROW_SPEED = 1550;

let latestSnapshot = null;
const actors = new Map();
let ignoringMouse = true;
let activeDrag = null;

// Real Pokédex weight physics profile (from 0.1 kg feather to 999.9 kg colossus!)
function getWeightPhysics(species) {
  const kg = Math.max(0.1, (typeof species?.weightHg === 'number' ? species.weightHg : 100) / 10);
  // Logarithmic normalized heaviness: 0.1kg -> 0.0, 1kg -> 0.25, 10kg -> 0.5, 100kg -> 0.75, 999.9kg -> 1.0
  const w = Math.max(0, Math.min(1, (Math.log10(kg) + 1) / 4));
  return {
    kg,
    w,
    // Snappy tracking for light pets, weighty elastic lag for heavy Pokémon
    followRate: Math.max(4.5, 30 - Math.pow(w, 1.55) * 25.5),
    // Heavy Pokémon (> 45 kg) steadily slip downward under their own weight while held aloft
    dragSlipPxPerSec: kg > 45 ? Math.min(240, Math.pow((kg - 45) / 955, 0.68) * 240) : 0,
    // Light Pokémon soar far/high; colossi barely leave the ground
    throwMultX: Math.max(0.26, 1.24 - w * 0.98),
    throwMultY: Math.max(0.22, 1.22 - w * 1.0),
    // Feathers float gently; colossi plummet fast
    gravityMult: 0.54 + Math.pow(w, 1.35) * 1.28,
    // Light pets bounce cheerfully; heavy titans land with a solid thud
    bounceRestitution: Math.max(0.14, 0.54 - w * 0.38),
    // Dust cloud scale & density on floor impact
    dustScale: 0.56 + Math.pow(w, 1.2) * 1.38,
    extraDustWave: kg >= 110,
    seismicShock: kg >= 220,
    liftTremblePx: kg >= 140 ? Math.min(2.6, ((kg - 140) / 860) * 2.6) : 0
  };
}

function setIgnore(ignore) {
  if (ignoringMouse === ignore) return;
  ignoringMouse = ignore;
  window.pocketDesk.setOverlayIgnoreMouse(ignore);
}

function getActorDimensions(actor) {
  const w = actor.wrap.offsetWidth || parseInt(actor.wrap.style.width, 10) || 56;
  const h = actor.wrap.offsetHeight || parseInt(actor.wrap.style.height, 10) || 56;
  return { w, h };
}

function positionActor(actor) {
  actor.el.style.left = `${Math.round(actor.x)}px`;
  actor.el.style.bottom = `${Math.round(GROUND_BOTTOM_PX + actor.y)}px`;
}

// Multi-lobe merged smoke cloud silhouettes (outline drawn around the whole cluster, not per circle)
const CLOUD_SHAPES = [
  // 5-lobe billowy puff
  `<svg viewBox="0 0 40 30" aria-hidden="true">
    <g fill="#475569" opacity="0.55">
      <circle cx="11" cy="18" r="8"/><circle cx="19" cy="12" r="9.5"/><circle cx="28" cy="17" r="7.5"/><circle cx="20" cy="20" r="8"/>
    </g>
    <g fill="#d5dfe9">
      <circle cx="11" cy="18" r="7"/><circle cx="19" cy="12" r="8.5"/><circle cx="28" cy="17" r="6.5"/><circle cx="20" cy="20" r="7"/>
    </g>
    <g fill="#ffffff">
      <circle cx="11" cy="16.2" r="5.6"/><circle cx="18.5" cy="10.5" r="7.2"/><circle cx="27" cy="15.4" r="5.2"/><circle cx="19.5" cy="17" r="5.2"/>
    </g>
  </svg>`,
  // 4-lobe compact cluster
  `<svg viewBox="0 0 36 28" aria-hidden="true">
    <g fill="#475569" opacity="0.55">
      <circle cx="12" cy="16" r="7.5"/><circle cx="20" cy="11" r="8"/><circle cx="25" cy="17" r="6.8"/><circle cx="17" cy="19" r="6.5"/>
    </g>
    <g fill="#d5dfe9">
      <circle cx="12" cy="16" r="6.5"/><circle cx="20" cy="11" r="7"/><circle cx="25" cy="17" r="5.8"/><circle cx="17" cy="19" r="5.5"/>
    </g>
    <g fill="#ffffff">
      <circle cx="11.6" cy="14.5" r="5.2"/><circle cx="19.4" cy="9.8" r="5.8"/><circle cx="24.2" cy="15.6" r="4.5"/>
    </g>
  </svg>`,
  // 3-lobe wispy trailing puff
  `<svg viewBox="0 0 30 24" aria-hidden="true">
    <g fill="#475569" opacity="0.5">
      <circle cx="10" cy="14" r="6.2"/><circle cx="17" cy="10" r="6.8"/><circle cx="21" cy="15" r="5.4"/>
    </g>
    <g fill="#dce5ef">
      <circle cx="10" cy="14" r="5.3"/><circle cx="17" cy="10" r="5.9"/><circle cx="21" cy="15" r="4.5"/>
    </g>
    <g fill="#ffffff">
      <circle cx="9.6" cy="12.8" r="4.2"/><circle cx="16.5" cy="8.9" r="4.8"/><circle cx="20.4" cy="13.9" r="3.4"/>
    </g>
  </svg>`
];

function spawnImpactDust(cx, bottomY, edge = 'floor', speed = 500, dustScale = 1.0, extraWave = false) {
  const k = Math.max(0.6, Math.min(2.1, (speed / 520) * dustScale));
  let clusters;

  if (edge === 'left') {
    clusters = [
      { ox: 4,  oy: 10,  dx: 24, dy: -22, w: 28, shape: 0, rot: -16 },
      { ox: 5,  oy: -6,  dx: 28, dy: 16,  w: 26, shape: 1, rot: 14 },
      { ox: 6,  oy: 2,   dx: 36, dy: -4,  w: 22, shape: 2, rot: 8 },
      { ox: 3,  oy: -14, dx: 16, dy: 26,  w: 17, shape: 2, rot: -20 }
    ];
  } else if (edge === 'right') {
    clusters = [
      { ox: -4, oy: 10,  dx: -24, dy: -22, w: 28, shape: 0, rot: 16 },
      { ox: -5, oy: -6,  dx: -28, dy: 16,  w: 26, shape: 1, rot: -14 },
      { ox: -6, oy: 2,   dx: -36, dy: -4,  w: 22, shape: 2, rot: -8 },
      { ox: -3, oy: -14, dx: -16, dy: 26,  w: 17, shape: 2, rot: 20 }
    ];
  } else if (edge === 'ceiling') {
    clusters = [
      { ox: -10, oy: -4, dx: -28, dy: 16, w: 27, shape: 0, rot: -14 },
      { ox: 10,  oy: -4, dx: 28,  dy: 16, w: 27, shape: 1, rot: 14 },
      { ox: 0,   oy: -5, dx: 0,   dy: 24, w: 22, shape: 2, rot: 6 }
    ];
  } else {
    // floor bounce: billowing clouds scaled by weight
    clusters = [
      { ox: -12, oy: 4, dx: -34, dy: -12, w: 30, shape: 0, rot: -16 },
      { ox: 12,  oy: 4, dx: 34,  dy: -12, w: 30, shape: 0, rot: 16 },
      { ox: -6,  oy: 6, dx: -18, dy: -24, w: 23, shape: 1, rot: -10 },
      { ox: 6,   oy: 6, dx: 18,  dy: -24, w: 23, shape: 1, rot: 10 },
      { ox: 0,   oy: 3, dx: 0,   dy: -15, w: 19, shape: 2, rot: 4 }
    ];
    if (extraWave) {
      clusters.push(
        { ox: -22, oy: 3, dx: -56, dy: -8,  w: 34, shape: 0, rot: -24 },
        { ox: 22,  oy: 3, dx: 56,  dy: -8,  w: 34, shape: 0, rot: 24 },
        { ox: -16, oy: 7, dx: -40, dy: -26, w: 26, shape: 1, rot: -18 },
        { ox: 16,  oy: 7, dx: 40,  dy: -26, w: 26, shape: 1, rot: 18 }
      );
    }
  }

  for (const cl of clusters) {
    const el = document.createElement('div');
    el.className = 'land-dust-cloud';
    const w = Math.max(12, Math.round(cl.w * (0.78 + k * 0.28)));
    const h = Math.round(w * 0.76);
    const jitterX = (Math.random() - 0.5) * 6;
    const jitterY = (Math.random() - 0.5) * 5;
    const r0 = Math.round((Math.random() - 0.5) * 16);
    const dur = (0.44 + Math.random() * 0.14).toFixed(2);

    el.innerHTML = CLOUD_SHAPES[cl.shape];
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.left = `${Math.round(cx + cl.ox * k)}px`;
    el.style.bottom = `${Math.round(bottomY + cl.oy)}px`;
    el.style.setProperty('--dx', `${Math.round(cl.dx * k + jitterX)}px`);
    el.style.setProperty('--dy', `${Math.round(cl.dy * k + jitterY)}px`);
    el.style.setProperty('--r0', `${r0}deg`);
    el.style.setProperty('--r1', `${cl.rot}deg`);
    el.style.setProperty('--dur', `${dur}s`);
    stage.appendChild(el);
    setTimeout(() => el.remove(), 660);
  }
}

function triggerLandingSquash(actor, hard = false) {
  actor.el.classList.remove('landing-squash', 'landing-squash-hard');
  void actor.el.offsetWidth;
  actor.el.classList.add(hard ? 'landing-squash-hard' : 'landing-squash');
  clearTimeout(actor.squashTimer);
  actor.squashTimer = setTimeout(() => {
    actor.el.classList.remove('landing-squash', 'landing-squash-hard');
  }, hard ? 350 : 290);
}

function releaseActiveDrag(e = null) {
  if (!activeDrag) return;
  const actor = activeDrag;
  activeDrag = null;
  document.body.classList.remove('is-dragging');

  actor.dragging = false;
  actor.wrap.style.transform = '';
  actor.dragTilt = 0;

  const phys = actor.phys || getWeightPhysics(null);
  const scaledVx = actor.dragVx * phys.throwMultX;
  const scaledVy = actor.dragVy * phys.throwMultY;
  const hasAirOrThrow = actor.y > 2 || Math.abs(scaledVx) > 85 || scaledVy > 85;
  const draggedDist = actor.dragDistance || 0;
  if (hasAirOrThrow) {
    actor.state = 'falling';
    actor.vx = Math.max(-MAX_THROW_SPEED, Math.min(MAX_THROW_SPEED, scaledVx));
    actor.vy = Math.max(-MAX_THROW_SPEED, Math.min(MAX_THROW_SPEED, scaledVy));
    actor.wasThrown = true;
    actor.flightDistance = 0;
    actor.flightWallBounces = 0;
    if (Math.abs(actor.vx) > 20) {
      actor.facingLeft = actor.vx < 0;
    }
  } else {
    actor.y = 0;
    actor.vx = 0;
    actor.vy = 0;
    actor.state = 'idle';
    actor.timer = 1.4 + Math.random() * 2.2;
    if (actor.titleId === 'joueur' && draggedDist >= 180) {
      triggerDeskPlayReward(actor, 'drag', draggedDist, 0);
    }
  }

  actor.dragVx = 0;
  actor.dragVy = 0;
  actor.dragSlipOffset = 0;
  actor.dragDistance = 0;
  positionActor(actor);
  applyActorClasses(actor);

  if (e && typeof e.clientX === 'number') {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const hit = el && el.closest('.interactive, .desk-pet');
    setIgnore(!hit);
  } else {
    setIgnore(true);
  }
}

window.addEventListener('mousemove', (e) => {
  if (activeDrag) {
    setIgnore(false);
    activeDrag.pointerX = e.clientX;
    activeDrag.pointerY = e.clientY;
    // Pulling upward gently counteracts accumulated heavy slip so you can heave a titan back up
    if (typeof activeDrag.lastPointerY === 'number' && e.clientY < activeDrag.lastPointerY && activeDrag.dragSlipOffset > 0) {
      const pullUp = activeDrag.lastPointerY - e.clientY;
      activeDrag.dragSlipOffset = Math.max(0, activeDrag.dragSlipOffset - pullUp * 0.55);
    }
    activeDrag.lastPointerY = e.clientY;
    activeDrag.lastDragTime = performance.now();
    if (Math.hypot(e.clientX - activeDrag.downX, e.clientY - activeDrag.downY) > 6) {
      activeDrag.movedDuringDrag = true;
    }
    return;
  }

  const el = document.elementFromPoint(e.clientX, e.clientY);
  const hit = el && el.closest('.interactive, .desk-pet');
  setIgnore(!hit);
});

window.addEventListener('mouseup', (e) => {
  if (activeDrag) {
    releaseActiveDrag(e);
  }
});

window.addEventListener('blur', () => {
  if (activeDrag) {
    releaseActiveDrag();
    setIgnore(true);
  }
});

window.addEventListener('mouseleave', () => {
  if (!activeDrag) setIgnore(true);
});

btnOpenHub.addEventListener('click', () => {
  window.pocketDesk.openHub('incubator');
});

eggPill.addEventListener('click', async () => {
  if (!latestSnapshot) return;
  const readyEgg = latestSnapshot.state.incubators.find((e) => e.progress >= e.requiredSteps);
  if (readyEgg) {
    await window.pocketDesk.openHub('incubator');
    await window.pocketDesk.hatchEgg(readyEgg.uid);
  } else {
    window.pocketDesk.openHub('incubator');
  }
});

function spawnPopText(parentEl, text) {
  const pop = document.createElement('div');
  pop.className = 'float-pop';
  pop.textContent = text;
  parentEl.appendChild(pop);
  setTimeout(() => pop.remove(), 920);
}

async function triggerDeskPlayReward(actor, kind, distancePx, bounces = 0) {
  if (!actor || (actor.titleId !== 'acrobatique' && actor.titleId !== 'joueur')) return;
  try {
    const res = await window.pocketDesk.deskPlayEvent(actor.uid, kind, Math.round(distancePx), bounces);
    if (res?.ok && res.rewarded) {
      spawnPopText(actor.wrap, `${res.tag || ''} +${res.xpGained} XP  +${res.happinessGained} ♥`.trim());
    }
  } catch {
    // ignore transient IPC error
  }
}

function getPetSpriteInfo(pet) {
  const sp = pet.species;
  if (!sp) return { url: '', shinyFallback: false };
  if (pet.shiny) {
    return {
      url: sp.shinySpriteUrl || sp.spriteUrl || '',
      shinyFallback: !sp.hasDedicatedShiny
    };
  }
  return { url: sp.spriteUrl || '', shinyFallback: false };
}

function getRoamingBounds() {
  const s = latestSnapshot?.state?.settings || {};
  const showHud = s.showOverlayHud !== false;
  const hudMode = s.hudEggMode || 'compact';
  const showCoins = Boolean(s.showHudCoins);
  const pos = s.hudPosition || 'right';

  let hudReserve = 24;
  if (showHud) {
    if (hudMode === 'full') hudReserve += 175;
    else if (hudMode === 'compact') hudReserve += 72;
    if (showCoins) hudReserve += 85;
  }

  const minX = pos === 'left' ? hudReserve : 14;
  const maxX = pos === 'right' ? Math.max(120, window.innerWidth - hudReserve - 60) : Math.max(120, window.innerWidth - 74);
  return { minX, maxX };
}

function computeProportionalHeightPx(species, scale) {
  // True Pokédex height in meters (heightDm is in decimeters, e.g. 5 => 0.5m, 10 => 1.0m)
  const heightM = Math.max(0.1, (species?.heightDm || 10) / 10);
  const BASE_PX_PER_METER = 72;

  // Strictly linear proportionality from 0.25m to 2.2m (so 0.5m is literally half of 1.0m!)
  let baseH;
  if (heightM <= 2.2) {
    baseH = Math.max(22, heightM * BASE_PX_PER_METER);
  } else {
    // Generous colossus scaling for giants > 2.2m (Groudon 3.5m, Rayquaza 7m, Wailord 14.5m, Eternatus 20m!)
    baseH = 2.2 * BASE_PX_PER_METER + Math.pow(heightM - 2.2, 0.62) * 58;
  }

  return Math.min(480 * Math.max(0.75, scale), baseH * scale);
}

function applyActorScale(actor, pet, scale) {
  const sp = pet.species || {};
  const style = sp.spriteStyle || 'gen5ani';
  const isStatic = style === 'gen5' || /\.png(\?|$)/i.test(actor.img.src || '');
  actor.el.classList.toggle('is-static', Boolean(isStatic));

  const natW = actor.img.naturalWidth || 56;
  const natH = actor.img.naturalHeight || 56;
  const aspect = natW / Math.max(1, natH);

  let targetH = computeProportionalHeightPx(sp, scale);

  // Static gen5/*.png sprites sit inside a 96x96 padded box (~25% empty transparent margins),
  // so boost box size by 1.32x so the visible Pokémon body matches gen5ani's real scale!
  if (style === 'gen5') {
    targetH *= 1.32;
  }

  let h = targetH;
  let w = h * aspect;

  // For very wide serpentine/horizontal sprites (e.g. Onix/Wailord/Eternatus), allow colossal width
  const maxW = 540 * Math.max(0.8, scale);
  if (w > maxW) {
    const r = maxW / w;
    w *= r;
    h *= r;
  }

  const rw = Math.max(18, Math.round(w));
  const rh = Math.max(18, Math.round(h));
  actor.img.style.width = `${rw}px`;
  actor.img.style.height = `${rh}px`;
  actor.wrap.style.width = `${rw}px`;
  actor.wrap.style.height = `${rh}px`;
}

function syncActors(snapshot) {
  const deskPets = snapshot.pets.filter((p) => p.onDesk);
  const validIds = new Set(deskPets.map((p) => p.uid));
  const settings = snapshot.state.settings || {};
  const scale = settings.petScale ?? 0.65;

  document.body.classList.toggle('hide-pet-tags', settings.showPetHoverTag === false);

  for (const [uid, actor] of actors.entries()) {
    if (!validIds.has(uid)) {
      actor.el.remove();
      actors.delete(uid);
    }
  }

  const { minX, maxX } = getRoamingBounds();

  deskPets.forEach((pet, index) => {
    const spriteInfo = getPetSpriteInfo(pet);
    const gSym = pet.gender === 'M' ? ' ♂' : (pet.gender === 'F' ? ' ♀' : '');
    const titleStr = pet.title ? ` ${pet.title.label}` : '';
    const displayName = `${pet.shiny ? '[SHINY] ' : ''}${pet.nickname || pet.species?.name || 'Pokémon'}${titleStr}${gSym} N.${pet.level}`;

    let actor = actors.get(pet.uid);
    if (!actor) {
      const el = document.createElement('div');
      el.className = 'desk-pet interactive idle';

      const tag = document.createElement('div');
      tag.className = 'pet-tag';

      const wrap = document.createElement('div');
      wrap.className = 'desk-pet-sprite-wrap';

      const img = document.createElement('img');
      img.className = 'desk-pet-img pixel';
      img.draggable = false;

      wrap.appendChild(img);
      el.appendChild(tag);
      el.appendChild(wrap);
      stage.appendChild(el);

      const startX = Math.min(maxX, minX + 60 + index * 95 + Math.random() * 40);
      actor = {
        uid: pet.uid,
        el,
        tag,
        wrap,
        img,
        x: startX,
        y: 0,
        vx: 0,
        vy: 0,
        state: 'idle',
        timer: 1 + Math.random() * 2.5,
        facingLeft: Math.random() < 0.5,
        dragging: false,
        dragOffsetX: 0,
        dragOffsetY: 0,
        dragVx: 0,
        dragVy: 0,
        dragTilt: 0,
        pointerX: startX,
        pointerY: window.innerHeight - GROUND_BOTTOM_PX,
        lastPointerY: window.innerHeight - GROUND_BOTTOM_PX,
        dragSlipOffset: 0,
        dragDistance: 0,
        wasThrown: false,
        flightDistance: 0,
        flightWallBounces: 0,
        titleId: pet.title?.id || null,
        phys: getWeightPhysics(pet.species),
        lastDragTime: performance.now(),
        downX: 0,
        downY: 0,
        movedDuringDrag: false,
        squashTimer: null,
        zzzEl: null,
        isShiny: Boolean(pet.shiny),
        sparkleTimer: 8 + Math.random() * 10
      };

      positionActor(actor);

      el.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        actor.dragging = true;
        actor.state = 'dragging';
        actor.vx = 0;
        actor.vy = 0;
        actor.dragVx = 0;
        actor.dragVy = 0;
        actor.dragTilt = 0;
        actor.dragSlipOffset = 0;
        actor.dragDistance = 0;
        actor.wasThrown = false;
        actor.flightDistance = 0;
        actor.flightWallBounces = 0;
        actor.pointerX = e.clientX;
        actor.pointerY = e.clientY;
        actor.lastPointerY = e.clientY;
        actor.downX = e.clientX;
        actor.downY = e.clientY;
        actor.movedDuringDrag = false;
        actor.lastDragTime = performance.now();
        actor.dragOffsetX = e.clientX - actor.x;
        actor.dragOffsetY = (window.innerHeight - e.clientY) - (GROUND_BOTTOM_PX + actor.y);
        activeDrag = actor;
        document.body.classList.add('is-dragging');
        applyActorClasses(actor);
        setIgnore(false);
      });

      el.addEventListener('click', async (e) => {
        if (actor.movedDuringDrag || Math.hypot(e.clientX - actor.downX, e.clientY - actor.downY) > 6) return;
        if (actor.y > 2) return;
        actor.state = 'hopping';
        actor.timer = 0.5;
        applyActorClasses(actor);
        const res = await window.pocketDesk.petCreature(pet.uid);
        if (res?.ok && !res.cooldown) {
          const happyTxt = res.happinessGained > 6 ? `+${res.happinessGained} ♥` : '+Bonheur';
          spawnPopText(actor.wrap, `+${res.xpGained || 3} XP  ${happyTxt}`);
        } else {
          spawnPopText(actor.wrap, '+Bonheur');
        }
      });

      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        window.pocketDesk.openHub('collection');
      });

      actor.el.addEventListener('dblclick', () => {
        window.pocketDesk.openHub('collection');
      });

      img.addEventListener('load', () => {
        if (latestSnapshot) {
          const latestPet = latestSnapshot.pets.find((p) => p.uid === pet.uid);
          if (latestPet) applyActorScale(actor, latestPet, latestSnapshot.state.settings?.petScale ?? 0.65);
        }
      });

      actors.set(pet.uid, actor);
    }

    actor.tag.textContent = displayName;
    actor.titleId = pet.title?.id || null;
    actor.energy = typeof pet.energy === 'number' ? pet.energy : 100;
    if (actor.energy >= 15 && actor.state === 'sleeping') {
      actor.state = 'idle';
      actor.timer = 1.5;
      applyActorClasses(actor);
    }
    actor.phys = getWeightPhysics(pet.species);
    if (actor.img.src !== spriteInfo.url) {
      actor.img.src = spriteInfo.url;
    }
    actor.isShiny = Boolean(pet.shiny);
    actor.el.classList.toggle('mega-active', Boolean(pet.isMegaActive));
    actor.el.classList.toggle('shiny', Boolean(pet.shiny && !spriteInfo.shinyFallback));
    actor.el.classList.toggle('shiny-fallback', Boolean(pet.shiny && spriteInfo.shinyFallback));

    applyActorScale(actor, pet, scale);
  });
}

function applyActorClasses(actor) {
  actor.el.classList.toggle('dragging', actor.state === 'dragging');
  actor.el.classList.toggle('falling', actor.state === 'falling');
  actor.el.classList.toggle('walking', actor.state === 'walking');
  actor.el.classList.toggle('idle', actor.state === 'idle');
  actor.el.classList.toggle('hopping', actor.state === 'hopping');
  actor.el.classList.toggle('sleeping', actor.state === 'sleeping');
  actor.el.classList.toggle('facing-right', !actor.facingLeft);

  const showZzz = actor.state === 'sleeping' && (actor.energy ?? 100) < 15;
  if (showZzz && !actor.zzzEl) {
    const z = document.createElement('div');
    z.className = 'zzz-pop';
    z.textContent = 'Zzz';
    actor.wrap.appendChild(z);
    actor.zzzEl = z;
  } else if (!showZzz && actor.zzzEl) {
    actor.zzzEl.remove();
    actor.zzzEl = null;
  }
}

function updateHud(snapshot) {
  const s = snapshot.state.settings || {};
  const showHud = s.showOverlayHud !== false;
  const eggMode = s.hudEggMode || 'compact'; // 'compact' | 'full' | 'hidden'
  const showCoins = Boolean(s.showHudCoins);
  const transparentBg = s.hudTransparentBg !== false;
  const eggScale = s.hudEggScale || 1.0;
  const pos = s.hudPosition || 'right';

  const anythingVisible = showHud && (eggMode !== 'hidden' || showCoins);
  cornerHud.classList.toggle('hidden', !anythingVisible);
  cornerHud.classList.toggle('pos-right', pos !== 'left');
  cornerHud.classList.toggle('pos-left', pos === 'left');

  eggPill.classList.toggle('hidden', eggMode === 'hidden');
  eggPill.classList.toggle('mode-compact', eggMode === 'compact');
  eggPill.classList.toggle('mode-full', eggMode === 'full');
  eggPill.classList.toggle('transparent-bg', transparentBg && eggMode === 'compact');

  // Scale the egg widget cleanly
  const imgPx = Math.round((eggMode === 'compact' ? 34 : 28) * eggScale);
  hudEggImg.style.width = `${imgPx}px`;
  hudEggImg.style.height = `${imgPx}px`;
  const infoEl = eggPill.querySelector('.hud-egg-info');
  if (eggMode === 'compact') {
    infoEl.style.width = `${Math.round(42 * eggScale)}px`;
  } else {
    infoEl.style.width = '';
  }

  btnOpenHub.classList.toggle('hidden', !showCoins);
  hudCoins.textContent = snapshot.state.coins.toLocaleString('fr-FR');

  const eggs = snapshot.state.incubators;
  if (eggs.length > 0) {
    const egg = eggs.find((e) => e.progress >= e.requiredSteps) || eggs[0];
    const def = snapshot.eggCatalog[egg.eggType];
    const pct = Math.min(100, Math.floor((egg.progress / egg.requiredSteps) * 100));
    const ready = egg.progress >= egg.requiredSteps;
    hudEggImg.src = snapshot.eggSprites[egg.eggType] || '';
    hudEggLabel.textContent = ready ? 'Éclore !' : (def?.name || 'Œuf');
    hudEggPct.textContent = ready ? '100%' : `${egg.progress}/${egg.requiredSteps}`;
    hudEggTip.textContent = ready ? 'Prêt à éclore !' : `${egg.progress}/${egg.requiredSteps}`;
    hudBarFill.style.width = `${pct}%`;
    eggPill.classList.toggle('ready', ready);
  } else {
    hudEggImg.src = snapshot.eggSprites.common || '';
    hudEggLabel.textContent = 'Aucun œuf';
    hudEggPct.textContent = 'Ouvrir';
    hudEggTip.textContent = 'Ouvrir Hub';
    hudBarFill.style.width = '0%';
    eggPill.classList.remove('ready');
  }
}

function handleSnapshot(snapshot) {
  latestSnapshot = snapshot;
  syncActors(snapshot);
  updateHud(snapshot);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  const { minX, maxX } = getRoamingBounds();

  for (const actor of actors.values()) {
    const phys = actor.phys || getWeightPhysics(null);
    if (actor.dragging) {
      const { w, h } = getActorDimensions(actor);
      const maxX = Math.max(8, window.innerWidth - w - 4);
      const maxY = Math.max(0, window.innerHeight - h - GROUND_BOTTOM_PX - 12);

      // Heavy Pokémon (> 45 kg) slowly slip downward toward the taskbar when held aloft!
      if (actor.y > 1 && phys.dragSlipPxPerSec > 0) {
        actor.dragSlipOffset = Math.min(maxY, (actor.dragSlipOffset || 0) + phys.dragSlipPxPerSec * dt);
      }

      const rawTargetX = Math.max(4, Math.min(maxX, actor.pointerX - actor.dragOffsetX));
      const rawTargetY = Math.max(0, Math.min(maxY, (window.innerHeight - actor.pointerY) - actor.dragOffsetY - GROUND_BOTTOM_PX - (actor.dragSlipOffset || 0)));

      // Weighty elastic follow (feathers snap instantly; titans drag with noticeable heft!)
      const alpha = 1 - Math.exp(-phys.followRate * dt);
      const nextX = actor.x + (rawTargetX - actor.x) * alpha;
      const nextY = actor.y + (rawTargetY - actor.y) * alpha;

      const safeDt = Math.max(0.008, dt);
      const instVx = (nextX - actor.x) / safeDt;
      const instVy = (nextY - actor.y) / safeDt;
      actor.dragVx = actor.dragVx * 0.58 + instVx * 0.42;
      actor.dragVy = actor.dragVy * 0.58 + instVy * 0.42;

      if (Math.abs(nextX - actor.x) > 0.8) {
        actor.facingLeft = nextX < actor.x;
        actor.el.classList.toggle('facing-right', !actor.facingLeft);
      }

      actor.dragDistance = (actor.dragDistance || 0) + Math.hypot(nextX - actor.x, nextY - actor.y);
      actor.x = nextX;
      actor.y = nextY;

      // Pendulum sway + subtle strain tremble when lifting a heavy colossus!
      const targetTilt = Math.max(-20, Math.min(20, -actor.dragVx * (0.022 - phys.w * 0.01)));
      actor.dragTilt = actor.dragTilt * 0.78 + targetTilt * 0.22;
      const tremble = (phys.liftTremblePx > 0 && actor.y > 14)
        ? (Math.sin(now * 0.055) * phys.liftTremblePx)
        : 0;
      const liftScale = 1.04 - phys.w * 0.03;
      actor.wrap.style.transform = `translateX(${tremble.toFixed(1)}px) rotate(${actor.dragTilt.toFixed(1)}deg) scale(${liftScale.toFixed(2)})`;

      positionActor(actor);
      continue;
    }

    if (actor.isShiny) {
      actor.sparkleTimer -= dt;
      if (actor.sparkleTimer <= 0) {
        actor.sparkleTimer = 10 + Math.random() * 12;
        const sp = document.createElement('span');
        sp.className = 'shiny-sparkle';
        sp.textContent = '✦';
        sp.style.left = `${15 + Math.round(Math.random() * 70)}%`;
        sp.style.top = `${10 + Math.round(Math.random() * 55)}%`;
        actor.wrap.appendChild(sp);
        setTimeout(() => sp.remove(), 780);
      }
    }

    // --- Weight-Scaled Gravity, Air Arc, Wall Bounce & Seismic Floor Impact ---
    if (actor.state === 'falling') {
      const { w, h } = getActorDimensions(actor);
      const wallMinX = 4;
      const wallMaxX = Math.max(40, window.innerWidth - w - 4);
      const ceilY = Math.max(0, window.innerHeight - h - GROUND_BOTTOM_PX - 8);

      const prevX = actor.x;
      const prevY = actor.y;
      actor.vy -= GRAVITY * phys.gravityMult * dt;
      actor.vx *= Math.pow(0.84 - phys.w * 0.06, dt);
      actor.x += actor.vx * dt;
      actor.y += actor.vy * dt;
      if (actor.wasThrown) {
        actor.flightDistance = (actor.flightDistance || 0) + Math.hypot(actor.x - prevX, actor.y - prevY);
      }

      // Side screen walls bounce
      if (actor.x < wallMinX) {
        const hitSpd = Math.abs(actor.vx);
        actor.x = wallMinX;
        actor.vx = hitSpd * Math.max(0.28, WALL_RESTITUTION - phys.w * 0.22);
        actor.facingLeft = false;
        actor.el.classList.toggle('facing-right', true);
        if (hitSpd > 75) {
          if (actor.wasThrown) actor.flightWallBounces = (actor.flightWallBounces || 0) + 1;
          spawnImpactDust(6, GROUND_BOTTOM_PX + actor.y + h * 0.45, 'left', hitSpd, phys.dustScale, false);
          triggerLandingSquash(actor, hitSpd > 480);
        }
      } else if (actor.x > wallMaxX) {
        const hitSpd = Math.abs(actor.vx);
        actor.x = wallMaxX;
        actor.vx = -hitSpd * Math.max(0.28, WALL_RESTITUTION - phys.w * 0.22);
        actor.facingLeft = true;
        actor.el.classList.toggle('facing-right', false);
        if (hitSpd > 75) {
          if (actor.wasThrown) actor.flightWallBounces = (actor.flightWallBounces || 0) + 1;
          spawnImpactDust(window.innerWidth - 6, GROUND_BOTTOM_PX + actor.y + h * 0.45, 'right', hitSpd, phys.dustScale, false);
          triggerLandingSquash(actor, hitSpd > 480);
        }
      }

      // Top screen edge bounce
      if (actor.y > ceilY) {
        const hitSpd = Math.abs(actor.vy);
        actor.y = ceilY;
        actor.vy = -hitSpd * 0.35;
        if (hitSpd > 75) {
          if (actor.wasThrown) actor.flightWallBounces = (actor.flightWallBounces || 0) + 1;
          spawnImpactDust(actor.x + w * 0.5, window.innerHeight - 6, 'ceiling', hitSpd, phys.dustScale, false);
          triggerLandingSquash(actor, hitSpd > 480);
        }
      }

      // Taskbar floor impact, weight-scaled dust plume & seismic shockwave for colossi!
      if (actor.y <= 0) {
        actor.y = 0;
        const impact = Math.abs(actor.vy);
        const minBounce = MIN_BOUNCE_SPEED * (0.85 + phys.w * 0.45);
        if (impact > minBounce) {
          actor.vy = impact * phys.bounceRestitution;
          actor.vx *= (0.72 - phys.w * 0.24);
          spawnImpactDust(actor.x + w * 0.5, GROUND_BOTTOM_PX + 2, 'floor', impact, phys.dustScale, phys.extraDustWave && impact > 280);
          triggerLandingSquash(actor, impact > 460 || phys.w > 0.72);

          // Colossi (> 220 kg) send a mini shockwave that startles nearby grounded Pokémon!
          if (phys.seismicShock && impact > 260) {
            for (const other of actors.values()) {
              if (other.uid !== actor.uid && !other.dragging && other.y <= 2 && other.state !== 'falling') {
                other.state = 'hopping';
                other.vx = 0;
                other.timer = 0.48;
                applyActorClasses(other);
              }
            }
          }
        } else {
          if (phys.extraDustWave && impact > 115) {
            spawnImpactDust(actor.x + w * 0.5, GROUND_BOTTOM_PX + 2, 'floor', Math.max(220, impact), phys.dustScale * 0.85, false);
          }
          actor.vy = 0;
          actor.vx *= 0.4;
          if (impact > 90) triggerLandingSquash(actor, phys.w > 0.75);
          if (Math.abs(actor.vx) < 28) {
            actor.vx = 0;
            actor.state = 'idle';
            actor.timer = 1.2 + Math.random() * 2.0;
            if (actor.wasThrown) {
              const totalFlight = actor.flightDistance || 0;
              const totalBounces = actor.flightWallBounces || 0;
              actor.wasThrown = false;
              actor.flightDistance = 0;
              actor.flightWallBounces = 0;
              if (totalFlight >= 180 && (actor.titleId === 'acrobatique' || actor.titleId === 'joueur')) {
                triggerDeskPlayReward(actor, 'throw', totalFlight, totalBounces);
              }
            }
            applyActorClasses(actor);
          }
        }
      }

      positionActor(actor);
      continue;
    }

    actor.timer -= dt;
    if (actor.state === 'walking') {
      actor.x += actor.vx * dt;
      if (actor.x < minX) {
        actor.x = minX;
        actor.vx = Math.abs(actor.vx);
        actor.facingLeft = false;
        actor.el.classList.toggle('facing-right', true);
      } else if (actor.x > maxX) {
        actor.x = maxX;
        actor.vx = -Math.abs(actor.vx);
        actor.facingLeft = true;
        actor.el.classList.toggle('facing-right', false);
      }
      positionActor(actor);
    }

    if (actor.timer <= 0) {
      const isExhausted = (actor.energy ?? 100) < 15;
      const r = Math.random();
      if (isExhausted) {
        if (r < 0.72) {
          actor.state = 'sleeping';
          actor.vx = 0;
          actor.timer = 4.0 + Math.random() * 4.5;
        } else if (r < 0.90) {
          actor.state = 'idle';
          actor.vx = 0;
          actor.timer = 2.0 + Math.random() * 2.5;
        } else {
          actor.state = 'walking';
          const speed = 12 + Math.random() * 8;
          const dir = Math.random() < 0.5 ? -1 : 1;
          actor.vx = speed * dir;
          actor.facingLeft = dir < 0;
          actor.timer = 1.5 + Math.random() * 1.8;
        }
      } else if (r < 0.54) {
        actor.state = 'walking';
        const speed = 30 + Math.random() * 26;
        const dir = Math.random() < 0.5 ? -1 : 1;
        actor.vx = speed * dir;
        actor.facingLeft = dir < 0;
        actor.timer = 2.0 + Math.random() * 3.5;
      } else if (r < 0.86) {
        actor.state = 'idle';
        actor.vx = 0;
        actor.timer = 2.0 + Math.random() * 3.0;
      } else {
        actor.state = 'hopping';
        actor.vx = 0;
        actor.timer = 0.6;
      }
      applyActorClasses(actor);
    }
  }

  requestAnimationFrame(loop);
}

function spawnPickupBubble(actor, item) {
  const old = actor.wrap.querySelector('.pickup-bubble');
  if (old) old.remove();

  const bubble = document.createElement('div');
  bubble.className = 'pickup-bubble';
  bubble.innerHTML = `
    <div class="pickup-bubble-inner">
      <img src="${item.spriteUrl || ''}" alt="${item.name || ''}" />
      <span class="pickup-bubble-text">+1 ${item.name || 'Objet'}</span>
    </div>
    <div class="pickup-bubble-tail"></div>
  `;
  actor.wrap.appendChild(bubble);

  if (!actor.dragging && actor.state !== 'falling') {
    actor.state = 'hopping';
    actor.vx = 0;
    actor.timer = 1.65;
    applyActorClasses(actor);
  }
  actor.el.classList.remove('pickup-joy');
  void actor.el.offsetWidth;
  actor.el.classList.add('pickup-joy');
  clearTimeout(actor.pickupJoyTimer);
  actor.pickupJoyTimer = setTimeout(() => {
    actor.el.classList.remove('pickup-joy');
  }, 1650);

  setTimeout(() => bubble.remove(), 4600);
}

window.pocketDesk.getState().then(handleSnapshot);
window.pocketDesk.onStateUpdate(handleSnapshot);
window.pocketDesk.onGameEvent(({ type, payload }) => {
  if (type === 'pickup' && payload?.petUid && payload?.item) {
    const actor = actors.get(payload.petUid);
    if (actor) {
      spawnPickupBubble(actor, payload.item);
    }
  } else if (type === 'auto-notice' && payload?.message) {
    const old = cornerHud.querySelector('.hatch-banner');
    if (old) old.remove();
    const banner = document.createElement('div');
    banner.className = 'hatch-banner';
    banner.innerHTML = `<span>${payload.message}</span>`;
    cornerHud.appendChild(banner);
    setTimeout(() => banner.remove(), 4500);
  } else if (type === 'hatched' && payload?.auto && payload?.species) {
    const old = cornerHud.querySelector('.hatch-banner');
    if (old) old.remove();
    const sp = payload.species;
    const banner = document.createElement('div');
    banner.className = 'hatch-banner';
    const imgUrl = payload.pet?.shiny ? (sp.shinySpriteUrl || sp.spriteUrl) : sp.spriteUrl;
    const tag = `${payload.inDaycare ? '[Pension] ' : ''}${payload.pet?.shiny ? '[SHINY] ' : ''}${sp.name}${payload.isNewDex ? ' (NEW)' : ''}`;
    banner.innerHTML = `<img src="${imgUrl || ''}" class="pixel" /><span>${tag}</span>`;
    cornerHud.appendChild(banner);
    setTimeout(() => banner.remove(), 3300);
  }
});
requestAnimationFrame(loop);
