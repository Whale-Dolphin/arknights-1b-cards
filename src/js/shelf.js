/**
 * 15-minute rotating shelf: six random packs, each claimable once for free per rotation.
 * Rotations are aligned to wall-clock 15-minute windows and seeded by the window index, so every
 * player sees the same shelf and a reload never rerolls it. The save only records which slots of
 * the current window were claimed.
 */

import { PACKS, RARE_PACKS, getPackById } from './sim.js';
import { createSeededPRNG } from './prng.js';

export const SHELF_PERIOD_MS = 15 * 60 * 1000;
const SHELF_SIZE = 6;

// Themed packs used by the shelf and the free random-pack supply (not the stamina pack, not gold).
export const THEMED_PACK_IDS = PACKS.filter((p) => !p.usesStamina && p.id !== 'gold').map((p) => p.id);

// Slot odds: gold jackpot 4%, a rare variant 32%, otherwise a themed pack. Themed packs come 3 at a time.
function rollSlot(rng) {
  const r = rng();
  if (r < 0.04) return { packId: 'gold', qty: 1 };
  if (r < 0.36) return { packId: RARE_PACKS[Math.floor(rng() * RARE_PACKS.length)].id, qty: 1 };
  return { packId: THEMED_PACK_IDS[Math.floor(rng() * THEMED_PACK_IDS.length)], qty: 3 };
}

export function getShelfWindow(now) {
  return Math.floor(now / SHELF_PERIOD_MS);
}

export function msUntilShelfReset(now) {
  return SHELF_PERIOD_MS - (now % SHELF_PERIOD_MS);
}

function buildShelf(window) {
  const rng = createSeededPRNG(`PRTS_SHELF:${window}`);
  const slots = [];
  const used = new Set();
  while (slots.length < SHELF_SIZE) {
    const slot = rollSlot(rng);
    if (used.has(slot.packId)) continue;
    used.add(slot.packId);
    slots.push(slot);
  }
  return slots;
}

// Current shelf with claim flags; resets state.shelf when a new window has started.
export function getShelf(state, now) {
  const window = getShelfWindow(now);
  if (!state.shelf || state.shelf.window !== window) state.shelf = { window, claimed: [] };
  return buildShelf(window).map((slot, idx) => ({
    ...slot,
    idx,
    pack: getPackById(slot.packId),
    claimed: state.shelf.claimed.includes(idx),
  }));
}

export function countUnclaimedShelf(state, now) {
  return getShelf(state, now).filter((s) => !s.claimed).length;
}

// Adds the slot's packs to the inventory. Returns the claimed slot, or null if already claimed.
export function claimShelfSlot(state, idx, now) {
  const slot = getShelf(state, now)[idx];
  if (!slot || slot.claimed) return null;
  state.packInventory[slot.packId] = (state.packInventory[slot.packId] || 0) + slot.qty;
  state.shelf.claimed.push(idx);
  return slot;
}
