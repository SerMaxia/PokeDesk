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

let latestSnapshot = null;
const actors = new Map();
let ignoringMouse = true;
let activeDrag = null;

function setIgnore(ignore) {
  if (ignoringMouse === ignore) return;
  ignoringMouse = ignore;
  window.pocketDesk.setOverlayIgnoreMouse(ignore);
}

window.addEventListener('mousemove', (e) => {
  if (activeDrag) {
    setIgnore(false);
    const maxX = Math.max(40, window.innerWidth - 70);
    activeDrag.x = Math.max(8, Math.min(maxX, e.clientX - activeDrag.dragOffsetX));
    activeDrag.el.style.left = `${Math.round(activeDrag.x)}px`;
    return;
  }

  const el = document.elementFromPoint(e.clientX, e.clientY);
  const hit = el && el.closest('.interactive, .desk-pet');
  setIgnore(!hit);
});

window.addEventListener('mouseup', () => {
  if (activeDrag) {
    activeDrag.dragging = false;
    activeDrag.state = 'idle';
    activeDrag.timer = 1.2 + Math.random() * 2;
    activeDrag = null;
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
    // Gentle compression only for colossi > 2.2m (e.g. Rayquaza 7m, Wailord 14.5m) so they stay inside the overlay
    baseH = 2.2 * BASE_PX_PER_METER + Math.sqrt(heightM - 2.2) * 26;
  }

  return Math.min(205 * Math.max(0.75, scale), baseH * scale);
}

function applyActorScale(actor, pet, scale) {
  const sp = pet.species || {};
  const style = sp.spriteStyle || 'gen5ani';
  const isStatic = style === 'gen5' || (actor.img.src && actor.img.src.endsWith('.png'));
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

  // For very wide serpentine/horizontal sprites (e.g. Onix/Wailord), cap width nicely
  const maxW = 230 * Math.max(0.8, scale);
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
    const displayName = `${pet.shiny ? '[SHINY] ' : ''}${pet.nickname || pet.species?.name || 'Pokémon'}${gSym} N.${pet.level}`;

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
        vx: 0,
        state: 'idle',
        timer: 1 + Math.random() * 2.5,
        facingLeft: Math.random() < 0.5,
        dragging: false,
        dragOffsetX: 0,
        downX: 0,
        zzzEl: null,
        isShiny: Boolean(pet.shiny),
        sparkleTimer: 8 + Math.random() * 10
      };

      el.style.left = `${Math.round(actor.x)}px`;

      el.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        actor.dragging = true;
        actor.downX = e.clientX;
        actor.dragOffsetX = e.clientX - actor.x;
        activeDrag = actor;
        setIgnore(false);
      });

      el.addEventListener('click', async (e) => {
        if (Math.abs(e.clientX - actor.downX) > 6) return;
        actor.state = 'hopping';
        actor.timer = 0.5;
        applyActorClasses(actor);
        const res = await window.pocketDesk.petCreature(pet.uid);
        if (res?.ok && !res.cooldown) {
          spawnPopText(actor.wrap, `+${res.xpGained || 3} XP  +Bonheur`);
        } else {
          spawnPopText(actor.wrap, '+Bonheur');
        }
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
    if (actor.img.src !== spriteInfo.url) {
      actor.img.src = spriteInfo.url;
    }
    actor.isShiny = Boolean(pet.shiny);
    actor.el.classList.toggle('shiny', Boolean(pet.shiny && !spriteInfo.shinyFallback));
    actor.el.classList.toggle('shiny-fallback', Boolean(pet.shiny && spriteInfo.shinyFallback));

    applyActorScale(actor, pet, scale);
  });
}

function applyActorClasses(actor) {
  actor.el.classList.toggle('walking', actor.state === 'walking');
  actor.el.classList.toggle('idle', actor.state === 'idle');
  actor.el.classList.toggle('hopping', actor.state === 'hopping');
  actor.el.classList.toggle('sleeping', actor.state === 'sleeping');
  actor.el.classList.toggle('facing-right', !actor.facingLeft);

  if (actor.state === 'sleeping' && !actor.zzzEl) {
    const z = document.createElement('div');
    z.className = 'zzz-pop';
    z.textContent = 'Zzz';
    actor.wrap.appendChild(z);
    actor.zzzEl = z;
  } else if (actor.state !== 'sleeping' && actor.zzzEl) {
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
    if (actor.dragging) continue;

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

    actor.timer -= dt;
    if (actor.state === 'walking') {
      actor.x += actor.vx * dt;
      if (actor.x < minX) {
        actor.x = minX;
        actor.vx = Math.abs(actor.vx);
        actor.facingLeft = false;
      } else if (actor.x > maxX) {
        actor.x = maxX;
        actor.vx = -Math.abs(actor.vx);
        actor.facingLeft = true;
      }
      actor.el.style.left = `${Math.round(actor.x)}px`;
    }

    if (actor.timer <= 0) {
      const r = Math.random();
      if (r < 0.48) {
        actor.state = 'walking';
        const speed = 30 + Math.random() * 26;
        const dir = Math.random() < 0.5 ? -1 : 1;
        actor.vx = speed * dir;
        actor.facingLeft = dir < 0;
        actor.timer = 2.0 + Math.random() * 3.5;
      } else if (r < 0.80) {
        actor.state = 'idle';
        actor.vx = 0;
        actor.timer = 2.0 + Math.random() * 3.0;
      } else if (r < 0.92) {
        actor.state = 'hopping';
        actor.vx = 0;
        actor.timer = 0.6;
      } else {
        actor.state = 'sleeping';
        actor.vx = 0;
        actor.timer = 4.0 + Math.random() * 4.0;
      }
      applyActorClasses(actor);
    }
  }

  requestAnimationFrame(loop);
}

window.pocketDesk.getState().then(handleSnapshot);
window.pocketDesk.onStateUpdate(handleSnapshot);
window.pocketDesk.onGameEvent(({ type, payload }) => {
  if (type === 'hatched' && payload?.auto && payload?.species) {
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
