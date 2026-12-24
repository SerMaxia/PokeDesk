const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pocketDesk', {
  getState: () => ipcRenderer.invoke('game:getState'),
  openHub: (tab) => ipcRenderer.invoke('ui:openHub', tab),
  setOverlayIgnoreMouse: (ignore) => ipcRenderer.send('overlay:setIgnoreMouse', ignore),

  // Hatching, eggs & Fossil Revival Machine
  startIncubating: (eggType) => ipcRenderer.invoke('game:startIncubating', eggType),
  hatchEgg: (eggUid) => ipcRenderer.invoke('game:hatchEgg', eggUid),
  insertFossil: (fossilId) => ipcRenderer.invoke('game:insertFossil', fossilId),
  cancelPendingFossil: () => ipcRenderer.invoke('game:cancelPendingFossil'),
  claimRevivedFossil: () => ipcRenderer.invoke('game:claimRevivedFossil'),

  // Daycare (Pension)
  claimDaycarePet: (petUid, alsoOnDesk) => ipcRenderer.invoke('game:claimDaycarePet', petUid, alsoOnDesk),
  releaseDaycarePet: (petUid) => ipcRenderer.invoke('game:releaseDaycarePet', petUid),
  claimAllDaycare: () => ipcRenderer.invoke('game:claimAllDaycare'),
  releaseDaycareDuplicates: () => ipcRenderer.invoke('game:releaseDaycareDuplicates'),
  toggleGym: (petUid) => ipcRenderer.invoke('game:toggleGym', petUid),
  cheerGymPet: (petUid) => ipcRenderer.invoke('game:cheerGymPet', petUid),
  toggleRestBed: (petUid) => ipcRenderer.invoke('game:toggleRestBed', petUid),
  feedBerry: (petUid, berryId, autoBuy) => ipcRenderer.invoke('game:feedBerry', petUid, berryId, autoBuy),
  startRegionalVoyage: (petUid, targetSpeciesId) => ipcRenderer.invoke('game:startRegionalVoyage', petUid, targetSpeciesId),
  claimRegionalVoyage: (petUid) => ipcRenderer.invoke('game:claimRegionalVoyage', petUid),
  travelToRegion: (regionId) => ipcRenderer.invoke('game:travelToRegion', regionId),
  fuseLegendaryPet: (hostUid, partnerUid) => ipcRenderer.invoke('game:fuseLegendaryPet', hostUid, partnerUid),
  unfuseLegendaryPet: (hostUid) => ipcRenderer.invoke('game:unfuseLegendaryPet', hostUid),
  changePetForm: (petUid, targetSpeciesId) => ipcRenderer.invoke('game:changePetForm', petUid, targetSpeciesId),
  cookPoffin: (berryIds, qualityScore) => ipcRenderer.invoke('game:cookPoffin', berryIds, qualityScore),
  feedPoffin: (petUid, poffinId) => ipcRenderer.invoke('game:feedPoffin', petUid, poffinId),
  plantBerry: (slotIdx, berryId) => ipcRenderer.invoke('game:plantBerry', slotIdx, berryId),
  waterOrchardPlot: (slotIdx) => ipcRenderer.invoke('game:waterOrchardPlot', slotIdx),
  harvestOrchardPlot: (slotIdx) => ipcRenderer.invoke('game:harvestOrchardPlot', slotIdx),

  // Pets
  petCreature: (petUid) => ipcRenderer.invoke('game:petCreature', petUid),
  deskPlayEvent: (petUid, kind, distancePx, bounces) => ipcRenderer.invoke('game:deskPlayEvent', petUid, kind, distancePx, bounces),
  toggleDesk: (petUid) => ipcRenderer.invoke('game:toggleDesk', petUid),
  setDeskSolo: (petUid) => ipcRenderer.invoke('game:setDeskSolo', petUid),
  syncDeskToTeam: () => ipcRenderer.invoke('game:syncDeskToTeam'),
  toggleTeam: (petUid) => ipcRenderer.invoke('game:toggleTeam', petUid),
  setTeamLeader: (petUid) => ipcRenderer.invoke('game:setTeamLeader', petUid),
  movePetTeamSlot: (petUid, slotIdx) => ipcRenderer.invoke('game:movePetTeamSlot', petUid, slotIdx),
  removePetFromTeam: (petUid) => ipcRenderer.invoke('game:removePetFromTeam', petUid),
  toggleLock: (petUid) => ipcRenderer.invoke('game:toggleLock', petUid),
  renamePet: (petUid, nickname) => ipcRenderer.invoke('game:renamePet', petUid, nickname),
  releasePet: (petUid) => ipcRenderer.invoke('game:releasePet', petUid),

  // Evolution & Fusion
  evolvePet: (petUid, targetSpeciesId) => ipcRenderer.invoke('game:evolvePet', petUid, targetSpeciesId),
  activateMegaEvolution: (petUid, megaId) => ipcRenderer.invoke('game:activateMegaEvolution', petUid, megaId),
  ascendPet: (targetUid, sacrificeUid) => ipcRenderer.invoke('game:ascendPet', targetUid, sacrificeUid),
  fuseRarity: (uids) => ipcRenderer.invoke('game:fuseRarity', uids),

  // Shop & Battle
  buyEgg: (eggType) => ipcRenderer.invoke('game:buyEgg', eggType),
  buyUpgrade: (upgradeId) => ipcRenderer.invoke('game:buyUpgrade', upgradeId),
  buyDailyPokemon: (slotIdx) => ipcRenderer.invoke('game:buyDailyPokemon', slotIdx),
  rerollDailyShop: () => ipcRenderer.invoke('game:rerollDailyShop'),
  buyItem: (itemId, qty) => ipcRenderer.invoke('game:buyItem', itemId, qty),
  buyDailyEvoItem: (slotIdx) => ipcRenderer.invoke('game:buyDailyEvoItem', slotIdx),
  rerollDailyItemsShop: () => ipcRenderer.invoke('game:rerollDailyItemsShop'),
  useTrainingItem: (petUid, itemId, autoBuy) => ipcRenderer.invoke('game:useTrainingItem', petUid, itemId, autoBuy),
  buyCasinoTokens: (amount) => ipcRenderer.invoke('game:buyCasinoTokens', amount),
  startSlotSpin: () => ipcRenderer.invoke('game:startSlotSpin'),
  resolveSlotSpin: (firstStoppedReel) => ipcRenderer.invoke('game:resolveSlotSpin', firstStoppedReel),
  buyCasinoPrize: (slotIdx) => ipcRenderer.invoke('game:buyCasinoPrize', slotIdx),
  rerollDailyCasinoPrizes: () => ipcRenderer.invoke('game:rerollDailyCasinoPrizes'),
  toggleShopReserve: (shopKind, slotIdx) => ipcRenderer.invoke('game:toggleShopReserve', shopKind, slotIdx),
  setBattleStage: (stage) => ipcRenderer.invoke('game:setBattleStage', stage),
  toggleAutoBattle: () => ipcRenderer.invoke('game:toggleAutoBattle'),

  // Settings & Custom Sprites
  updateSettings: (partial) => ipcRenderer.invoke('game:updateSettings', partial),
  reloadSprites: () => ipcRenderer.invoke('game:reloadSprites'),
  openSpritesFolder: () => ipcRenderer.invoke('ui:openSpritesFolder'),
  openCreaturesJson: () => ipcRenderer.invoke('ui:openCreaturesJson'),
  testInputPulse: (kind) => ipcRenderer.invoke('game:testInputPulse', kind),
  quitApp: () => ipcRenderer.invoke('app:quit'),

  // Events from main
  onStateUpdate: (cb) => {
    const listener = (_e, data) => cb(data);
    ipcRenderer.on('game:state', listener);
    return () => ipcRenderer.removeListener('game:state', listener);
  },
  onGameEvent: (cb) => {
    const listener = (_e, payload) => cb(payload);
    ipcRenderer.on('game:event', listener);
    return () => ipcRenderer.removeListener('game:event', listener);
  },
  onSwitchTab: (cb) => {
    const listener = (_e, tab) => cb(tab);
    ipcRenderer.on('hub:switchTab', listener);
    return () => ipcRenderer.removeListener('hub:switchTab', listener);
  }
});
