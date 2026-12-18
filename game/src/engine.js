// Triptych engine — pure rules + AI. No DOM, no timers: the browser UI and
// the headless balance sim (tests/sim.mjs) import this exact module.
import { CARDS, CARD_BY_ID, OPPONENTS } from './data.js';

export const RULES = {
  playerHp: 42,
  openingHand: 4,        // first player; second player is compensated below
  secondExtraCards: 2,   // seat-balance compensation (sim-tuned)
  secondStartShield: 9,
  drawPerTurn: 2,
  handLimit: 9,
  energyBase: 3,         // round 1 energy; +1 per round, capped
  energyCap: 8,
  pairEmberDmg: 3,
  pairThornShield: 4,
  pactEnergy: 2,         // playing all three suits in one turn
  lastLightAt: 10,       // HP threshold, once per duel
  lastLightHeal: 8,
  lastLightShield: 6,
  lastLightDraw: 2,
  clockFromRound: 7,     // anti-stall: unblockable damage each turn
  clockPerRound: 2,      // (round - 6) * this
};

// ---------- deterministic RNG ----------
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) {
    h ^= String(str).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function makeRng(seed) {
  let a = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- deck building ----------
export function buildOpponentDeck(opp, rng) {
  const pool = CARDS.filter((c) => c.cost <= 1 + opp.tier); // tier gates big cards
  const weights = pool.map((c) => (opp.bias[c.suit] || 1) * (c.cost >= 4 ? 0.55 : 1));
  const deck = [];
  const copies = {};
  while (deck.length < 22) {
    let total = 0;
    for (const w of weights) total += w;
    let roll = rng() * total;
    let pick = pool[0];
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) { pick = pool[i]; break; }
    }
    if ((copies[pick.id] || 0) >= 3) continue;
    copies[pick.id] = (copies[pick.id] || 0) + 1;
    deck.push(pick.id);
  }
  return deck;
}

export function draftChoices(rng, stage) {
  // 1-of-3 after a win; later stages see pricier cards more often.
  const seen = new Set();
  const out = [];
  let guard = 0;
  while (out.length < 3 && guard++ < 200) {
    const card = CARDS[Math.floor(rng() * CARDS.length)];
    if (seen.has(card.id)) continue;
    if (card.cost >= 4 && rng() > 0.25 + stage * 0.1) continue;
    if (card.cost === 0 && stage > 3 && rng() > 0.4) continue;
    seen.add(card.id);
    out.push(card.id);
  }
  return out;
}

// ---------- duel state ----------
function makePlayer(deckIds, hp, rng) {
  return {
    hp, maxHp: hp, shield: 0, energy: 0, maxEnergy: 0,
    deck: shuffle(deckIds, rng), hand: [], discard: [],
    lastLightUsed: false,
    suitsThisTurn: { ember: 0, tide: 0, thorn: 0 },
    pairUsed: { ember: false, tide: false, thorn: false },
    pactUsed: false,
  };
}

export function createDuel({ seed = 'triptych', deckA, deckB, hpA = RULES.playerHp, hpB = RULES.playerHp, first = 0 }) {
  const rng = makeRng(seed);
  const state = {
    rng, round: 1, turn: first, first, over: false, winner: null,
    players: [makePlayer(deckA, hpA, rng), makePlayer(deckB, hpB, rng)],
    log: [],
  };
  drawCards(state, first, RULES.openingHand, []);
  drawCards(state, 1 - first, RULES.openingHand + RULES.secondExtraCards, []);
  state.players[1 - first].shield = RULES.secondStartShield;
  beginTurn(state, []);
  return state;
}

export function drawCards(state, idx, n, events) {
  const p = state.players[idx];
  for (let i = 0; i < n; i++) {
    if (p.hand.length >= RULES.handLimit) break;
    if (p.deck.length === 0) {
      if (p.discard.length === 0) break;
      p.deck = shuffle(p.discard, state.rng);
      p.discard = [];
      events.push({ type: 'reshuffle', player: idx });
    }
    p.hand.push(p.deck.pop());
  }
}

