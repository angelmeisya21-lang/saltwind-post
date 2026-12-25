// Saltwind Post — the delivery round: eight parcels that tour every island
// and landmark, each with a sender, a story beat and a coin reward. Pick a
// parcel up on foot, sail it across the archipelago, hand it over on foot.
import { ISLANDS, dockOf, landmarkOf } from './world.js';

/** The eight deliveries of one Saltwind Post round, in order. */
export const DELIVERY_ROUND = [
  { from: 'brineport', to: 'market', parcel: 'a crate of lamp oil', sender: 'Keeper Wren',
    note: 'For the market lanterns before the night fair.', reward: 40 },
  { from: 'market', to: 'windmill', parcel: 'a sack of Ternmarket grain', sender: 'Miller Alba',
    note: 'Galeholm grinds it finer than anyone.', reward: 45 },
  { from: 'windmill', to: 'volcano', parcel: 'a bundle of sailcloth', sender: 'Sailmaker Fen',
    note: 'Cinderfall ash makes the cloth fireproof. Allegedly.', reward: 60 },
  { from: 'volcano', to: 'observatory', parcel: 'a polished obsidian lens', sender: 'Glassblower Rook',
    note: 'Handle with care: it sees farther than we do.', reward: 75 },
  { from: 'observatory', to: 'orchard', parcel: 'a chart of the autumn stars', sender: 'Astronomer Odile',
    note: 'For timing the plum harvest by moonrise.', reward: 65 },
  { from: 'orchard', to: 'ruins', parcel: 'a hamper of Plumhaven preserves', sender: 'Orchardist Yara',
    note: 'The archaeologists forget to eat. Remind them.', reward: 70 },
  { from: 'ruins', to: 'brineport', parcel: 'a rubbing of the Saltspire runes', sender: 'Digger Cas',
    note: 'Keeper Wren collects every word of the old tongue.', reward: 80 },
  { from: 'brineport', to: 'observatory', parcel: 'the Saltwind Post master ledger', sender: 'Postmaster Mara',
    note: 'The final run of the round. Make it a good one.', reward: 120 },
];

/** Island record by id. */
export function islandById(id) {
  return ISLANDS.find((island) => island.id === id);
}

/** Where the current parcel is picked up / handed over (the landmark). */
export function parcelPoint(quest, stage) {
  const island = islandById(stage === 'pickup' ? quest.from : quest.to);
  const mark = landmarkOf(island);
  return { x: mark.x + 90, y: mark.y + 70, island };
}

/** The dock the route should aim for next, given the player's mode. */
export function routeTarget(state) {
  const quest = DELIVERY_ROUND[state.questIndex];
  if (!quest) return null;
  const point = parcelPoint(quest, state.questStage);
  if (state.mode === 'boat') {
    const dock = dockOf(point.island);
    return { x: dock.boatX, y: dock.boatY, label: point.island.town + ' dock' };
  }
  const here = islandById(state.footIsland);
  if (here && here.id !== point.island.id) {
    const dock = dockOf(here);
    return { x: dock.x, y: dock.y, label: 'your boat at ' + here.town };
  }
  return { x: point.x, y: point.y, label: point.island.landmarkName };
}

/** One-line objective text for the HUD quest card. */
export function objectiveText(state) {
  const quest = DELIVERY_ROUND[state.questIndex];
  if (!quest) return 'Round complete — the archipelago is yours to roam.';
  const target = routeTarget(state);
  if (state.questStage === 'pickup') {
    return 'Collect ' + quest.parcel + ' from ' + quest.sender + ' at ' + islandById(quest.from).landmarkName + '.';
  }
  return 'Deliver ' + quest.parcel + ' to ' + islandById(quest.to).landmarkName
    + (target ? ' — head for ' + target.label + '.' : '.');
}
