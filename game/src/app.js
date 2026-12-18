// Triptych UI — screens, rendering, input. All rules live in engine.js.
import {
  createDuel, playCard, endTurn, aiChooseCard, intentFor,
  buildOpponentDeck, draftChoices, makeRng, RULES,
} from './engine.js';
import { CARDS, CARD_BY_ID, SUITS, STARTER_DECK, OPPONENTS, cardText } from './data.js';
import { sfx, setMuted, isMuted } from './audio.js';

const app = document.getElementById('app');
const SAVE_KEY = 'triptych-run-v1';
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
if (SHOT) document.body.classList.add('shot');
setMuted(localStorage.getItem('triptych-muted') === '1');

const floaters = document.createElement('div');
floaters.id = 'floaters';
document.body.appendChild(floaters);
const banner = document.createElement('div');
banner.id = 'banner';
document.body.appendChild(banner);

let run = null;      // { seed, stage, deck, hp, wins, duels }
let duel = null;     // engine state; player is seat 0, opponent seat 1
let busy = false;
let logLines = [];
let hpAtDuelStart = RULES.playerHp;
let overlay = null;  // 'help' | 'draft' | 'lost' | 'victory' | null
let draftOffer = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, SHOT ? 0 : ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function sigil(suit, cls = 'sigil') {
  const color = SUITS[suit].color;
  const paths = {
    ember: '<path fill="currentColor" d="M50 4c7 18 27 29 27 53a27 27 0 1 1-54 0c0-17 12-27 19-39 2 9 6 13 10 15-2-10-3-20-2-29z"/><path fill="#fff3d6" opacity=".85" d="M50 48c5 8 12 12 12 21a12 12 0 1 1-24 0c0-8 6-13 12-21z"/>',
    tide: '<g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="M8 34c10-11 18-11 28 0s18 11 28 0 18-11 28 0"/><path d="M8 56c10-11 18-11 28 0s18 11 28 0 18-11 28 0" opacity=".75"/><path d="M8 78c10-11 18-11 28 0s18 11 28 0 18-11 28 0" opacity=".45"/></g>',
    thorn: '<path fill="currentColor" d="M50 4c24 20 30 48 8 78-3 4-13 4-16 0C20 52 26 24 50 4z"/><path fill="none" stroke="#0c2412" stroke-width="4" stroke-linecap="round" d="M50 16v74M50 40l13-9M50 58l-13-9M50 74l12-8"/>',
  };
  return `<svg class="${cls}" style="color:${color}" viewBox="0 0 100 100" aria-hidden="true">${paths[suit]}</svg>`;
}

function saveRun() {
  if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run));
}
function loadRun() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
function clearRun() { run = null; localStorage.removeItem(SAVE_KEY); }

function showBanner(html, ms = 1300) {
  banner.innerHTML = html;
  banner.classList.add('show');
  setTimeout(() => banner.classList.remove('show'), SHOT ? 60 : ms);
}
function floatText(anchorId, text, color) {
  const el = document.getElementById(anchorId);
  if (!el || SHOT) return;
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'floater';
  f.textContent = text;
  f.style.color = color;
  f.style.left = `${r.left + r.width / 2 + (Math.random() * 90 - 45)}px`;
  f.style.top = `${r.top + r.height / 2 - 14}px`;
  floaters.appendChild(f);
  setTimeout(() => f.remove(), 1200);
}
function pushLog(html, cls = '') {
  logLines.push({ html, cls });
  if (logLines.length > 7) logLines.shift();
}