function dealDamage(state, targetIdx, amount, pierce, events, source) {
  const p = state.players[targetIdx];
  let remaining = amount;
  let absorbed = 0;
  if (!pierce && p.shield > 0) {
    absorbed = Math.min(p.shield, remaining);
    p.shield -= absorbed;
    remaining -= absorbed;
  }
  p.hp -= remaining;
  events.push({ type: 'damage', player: targetIdx, amount: remaining, absorbed, pierce: !!pierce, source });
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.winner = 1 - targetIdx;
    events.push({ type: 'death', player: targetIdx });
    return;
  }
  // Last Light: once per duel, surviving at low HP flares back.
  if (!p.lastLightUsed && p.hp <= RULES.lastLightAt) {
    p.lastLightUsed = true;
    p.hp = Math.min(p.maxHp, p.hp + RULES.lastLightHeal);
    p.shield += RULES.lastLightShield;
    drawCards(state, targetIdx, RULES.lastLightDraw, events);
    events.push({ type: 'lastlight', player: targetIdx, heal: RULES.lastLightHeal, shield: RULES.lastLightShield });
  }
}

function beginTurn(state, events) {
  const p = state.players[state.turn];
  p.maxEnergy = Math.min(RULES.energyCap, RULES.energyBase + state.round - 1);
  p.energy = p.maxEnergy;
  p.suitsThisTurn = { ember: 0, tide: 0, thorn: 0 };
  p.pairUsed = { ember: false, tide: false, thorn: false };
  p.pactUsed = false;
  if (state.round >= RULES.clockFromRound) {
    const dmg = (state.round - RULES.clockFromRound + 1) * RULES.clockPerRound;
    events.push({ type: 'clock', player: state.turn, amount: dmg, round: state.round });
    dealDamage(state, state.turn, dmg, true, events, 'clock');
    if (state.over) return;
  }
  drawCards(state, state.turn, RULES.drawPerTurn, events);
}

export function playCard(state, idx, handIdx) {
  const events = [];
  if (state.over || idx !== state.turn) return events;
  const p = state.players[idx];
  const foe = state.players[1 - idx];
  const cardId = p.hand[handIdx];
  if (!cardId) return events;
  const card = CARD_BY_ID[cardId];
  if (card.cost > p.energy) return events;
  p.energy -= card.cost;
  p.hand.splice(handIdx, 1);
  p.discard.push(cardId);
  events.push({ type: 'play', player: idx, card: cardId });
  if (card.shield) { p.shield += card.shield; events.push({ type: 'shield', player: idx, amount: card.shield }); }
  if (card.heal) {
    const healed = Math.min(card.heal, p.maxHp - p.hp);
    p.hp += healed;
    events.push({ type: 'heal', player: idx, amount: healed });
  }
  if (card.energy) { p.energy += card.energy; events.push({ type: 'energy', player: idx, amount: card.energy }); }
  if (card.draw) drawCards(state, idx, card.draw, events);
  if (card.dmg) dealDamage(state, 1 - idx, card.dmg, card.pierce, events, cardId);
  if (state.over) return events;

  // Pair bonus: first repeat of a suit this turn.
  p.suitsThisTurn[card.suit] += 1;
  if (p.suitsThisTurn[card.suit] === 2 && !p.pairUsed[card.suit]) {
    p.pairUsed[card.suit] = true;
    events.push({ type: 'pair', player: idx, suit: card.suit });
    if (card.suit === 'ember') dealDamage(state, 1 - idx, RULES.pairEmberDmg, false, events, 'pair');
    if (card.suit === 'tide') drawCards(state, idx, 1, events);
    if (card.suit === 'thorn') { p.shield += RULES.pairThornShield; events.push({ type: 'shield', player: idx, amount: RULES.pairThornShield }); }
    if (state.over) return events;
  }
  // Pact bonus: all three suits in one turn.
  const s = p.suitsThisTurn;
  if (!p.pactUsed && s.ember > 0 && s.tide > 0 && s.thorn > 0) {
    p.pactUsed = true;
    p.energy += RULES.pactEnergy;
    drawCards(state, idx, 1, events);
    events.push({ type: 'pact', player: idx, energy: RULES.pactEnergy });
  }
  void foe;
  return events;
}

