'use strict';

const { WIDTH, HEIGHT, MAX_HP, SPECIAL_COMBO, landingRow, canPlace, cycle, PVP_FIGHTERS, DUEL_ARENAS, normalizePlayerName, ELEMENTAL_STATUS, FROST_LINE, HAZARDS, isVeilRevealed } = globalThis.PotionRules;
const { SUDDEN_DEATH, battlePace } = globalThis.PotionRules;
const { AFTERMATH_DELAY, createCombatView, renderCombat } = globalThis.PotionCombat;
const get = id => document.getElementById(id);
const entry = get('room-entry');
const lobby = get('room-lobby');
const picker = get('online-picker');
const leaveButton = get('leave-room');
const readyButton = get('ready');
const arena = get('online-arena');
const controls = get('online-controls');
const status = get('online-status');
const arenaName = get('arena-name');
const guide = get('online-guide');
const arenaPicker = get('arena-picker');
const createForm = get('create-room-form');
const username = get('room-username');
const scoreboard = get('room-score');
const results = get('duel-results');
const resultTitle = get('result-title');
for (const [id, name] of Object.entries(DUEL_ARENAS)) {
  const option = document.createElement('option');
  option.value = id;
  option.textContent = name;
  arenaPicker.append(option);
}
const moveButtons = [...controls.querySelectorAll('[data-move]')];
const roomCode = get('room-code');
const joinButton = get('join-room').querySelector('button');
const seatTokens = new Map();
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'cycle', ArrowDown: 'down', ' ': 'drop' };
const views = ['local', 'remote'].map(makeView);
let socket;
let connection;
let membership;
let joiningCode;
let latest;
let reconnectTimer;
let reconnectDeadline = 0;
let inputSeq = 0;
let pendingMoves = [];
let receivedAt = 0;

