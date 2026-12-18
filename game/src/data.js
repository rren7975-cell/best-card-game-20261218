// Triptych — card pool and campaign opponents. Pure data, no DOM.

export const SUITS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#7a2410', pair: '+3 damage to the foe' },
  tide: { name: 'Tide', color: '#3cc8ff', deep: '#0d3d5c', pair: 'draw 1 card' },
  thorn: { name: 'Thorn', color: '#7ee787', deep: '#17451f', pair: '+4 shield' },
};

// dmg / shield / draw / heal / energy are all optional; pierce ignores shield.
const C = (id, name, suit, cost, fx, flavor) => ({ id, name, suit, cost, flavor, ...fx });

export const CARDS = [
  // ---- Ember: raw damage, a little fire insurance ----
  C('e01', 'Kindle Fang', 'ember', 1, { dmg: 4 }, 'A greeting, Triptych style.'),
  C('e02', 'Ember Dart', 'ember', 1, { dmg: 3, pierce: true }, 'It finds the gap in every guard.'),
  C('e03', 'Cinderlash', 'ember', 2, { dmg: 7 }, 'Crack. Hiss. Apology accepted.'),
  C('e04', 'Kindled Guard', 'ember', 2, { dmg: 4, shield: 4 }, 'Stand behind the fire. It likes you.'),
  C('e05', 'Pyre Herald', 'ember', 3, { dmg: 11 }, 'Some letters are written in ash.'),
  C('e06', 'Emberwake', 'ember', 3, { dmg: 8, draw: 1 }, 'It spreads. So do ideas.'),
  C('e07', 'Cinder Step', 'ember', 0, { dmg: 2 }, 'Free, like all bad decisions.'),
  C('e08', 'Magma Debt', 'ember', 4, { dmg: 15 }, 'The mountain signs its work.'),
  C('e09', 'Phoenix Spark', 'ember', 2, { dmg: 5, heal: 3 }, 'Burn a little. Rise a little.'),
  C('e10', 'Ashen Veil', 'ember', 1, { dmg: 2, shield: 4 }, 'Grey is just red, resting.'),
  C('e11', 'Flashbrand', 'ember', 5, { dmg: 18, pierce: true }, 'Signed in a hand you no longer have.'),
  C('e12', 'Stoke', 'ember', 1, { dmg: 1, energy: 2 }, 'Feed it now, thank it later.'),
  // ---- Tide: draw, tempo, quiet control ----
  C('t01', 'Ripple', 'tide', 1, { draw: 1, shield: 2 }, 'Small water, long memory.'),
  C('t02', 'Undertow', 'tide', 2, { dmg: 5, draw: 1 }, 'The sea keeps what it pulls.'),
  C('t03', 'Brine Ward', 'tide', 1, { shield: 6 }, 'Hard to hit what will not sit still.'),
  C('t04', 'Surge', 'tide', 0, { energy: 1 }, 'The tide lends. It also collects.'),
  C('t05', 'Salt Spear', 'tide', 3, { dmg: 9, shield: 3 }, 'The whole ocean, briefly vertical.'),
  C('t06', 'Coral Oracle', 'tide', 2, { draw: 2 }, 'Answers travel under the surface.'),
  C('t07', 'Moonwake', 'tide', 2, { heal: 7 }, 'Salt water fixes almost everything.'),
  C('t08', 'Riptide Sigil', 'tide', 2, { dmg: 6, pierce: true }, 'Swim sideways. Trust us.'),
  C('t09', 'Whirlpool', 'tide', 4, { dmg: 12, draw: 1 }, 'Everything circles back.'),
  C('t10', 'Still Water', 'tide', 1, { heal: 4, shield: 2 }, 'Calm is a kind of armor.'),
  C('t11', 'Leviathan Wake', 'tide', 5, { dmg: 16, shield: 6 }, 'Something old just turned over.'),
  C('t12', 'Foam Shield', 'tide', 0, { shield: 3 }, 'Bubbles. Surprisingly sincere.'),
  // ---- Thorn: shield, healing, patient punishment ----
  C('th01', 'Nettle Sting', 'thorn', 1, { dmg: 3, shield: 2 }, 'The garden says hello back.'),
  C('th02', 'Barkskin', 'thorn', 1, { shield: 7 }, 'Grow your own wall.'),
  C('th03', 'Rootbind', 'thorn', 2, { dmg: 4, shield: 5 }, 'Standing still was the mistake.'),
  C('th04', 'Sap Drink', 'thorn', 2, { dmg: 4, heal: 4 }, 'Sweet, if you do not think about it.'),
  C('th05', 'Bramble Armor', 'thorn', 3, { shield: 12 }, 'No door. No handle. No.'),
  C('th06', 'Venom Quill', 'thorn', 2, { dmg: 6, pierce: true }, 'A small green argument.'),
  C('th07', 'Grove Blessing', 'thorn', 3, { heal: 10, shield: 4 }, 'The trees voted. You live.'),
  C('th08', 'Briar Coup', 'thorn', 4, { dmg: 13, shield: 5 }, 'Wood that outlived the axe.'),
  C('th09', 'Seedling', 'thorn', 0, { heal: 3 }, 'Begin again, smaller.'),
  C('th10', 'Spine Trap', 'thorn', 2, { shield: 8, draw: 1 }, 'Lost? The thicket provides.'),
  C('th11', 'Ancient Heartwood', 'thorn', 5, { dmg: 6, shield: 14, heal: 6 }, 'Older than the argument.'),
  C('th12', 'Petal Cut', 'thorn', 1, { dmg: 5 }, 'Soft edge, sharp lesson.'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function cardText(card) {
  const parts = [];
  if (card.dmg) parts.push(`Deal ${card.dmg}${card.pierce ? ' piercing' : ''} damage`);
  if (card.shield) parts.push(`gain ${card.shield} shield`);
  if (card.heal) parts.push(`heal ${card.heal}`);
  if (card.draw) parts.push(`draw ${card.draw}`);
  if (card.energy) parts.push(`gain ${card.energy} energy`);
  const s = parts.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}

export const STARTER_DECK = [
  'e01', 'e01', 'e03', 'e03', 'e07', 'e10', 'e04', 'e09',
  't01', 't01', 't02', 't03', 't05', 't08',
  'th01', 'th01', 'th02', 'th03', 'th12', 'th06',
];

// Campaign ladder. bias = deck suit weights; aggro/control steer the AI;
// mistake = chance the AI plays a random affordable card instead of its best.
export const OPPONENTS = [
  { name: 'Vessa Flint', title: 'Ember burn — Gatekeeper of the First Panel', suit: 'ember', hp: 38,
    bias: { ember: 6, tide: 1, thorn: 2 }, aggro: 1.25, control: 0.6, mistake: 0.28, tier: 2,
    quote: 'Warm up, warm up! The panels are watching.' },
  { name: 'Brine Bishop', title: 'Tide control — Nun of the Ninth Wave', suit: 'tide', hp: 27,
    bias: { ember: 1, tide: 6, thorn: 2 }, aggro: 0.85, control: 1.1, mistake: 0.35, tier: 1,
    quote: 'The tide provides. Mostly bruises.' },
  { name: 'Nettle Voss', title: 'Thorn attrition — She Who Outwaited Winter', suit: 'thorn', hp: 33,
    bias: { ember: 2, tide: 1, thorn: 6 }, aggro: 0.7, control: 1.3, mistake: 0.26, tier: 1,
    quote: 'Sit. The roots will decide.' },
  { name: 'Rook Calder', title: 'Balanced duelist — Admiral of a Burned Fleet', suit: 'ember', hp: 42,
    bias: { ember: 3, tide: 3, thorn: 3 }, aggro: 1.15, control: 0.7, mistake: 0.16, tier: 3,
    quote: 'All hands to the fire. That means you.' },
  { name: 'Mira Tideborn', title: 'Tide tempo — Mapper of Sunken Roads', suit: 'tide', hp: 36,
    bias: { ember: 2, tide: 6, thorn: 2 }, aggro: 0.95, control: 1.25, mistake: 0.18, tier: 3,
    quote: 'Every road ends in water. I checked.' },
  { name: 'Ash Nettle', title: 'Thorn traps — Gardener of the Last Garden', suit: 'thorn', hp: 34,
    bias: { ember: 2, tide: 2, thorn: 6 }, aggro: 0.85, control: 1.4, mistake: 0.18, tier: 3,
    quote: 'Pruning is a kindness. Hold still.' },
  { name: 'Sol Ember', title: 'Ember burst — Martyr, Twice', suit: 'ember', hp: 54,
    bias: { ember: 5, tide: 2, thorn: 2 }, aggro: 1.2, control: 1.0, mistake: 0.07, tier: 4,
    quote: 'I burned for this. Twice. Your turn.' },
  { name: 'Coral Wraith', title: 'Tide–Thorn control — Keeper of All Three Panels', suit: 'tide', hp: 44,
    bias: { ember: 3, tide: 3, thorn: 3 }, aggro: 1.15, control: 1.15, mistake: 0.08, tier: 4,
    quote: 'Three suits. One door. You are not the key.' },
];
