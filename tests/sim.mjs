// Headless balance sim: mirrored AI-vs-AI duels importing the shipped engine.
// Gate: each seat 44-56% wins, average rounds 5-11, zero non-terminating.
import { createDuel, playCard, endTurn, aiChooseCard, BALANCED_AI, buildOpponentDeck, makeRng } from '../game/src/engine.js';
import { STARTER_DECK, OPPONENTS } from '../game/src/data.js';

const GAMES = Number(process.argv[2] || 2400);
const MAX_ROUNDS = 60;

function playGame(seed, deckA, deckB, hpA, hpB, persA, persB) {
  const s = createDuel({ seed, deckA, deckB, hpA, hpB, first: 0 });
  let guard = 0;
  while (!s.over && s.round <= MAX_ROUNDS && guard++ < 4000) {
    const idx = s.turn;
    const pers = idx === 0 ? persA : persB;
    let inner = 0;
    while (!s.over && inner++ < 30) {
      const pick = aiChooseCard(s, idx, pers);
      if (pick < 0) break;
      playCard(s, idx, pick);
    }
    if (!s.over) endTurn(s);
  }
  return { winner: s.over ? s.winner : null, rounds: s.round };
}

let seat0 = 0, seat1 = 0, stuck = 0, roundsTotal = 0;
for (let i = 0; i < GAMES; i++) {
  const r = playGame(`mirror-${i}`, STARTER_DECK, STARTER_DECK, 42, 42, BALANCED_AI, BALANCED_AI);
  if (r.winner === 0) seat0++;
  else if (r.winner === 1) seat1++;
  else stuck++;
  roundsTotal += r.rounds;
}
const avgRounds = roundsTotal / GAMES;
const p0 = (seat0 / GAMES) * 100, p1 = (seat1 / GAMES) * 100;
console.log(`Mirrored AI-vs-AI: ${GAMES} games, starter deck both seats, seat 0 moves first`);
console.log(`  seat 0 (first) : ${seat0} wins (${p0.toFixed(1)}%)`);
console.log(`  seat 1 (second): ${seat1} wins (${p1.toFixed(1)}%)`);
console.log(`  non-terminating: ${stuck}`);
console.log(`  average rounds : ${avgRounds.toFixed(2)}`);

// Campaign sanity: balanced AI piloting the starter deck vs each opponent.
// (A human drafts upgrades and heals between duels, so raw rates run low.)
console.log('Campaign check (starter deck, no drafts, 300 games each):');
for (let stage = 0; stage < OPPONENTS.length; stage++) {
  const opp = OPPONENTS[stage];
  let wins = 0;
  for (let i = 0; i < 300; i++) {
    const deckB = buildOpponentDeck(opp, makeRng(`opp-${stage}-${i}`));
    const r = playGame(`camp-${stage}-${i}`, STARTER_DECK, deckB, 42, opp.hp,
      BALANCED_AI, { aggro: opp.aggro, control: opp.control, mistake: opp.mistake });
    if (r.winner === 0) wins++;
  }
  console.log(`  ${stage + 1}. ${opp.name.padEnd(28)} player win ${(wins / 3).toFixed(1)}%`);
}

const ok = p0 >= 44 && p0 <= 56 && p1 >= 44 && p1 <= 56 && avgRounds >= 5 && avgRounds <= 11 && stuck === 0;
console.log(ok ? 'BALANCE GATE: PASS' : 'BALANCE GATE: FAIL');
process.exit(ok ? 0 : 1);