// Translate engine events into log lines, floaters and sound.
function presentEvents(events, actorName) {
  for (const ev of events) {
    const mine = ev.player === 0;
    const anchor = mine ? 'me-panel' : 'foe-panel';
    if (ev.type === 'play') {
      const card = CARD_BY_ID[ev.card];
      pushLog(`${mine ? 'You play' : `${esc(actorName)} plays`} <b style="color:${SUITS[card.suit].color}">${esc(card.name)}</b>.`);
      sfx.play();
    } else if (ev.type === 'damage' && ev.amount + ev.absorbed > 0) {
      const label = ev.source === 'clock' ? 'The Clock' : ev.source === 'pair' ? 'Ember pair' : null;
      pushLog(`${label ? `${label} hits` : mine ? 'You take' : `${esc(actorName)} takes`} <b>${ev.amount}</b>${ev.absorbed ? ` (${ev.absorbed} shielded)` : ''}${ev.pierce ? ' piercing' : ''} damage.`);
      floatText(anchor, `-${ev.amount}${ev.absorbed ? ` 🛡${ev.absorbed}` : ''}`, ev.amount >= 10 ? '#ff8a5a' : '#ffb3b3');
      sfx.hit(ev.amount >= 10);
      const panel = document.getElementById(anchor);
      if (panel && ev.amount > 0) { panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake'); }
    } else if (ev.type === 'shield') {
      floatText(anchor, `+${ev.amount} shield`, '#a8d8ff'); sfx.shield();
    } else if (ev.type === 'heal' && ev.amount > 0) {
      floatText(anchor, `+${ev.amount} HP`, '#7ee787'); sfx.heal();
    } else if (ev.type === 'pair') {
      pushLog(`<b>${SUITS[ev.suit].name} pair!</b> ${SUITS[ev.suit].pair}.`, 'good');
      showBanner(`${SUITS[ev.suit].name.toUpperCase()} PAIR<small>${SUITS[ev.suit].pair}</small>`, 950);
      sfx.pair();
    } else if (ev.type === 'pact') {
      pushLog('<b>Triptych Pact!</b> All three suits — +2 energy, draw 1.', 'good');
      showBanner('TRIPTYCH PACT<small>all three suits · +2 energy · draw 1</small>', 1400);
      sfx.pact();
    } else if (ev.type === 'lastlight') {
      pushLog(`<b>Last Light!</b> ${mine ? 'You flare' : `${esc(actorName)} flares`} back: +${ev.heal} HP, +${ev.shield} shield, draw 2.`, 'good');
      showBanner('LAST LIGHT<small>once per duel, at death\'s door</small>', 1400);
      floatText(anchor, '✦ LAST LIGHT', '#f2d488');
      sfx.lastLight();
    } else if (ev.type === 'clock') {
      pushLog(`<b>The Clock tolls</b> — round ${ev.round}: ${ev.amount} unblockable damage.`, 'good');
      sfx.clock();
    } else if (ev.type === 'reshuffle') {
      pushLog(`${mine ? 'Your' : `${esc(actorName)}'s`} discard shuffles back into the deck.`);
    }
  }
}

// ---------- card & fighter markup ----------
function cardHtml(cardId, { playable = false, key = null, draft = false, action = null, index = null } = {}) {
  const card = CARD_BY_ID[cardId];
  const suit = SUITS[card.suit];
  const tag = action ? 'button' : 'div';
  const attrs = action ? ` data-action="${action}" data-index="${index}"` : '';
  return `<${tag} class="card${draft ? ' draft-pick' : ''}${playable ? ' playable' : ''}${action && !playable ? ' unaffordable' : ''}"
    style="--suit:${suit.color}"${attrs} aria-label="${esc(card.name)}, cost ${card.cost}, ${esc(cardText(card))}">
    <span class="cost">${card.cost}</span>
    <span class="cname">${esc(card.name)}</span>
    <span class="art">${sigil(card.suit)}</span>
    <span class="csuit">${suit.name}</span>
    <span class="ctext">${esc(cardText(card))}</span>
    <span class="cflavor">${esc(card.flavor)}</span>
    ${key ? `<span class="key">${key}</span>` : ''}
  </${tag}>`;
}

function hpBar(p) {
  const pct = Math.max(0, (p.hp / p.maxHp) * 100);
  return `<div class="bars">
    <div class="hpbar${p.hp <= RULES.lastLightAt ? ' low' : ''}"><div class="fill" style="width:${pct}%"></div></div>
    <div class="hptext"><span>♥ ${p.hp} / ${p.maxHp}</span>
    <span class="shieldv">${p.shield ? `🛡 ${p.shield} shield` : ''}</span>
    <span>${p.lastLightUsed ? '✦ Last Light spent' : '✦ Last Light ready'}</span></div>
  </div>`;
}

function topbar() {
  return `<div class="topbar">
    <span class="brand">✦ Triptych</span>
    <span class="tools">
      <button class="icon-btn" data-action="mute" title="Sound (M)" aria-label="Toggle sound">${isMuted() ? '🔇' : '🔊'}</button>
      <button class="icon-btn" data-action="help" title="How to play (H)" aria-label="How to play">?</button>
    </span>
  </div>`;
}

// ---------- cover ----------
function renderCover() {
  const saved = loadRun();
  const stage = saved ? saved.stage : 0;
  app.innerHTML = `${topbar()}
  <main class="cover">
    <div class="sigils">${sigil('ember')}${sigil('tide')}${sigil('thorn')}</div>
    <h1>TRIPTYCH</h1>
    <div class="subtitle">Three Suits Duel</div>
    <p class="pitch">A card duel in three panels. Repeat a suit for a <b class="ember">pair bonus</b>,
    play all three in one turn for the <b class="tide">Triptych Pact</b>, and when death comes close,
    <b class="thorn">Last Light</b> answers — once. Fell eight keepers, draft between duels, beat the Clock.</p>
    <div class="cover-actions">
      ${saved ? `<button class="btn primary" data-action="continue">Continue — duel ${saved.stage + 1} of 8</button>` : ''}
      <button class="btn ${saved ? '' : 'primary'}" data-action="new-run">${saved ? 'New run' : 'Begin the ladder'}</button>
      <label class="seed-box">Seed <input id="seed-input" maxlength="24" placeholder="any word" value="${esc(params.get('seed') || '')}"></label>
      <button class="btn ghost" data-action="help">How to play</button>
    </div>
    <div class="ladder">
      ${OPPONENTS.map((o, i) => `<div class="rung${saved && i < stage ? ' done' : ''}${i === stage ? ' next' : ''}" style="--suit:${SUITS[o.suit].color}">
        ${sigil(o.suit)}<div class="rname">${i + 1}. ${esc(o.name)}</div>
        <div class="rtitle">${esc(o.title)}</div><div class="rhp">♥ ${o.hp}</div></div>`).join('')}
    </div>
    <p class="foot">${CARDS.length} cards · 8 opponents · seeded runs · keyboard play · works offline, no downloads</p>
  </main>
  ${overlay === 'help' ? helpHtml() : ''}`;
}

function helpHtml() {
  return `<div class="overlay"><div class="sheet" role="dialog" aria-label="How to play">
    <h2>How to play</h2>
    <div class="help-grid">
      <p><b>Goal.</b> Reduce each keeper to 0 HP. Win all 8 duels to finish the triptych. Between duels you heal and draft 1 of 3 cards into your deck.</p>
      <p><b>Energy.</b> You start each turn with 3 energy, +1 every round (max 8). You draw 2 cards a turn. The second duelist starts with extra cards and shield — the sim says that makes seats fair.</p>
      <p><b>Pair bonus.</b> The first time you repeat a suit in a turn: <span class="ember"><b>Ember</b> deals +3 damage</span>, <span class="tide"><b>Tide</b> draws 1</span>, <span class="thorn"><b>Thorn</b> gains +4 shield</span>. Once per suit per turn.</p>
      <p><b>Triptych Pact.</b> Play all three suits in one turn: +2 energy and draw 1. The tracker above your hand shows your progress.</p>
      <p><b>Last Light.</b> Once per duel, surviving a hit at ${RULES.lastLightAt} HP or less flares you back: +${RULES.lastLightHeal} HP, +${RULES.lastLightShield} shield, draw 2. Bait it, or burst through it.</p>
      <p><b>The Clock.</b> From round ${RULES.clockFromRound}, whoever starts a turn takes growing unblockable damage. Stall decks beware.</p>
      <p><b>Intent.</b> The chip under your foe telegraphs their hand. Shield blocks damage; <i>piercing</i> cards ignore shield.</p>
      <p><b>Keys.</b> <kbd>1</kbd>–<kbd>9</kbd> play a card, <kbd>E</kbd> end turn, <kbd>H</kbd> help, <kbd>M</kbd> mute. Your run auto-saves; the seed on the cover replays the same ladder.</p>
    </div>
    <button class="btn primary" data-action="close-overlay">To the duel</button>
  </div></div>`;
}

// ---------- duel ----------
function renderDuel() {
  const opp = OPPONENTS[run.stage];
  const me = duel.players[0];
  const foe = duel.players[1];
  const myTurn = duel.turn === 0 && !duel.over;
  const intent = intentFor(duel, 1);
  const trackerWho = duel.turn === 0 ? me : foe;
  const pips = Object.keys(SUITS).map((suit) => {
    const n = trackerWho.suitsThisTurn[suit];
    return `<span class="pip${n ? ' on' : ''}${trackerWho.pairUsed[suit] ? ' paired' : ''}" style="--suit:${SUITS[suit].color}">
      ${sigil(suit)} ${SUITS[suit].name}${n > 1 ? ` <span class="x2">×${n} pair ✓</span>` : n === 1 ? ' <span class="x2">one more = pair</span>' : ''}</span>`;
  }).join('');
  const gems = Array.from({ length: Math.max(me.maxEnergy, me.energy) }, (_, i) =>
    `<span class="gem${i < me.energy ? ' full' : ''}"></span>`).join('');
  const clockNote = duel.round >= RULES.clockFromRound
    ? `<span class="chip warn">🕰 The Clock tolls for ${(duel.round - RULES.clockFromRound + 1) * RULES.clockPerRound} at each turn start</span>`
    : `<span class="chip">🕰 The Clock starts round ${RULES.clockFromRound}</span>`;

  app.innerHTML = `${topbar()}
  <main class="duel">
    <section class="fighter foe" id="foe-panel" style="--suit:${SUITS[opp.suit].color}">
      <div class="portrait"><span class="ring"></span>${sigil(opp.suit)}</div>
      <div class="who">
        <div class="name">${esc(opp.name)} <span class="chip">duel ${run.stage + 1} / 8</span></div>
        <div class="title">${esc(opp.title)}</div>
        <div class="quote">“${esc(opp.quote)}”</div>
        <div class="intent"><span class="chip${intent.kind === 'attack' ? ' warn' : ''}">Intent: ${esc(intent.label)} — ${esc(intent.detail)}</span>
        <span class="chip">🂠 ${foe.hand.length} in hand · ${foe.deck.length} in deck</span></div>
      </div>
      ${hpBar(foe)}
    </section>

    <div class="arena">
      <section class="tracker">
        <div class="row"><span class="round">ROUND ${duel.round}</span>
          <span class="chip">${duel.over ? 'Duel over' : myTurn ? 'Your turn' : `${esc(opp.name)} is playing…`}</span>${clockNote}</div>
        <div class="row"><span class="pact-note">${duel.turn === 0 ? 'Your' : 'Foe'} suits this turn:</span><span class="suit-pips">${pips}</span></div>
        <div class="row"><span class="pact-note">${trackerWho.pactUsed
          ? '<b>Triptych Pact claimed</b> this turn.'
          : 'Play <b>all three suits</b> in one turn for the <b>Triptych Pact</b> (+2 energy, draw 1).'}</span></div>
      </section>
      <section class="log" aria-label="Duel log">
        ${logLines.map((l, i) => `<div class="${l.cls}${i === logLines.length - 1 ? ' latest' : ''}">${l.html}</div>`).join('') || '<div>The panels open…</div>'}
      </section>
    </div>

    <section class="fighter me" id="me-panel" style="--suit:var(--gold)">
      <div class="portrait"><span class="ring"></span>${sigil('ember')}</div>
      <div class="who">
        <div class="name">You, the Challenger</div>
        <div class="title">Deck ${run.deck.length} cards · seed “${esc(run.seed)}”</div>
        <div class="row" style="display:flex;gap:14px;align-items:center;margin-top:6px">
          <span class="energy" aria-label="Energy ${me.energy} of ${me.maxEnergy}">${gems}<span class="enum">${me.energy}/${me.maxEnergy}</span></span>
          <span class="chip">🂠 ${me.deck.length} in deck · ${me.discard.length} discarded</span>
        </div>
      </div>
      ${hpBar(me)}
      <button class="btn primary" data-action="end-turn" ${myTurn && !busy ? '' : 'disabled'}>End turn ⏎</button>
    </section>

    <section class="hand" aria-label="Your hand">
      ${me.hand.map((id, i) => cardHtml(id, {
        playable: myTurn && !busy && CARD_BY_ID[id].cost <= me.energy,
        key: i < 9 ? String(i + 1) : null,
        action: 'play', index: i,
      })).join('') || '<p style="color:var(--ink-dim)">Hand empty — end the turn to draw.</p>'}
    </section>
  </main>
  ${overlay === 'help' ? helpHtml() : ''}
  ${overlay === 'draft' ? draftHtml() : ''}
  ${overlay === 'lost' ? lostHtml() : ''}
  ${overlay === 'victory' ? victoryHtml() : ''}`;
}

function draftHtml() {
  const opp = OPPONENTS[run.stage];
  return `<div class="overlay"><div class="sheet" role="dialog" aria-label="Draft a card">
    <h2>${esc(opp.name)} felled ✦</h2>
    <p class="sub">“${esc(opp.quote)}” — the panel dims. You heal 12. Draft one card into your deck (${run.deck.length} cards), or rest instead.</p>
    <div class="draft-row">${draftOffer.map((id, i) => cardHtml(id, { draft: true, playable: true, action: 'draft', index: i })).join('')}</div>
    <button class="btn ghost" data-action="draft-skip">Rest instead (+8 more HP)</button>
  </div></div>`;
}
function lostHtml() {
  const opp = OPPONENTS[run.stage];
  return `<div class="overlay"><div class="sheet" role="dialog" aria-label="Defeat">
    <h2>The panel closes…</h2>
    <p>${esc(opp.name)} still stands at duel ${run.stage + 1} of 8. Your deck and draft picks are kept — step back in at full strength for this duel, or abandon the run.</p>
    <div class="stats"><div class="stat"><div class="v">${run.wins}</div><div class="k">keepers felled</div></div>
    <div class="stat"><div class="v">${run.deck.length}</div><div class="k">deck cards</div></div></div>
    <button class="btn primary" data-action="retry">Retry this duel</button>
    <button class="btn ghost" data-action="abandon">Abandon run</button>
  </div></div>`;
}
function victoryHtml() {
  return `<div class="overlay"><div class="sheet" role="dialog" aria-label="Victory">
    <div class="victory-sigils">${sigil('ember')}${sigil('tide')}${sigil('thorn')}</div>
    <h2>The Triptych Is Whole ✦</h2>
    <p>Coral Wraith dissolves into tide and thorn. All eight panels hang open, and the Clock, for once, is silent. Seed “${esc(run.seed)}” is conquered — share it and dare a friend to do the same.</p>
    <div class="stats">
      <div class="stat"><div class="v">8 / 8</div><div class="k">keepers felled</div></div>
      <div class="stat"><div class="v">${run.deck.length}</div><div class="k">final deck</div></div>
      <div class="stat"><div class="v">${duel ? duel.players[0].hp : run.hp}</div><div class="k">HP remaining</div></div>
    </div>
    <button class="btn primary" data-action="abandon">New run</button>
  </div></div>`;
}

// ---------- flow ----------
function startDuel() {
  const opp = OPPONENTS[run.stage];
  const rng = makeRng(`${run.seed}-stage-${run.stage}`);
  const oppDeck = buildOpponentDeck(opp, rng);
  hpAtDuelStart = run.hp;
  duel = createDuel({
    seed: `${run.seed}-duel-${run.stage}-${run.duels}`,
    deckA: run.deck, deckB: oppDeck, hpA: run.hp, hpB: opp.hp, first: 0,
  });
  duel.players[0].maxHp = RULES.playerHp;
  logLines = [];
  pushLog(`<b>Duel ${run.stage + 1}:</b> ${esc(opp.name)} — ${esc(opp.title)}. You move first; they start shielded with extra cards.`);
  overlay = null;
  busy = false;
  renderDuel();
}

async function afterDuelEnd() {
  busy = true;
  renderDuel();
  await sleep(900);
  if (duel.winner === 0) {
    run.wins = run.stage + 1;
    run.hp = duel.players[0].hp;
    if (run.stage === OPPONENTS.length - 1) {
      overlay = 'victory';
      sfx.victory();
      clearRunKeepVictory();
    } else {
      draftOffer = draftChoices(makeRng(`${run.seed}-draft-${run.stage}`), run.stage);
      overlay = 'draft';
      sfx.victory();
      saveRun();
    }
  } else {
    overlay = 'lost';
    sfx.defeat();
  }
  busy = false;
  renderDuel();
}
function clearRunKeepVictory() {
  // Keep `run` in memory for the victory sheet; remove the saved continue.
  localStorage.removeItem(SAVE_KEY);
}

async function humanPlay(index) {
  if (busy || !duel || duel.over || duel.turn !== 0 || overlay) return;
  const me = duel.players[0];
  const card = CARD_BY_ID[me.hand[index]];
  if (!card || card.cost > me.energy) return;
  busy = true;
  const el = app.querySelectorAll('.hand .card')[index];
  if (el) el.classList.add('playing');
  await sleep(240);
  const events = playCard(duel, 0, index);
  busy = false;
  renderDuel();
  presentEvents(events, OPPONENTS[run.stage].name);
  renderDuel();
  if (duel.over) afterDuelEnd();
}

async function humanEndTurn() {
  if (busy || !duel || duel.over || duel.turn !== 0 || overlay) return;
  busy = true;
  sfx.click();
  let events = endTurn(duel); // foe turn begins (Clock may toll on them)
  renderDuel();
  presentEvents(events, OPPONENTS[run.stage].name);
  renderDuel();
  const opp = OPPONENTS[run.stage];
  const pers = { aggro: opp.aggro, control: opp.control, mistake: opp.mistake };
  while (!duel.over) {
    await sleep(680);
    const pick = aiChooseCard(duel, 1, pers);
    if (pick < 0) break;
    events = playCard(duel, 1, pick);
    renderDuel();
    presentEvents(events, opp.name);
    renderDuel();
  }
  if (!duel.over) {
    await sleep(420);
    events = endTurn(duel); // back to the player (Clock may toll on them)
    pushLog(`<b>Round ${duel.round}</b> — your move. Energy refilled, drew ${RULES.drawPerTurn}.`);
    sfx.draw();
    renderDuel();
    presentEvents(events, opp.name);
  }
  busy = false;
  renderDuel();
  if (duel.over) afterDuelEnd();
}

function advanceAfterDraft(cardId) {
  run.hp = Math.min(RULES.playerHp, run.hp + 12 + (cardId ? 0 : 8));
  if (cardId) run.deck = [...run.deck, cardId];
  run.stage += 1;
  run.duels += 1;
  saveRun();
  overlay = null;
  startDuel();
}

// ---------- input ----------
app.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'play') humanPlay(Number(btn.dataset.index));
  else if (action === 'end-turn') humanEndTurn();
  else if (action === 'help') { overlay = 'help'; sfx.click(); duel && run ? renderDuel() : renderCover(); }
  else if (action === 'close-overlay') { overlay = null; duel && run ? renderDuel() : renderCover(); }
  else if (action === 'mute') {
    setMuted(!isMuted());
    localStorage.setItem('triptych-muted', isMuted() ? '1' : '0');
    duel && run ? renderDuel() : renderCover();
  } else if (action === 'new-run') {
    const seedInput = document.getElementById('seed-input');
    const seed = (seedInput && seedInput.value.trim()) || `panel-${Math.floor(Math.random() * 90000 + 10000)}`;
    run = { seed, stage: 0, deck: STARTER_DECK.slice(), hp: RULES.playerHp, wins: 0, duels: 0 };
    saveRun();
    sfx.pact();
    startDuel();
  } else if (action === 'continue') {
    run = loadRun();
    if (run) startDuel();
  } else if (action === 'draft') {
    sfx.pair();
    advanceAfterDraft(draftOffer[Number(btn.dataset.index)]);
  } else if (action === 'draft-skip') {
    advanceAfterDraft(null);
  } else if (action === 'retry') {
    run.hp = hpAtDuelStart;
    run.duels += 1;
    saveRun();
    startDuel();
  } else if (action === 'abandon') {
    clearRun();
    duel = null;
    overlay = null;
    renderCover();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h') { overlay = overlay === 'help' ? null : 'help'; duel && run ? renderDuel() : renderCover(); }
  else if (k === 'm') app.querySelector('[data-action="mute"]')?.click();
  else if (overlay) return;
  else if (k === 'e' || k === 'enter') humanEndTurn();
  else if (/^[1-9]$/.test(k)) humanPlay(Number(k) - 1);
});

