const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { GameEngine } = require('./game-engine');

const PROJECT_ROOT = path.resolve(__dirname, '..');

let overlayWindow = null;
let hubWindow = null;
let tray = null;
let engine = null;
let hookProcess = null;
let battleInterval = null;
let isQuitting = false;

function broadcast(channel, payload) {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send(channel, payload);
  }
  if (hubWindow && !hubWindow.isDestroyed()) {
    hubWindow.webContents.send(channel, payload);
  }
}

function createTrayIcon() {
  const icon32 = path.join(PROJECT_ROOT, 'assets', 'pokeball-32.png');
  if (fs.existsSync(icon32)) {
    return nativeImage.createFromPath(icon32).resize({ width: 16, height: 16 });
  }
  const icon256 = path.join(PROJECT_ROOT, 'assets', 'pokeball.png');
  return nativeImage.createFromPath(icon256).resize({ width: 16, height: 16 });
}

function getAppIconPath() {
  const ico = path.join(PROJECT_ROOT, 'assets', 'pokeball.ico');
  if (fs.existsSync(ico)) return ico;
  return path.join(PROJECT_ROOT, 'assets', 'pokeball.png');
}

function createOverlayWindow() {
  const display = screen.getPrimaryDisplay();
  const workArea = display.workArea;

  overlayWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });

  overlayWindow.loadFile(path.join(__dirname, 'overlay.html'));

  overlayWindow.once('ready-to-show', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      if (engine?.state?.settings?.overlayVisible !== false) {
        overlayWindow.showInactive();
      }
      startNativeInputHook();
    }
  });

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
}

function createHubWindow(initialTab = null) {
  if (hubWindow && !hubWindow.isDestroyed()) {
    hubWindow.show();
    hubWindow.focus();
    if (initialTab) hubWindow.webContents.send('hub:switchTab', initialTab);
    return;
  }

  hubWindow = new BrowserWindow({
    width: 1080,
    height: 740,
    minWidth: 880,
    minHeight: 600,
    title: 'PokéDesk — PC Pokémon',
    icon: getAppIconPath(),
    backgroundColor: '#d6e0ea',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  hubWindow.loadFile(path.join(__dirname, 'hub.html'));

  hubWindow.once('ready-to-show', () => {
    hubWindow.show();
    if (initialTab) hubWindow.webContents.send('hub:switchTab', initialTab);
  });

  hubWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hubWindow.hide();
    }
  });

  hubWindow.on('closed', () => {
    hubWindow = null;
  });
}

function startNativeInputHook(overlayHwndStr = '') {
  if (hookProcess) return;
  const exePath = path.join(PROJECT_ROOT, 'native', 'input-hook.exe');
  if (!fs.existsSync(exePath)) {
    console.warn('Native input hook not found at:', exePath);
    return;
  }

  try {
    const args = overlayHwndStr ? [overlayHwndStr] : [];
    hookProcess = spawn(exePath, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    });

    let buffer = '';
    hookProcess.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed === 'C' || trimmed === 'K') {
          if (engine) engine.registerInput(trimmed);
        }
      }
    });

    hookProcess.on('error', (err) => {
      console.error('Native input hook error:', err);
    });

    hookProcess.on('exit', () => {
      hookProcess = null;
    });
  } catch (err) {
    console.error('Failed to spawn native input hook:', err);
  }
}

function stopNativeInputHook() {
  if (hookProcess) {
    try {
      hookProcess.kill();
    } catch (_) { }
    hookProcess = null;
  }
}

function setupTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('PokéDesk');

  const rebuildMenu = () => {
    const visible = overlayWindow && overlayWindow.isVisible();
    const menu = Menu.buildFromTemplate([
      { label: 'Ouvrir PokéDesk', click: () => createHubWindow() },
      {
        label: visible ? 'Masquer l’overlay bureau' : 'Afficher l’overlay bureau',
        click: () => {
          if (!overlayWindow) return;
          if (overlayWindow.isVisible()) overlayWindow.hide();
          else overlayWindow.showInactive();
          rebuildMenu();
        }
      },
      { type: 'separator' },
      { label: 'Ouvrir le dossier sprites/', click: () => shell.openPath(path.join(PROJECT_ROOT, 'sprites', 'pets')) },
      { label: 'Recharger les sprites', click: () => engine && engine.reloadCatalog() },
      { type: 'separator' },
      {
        label: 'Quitter PokéDesk',
        click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);
    tray.setContextMenu(menu);
  };

  rebuildMenu();
  tray.on('double-click', () => createHubWindow());
}

function registerIpc() {
  ipcMain.handle('game:getState', () => engine.getSnapshot());
  ipcMain.handle('ui:openHub', (_e, tab) => createHubWindow(tab));

  ipcMain.on('overlay:setIgnoreMouse', (_e, ignore) => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
    }
  });

  ipcMain.handle('game:startIncubating', (_e, eggType) => engine.startIncubating(eggType));
  ipcMain.handle('game:hatchEgg', (_e, eggUid) => engine.hatchEgg(eggUid));
  ipcMain.handle('game:insertFossil', (_e, fossilId) => engine.insertFossil(fossilId));
  ipcMain.handle('game:cancelPendingFossil', () => engine.cancelPendingFossil());
  ipcMain.handle('game:claimRevivedFossil', () => engine.claimRevivedFossil());

  // Daycare (Pension)
  ipcMain.handle('game:claimDaycarePet', (_e, petUid, alsoOnDesk) => engine.claimDaycarePet(petUid, alsoOnDesk));
  ipcMain.handle('game:releaseDaycarePet', (_e, petUid) => engine.releaseDaycarePet(petUid));
  ipcMain.handle('game:claimAllDaycare', () => engine.claimAllDaycare());
  ipcMain.handle('game:releaseDaycareDuplicates', () => engine.releaseDaycareDuplicates());
  ipcMain.handle('game:toggleGym', (_e, petUid) => engine.toggleGym(petUid));
  ipcMain.handle('game:cheerGymPet', (_e, petUid) => engine.cheerGymPet(petUid));
  ipcMain.handle('game:toggleRestBed', (_e, petUid) => engine.toggleRestBed(petUid));
  ipcMain.handle('game:feedBerry', (_e, petUid, berryId, autoBuy) => engine.feedBerry(petUid, berryId, autoBuy));
  ipcMain.handle('game:startRegionalVoyage', (_e, petUid, targetSpeciesId) => engine.startRegionalVoyage(petUid, targetSpeciesId));
  ipcMain.handle('game:claimRegionalVoyage', (_e, petUid) => engine.claimRegionalVoyage(petUid));
  ipcMain.handle('game:travelToRegion', (_e, regionId) => engine.travelToRegion(regionId));
  ipcMain.handle('game:fuseLegendaryPet', (_e, hostUid, partnerUid) => engine.fuseLegendaryPet(hostUid, partnerUid));
  ipcMain.handle('game:unfuseLegendaryPet', (_e, hostUid) => engine.unfuseLegendaryPet(hostUid));
  ipcMain.handle('game:changePetForm', (_e, petUid, targetSpeciesId) => engine.changePetForm(petUid, targetSpeciesId));
  ipcMain.handle('game:cookPoffin', (_e, berryIds, qualityScore) => engine.cookPoffin(berryIds, qualityScore));
  ipcMain.handle('game:feedPoffin', (_e, petUid, poffinId) => engine.feedPoffin(petUid, poffinId));
  ipcMain.handle('game:plantBerry', (_e, slotIdx, berryId) => engine.plantBerry(slotIdx, berryId));
  ipcMain.handle('game:waterOrchardPlot', (_e, slotIdx) => engine.waterOrchardPlot(slotIdx));
  ipcMain.handle('game:harvestOrchardPlot', (_e, slotIdx) => engine.harvestOrchardPlot(slotIdx));

  ipcMain.handle('game:petCreature', (_e, petUid) => engine.petCreature(petUid));
  ipcMain.handle('game:deskPlayEvent', (_e, petUid, kind, distancePx, bounces) => engine.deskPlayEvent(petUid, kind, distancePx, bounces));
  ipcMain.handle('game:toggleDesk', (_e, petUid) => engine.toggleDesk(petUid));
  ipcMain.handle('game:setDeskSolo', (_e, petUid) => engine.setDeskSolo(petUid));
  ipcMain.handle('game:syncDeskToTeam', () => engine.syncDeskToTeam());
  ipcMain.handle('game:toggleTeam', (_e, petUid) => engine.toggleTeam(petUid));
  ipcMain.handle('game:setTeamLeader', (_e, petUid) => engine.setTeamLeader(petUid));
  ipcMain.handle('game:movePetTeamSlot', (_e, petUid, slotIdx) => engine.movePetTeamSlot(petUid, slotIdx));
  ipcMain.handle('game:removePetFromTeam', (_e, petUid) => engine.removePetFromTeam(petUid));
  ipcMain.handle('game:toggleLock', (_e, petUid) => engine.toggleLock(petUid));
  ipcMain.handle('game:renamePet', (_e, petUid, nickname) => engine.renamePet(petUid, nickname));
  ipcMain.handle('game:releasePet', (_e, petUid) => engine.releasePet(petUid));

  ipcMain.handle('game:evolvePet', (_e, petUid, targetSpeciesId) => engine.evolvePet(petUid, targetSpeciesId));
  ipcMain.handle('game:activateMegaEvolution', (_e, petUid, megaId) => engine.activateMegaEvolution(petUid, megaId));
  ipcMain.handle('game:ascendPet', (_e, targetUid, sacUid) => engine.ascendPet(targetUid, sacUid));
  ipcMain.handle('game:fuseRarity', (_e, uids) => engine.fuseRarity(uids));

  ipcMain.handle('game:buyEgg', (_e, eggType) => engine.buyEgg(eggType));
  ipcMain.handle('game:buyUpgrade', (_e, upgradeId) => engine.buyUpgrade(upgradeId));
  ipcMain.handle('game:buyDailyPokemon', (_e, slotIdx) => engine.buyDailyPokemon(slotIdx));
  ipcMain.handle('game:rerollDailyShop', () => engine.rerollDailyShop());
  ipcMain.handle('game:buyItem', (_e, itemId, qty) => engine.buyItem(itemId, qty));
  ipcMain.handle('game:buyDailyEvoItem', (_e, slotIdx) => engine.buyDailyEvoItem(slotIdx));
  ipcMain.handle('game:rerollDailyItemsShop', () => engine.rerollDailyItemsShop());
  ipcMain.handle('game:useTrainingItem', (_e, petUid, itemId, autoBuy) => engine.useTrainingItem(petUid, itemId, autoBuy));
  ipcMain.handle('game:buyCasinoTokens', (_e, amount) => engine.buyCasinoTokens(amount));
  ipcMain.handle('game:startSlotSpin', () => engine.startSlotSpin());
  ipcMain.handle('game:resolveSlotSpin', (_e, firstStoppedReel) => engine.resolveSlotSpin(firstStoppedReel));
  ipcMain.handle('game:buyCasinoPrize', (_e, slotIdx) => engine.buyCasinoPrize(slotIdx));
  ipcMain.handle('game:rerollDailyCasinoPrizes', () => engine.rerollDailyCasinoPrizes());
  ipcMain.handle('game:toggleShopReserve', (_e, shopKind, slotIdx) => engine.toggleShopReserve(shopKind, slotIdx));
  ipcMain.handle('game:setBattleStage', (_e, stage) => engine.setBattleStage(stage));
  ipcMain.handle('game:toggleAutoBattle', () => engine.toggleAutoBattle());

  ipcMain.handle('game:updateSettings', (_e, partial) => {
    const res = engine.updateSettings(partial);
    if (overlayWindow && !overlayWindow.isDestroyed() && typeof partial.overlayVisible === 'boolean') {
      if (partial.overlayVisible) overlayWindow.showInactive();
      else overlayWindow.hide();
    }
    return res;
  });

  ipcMain.handle('game:reloadSprites', () => {
    engine.reloadCatalog();
    return { ok: true, count: engine.creatures.length };
  });

  ipcMain.handle('game:testInputPulse', (_e, kind) => {
    engine.registerInput(kind || 'C');
    return { ok: true };
  });

  ipcMain.handle('ui:openSpritesFolder', () => {
    shell.openPath(path.join(PROJECT_ROOT, 'sprites', 'pets'));
    return { ok: true };
  });

  ipcMain.handle('ui:openCreaturesJson', () => {
    shell.openPath(path.join(PROJECT_ROOT, 'data', 'creatures.json'));
    return { ok: true };
  });

  ipcMain.handle('app:quit', () => {
    isQuitting = true;
    app.quit();
    return { ok: true };
  });
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    createHubWindow();
  });

  app.whenReady().then(() => {
    engine = new GameEngine(
      PROJECT_ROOT,
      (snapshot) => broadcast('game:state', snapshot),
      (type, payload) => broadcast('game:event', { type, payload })
    );

    registerIpc();
    createOverlayWindow();
    createHubWindow();
    setupTray();

    battleInterval = setInterval(() => {
      if (engine) engine.tickBattle();
    }, 1100);

    // Reposition overlay if display geometry changes
    screen.on('display-metrics-changed', () => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      const workArea = screen.getPrimaryDisplay().workArea;
      overlayWindow.setBounds({
        x: workArea.x,
        y: workArea.y,
        width: workArea.width,
        height: workArea.height
      });
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (battleInterval) clearInterval(battleInterval);
    stopNativeInputHook();
    if (engine) engine.saveNow();
  });

  app.on('window-all-closed', () => {
    if (isQuitting) app.quit();
  });
}