export function endTurn(state) {
  const events = [];
  if (state.over) return events;
  state.turn = 1 - state.turn;
  if (state.turn === state.first) state.round += 1;
  beginTurn(state, events);
  return events;
}

// ---------- AI ----------
function cardValue(state, idx, card, pers) {
  const p = state.players[idx];
  const foe = state.players[1 - idx];
  let v = 0;
  if (card.dmg) {
    const effective = card.pierce ? card.dmg : Math.max(0, card.dmg - foe.shield) + Math.min(card.dmg, foe.shield) * 0.55;
    v += effective * pers.aggro;
    if ((card.pierce ? card.dmg : Math.max(0, card.dmg - foe.shield)) >= foe.hp) v += 100; // lethal
  }
  if (card.shield) v += card.shield * 0.62 * pers.control * (p.hp < 18 ? 1.35 : 1);
  if (card.heal) v += Math.min(card.heal, p.maxHp - p.hp) * 0.8 * pers.control;
  if (card.draw) v += card.draw * 2.6;
  if (card.energy) v += card.energy * 1.9;
  // Pair / Pact incentives make the AI chase the signature combos too.
  if (p.suitsThisTurn[card.suit] === 1 && !p.pairUsed[card.suit]) {
    v += card.suit === 'ember' ? RULES.pairEmberDmg * pers.aggro : card.suit === 'thorn' ? RULES.pairThornShield * 0.62 : 2.6;
  }
  const suits = { ...p.suitsThisTurn };
  suits[card.suit] += 1;
  if (!p.pactUsed && suits.ember > 0 && suits.tide > 0 && suits.thorn > 0) v += 5.5;
  v -= card.cost * 0.35; // mild efficiency preference
  // Slight random tie-break so identical hands do not play identically.
  v += state.rng() * 0.6;
  return v;
}

export const BALANCED_AI = { aggro: 1, control: 1, mistake: 0 };

// Returns a hand index to play next, or -1 to end the turn.
export function aiChooseCard(state, idx, pers = BALANCED_AI) {
  const p = state.players[idx];
  const affordable = [];
  p.hand.forEach((id, i) => { if (CARD_BY_ID[id].cost <= p.energy) affordable.push(i); });
  if (affordable.length === 0) return -1;
  if (pers.mistake && state.rng() < pers.mistake) {
    return affordable[Math.floor(state.rng() * affordable.length)];
  }
  let best = -1;
  let bestValue = 0.4; // hold truly worthless plays (e.g. heal at full HP)
  for (const i of affordable) {
    const v = cardValue(state, idx, CARD_BY_ID[p.hand[i]], pers);
    if (v > bestValue) { bestValue = v; best = i; }
  }
  return best;
}

// Telegraphed intent: what the foe's current hand threatens next turn.
export function intentFor(state, idx) {
  const p = state.players[idx];
  const nextEnergy = Math.min(RULES.energyCap, RULES.energyBase + state.round);
  let dmg = 0; let shield = 0; let heal = 0; let budget = nextEnergy;
  const sorted = p.hand.map((id) => CARD_BY_ID[id]).sort((a, b) => (b.dmg || 0) - (a.dmg || 0));
  for (const c of sorted) {
    if (c.cost <= budget) { budget -= c.cost; dmg += c.dmg || 0; shield += c.shield || 0; heal += c.heal || 0; }
  }
  if (dmg >= 14) return { label: 'Heavy strike', detail: `about ${dmg} damage in hand`, kind: 'attack' };
  if (dmg >= 8) return { label: 'Pressing attack', detail: `about ${dmg} damage in hand`, kind: 'attack' };
  if (shield + heal >= 10) return { label: 'Fortifying', detail: 'shield and healing in hand', kind: 'defend' };
  if (dmg >= 4) return { label: 'Probing', detail: `about ${dmg} damage in hand`, kind: 'attack' };
  return { label: 'Gathering', detail: 'a quiet hand — strike now', kind: 'gather' };
}

export { OPPONENTS };