// ---------- screenshot staging (?shot=cover|duel|draft|victory) ----------
function stageShot() {
  run = { seed: 'triptych', stage: 3, deck: [...STARTER_DECK, 'e05', 't06', 'th05'], hp: 34, wins: 3, duels: 3 };
  if (SHOT === 'cover') { run = null; renderCover(); return; }
  startDuel();
  // Photogenic mid-duel: round 5, Pact one Thorn away, intent telegraphed.
  duel.round = 5;
  const me = duel.players[0];
  const foe = duel.players[1];
  me.hp = 31; me.shield = 4; me.energy = 5; me.maxEnergy = 7;
  me.hand = ['e05', 't02', 'th03', 'e01', 't06'];
  me.suitsThisTurn = { ember: 1, tide: 1, thorn: 0 };
  foe.hp = 23; foe.shield = 5;
  foe.hand = ['e08', 'e03', 't05', 'th02'];
  logLines = [];
  pushLog('<b>Duel 4:</b> Rook Calder — Balanced duelist. You move first; they start shielded.');
  pushLog('You play <b style="color:#ff7a3c">Kindle Fang</b>.');
  pushLog('You play <b style="color:#3cc8ff">Undertow</b> — one Thorn card completes the Pact.');
  if (SHOT === 'draft') {
    draftOffer = ['e08', 't11', 'th07'];
    overlay = 'draft';
  }
  if (SHOT === 'victory') {
    run.stage = 7; run.wins = 8;
    overlay = 'victory';
  }
  renderDuel();
}

if (SHOT) stageShot();
else renderCover();