function makeView(side) {
  const board = get(side + '-board');
  const preview = get(side + '-next');
  const cells = Array.from({ length: WIDTH * HEIGHT }, () => document.createElement('div'));
  const next = Array.from({ length: 3 }, () => document.createElement('div'));
  board.append(...cells);
  const combat = createCombatView(board, get(side + '-avatar'), arena);
  preview.append(...next);
  return {
    side, board, preview, cells, next, combat, panel: get(side + '-panel'), name: get(side + '-name'),
    hp: get(side + '-hp'), meter: get(side + '-meter'), healthTrack: get(side + '-health-track'),
    sprite: get(side + '-sprite'), action: get(side + '-action'), conditions: get(side + '-conditions'),
  };
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function show(text) {
  setText(status, text);
}

function updateLink() {
  const url = new URL(location.href);
  if (membership) url.searchParams.set('room', membership.code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
  if (membership) get('invite-link').value = url.href;
}

function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function connect(message) {
  clearTimeout(reconnectTimer);
  if (!['http:', 'https:'].includes(location.protocol)) {
    show('Start the game server with npm start, then open Online Duel from that server.');
    return;
  }
  if (socket?.readyState === WebSocket.OPEN) {
    send(message);
    return;
  }
  socket?.close();
  const url = new URL('/duel', location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const current = new WebSocket(url);
  socket = current;
  show(membership ? 'Reconnecting…' : 'Connecting…');
  current.addEventListener('open', () => {
    if (socket === current) send(message);
  });
  current.addEventListener('message', event => {
    if (socket === current) receive(JSON.parse(event.data));
  });
  current.addEventListener('close', event => {
    if (socket !== current) return;
    if (event.code === 4001 || event.code === 4000) {
      clearRoom(event.code === 4001 ? 'This room was opened in another tab.' : 'This room expired.');
      return;
    }
    if (!membership) {
      show('Could not connect. Check that the game server is running.');
      return;
    }
    show('Connection lost. Reconnecting…');
    leaveButton.disabled = true;
    updateInput();
    reconnectDeadline ||= Date.now() + 21000;
    if (Date.now() < reconnectDeadline) {
      reconnectTimer = setTimeout(() => connect({ type: 'join', ...membership }), 800);
    } else {
      clearRoom('Could not reconnect. Create or join a room to play again.');
    }
  });
}

function clearRoom(reason, returnCode) {
  clearTimeout(reconnectTimer);
  if (membership && !returnCode) storeSeat(membership.code, null);
  membership = null;
  joiningCode = null;
  latest = null;
  socket?.close();
  socket = null;
  connection = null;
  reconnectDeadline = 0;
  updateLink();
  entry.hidden = false;
  createForm.hidden = false;
  if (returnCode) roomCode.value = returnCode;
  updateJoinLabel();
  leaveButton.hidden = true;
  lobby.hidden = true;
  scoreboard.hidden = true;
  results.hidden = true;
  arena.hidden = true;
  arenaName.hidden = true;
  guide.hidden = true;
  controls.hidden = true;
  show(reason);
}

function storeSeat(code, token) {
  if (token) seatTokens.set(code, token);
  else seatTokens.delete(code);
  try {
    if (token) sessionStorage.setItem('potion-seat-' + code, token);
    else sessionStorage.removeItem('potion-seat-' + code);
  } catch {
    // Rejoining still works within this page if browser storage is unavailable.
  }
}

function readSeat(code) {
  if (seatTokens.has(code)) return seatTokens.get(code);
  try { return sessionStorage.getItem('potion-seat-' + code); } catch { return null; }
}

function updateJoinLabel() {
  setText(joinButton, readSeat(roomCode.value.trim()) ? 'Rejoin room' : 'Join room');
}

function enteredName() {
  const name = normalizePlayerName(username.value);
  username.setCustomValidity(name ? '' : 'Enter a username with 1 to 24 characters.');
  if (!username.reportValidity()) return null;
  try { sessionStorage.setItem('potion-username', name); } catch {}
  return name;
}

function join(code, token = readSeat(code)) {
  if (!/^[\w-]{12}$/.test(code)) {
    show('Enter the 12-character room code from your invite.');
    return;
  }
  const name = token ? undefined : enteredName();
  if (!token && !name) return;
  joiningCode = token ? code : null;
  connect({ type: 'join', code, token, name });
}

function receive(message) {
  if (message.type === 'joined') {
    joiningCode = null;
    membership = { code: message.code, token: message.token };
    connection = message.seat;
    pendingMoves = [];
    reconnectDeadline = 0;
    storeSeat(message.code, message.token);
    updateLink();
    setText(get('copy-status'), '');
  } else if (message.type === 'state') {
    if (message.phase !== 'playing' || latest?.phase !== 'playing') {
      pendingMoves = [];
      inputSeq = message.inputAck;
    }
    pendingMoves = pendingMoves.filter(move => move.seq > message.inputAck);
    if (message.phase === 'playing' || latest?.phase !== message.phase || latest?.snapshot?.time !== message.snapshot?.time) {
      receivedAt = performance.now();
    }
    latest = message;
    renderState();
  } else if (message.type === 'expired') {
    clearRoom('This room expired.');
  } else if (message.type === 'error') {
    if (membership) clearRoom(message.message);
    else {
      if (joiningCode) storeSeat(joiningCode, null);
      joiningCode = null;
      updateJoinLabel();
      show(message.message);
    }
  }
}

function renderState() {
  const { phase, players, ownCharacter, snapshot, result, countdown, reconnectIn, arenaHost, matchArena } = latest;
  const mine = players[connection];
  const rival = players[1 - connection];
  const configuring = phase === 'lobby' || phase === 'finished';
  const enteringPlay = controls.hidden && phase === 'playing';
  entry.hidden = true;
  leaveButton.hidden = false;
  lobby.hidden = !configuring;
  scoreboard.hidden = false;
  leaveButton.disabled = socket?.readyState !== WebSocket.OPEN;
  renderScore(latest);
  renderResult(latest);
  arena.hidden = !snapshot;
  arenaName.hidden = !snapshot;
  guide.hidden = !snapshot;
  controls.hidden = phase !== 'playing';
  if (configuring) {
    arenaPicker.value = latest.arena;
    arenaPicker.disabled = !arenaHost;
    get('arena-sample').dataset.arena = latest.arena;
    setText(get('arena-picker-status'), arenaHost ? 'Your choice applies to both players.' : 'The room host chooses the background.');
    picker.querySelector('input[value="' + ownCharacter + '"]').checked = true;
    setText(get('seat-status'), 'You: ' + (mine.ready ? 'Ready' : 'Choosing') + ' · Opponent: ' +
      (!rival ? 'Waiting for invite' : latest.names[1 - connection] + (rival.connected ? (rival.ready ? ' is ready' : ' is choosing') : ' disconnected')));
    readyButton.disabled = !rival?.connected;
    setText(readyButton, mine.ready ? 'Cancel ready' : phase === 'finished' ? 'Ready for rematch' : 'Ready');
  }
  if (phase === 'countdown') show('Duel starts in ' + Math.max(1, Math.ceil(countdown / 1000)) + '…');
  else if (phase === 'playing') show(rival?.connected ? 'Duel in progress' : 'Opponent disconnected · ' + Math.ceil(reconnectIn / 1000) + 's to return');
  else if (phase === 'finished') show(''); else {
    show(rival?.connected ? 'Both players must be ready.' : 'Share your invite to start the duel.');
  }
  if (snapshot) {
    const local = snapshot.fighters[connection];
    const rival = snapshot.fighters[1 - connection];
    arena.dataset.arena = matchArena;
    setText(arenaName, DUEL_ARENAS[matchArena] + (phase === 'playing' ? ' · ' + battlePace(snapshot.time) : ''));
    arena.classList.toggle('sudden-death', phase === 'playing' && snapshot.time >= SUDDEN_DEATH);
    arena.classList.toggle('forge-flare', phase !== 'finished' && (local.forgeFlared || rival.forgeFlared));
    renderBoard(views[0], localFighter(snapshot), snapshot.time, rival.action);
    renderBoard(views[1], rival, snapshot.time, local.action);
  }
  updateInput();
  if (enteringPlay) moveButtons[0].focus({ preventScroll: true });
}

function renderScore({ score, names, players }) {
  const rival = 1 - connection;
  setText(get('local-score-name'), names[connection] ?? 'You');
  setText(get('remote-score-name'), names[rival] ?? 'Open seat');
  setText(get('local-score'), String(score[connection]));
  setText(get('remote-score'), String(score[rival]));
  renderScoreAvatar('local', players[connection]?.character);
  renderScoreAvatar('remote', players[rival]?.character);
  scoreboard.dataset.leader = score[connection] > score[rival] ? 'local' : score[connection] < score[rival] ? 'remote' : 'tied';
}

function facingTowardRival(side, fighter) {
  const towardRival = side === 'local' ? 1 : -1;
  return fighter.nativeFacing === 0 ? 1 : towardRival * fighter.nativeFacing;
}

function renderScoreAvatar(side, character) {
  const avatar = get(side + '-score-avatar');
  const fighter = PVP_FIGHTERS[character];
  avatar.hidden = !fighter;
  if (!fighter) return;
  const source = 'assets/' + fighter.sprite + '.png';
  if (avatar.dataset.character !== character) {
    avatar.dataset.character = character;
    avatar.src = source;
    avatar.alt = fighter.name;
    avatar.style.setProperty('--fighter-accent', fighter.accent);
    avatar.style.setProperty('--avatar-facing', facingTowardRival(side, fighter));
  }
}

function renderResult({ phase, snapshot, result, round, names }) {
  if (phase !== 'finished' || !result || !snapshot) {
    results.hidden = true;
    return;
  }
  const animate = results.hidden || results.dataset.round !== String(round);
  results.hidden = false;
  results.dataset.round = round;
  const draw = result.winner === null;
  const won = result.winner === connection;
  results.dataset.outcome = draw ? 'draw' : won ? 'win' : 'loss';
  setText(resultTitle, draw ? 'Draw' : won ? 'You win!' : 'You lose');
  const reason = get('result-reason');
  const explanation = result.reason === 'topout'
    ? (won ? 'Your opponent ran out of room for a new piece.' : 'Your board ran out of room for a new piece.')
    : result.reason === 'left' ? 'A player left the duel.' : '';
  reason.hidden = !explanation;
  setText(reason, explanation);
  get('result-hero-sprite').src = 'assets/' + PVP_FIGHTERS[snapshot.fighters[connection].character].sprite + '.png';
  for (const [index, side] of ['local', 'remote'].entries()) {
    const seat = index === 0 ? connection : 1 - connection;
    const card = get(side + '-result');
    const fighter = PVP_FIGHTERS[snapshot.fighters[seat].character];
    card.dataset.outcome = draw ? 'draw' : result.winner === seat ? 'win' : 'loss';
    card.querySelector('img').src = 'assets/' + fighter.sprite + '.png';
    setText(card.querySelector('strong'), (names[seat] ?? 'Player ' + (seat + 1)) + ' · ' + fighter.name);
    setText(card.querySelector('span'), draw ? 'Draw' : result.winner === seat ? 'Winner' : 'Loser');
  }
  if (animate) resultTitle.focus();
}

function updateInput() {
  const active = socket?.readyState === WebSocket.OPEN && latest?.phase === 'playing' &&
    latest.players[1 - connection]?.connected;
  moveButtons.forEach(button => { button.disabled = !active; });
}

function paint(cell, type, extra = '') {
  const css = 'cell' + (type ? ' tile ' + type : '') + extra;
  if (cell.className !== css) cell.className = css;
}

function renderBoard(view, fighter, time, incoming) {
  const { board, cells, next, preview, hp, meter, healthTrack, sprite } = view;
  const { grid, piece, clearing, hazard } = fighter;
  const affected = new Set(hazard?.cells);
  const warned = new Set(incoming?.landed ? [] : incoming?.sealColumns);
  const picked = PVP_FIGHTERS[fighter.character];
  const seat = view.side === 'local' ? connection : 1 - connection;
  setText(view.name, (latest.names[seat] ?? 'Player ' + (seat + 1)) + ' · ' + picked.name);
  if (view.character !== fighter.character) {
    view.character = fighter.character;
    view.combat.slot.dataset.avatar = picked.sprite;
    view.combat.slot.style.setProperty('--avatar-facing', facingTowardRival(view.side, picked));
    view.panel.style.setProperty('--accent', picked.accent);
    sprite.src = 'assets/' + picked.sprite + '.png';
    if (view.side === 'local') {
      get('online-element-tile').className = 'tile ' + picked.element;
      setText(get('online-element-label'), picked.element[0].toUpperCase() + picked.element.slice(1) + ' −10 HP');
    }
  }
  setText(hp, fighter.hp + ' HP');
  meter.value = fighter.hp;
  meter.max = MAX_HP;
  const recentlyHit = fighter.damage && time - fighter.damage.at < 520;
  const trailHp = recentlyHit ? Math.min(MAX_HP, fighter.hp - fighter.damage.amount) : fighter.hp;
  healthTrack.style.setProperty('--hp', (100 * fighter.hp / MAX_HP) + '%');
  healthTrack.style.setProperty('--trail', (100 * trailHp / MAX_HP) + '%');
  healthTrack.classList.toggle('recovering', Boolean(fighter.healing && time - fighter.healing.at < 520));

  const sealedColumn = hazard?.kind === 'seal' && affected.has(piece?.x);
  const target = piece && !sealedColumn ? landingRow(grid, piece.x, piece.y, fighter.landingLimit) : -1;
  const highlighted = new Set(clearing);
  cells.forEach((cell, index) => {
    const y = Math.floor(index / WIDTH);
    const column = index % WIDTH;
    const inColumn = column === piece?.x;
    const active = inColumn && y >= piece.y && y < piece.y + 3;
    const ghost = target >= 0 && inColumn && y >= target && y < target + 3;
    const type = active ? piece.blocks[y - piece.y] : grid[index];
    const seal = hazard?.kind === 'seal' && affected.has(column);
    const frost = hazard?.kind === 'frost' && y >= FROST_LINE;
    const veiled = hazard?.masked && affected.has(index);
    let extra = active ? ' active' : highlighted.has(index) ? ' clearing' : ghost ? ' ghost' : '';
    if (seal) extra += ' sealed';
    if (warned.has(column)) extra += ' seal-warning';
    if (frost) extra += ' deep-frost';
    if (veiled || type === '?') {
      paint(cell, null, extra + ' veiled' + (type ? ' concealed' : ''));
    } else {
      paint(cell, type, extra);
    }
  });
  next.forEach((cell, index) => paint(cell, fighter.next[index]));
  const label = fighter.next.join(', ');
  if (preview.getAttribute('aria-label') !== label) preview.setAttribute('aria-label', label);

  const frozen = Math.max(0, fighter.frozenUntil - time);
  const slowed = Math.max(0, fighter.paralyzedUntil - time);
  const flamesVisible = fighter.burnAt !== null && time >= fighter.burnAt + AFTERMATH_DELAY;
  const burned = flamesVisible ? Math.max(0, fighter.burningUntil - time) : 0;
  const boltWarning = Boolean(incoming?.boltCharge && !incoming.landed);
  board.classList.toggle('bolt-warning', boltWarning);
  board.classList.toggle('frozen', frozen > 0);
  board.classList.toggle('paralyzed', slowed > 0);
  board.classList.toggle('burned', burned > 0);
  view.combat.slot.classList.toggle('frozen', frozen > 0);
  view.combat.slot.classList.toggle('paralyzed', slowed > 0);
  const seconds = milliseconds => (Math.ceil(milliseconds / 100) / 10).toFixed(1) + 's';
  const conditions = [fighter.counter?.until > time && fighter.counter.label, frozen && 'Thaw in ' + seconds(frozen), slowed && 'Paralyzed ' + seconds(slowed),
    burned && 'Burning ' + seconds(burned),
    warned.size > 0 && 'Seal incoming',
    boltWarning && 'Bolt Bot special incoming',
    hazard && (isVeilRevealed(hazard, time) ? 'Tiles briefly revealed' : HAZARDS[hazard.kind].label) +
      ' ' + seconds(Math.max(0, hazard.until - time))].filter(Boolean);
  const action = fighter.action;
  const details = action?.special ? action.name : action ? action.size + '-block match' : '';
  const combo = action?.combo ?? fighter.combo;
  const specialReady = combo >= SPECIAL_COMBO && !action?.special && fighter.specialReady && (action || clearing.length);
  view.conditions.classList.toggle('thaw-countdown', frozen > 0);
  view.conditions.classList.toggle('bolt-warning-label', boltWarning);
  view.action.classList.toggle('special-ready', Boolean(specialReady || action?.special));
  setText(view.conditions, conditions.join(' · '));
  setText(view.action, [details, combo > 1 && 'Combo ' + combo, specialReady && 'Special ready'].filter(Boolean).join(' · '));
}

function localFighter(snapshot) {
  const fighter = snapshot.fighters[connection];
  if (!fighter.piece || fighter.frozenUntil > snapshot.time || fighter.paralyzedUntil > snapshot.time) return fighter;
  const piece = { ...fighter.piece, blocks: fighter.piece.blocks.slice() };
  for (const move of pendingMoves) {
    if (move.pieceId !== fighter.pieceId) continue;
    if (move.action === 'cycle') cycle(piece.blocks);
    else if (move.action === 'left' && canPlace(fighter.grid, piece.x - 1, piece.y)) piece.x--;
    else if (move.action === 'right' && canPlace(fighter.grid, piece.x + 1, piece.y)) piece.x++;
  }
  return { ...fighter, piece };
}

function move(action) {
  if (moveButtons[0].disabled) return;
  const { snapshot } = latest;
  const fighter = snapshot.fighters[connection];
  if (!fighter.piece || fighter.frozenUntil > snapshot.time) return;
  const seq = ++inputSeq;
  if (['left', 'right', 'cycle'].includes(action) && pendingMoves.length < 8) {
    pendingMoves.push({ seq, action, pieceId: fighter.pieceId });
    renderBoard(views[0], localFighter(snapshot), snapshot.time, snapshot.fighters[1 - connection].action);
  }
  send({ type: 'input', action, seq });
}

username.addEventListener('input', () => username.setCustomValidity(''));
roomCode.addEventListener('input', updateJoinLabel);
createForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = enteredName();
  if (name) {
    joiningCode = null;
    connect({ type: 'create', name });
  }
});
get('join-room').addEventListener('submit', event => {
  event.preventDefault();
  join(roomCode.value.trim());
});
leaveButton.addEventListener('click', () => {
  if (!membership || socket?.readyState !== WebSocket.OPEN) return;
  const { code } = membership;
  const forfeited = latest?.phase === 'playing';
  send({ type: 'leave' });
  clearRoom(forfeited ? 'Duel forfeited. Rejoin to play again.' : 'Room left. You can rejoin with the same room code.', code);
});
picker.addEventListener('change', event => send({ type: 'select', character: event.target.value }));
readyButton.addEventListener('click', () => send({ type: 'ready' }));
arenaPicker.addEventListener('change', () => send({ type: 'arena', arena: arenaPicker.value }));
get('copy-invite').addEventListener('click', async () => {
  const input = get('invite-link');
  try {
    await navigator.clipboard.writeText(input.value);
    setText(get('copy-status'), 'Invite copied.');
  } catch {
    input.focus();
    input.select();
    setText(get('copy-status'), 'Invite selected. Copy it to share.');
  }
});
moveButtons.forEach(button => button.addEventListener('click', () => move(button.dataset.move)));
document.addEventListener('keydown', event => {
  if (!Object.hasOwn(keys, event.key) || moveButtons[0].disabled ||
      event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input, select, textarea')) return;
  if (event.key === ' ' && event.target.matches('button, a') && !moveButtons.includes(event.target)) return;
  event.preventDefault();
  if (!event.repeat || !['cycle', 'drop'].includes(keys[event.key])) move(keys[event.key]);
});

function animateCombat(timestamp) {
  const snapshot = latest?.snapshot;
  if (snapshot && !arena.hidden) {
    const playing = latest.phase === 'playing';
    const connected = socket?.readyState === WebSocket.OPEN && latest.players.every(seat => seat?.connected);
    const elapsed = snapshot.time === 0 && latest.phase === 'countdown' ? 0 : Math.max(0, timestamp - receivedAt);
    const delta = playing && connected ? Math.min(140, elapsed) : latest.phase === 'finished' ? elapsed : 0;
    const visualTime = snapshot.time + delta;
    arena.classList.toggle('paused', playing && !connected);
    const visuals = views.map((view, index) => {
      const fighter = snapshot.fighters[index === 0 ? connection : 1 - connection];
      const visualStart = Math.max(snapshot.time, fighter.frozenUntil);
      const slowed = Math.max(0, Math.min(visualTime, fighter.paralyzedUntil) - visualStart);
      const clock = fighter.clock + Math.max(0, visualTime - visualStart) - slowed * ELEMENTAL_STATUS.lightning.slowdown;
      const action = fighter.action && (playing || clock - fighter.action.startedAt < fighter.action.endsAt)
        ? { ...fighter.action, landed: fighter.action.landed || clock - fighter.action.startedAt >= fighter.action.impactAt }
        : null;
      return {
        ...fighter, ...view.combat, board: view.board, clock, action,
        burnAt: fighter.burnAt ?? -Infinity, frostAt: fighter.frostAt ?? -Infinity, stunAt: fighter.stunAt ?? -Infinity,
        burnVisualLength: Math.max(0, fighter.burningUntil - (fighter.burnAt ?? 0) - AFTERMATH_DELAY),
      };
    });
    const winner = latest.phase === 'finished' ? latest.result?.winner : null;
    const victor = winner === null || winner === undefined ? null : visuals[winner === connection ? 0 : 1];
    renderCombat(arena, visuals, visualTime, victor);
  }
  requestAnimationFrame(animateCombat);
}

requestAnimationFrame(animateCombat);
updateInput();
try { username.value = sessionStorage.getItem('potion-username') ?? ''; } catch {}
const invite = new URLSearchParams(location.search).get('room');
if (invite) {
  createForm.hidden = true;
  roomCode.value = invite;
  updateJoinLabel();
  const token = readSeat(invite);
  if (token) join(invite, token);
  else {
    show('Enter a username, then join the invited room.');
    username.focus();
  }
} else if (location.protocol === 'file:') {
  show('Online Duel needs the game server. Start it with npm start.');
}
