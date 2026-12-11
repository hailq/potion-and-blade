'use strict';

const WIDTH = 8;
const HEIGHT = 14;
const FALL = 620;
const MAX_HP = 250;
const EMBER_PHASE_HP = 125;
const SPECIAL_COMBO = 3;
const FROST_LINE = HEIGHT - 5;
const HAZARDS = {
  seal: { label: 'Columns sealed', duration: 10300 },
  frost: { label: 'Bottom rows frozen', duration: 9500 },
  veil: { label: 'Tiles concealed', duration: 9000, revealLength: 4600, patchWidth: 3, patchHeight: 4 },
};
const LEVELS = [
  { name: 'Bolt Bot', arena: 'Bolt Workshop', sprite: 'robot', element: 'lightning', accent: '#f7a6d6', reaction: 1275, move: 315, noise: 30, comboBias: 24, lookAhead: 0.68, candidateLimit: 12 },
  { name: 'Hex Witch', arena: 'Moonlit Grove', sprite: 'witch', element: 'snow', accent: '#c6a7ff', reaction: 885, move: 225, noise: 11 },
  { name: 'Iron Warden', arena: 'The Iron Gate', sprite: 'warden', element: 'lightning', accent: '#ffad86', reaction: 770, move: 190, noise: 7, comboBias: 48, hazard: 'seal' },
  { name: 'Rime Golem', arena: 'Glacier Stair', sprite: 'golem', element: 'snow', accent: '#8aeaff', reaction: 700, move: 175, noise: 6, comboBias: 50, hazard: 'frost' },
  { name: 'Veil Moth', arena: 'Lantern Hollow', sprite: 'moth', element: 'fire', accent: '#e9a8ff', reaction: 640, move: 160, noise: 4, comboBias: 52, hazard: 'veil' },
  { name: 'Ember Drake', arena: 'Ember Forge', sprite: 'dragon', element: 'fire', accent: '#ffb46d', reaction: 555, move: 140, noise: 2, comboBias: 58, candidateLimit: 20 },
];
const CHAPTERS = {
  robot: {
    title: 'The Night the Furnace Went Out',
    intro: 'Every window in the valley frosts over from the inside. Bolt Bot knocks on your door, puts a furnace key in your hand, and says it shut the forge down. Then its eyes flicker. It sees the key and no longer remembers giving it to you.',
    challenge: 'Unauthorized key detected. Put it down.',
    victory: 'The workshop lights come back on. Bolt Bot plays its last recording. You hear stone crack beneath the mountain, then the village cheers as the heat comes back on.',
    farewell: 'I shut it down. I’d do it again. Take the key to the grove.',
    feat: 'Workshop Ace',
    goal: 'Win after clearing at least five blocks in one match.',
  },
  witch: {
    title: 'The Warmth Beneath the Ice',
    intro: 'Hex Witch froze the road so nobody could restart the furnace. Under the ice, something is still flowing downhill.',
    challenge: 'Before I let you through, tell me what you hear beneath your feet.',
    victory: 'Hex Witch thaws a patch of the trail. Warm water runs beneath it. There’s enough heat left to help the valley if you can find a way to share it.',
    farewell: 'Follow the water to the Iron Gate.',
    feat: 'Grove Breaker',
    goal: 'Win after making a cascade of at least three clears.',
  },
  warden: {
    title: 'The House That Warmed First',
    intro: 'Iron Warden braces a cracked floodgate with its armor. It seals every open channel as the pressure builds.',
    challenge: 'Stand clear. One wrong opening floods the valley.',
    victory: 'Together you open one channel. Warm water reaches the village, and a single kitchen window clears. The rest of the houses stay dark.',
    farewell: 'One house. We’ll need a way to reach the others.',
    feat: 'Gatebreaker', goal: 'Win after making a cascade of at least three clears.',
  },
  golem: {
    title: 'A Room for Winter',
    intro: 'The warm channel loosens ice along Glacier Stair. Rime Golem freezes the steps to hold them together, and its own arms start to crack.',
    challenge: 'If you warm every room in the valley, where do I go?',
    victory: 'You promise the Golem one cold room with a warm kitchen next door. It lowers a stone hand, and you cross safely.',
    farewell: 'Save me a little winter. I’ll help you carry the heat.',
    feat: 'Icebreaker', goal: 'Win after making a cascade of at least three clears.',
  },
  moth: {
    title: 'The Map of Six Hearths',
    intro: 'Veil Moth guards an old map in Lantern Hollow. Every time you catch a glimpse, it dims the lanterns again.',
    challenge: 'Everyone asks for the road to the furnace. Look again. There’s more on this map.',
    victory: 'The lanterns reveal six small hearths fed by one ember. The valley once shared its heat this way, before it built one great furnace and forgot the old design.',
    farewell: 'Take the map. You’ll only need one coal.',
    feat: 'Lamplighter', goal: 'Win after making a cascade of at least three clears.',
  },
  dragon: {
    title: 'The Last Ember',
    intro: 'Ember Drake has kept one coal alive. It sees your furnace key and thinks you’ve come to turn the heat back up. The mountain is already cracking.',
    challenge: 'I’ve heard the mountain crack once. I’m not letting anyone turn that key again.',
    victory: 'You set down the furnace key and unfold the map. The Drake lifts the last ember out of the furnace. There’s enough to light all six hearths if you can split it.',
    farewell: 'One ember. Six hearths. Show me how to share it.',
    feat: 'Ember Keeper',
    goal: 'Fall to 25 HP or below, heal back to at least 50 HP, and win.',
  },
};
const FEAT_STORAGE_KEY = 'potion-and-blade.chapter-feats';
const OPPONENT_REACTIONS = {
  robot: { chapter: 'Efficiency spike detected.', hit: 'Bzzt!', special: 'Overclock!', low: 'Low battery', win: 'Test passed.', loss: 'Powering down…', draw: 'Result inconclusive.' },
  witch: { chapter: 'Good. Now make your move.', hit: 'My hat!', special: 'A little hex…', low: 'Out of tricks?', win: 'Just as foretold.', loss: 'Foiled again!', draw: 'The moon calls it even.' },
  warden: { hit: 'Hold the line!', special: 'Seal the gate!', low: 'Armor compromised.', win: 'Gate secured.', loss: 'Stand down.', draw: 'Gate stays shut.' },
  golem: { hit: 'Crack!', special: 'Winter takes hold.', low: 'I feel a thaw.', win: 'Still as ice.', loss: 'I yield.', draw: 'Even the ice waits.' },
  moth: { hit: 'My wings!', special: 'Lights out!', low: 'A little light, please.', win: 'A quiet night.', loss: 'I’ll light the way.', draw: 'Come back at dusk.' },
  dragon: { phase: 'Hear that? The mountain’s cracking!', hit: 'Hrrmph!', special: 'Time to stoke the forge!', low: 'Still smoldering', win: 'The forge is mine!', loss: 'My embers fade…', draw: 'We burn evenly.' },
};
const CHARACTERS = {
  fire: { name: 'Ember Drake', sprite: 'dragon', accent: '#ffb46d' },
  snow: { name: 'Frost Witch', sprite: 'witch', accent: '#a4eaff' },
  lightning: { name: 'Storm Knight', sprite: 'knight', accent: '#ffe285' },
};
const CLEAR = 245;
const TYPES = {
  potion: { healing: 10, damage: 0 },
  sword: { healing: 0, damage: 15 },
  fire: { healing: 0, damage: 10 },
  arrow: { healing: 0, damage: 5 },
  snow: { healing: 0, damage: 10 },
  lightning: { healing: 0, damage: 10 },
};
const names = ['potion', 'sword', 'element', 'arrow'];
const ACTION_WINDUP = 125;
const ACTION_IMPACT = 460;
const ACTION_END = 720;
const SPECIAL_WINDUP = 200;
const SPECIAL_IMPACT = 700;
const SPECIAL_END = 1100;
const BOLT_SPECIAL_IMPACT = 1050;
const BOLT_SPECIAL_COOLDOWN = 2000;
const SPECIAL_AFTERGLOW = 1450;
const ELEMENTAL_IMPACT = 900;
const ELEMENTAL_END = 1450;
const ELEMENTAL_AFTERGLOW = 1900;
const BLIZZARD_VISUAL_LENGTH = 4100;
const ICE_CRACK_LENGTH = 550;
const ICE_SHATTER_LENGTH = 700;
const SKY_STRIKE_VISUAL_LENGTH = 1300;
const BOARD_BOLTS_VISUAL_LENGTH = 1750;
const LIGHTNING_FLASH_LENGTH = 240;
const LIGHTNING_RELEASE_LENGTH = 700;
const AFTERMATH_DELAY = 500;
const BURN_VISUAL_LENGTH = AFTERMATH_DELAY + 6550;
const BURN_FALL_MULTIPLIER = 3.5;
const SPECIAL_NAMES = {
  fire: 'Dragonfall',
  snow: 'Whiteout',
  lightning: 'Thunder Crown',
  potion: 'Second Sunrise',
  sword: 'Mooncleaver',
  arrow: 'Starfall Volley',
};
const battlefield = document.getElementById('battlefield');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const get = id => document.getElementById(id);
const start = get('start');
const pause = get('pause');
const message = get('message');
const ending = get('ending');
const endingBoard = get('ending-board');
const endingTop = HEIGHT - 6;
const endingCells = Array.from({ length: WIDTH * (HEIGHT - endingTop) }, () => document.createElement('div'));
endingBoard.append(...endingCells);
let endingGrid;
let endingPiece;
const characterPicker = get('character-picker');
const arenaMessage = get('arena-name');
const soundButton = get('sound');
let audio;
let soundEnabled = false;
const controls = [...document.querySelectorAll('[data-action]')];
const directions = [[1, 0], [0, 1], [1, 1], [-1, 1]];
let sequence = [];
let state = 'ready';
let levelIndex = 0;
let roundWon = false;
let victor = null;
const currentLevel = () => LEVELS[levelIndex];
const earnedFeats = loadFeats();
let featReached = false;
let reachedLowHealth = false;
let workshopReactionAt = -Infinity;
let emberPhaseAt = null;

function loadFeats() {
  try {
    const saved = JSON.parse(localStorage.getItem(FEAT_STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter(id => Object.hasOwn(CHAPTERS, id)) : []);
  } catch {
    return new Set();
  }
}

function awardFeat() {
  if (!featReached) return;
  earnedFeats.add(currentLevel().sprite);
  try {
    localStorage.setItem(FEAT_STORAGE_KEY, JSON.stringify([...earnedFeats]));
  } catch {
    // The feat remains earned for this session if storage is unavailable.
  }
}
let time = 0;
let lastFrame = null;

function makeFighter(id) {
  const board = get(id + '-board');
  board.style.setProperty('--columns', WIDTH);
  const cells = Array.from({ length: WIDTH * HEIGHT }, () => document.createElement('div'));
  const preview = get(id + '-next');
  const next = Array.from({ length: 3 }, () => document.createElement('div'));
  const blizzard = document.createElement('div');
  blizzard.className = 'special-blizzard';
  blizzard.hidden = true;
  const electricField = document.createElement('div');
  electricField.className = 'electric-field';
  electricField.hidden = true;
  const boardBolts = document.createElement('div');
  boardBolts.className = 'board-bolts';
  electricField.append(boardBolts);
  board.append(...cells, blizzard, electricField);
  preview.append(...next);
  const slot = get(id + '-avatar');
  const sprite = slot.querySelector('.avatar');
  const aftermath = document.createElement('div');
  aftermath.className = 'elemental-aftermath';
  aftermath.setAttribute('aria-hidden', 'true');
  const iceShards = makeSpecialLayer();
  iceShards.className = 'ice-shards';
  const releaseSparks = makeSpecialLayer();
  releaseSparks.className = 'release-sparks';
  slot.append(aftermath, iceShards, releaseSparks);
  const prop = document.createElement('div');
  const flash = document.createElement('div');
  const damageNumber = document.createElement('div');
  const healNumber = document.createElement('div');
  for (const effect of [prop, flash, damageNumber, healNumber]) effect.setAttribute('aria-hidden', 'true');
  const charge = makeSpecialLayer();
  const burst = makeSpecialLayer();
  const skyStrike = document.createElement('div');
  skyStrike.className = 'sky-strike';
  skyStrike.hidden = true;
  skyStrike.setAttribute('aria-hidden', 'true');
  battlefield.append(charge, prop, burst, flash, skyStrike, damageNumber, healNumber);
  return { id, board, cells, preview, next, slot, sprite, aftermath, iceShards, releaseSparks, prop, flash, blizzard, skyStrike, electricField, boardBolts, charge, burst, damageNumber, healNumber, status: '' };
}

function makeSpecialLayer() {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;
  for (let index = 0; index < 8; index++) {
    const particle = document.createElement('i');
    particle.style.setProperty('--ray', index * 45 + 'deg');
    layer.append(particle);
  }
  return layer;
}

const player = makeFighter('player');
const computer = makeFighter('computer');
const fighters = [player, computer];
const opponent = fighter => fighter === player ? computer : player;

function pieceAt(index, fighter) {
  while (sequence.length <= index) {
    sequence.push(Array.from({ length: 3 }, () => names[Math.floor(Math.random() * names.length)]));
  }
  return sequence[index].map(type => type === 'element' ? fighter.element : type);
}

function reset(fighter) {
  Object.assign(fighter, {
    grid: Array(WIDTH * HEIGHT).fill(null), hp: MAX_HP, index: 0, piece: null,
    groups: [], combo: 0, status: '', clock: 0, fallClock: 0, burnFallUntil: 0, frozenUntil: 0, paralyzedUntil: 0, burnAt: -Infinity, frostAt: -Infinity, stunAt: -Infinity, inputAt: 0, toppedOut: false, lastMatch: null,
    hazard: null, thawPending: false, specialReadyAt: 0, boardWaitingForAction: false, actions: [], action: null, feedback: null, damage: null, healing: null,
  });
}

function canPlace(grid, x, y) {
  if (x < 0 || x >= WIDTH || y < 0 || y + 2 >= HEIGHT) return false;
  return [0, 1, 2].every(offset => !grid[(y + offset) * WIDTH + x]);
}

function landingRow(grid, x, y) {
  while (canPlace(grid, x, y + 1)) y++;
  return y;
}

function put(grid, blocks, x, y) {
  blocks.forEach((type, offset) => { grid[(y + offset) * WIDTH + x] = type; });
}

function findGroups(grid, limit = HEIGHT) {
  const groups = [];
  const at = (x, y) => x >= 0 && x < WIDTH && y >= 0 && y < limit ? grid[y * WIDTH + x] : null;
  grid.forEach((type, index) => {
    if (!type || index >= limit * WIDTH) return;
    const x = index % WIDTH;
    const y = Math.floor(index / WIDTH);
    for (const [dx, dy] of directions) {
      if (at(x - dx, y - dy) === type) continue;
      const line = new Set();
      for (let cx = x, cy = y; at(cx, cy) === type; cx += dx, cy += dy) {
        line.add(cy * WIDTH + cx);
      }
      if (line.size < 3) continue;
      for (let i = groups.length - 1; i >= 0; i--) {
        if ([...groups[i].cells].some(cell => line.has(cell))) {
          for (const cell of groups[i].cells) line.add(cell);
          groups.splice(i, 1);
        }
      }
      groups.push({ type, cells: line });
    }
  });
  return groups;
}

function clearGroups(grid, groups, limit = HEIGHT) {
  for (const group of groups) for (const index of group.cells) grid[index] = null;
  for (let x = 0; x < WIDTH; x++) {
    let bottom = limit - 1;
    for (let y = bottom; y >= 0; y--) {
      const type = grid[y * WIDTH + x];
      if (type) grid[bottom-- * WIDTH + x] = type;
    }
    while (bottom >= 0) grid[bottom-- * WIDTH + x] = null;
  }
}

function cycle(blocks) {
  blocks.push(blocks.shift());
}

function matchEffect({ type, cells }, combo) {
  const sizePercent = cells.size === 3 ? 100 : cells.size === 4 ? 150 : 130 + (cells.size - 5) * 15;
  const comboPercent = 100 + (combo - 1) * 10;
  const { healing, damage } = TYPES[type];
  return {
    type, size: cells.size, combo,
    healing: Math.round(healing * sizePercent * comboPercent / 10000),
    damage: Math.round(damage * sizePercent * comboPercent / 10000),
  };
}

function specialEffect(type, combo) {
  const status = type === 'snow' ? 'frozen' : type === 'lightning' ? 'paralyzed' : null;
  const baseDuration = type === 'snow' ? 5300 : type === 'lightning' ? 8850 : 0;
  return {
    type, combo, special: true, name: SPECIAL_NAMES[type], status,
    healing: type === 'potion' ? 12 * combo : 0,
    damage: type === 'potion' ? 0 : type === 'fire' ? Math.round(25 * combo / SPECIAL_COMBO) : 5 * combo,
    duration: Math.round(baseDuration * combo / SPECIAL_COMBO),
  };
}

function simulatePlacement(grid, blocks, x, y) {
  const trial = grid.slice();
  put(trial, blocks, x, landingRow(trial, x, y));
  let groups = findGroups(trial);
  let combo = 0;
  let score = 0;
  let lastMatch;
  while (groups.length) {
    combo++;
    lastMatch = groups.at(-1).type;
    for (const group of groups) {
      const effect = matchEffect(group, combo);
      score += 4 + effect.damage * 0.55 + effect.healing * 0.35;
      if (emberPhaseAt !== null && group.type === 'fire') {
        score += Math.max(0, group.cells.size - 3) * 15;
      }
    }
    clearGroups(trial, groups);
    groups = findGroups(trial);
  }
  score += Math.max(0, combo - 1) * (currentLevel().comboBias ?? 45);
  if (combo >= SPECIAL_COMBO) {
    const bonus = specialEffect(lastMatch, combo);
    score += 14 + bonus.damage * 0.55 + bonus.healing * 0.35 + bonus.duration / 500;
    if (currentLevel().hazard) score += 12;
  }
  return { trial, score };
}

const spawnColumn = Math.floor((WIDTH - 1) / 2);

function candidateMoves(grid, x, y, blocks) {
  const moves = [];
  const rotated = blocks.slice();
  const seenOrders = new Set();
  let left = x;
  let right = x;
  while (canPlace(grid, left - 1, y)) left--;
  while (canPlace(grid, right + 1, y)) right++;
  for (let rotations = 0; rotations < rotated.length; rotations++, cycle(rotated)) {
    const order = rotated.join(',');
    if (seenOrders.has(order)) continue;
    seenOrders.add(order);
    for (let column = left; column <= right; column++) {
      const depth = landingRow(grid, column, y);
      const { trial, score } = simulatePlacement(grid, rotated, column, y);
      moves.push({ x: column, rotations, trial, score: score + depth * 0.8 - Math.abs(column - x) * 0.2 });
    }
  }
  return moves;
}

function chooseMove(fighter) {
  const { grid, piece } = fighter;
  const { lookAhead = 0.95, candidateLimit = 16, noise } = currentLevel();
  const upcoming = pieceAt(fighter.index, fighter);
  const candidates = candidateMoves(grid, piece.x, piece.y, piece.blocks).sort((a, b) => b.score - a.score);
  const seenBoards = new Set();
  let best = null;
  for (const move of candidates) {
    const boardKey = move.trial.join(',');
    if (seenBoards.has(boardKey)) continue;
    seenBoards.add(boardKey);
    const followUp = canPlace(move.trial, spawnColumn, 0)
      ? Math.max(...candidateMoves(move.trial, spawnColumn, 0, upcoming).map(candidate => candidate.score))
      : -100;
    const score = move.score + followUp * lookAhead + Math.random() * noise * 0.65;
    if (!best || score > best.score) best = { x: move.x, rotations: move.rotations, score };
    if (seenBoards.size === candidateLimit) break;
  }
  return best;
}

function chooseSealColumns(fighter) {
  const columns = Array.from({ length: WIDTH }, (_, x) => x)
    .filter(x => x !== spawnColumn && x !== fighter.piece?.x);
  const first = columns.splice(Math.floor(Math.random() * columns.length), 1)[0];
  const second = columns[Math.floor(Math.random() * columns.length)];
  return new Set([first, second]);
}

function applyHazard(fighter, kind, sealColumns) {
  const hazard = { kind, until: time + HAZARDS[kind].duration, cells: new Set() };
  if (kind === 'seal') {
    hazard.cells = sealColumns ?? chooseSealColumns(fighter);
  } else if (kind === 'veil') {
    const { patchWidth, patchHeight } = HAZARDS.veil;
    const halfWidth = WIDTH / 2;
    for (const startX of [0, halfWidth]) {
      const x = startX + Math.floor(Math.random() * (halfWidth - patchWidth + 1));
      const y = HEIGHT - patchHeight - Math.floor(Math.random() * 5);
      for (let row = y; row < y + patchHeight; row++) {
        for (let column = x; column < x + patchWidth; column++) {
          hazard.cells.add(row * WIDTH + column);
        }
      }
    }
  }
  if (kind === 'frost') {
    fighter.thawPending = true;
    const piece = fighter.piece;
    hazard.fallingPiece = piece && piece.y + piece.blocks.length > FROST_LINE ? piece : null;
  }
  fighter.hazard = hazard;
}

function activeHazard(fighter) {
  return fighter.hazard?.until > time ? fighter.hazard : null;
}

function matchLimit(fighter) {
  return activeHazard(fighter)?.kind === 'frost' ? FROST_LINE : HEIGHT;
}

function canDescend(fighter, x, y) {
  if (!canPlace(fighter.grid, x, y + 1)) return false;
  const hazard = activeHazard(fighter);
  return hazard?.kind !== 'frost' ||
    hazard.fallingPiece === fighter.piece ||
    y + fighter.piece.blocks.length < FROST_LINE;
}

function fighterLandingRow(fighter, x, y) {
  while (canDescend(fighter, x, y)) y++;
  return y;
}

function spawn(fighter) {
  const x = spawnColumn;
  if (!canPlace(fighter.grid, x, 0)) {
    fighter.toppedOut = true;
    fighter.status = 'Stack reached the spawn area';
    return;
  }
  fighter.piece = { x, y: 0, blocks: pieceAt(fighter.index++, fighter) };
  fighter.fallAt = fighter.fallClock + FALL;
  fighter.moveAt = fighter.clock + opponentDelay(currentLevel().reaction);
  fighter.plan = fighter === computer ? chooseMove(fighter) : null;
}

function isBurning(fighter) {
  return time < fighter.burnFallUntil &&
    time >= fighter.burnFallUntil - BURN_VISUAL_LENGTH + AFTERMATH_DELAY;
}

function canQueueSpecial(fighter) {
  if (time < fighter.specialReadyAt) return false;
  return fighter !== computer || currentLevel().sprite !== 'robot' ||
    (!fighter.action?.boltCharge && !fighter.actions.some(action => action.special));
}

function queueAvatarActions(fighter, moves) {
  fighter.actions.push(...moves);
  if (!fighter.action) startAvatarAction(fighter);
}

function scan(fighter) {
  const limit = matchLimit(fighter);
  if (fighter.thawPending && limit === HEIGHT) {
    clearGroups(fighter.grid, []);
    fighter.thawPending = false;
  }
  fighter.groups = findGroups(fighter.grid, limit);
  if (fighter.groups.length) {
    fighter.clearAt = fighter.clock + CLEAR;
  } else if (fighter.combo >= SPECIAL_COMBO && fighter.lastMatch && canQueueSpecial(fighter)) {
    const special = specialEffect(fighter.lastMatch, fighter.combo);
    fighter.lastMatch = null;
    queueAvatarActions(fighter, [special]);
    if (isBurning(fighter)) spawn(fighter);
    else fighter.boardWaitingForAction = true;
  } else {
    spawn(fighter);
  }
}

function lock(fighter) {
  const { x, y, blocks } = fighter.piece;
  put(fighter.grid, blocks, x, y);
  fighter.piece = null;
  fighter.combo = 0;
  fighter.lastMatch = null;
  fighter.status = '';
  scan(fighter);
}

function resolve(fighter) {
  const { groups } = fighter;
  fighter.combo++;
  if (fighter === player) {
    const arena = currentLevel().sprite;
    if (arena === 'robot' && workshopReactionAt === -Infinity &&
        (fighter.combo >= 2 || groups.some(group => group.cells.size >= 4))) {
      workshopReactionAt = time;
    }
    if ((arena === 'robot' && groups.some(group => group.cells.size >= 5)) ||
        ((arena === 'witch' || currentLevel().hazard) && fighter.combo >= SPECIAL_COMBO)) {
      featReached = true;
    }
  }
  const moves = groups.map(group => matchEffect(group, fighter.combo));
  fighter.lastMatch = groups.at(-1).type;
  playTone(fighter.combo);
  clearGroups(fighter.grid, groups, matchLimit(fighter));
  fighter.groups = [];
  queueAvatarActions(fighter, moves);
  if (isBurning(fighter)) scan(fighter);
  else fighter.boardWaitingForAction = true;
}

function isElementalSpecial(action) {
  return action?.special && ['fire', 'snow', 'lightning'].includes(action.type);
}

function specialAfterglow(effect) {
  return isElementalSpecial(effect) ? ELEMENTAL_AFTERGLOW : SPECIAL_AFTERGLOW;
}

function actionTiming(move, boltCharge = false) {
  if (!move.special) return { impactAt: ACTION_IMPACT, endsAt: ACTION_END };
  if (boltCharge) {
    return { impactAt: BOLT_SPECIAL_IMPACT, endsAt: BOLT_SPECIAL_IMPACT + ELEMENTAL_END - ELEMENTAL_IMPACT };
  }
  if (isElementalSpecial(move)) return { impactAt: ELEMENTAL_IMPACT, endsAt: ELEMENTAL_END };
  return { impactAt: SPECIAL_IMPACT, endsAt: SPECIAL_END };
}

function startAvatarAction(fighter) {
  const move = fighter.actions.shift();
  const { size, combo, special, name } = move;
  const boltCharge = Boolean(special && fighter === computer && currentLevel().sprite === 'robot');
  fighter.action = {
    ...move, ...actionTiming(move, boltCharge), startedAt: fighter.clock, landed: false, boltCharge,
  };
  if (special && fighter === computer && currentLevel().hazard === 'seal') {
    fighter.action.sealColumns = chooseSealColumns(player);
  }
  const details = special ? name : size + '-block match';
  fighter.status = [details, combo > 1 && 'Combo ' + combo, combo >= SPECIAL_COMBO && !special && time >= fighter.specialReadyAt && 'Special ready'].filter(Boolean).join(' · ');
  if (special) playTone(combo, true);
}

function advanceAvatarAction(fighter) {
  const action = fighter.action;
  if (!action) return null;
  const elapsed = fighter.clock - action.startedAt;
  if (!action.landed && elapsed >= action.impactAt) {
    action.landed = true;
    if (action.boltCharge) fighter.specialReadyAt = time + BOLT_SPECIAL_COOLDOWN;
    return action;
  }
  if (elapsed >= action.endsAt) {
    if (fighter.actions.length) {
      startAvatarAction(fighter);
    } else {
      fighter.action = null;
      if (fighter.boardWaitingForAction) {
        fighter.boardWaitingForAction = false;
        scan(fighter);
      }
    }
  }
  return null;
}

function showImpact(fighter, impact, amount) {
  const { type, special } = impact;
  fighter.feedback = { type, special, at: time, amount };
  if (special && type === 'fire') fighter.burnAt = time;
  if (special && type === 'snow') fighter.frostAt = time;
  if (special && type === 'lightning') fighter.stunAt = time;
  fighter[type === 'potion' ? 'healing' : 'damage'] = fighter.feedback;
}

function renderAvatar(fighter, source, target) {
  const { action, feedback, sprite, prop, flash, damage, healing, damageNumber, healNumber } = fighter;
  const reduced = motionPreference.matches;
  const elapsed = action ? fighter.clock - action.startedAt : 0;
  const type = action?.type;
  const direction = Math.sign(target.x - source.x);
  const windup = action?.special ? SPECIAL_WINDUP : ACTION_WINDUP;
  const impactAt = action?.impactAt ?? ACTION_IMPACT;
  const endsAt = action?.endsAt ?? ACTION_END;
  const approach = Math.min(1, Math.max(0, (elapsed - windup) / (impactAt - windup)));
  const retreat = Math.min(1, Math.max(0, (elapsed - impactAt) / (endsAt - impactAt)));
  const swordReach = (target.x - source.x) - direction * target.size * 0.55;
  const dash = type === 'sword' && !action.special ? swordReach * approach * (1 - retreat) : 0;
  const lift = type === 'potion' ? -Math.sin(approach * Math.PI / 2) * (1 - retreat) * 5 : 0;
  const hit = damage && time - damage.at < 150;
  const tilt = type === 'potion' ? direction * -12 * approach * (1 - retreat) : hit ? -direction * 10 : 0;
  sprite.style.transform = reduced ? '' : 'translate(' + dash + 'px,' + lift + 'px) rotate(' + tilt + 'deg)';
  sprite.classList.toggle('hit', Boolean(hit));
  sprite.classList.toggle('casting', Boolean(type));
  sprite.classList.toggle('low-health', fighter.hp > 0 && fighter.hp <= 25);
  sprite.classList.toggle('victory', state === 'over' && fighter === victor);

  if (fighter.id === 'computer') renderOpponentReaction(fighter);

  prop.hidden = !type || (elapsed > impactAt + (action.special ? 140 : 70) && type !== 'potion');
  if (!prop.hidden) {
    const potion = type === 'potion';
    const flight = potion || type === 'sword' || (action.special && type === 'lightning') ? 0 : approach;
    const travel = (target.x - source.x) * flight;
    const arc = type === 'arrow' ? -source.size * 0.65 * Math.sin(approach * Math.PI) : 0;
    const x = action.special && !potion && elapsed >= impactAt ? target.x : source.x + (reduced ? 0 : dash + travel) + direction * source.size * 0.3 * (1 - flight);
    const fireArc = action.special && type === 'fire' ? -source.size * 0.75 * Math.sin(Math.PI * approach) : 0;
    const y = source.y + (reduced ? 0 : lift + arc + fireArc) + (potion ? source.size * (0.22 - 0.42 * approach) : 0);
    prop.className = 'battle-prop ' + type + (action.special ? ' special' : type === 'arrow' && elapsed < windup ? ' drawing' : '');
    prop.style.setProperty('--facing', direction);
    prop.style.setProperty('--angle', (potion ? direction * -55 * approach : direction * (type === 'sword' ? 25 + 85 * approach : type === 'arrow' ? 41 : 0)) + 'deg');
    prop.style.left = x + 'px';
    prop.style.top = y + 'px';
    prop.style.opacity = potion ? 1 - retreat : 1;
    prop.style.scale = action.special && !reduced ? 0.65 + approach * 0.65 : 1;
  }

  const age = feedback ? time - feedback.at : Infinity;
  const burstDuration = isElementalSpecial(feedback) ? 1050 : feedback?.special ? 740 : 260;
  flash.hidden = age >= burstDuration;
  if (!flash.hidden) {
    flash.className = 'impact-flash ' + feedback.type + (feedback.special ? ' special' : '');
    flash.style.left = source.x + 'px';
    flash.style.top = source.y + 'px';
    flash.style.opacity = 1 - age / burstDuration;
    flash.style.scale = reduced ? '1' : 0.65 + age / (feedback.special ? 200 : 240);
  }
  renderSpecial(fighter, source, elapsed, age);
  renderAftermath(fighter);
  renderElementalSpectacle(fighter, source);
  renderNumber(damageNumber, damage, source, healing && time - healing.at < 650 ? 16 : 0);
  renderNumber(healNumber, healing, source, 0);
}

function renderOpponentReaction(fighter) {
  const bubble = get('opponent-reaction');
  let reaction = '';
  if (state === 'over') {
    reaction = victor === computer ? 'win' : victor === player ? 'loss' : 'draw';
  } else if (emberPhaseAt !== null && time - emberPhaseAt < 1500) {
    reaction = 'phase';
  } else if (fighter.damage && time - fighter.damage.at < 420) {
    reaction = 'hit';
  } else if (fighter.action?.special && !fighter.action.landed) {
    reaction = 'special';
  } else if (time - workshopReactionAt < 1350 ||
    (currentLevel().sprite === 'witch' && player.frozenUntil > 0 && time >= player.frozenUntil && time - player.frozenUntil < 1350)) {
    reaction = 'chapter';
  } else if (fighter.hp > 0 && fighter.hp <= 25) {
    reaction = 'low';
  }
  if (fighter.slot.dataset.reaction === reaction) return;
  fighter.slot.dataset.reaction = reaction;
  bubble.hidden = !reaction;
  bubble.textContent = reaction ? OPPONENT_REACTIONS[currentLevel().sprite][reaction] : '';
}

function aftermathEndsAt(fighter) {
  const iceEndsAt = fighter.frostAt === -Infinity ? 0 : fighter.frozenUntil + ICE_SHATTER_LENGTH;
  const sparksEndAt = fighter.stunAt === -Infinity ? 0 : fighter.paralyzedUntil + LIGHTNING_RELEASE_LENGTH;
  return Math.max(fighter.burnAt + BURN_VISUAL_LENGTH, iceEndsAt, sparksEndAt);
}

function renderAftermath(fighter) {
  const { aftermath, iceShards, releaseSparks, burnAt, frostAt, stunAt, frozenUntil, paralyzedUntil } = fighter;
  const iced = time >= frostAt + AFTERMATH_DELAY && time < frozenUntil;
  const thawAge = time - frozenUntil;

  aftermath.classList.toggle('burning', time >= burnAt + AFTERMATH_DELAY && time < burnAt + BURN_VISUAL_LENGTH);
  aftermath.classList.toggle('iced', iced);
  aftermath.classList.toggle('cracking', iced && thawAge >= -ICE_CRACK_LENGTH);
  renderRelease(iceShards, frostAt, thawAge, ICE_SHATTER_LENGTH);
  aftermath.classList.toggle('sparking', time >= stunAt + AFTERMATH_DELAY && time < paralyzedUntil);
  renderRelease(releaseSparks, stunAt, time - paralyzedUntil, LIGHTNING_RELEASE_LENGTH);
}

function renderRelease(layer, impactAt, age, duration) {
  layer.hidden = impactAt === -Infinity || age < 0 || age >= duration;
  if (layer.hidden) return;
  const progress = age / duration;
  const reduced = motionPreference.matches;
  layer.style.setProperty('--scatter', (reduced ? 46 : 28 + 78 * progress) + '%');
  layer.style.setProperty('--twist', (reduced ? 0 : 40 + 120 * progress) + 'deg');
  layer.style.opacity = 1 - progress;
}

function renderElementalSpectacle(fighter, source) {
  const { blizzard, skyStrike, electricField, boardBolts, frostAt, stunAt, paralyzedUntil } = fighter;
  const snowAge = time - frostAt;
  blizzard.hidden = snowAge < 0 || snowAge >= BLIZZARD_VISUAL_LENGTH;
  if (!blizzard.hidden) {
    blizzard.style.opacity = Math.min(1, (BLIZZARD_VISUAL_LENGTH - snowAge) / 1050);
  }

  const strikeAge = time - stunAt;
  electricField.hidden = strikeAge < 0 || time >= paralyzedUntil;
  if (!electricField.hidden) {
    const remaining = paralyzedUntil - time;
    electricField.style.opacity = Math.min(1, remaining / 650);
    boardBolts.style.opacity = Math.max(0, 1 - strikeAge / BOARD_BOLTS_VISUAL_LENGTH);
    const flashStrength = motionPreference.matches ? 0.34 : 0.86;
    electricField.style.setProperty('--strike-flash', flashStrength * Math.max(0, 1 - strikeAge / LIGHTNING_FLASH_LENGTH));
  }

  skyStrike.hidden = strikeAge < 0 || strikeAge >= SKY_STRIKE_VISUAL_LENGTH;
  if (!skyStrike.hidden) {
    const strikeHeight = Math.max(source.y - source.boardTop + source.size * 0.44, source.size * 2);
    skyStrike.style.left = source.x + 'px';
    skyStrike.style.top = source.y + source.size * 0.18 - strikeHeight + 'px';
    skyStrike.style.height = strikeHeight + 'px';
    skyStrike.style.opacity = (1 - strikeAge / SKY_STRIKE_VISUAL_LENGTH) ** 1.4;
  }
}

function renderSpecial(fighter, source, elapsed, feedbackAge) {
  const { action, feedback, charge, burst } = fighter;
  const reduced = motionPreference.matches;
  const charging = Boolean(action?.special && !action.landed);
  const afterglow = specialAfterglow(feedback);
  const bursting = Boolean(feedback?.special && feedbackAge < afterglow);

  charge.hidden = !charging;
  burst.hidden = !bursting;
  if (charging) {
    const progress = Math.min(1, elapsed / action.impactAt);
    paintSpecialLayer(charge, 'charge', action.type, source, reduced ? 1 : 0.6 + progress * 0.5,
      reduced ? 0 : -progress * 145, reduced ? 0.7 : 0.25 + progress * 0.7, reduced ? 17 : 40 - progress * 20);
  }
  if (bursting) {
    const progress = feedbackAge / afterglow;
    paintSpecialLayer(burst, 'burst', feedback.type, source, reduced ? 1 : 0.85 + progress * 0.55,
      reduced ? 0 : progress * 35, (1 - progress) ** 1.5, reduced ? 22 : 24 + progress * 52);
  }
}

function paintSpecialLayer(layer, phase, type, source, scale, angle, opacity, spread) {
  layer.className = 'special-layer ' + phase + ' ' + type;
  layer.style.left = source.x + 'px';
  layer.style.top = source.y + 'px';
  layer.style.opacity = opacity;
  layer.style.scale = scale;
  layer.style.setProperty('--angle', angle + 'deg');
  layer.style.setProperty('--spread', spread + 'px');
}

function renderNumber(element, feedback, source, offset) {
  const age = feedback ? time - feedback.at : Infinity;
  element.hidden = age >= 650 || feedback.amount === 0;
  if (element.hidden) return;
  const { amount } = feedback;
  element.className = 'hp-float' + (amount > 0 ? ' healing' : '');
  element.textContent = (amount > 0 ? '+' + amount : '−' + Math.abs(amount)) + ' HP';
  element.style.left = source.x + 'px';
  element.style.top = source.y - source.size * 0.27 + offset - (motionPreference.matches ? 0 : age * 0.045) + 'px';
  element.style.opacity = Math.min(1, (650 - age) / 160);
}

function renderDuel() {
  battlefield.classList.toggle('forge-flare', state !== 'over' && emberPhaseAt !== null);
  const bounds = battlefield.getBoundingClientRect();
  const positions = fighters.map(({ slot, board }) => {
    const rect = slot.getBoundingClientRect();
    return {
      x: rect.left - bounds.left + rect.width / 2,
      y: rect.top - bounds.top + rect.height / 2,
      size: rect.width,
      boardTop: board.getBoundingClientRect().top - bounds.top,
    };
  });
  fighters.forEach((fighter, index) => renderAvatar(fighter, positions[index], positions[1 - index]));
}

function act(fighter, action) {
  const piece = fighter.piece;
  if (!piece) return;
  const { x, y } = piece;
  if (action === 'cycle') cycle(piece.blocks);
  if (action === 'left' && canPlace(fighter.grid, x - 1, y)) piece.x--;
  if (action === 'right' && canPlace(fighter.grid, x + 1, y)) piece.x++;
  const hazard = activeHazard(fighter);
  const sealed = hazard?.kind === 'seal' && hazard.cells.has(x);
  if (action === 'down') {
    if (canDescend(fighter, x, y)) {
      piece.y++;
      fighter.fallAt = fighter.fallClock + FALL;
    } else if (!sealed) {
      lock(fighter);
    }
  }
  if (action === 'drop' && !sealed) {
    piece.y = fighterLandingRow(fighter, x, y);
    lock(fighter);
  }
}

function opponentDelay(delay) {
  return emberPhaseAt === null ? delay : Math.round(delay * 0.8);
}

function computerMove() {
  const { piece, plan } = computer;
  if (plan.rotations) {
    act(computer, 'cycle');
    plan.rotations--;
  } else if (piece.x !== plan.x) {
    const previous = piece.x;
    act(computer, piece.x < plan.x ? 'right' : 'left');
    if (piece.x === previous) computer.plan = chooseMove(computer);
  } else {
    act(computer, 'drop');
    return; // The next spawn sets its own reaction delay.
  }
  computer.moveAt = computer.clock + opponentDelay(currentLevel().move);
}

function finishIfNeeded() {
  const lost = fighter => fighter.hp === 0 || fighter.toppedOut;
  if (!fighters.some(lost)) return;
  state = 'over';
  roundWon = !lost(player);
  victor = roundWon ? player : lost(computer) ? null : computer;
  const lastLevel = levelIndex === LEVELS.length - 1;
  if (roundWon) {
    awardFeat();
    message.textContent = lastLevel ? 'The last ember is yours.' : currentLevel().name + ' defeated!';
    start.textContent = lastLevel ? 'Light the hearths' : 'Next chapter';
  } else {
    message.textContent = fighters.every(lost) ? 'Draw!' : currentLevel().name + ' wins!';
    start.textContent = 'Retry level';
  }
  updateControls();
  renderChapter();
}

function tick(delta) {
  for (const fighter of fighters) {
    const frameStart = time - delta;
    const thawedAt = Math.max(frameStart, Math.min(time, fighter.frozenUntil));
    const slowedTime = Math.max(0, Math.min(time, fighter.paralyzedUntil) - thawedAt);
    const elapsed = time - thawedAt - slowedTime * 0.5;
    fighter.clock += elapsed;
    const burnStart = Math.max(thawedAt, fighter.burnFallUntil - BURN_VISUAL_LENGTH + AFTERMATH_DELAY);
    const burnEnd = Math.min(time, fighter.burnFallUntil);
    const burnTime = Math.max(0, burnEnd - burnStart);
    const slowedBurnTime = Math.max(0, Math.min(burnEnd, fighter.paralyzedUntil) - burnStart);
    fighter.fallClock += elapsed + (burnTime - slowedBurnTime * 0.5) * (BURN_FALL_MULTIPLIER - 1);
  }
  for (const fighter of fighters) {
    if (fighter.frozenUntil > time) continue;
    if (fighter.boardWaitingForAction && isBurning(fighter)) {
      fighter.boardWaitingForAction = false;
      scan(fighter);
    }
    if (fighter.groups.length && fighter.clock >= fighter.clearAt) resolve(fighter);
  }
  const impacts = fighters.map(fighter => fighter.frozenUntil <= time ? advanceAvatarAction(fighter) : null);
  const hazard = currentLevel().hazard;
  if (hazard && impacts[1]?.special) {
    applyHazard(player, hazard, impacts[1].sealColumns);
    if (hazard === 'frost' && player.groups.length) scan(player);
  }
  for (const [index, impact] of impacts.entries()) {
    if (!impact?.healing) continue;
    const fighter = fighters[index];
    const healing = Math.min(impact.healing, MAX_HP - fighter.hp);
    fighter.hp += healing;
    if (fighter === player && currentLevel().sprite === 'dragon' && reachedLowHealth && fighter.hp >= 50) {
      featReached = true;
    }
    if (healing > 0) showImpact(fighter, impact, healing);
  }
  for (const [index, impact] of impacts.entries()) {
    if (!impact?.damage) continue;
    const fighter = opponent(fighters[index]);
    const damage = Math.min(fighter.hp, impact.damage);
    fighter.hp -= damage;
    if (fighter === computer && currentLevel().sprite === 'dragon' && emberPhaseAt === null &&
        fighter.hp > 0 && fighter.hp <= EMBER_PHASE_HP) {
      emberPhaseAt = time;
      if (computer.piece) {
        computer.plan = chooseMove(computer);
        computer.moveAt = Math.min(computer.moveAt, computer.clock + opponentDelay(currentLevel().move));
      }
    }
    if (fighter === player && fighter.hp > 0 && fighter.hp <= 25) reachedLowHealth = true;
    showImpact(fighter, impact, -damage);
    if (impact.special && impact.type === 'fire') fighter.burnFallUntil = time + BURN_VISUAL_LENGTH;
    if (impact.status === 'frozen') fighter.frozenUntil = Math.max(fighter.frozenUntil, time + impact.duration);
    if (impact.status === 'paralyzed') fighter.paralyzedUntil = Math.max(fighter.paralyzedUntil, time + impact.duration);
  }
  finishIfNeeded();
  if (state !== 'playing') return;
  for (const fighter of fighters) {
    if (fighter.piece && fighter.frozenUntil <= time && fighter.fallClock >= fighter.fallAt) act(fighter, 'down');
  }
  if (computer.piece && computer.frozenUntil <= time && computer.clock >= computer.moveAt) computerMove();
  finishIfNeeded();
}

function paintTile(element, type, base, extra = '') {
  const className = type ? base + ' tile ' + type + extra : base + extra;
  if (element.className !== className) element.className = className;
}

function render(fighter) {
  const { piece, cells, grid, id } = fighter;
  const hazard = state !== 'over' ? activeHazard(fighter) : null;
  const veilRemaining = hazard?.kind === 'veil' ? hazard.until - time : 0;
  const { duration: veilDuration, revealLength } = HAZARDS.veil;
  const concealedTime = (veilDuration - revealLength) / 2;
  const veilRevealed = veilRemaining <= veilDuration - concealedTime && veilRemaining > concealedTime;
  const incoming = computer.action;
  const incomingWarning = fighter === player && state !== 'over' && incoming && !incoming.landed;
  const warning = incomingWarning ? incoming.sealColumns : null;
  const boltWarning = Boolean(incomingWarning && incoming.boltCharge);
  const active = new Map();
  const ghost = new Set();
  const clearing = new Set(fighter.groups.flatMap(group => [...group.cells]));
  if (piece) {
    const target = fighterLandingRow(fighter, piece.x, piece.y);
    piece.blocks.forEach((type, offset) => {
      active.set((piece.y + offset) * WIDTH + piece.x, type);
      if (hazard?.kind !== 'seal' || !hazard.cells.has(piece.x)) {
        ghost.add((target + offset) * WIDTH + piece.x);
      }
    });
  }
  cells.forEach((cell, index) => {
    const extra = active.has(index) ? ' active' : clearing.has(index) ? ' clearing' : ghost.has(index) ? ' ghost' : '';
    const type = active.get(index) || grid[index];
    const column = index % WIDTH;
    const sealed = hazard?.kind === 'seal' && hazard.cells.has(column);
    const warned = warning?.has(column);
    const frosted = hazard?.kind === 'frost' && index >= FROST_LINE * WIDTH;
    const veiled = hazard?.kind === 'veil' && !veilRevealed && hazard.cells.has(index);
    if (veiled) {
      const className = 'cell veiled' + (type ? ' concealed' : '') + extra;
      if (cell.className !== className) cell.className = className;
    } else {
      paintTile(cell, type, 'cell', extra + (sealed ? ' sealed' : frosted ? ' deep-frost' : '') + (warned ? ' seal-warning' : ''));
    }
  });
  const preview = state === 'ready' ? [] : pieceAt(fighter.index, fighter);
  fighter.next.forEach((cell, index) => paintTile(cell, preview[index], 'cell'));
  const previewLabel = preview.length ? preview.join(', ') : 'No upcoming piece';
  if (fighter.preview.getAttribute('aria-label') !== previewLabel) {
    fighter.preview.setAttribute('aria-label', previewLabel);
  }
  const frozen = state !== 'over' && fighter.frozenUntil > time;
  const paralyzed = state !== 'over' && fighter.paralyzedUntil > time;
  const burning = state !== 'over' && isBurning(fighter);
  fighter.board.classList.toggle('bolt-warning', boltWarning);
  fighter.board.classList.toggle('frozen', frozen);
  fighter.board.classList.toggle('paralyzed', paralyzed);
  fighter.slot.classList.toggle('frozen', frozen);
  fighter.slot.classList.toggle('paralyzed', paralyzed);
  const meter = get(id + '-meter');
  meter.max = MAX_HP;
  meter.value = fighter.hp;
  const hpLabel = fighter.hp + ' HP';
  if (get(id + '-hp').textContent !== hpLabel) get(id + '-hp').textContent = hpLabel;
  const countdown = (label, until) => label + ' ' + (Math.ceil((until - time) / 100) / 10).toFixed(1) + 's';
  const conditions = [frozen && countdown('Thaw in', fighter.frozenUntil), paralyzed && countdown('Paralyzed', fighter.paralyzedUntil), burning && countdown('Burning · Faster drop', fighter.burnFallUntil), hazard && countdown(veilRevealed ? 'Tiles briefly revealed' : HAZARDS[hazard.kind].label, hazard.until), warning && 'Seal incoming', boltWarning && 'Bolt Bot special incoming'].filter(Boolean).join(' · ');
  const conditionLabel = get(id + '-conditions');
  conditionLabel.classList.toggle('bolt-warning-label', boltWarning);
  conditionLabel.classList.toggle('thaw-countdown', frozen);
  if (conditionLabel.textContent !== conditions) conditionLabel.textContent = conditions;

  const recentDamage = fighter.damage && time - fighter.damage.at < 520;
  const trailHp = recentDamage ? Math.min(MAX_HP, fighter.hp - fighter.damage.amount) : fighter.hp;
  const track = get(id + '-health-track');
  track.style.setProperty('--hp', (100 * fighter.hp / MAX_HP) + '%');
  track.style.setProperty('--trail', (100 * trailHp / MAX_HP) + '%');
  track.classList.toggle('recovering', Boolean(fighter.healing && time - fighter.healing.at < 520));

  const status = get(id + '-status');
  if (status.textContent !== fighter.status) status.textContent = fighter.status;
  status.classList.toggle('special-ready', fighter.combo >= SPECIAL_COMBO && (fighter.action?.special || time >= fighter.specialReadyAt) && Boolean(fighter.action || fighter.groups.length));
}

function updateControls() {
  battlefield.classList.toggle('paused', state === 'paused');
  pause.disabled = state !== 'playing' && state !== 'paused';
  pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
  const inEnding = state === 'ending' || state === 'epilogue';
  battlefield.hidden = inEnding;
  ending.hidden = !inEnding;
  get('duel-guide').hidden = inEnding;
  start.disabled = state === 'ending';
  characterPicker.disabled = state === 'playing' || state === 'paused' || inEnding;
  characterPicker.hidden = characterPicker.disabled;
  controls.forEach(button => { button.disabled = state !== 'playing' && state !== 'ending'; });
}

function renderCharacter() {
  player.element = characterPicker.querySelector('input:checked').value;
  const character = CHARACTERS[player.element];
  player.slot.dataset.avatar = character.sprite;
  get('player-sprite').src = 'assets/' + character.sprite + '.png';
  get('player-name').textContent = 'You · ' + character.name;
  get('player-panel').style.setProperty('--accent', character.accent);
  get('element-tile').className = 'tile ' + player.element;
  get('element-label').textContent = player.element[0].toUpperCase() + player.element.slice(1) + ' −10 HP';
}

function renderLevel() {
  const level = currentLevel();
  computer.element = level.element;
  battlefield.dataset.arena = level.sprite;
  arenaMessage.textContent = level.arena;
  renderCharacter();
  get('level-label').textContent = 'The Last Ember · Chapter ' + (levelIndex + 1) + ' of ' + LEVELS.length;
  get('opponent-name').textContent = level.name;
  computer.slot.dataset.avatar = level.sprite;
  get('opponent-sprite').src = 'assets/' + level.sprite + '.png';
  get('opponent-panel').style.setProperty('--accent', level.accent);
}

function renderChapter() {
  const level = currentLevel();
  const chapter = CHAPTERS[level.sprite];
  const completed = state === 'over' && roundWon;
  battlefield.classList.toggle('restored', completed && levelIndex < LEVELS.length - 1);
  get('chapter-card').hidden = state === 'playing' || state === 'paused';
  get('chapter-title').textContent = chapter.title;
  get('chapter-story').textContent = completed ? chapter.victory : chapter.intro;
  get('chapter-speaker').textContent = level.name;
  get('chapter-line').textContent = completed ? chapter.farewell : chapter.challenge;
  const earned = earnedFeats.has(level.sprite);
  get('feat-title').textContent = earned ? 'Feat earned · ' + chapter.feat : 'Optional feat · ' + chapter.feat;
  get('feat-description').textContent = chapter.goal;
  get('chapter-card').classList.toggle('feat-earned', earned);
}

function resetRound(nextState) {
  state = nextState;
  roundWon = false;
  victor = null;
  featReached = false;
  reachedLowHealth = false;
  workshopReactionAt = -Infinity;
  emberPhaseAt = null;
  sequence = [];
  time = 0;
  lastFrame = null;
  renderLevel();
  for (const fighter of fighters) {
    reset(fighter);
    if (state === 'playing') spawn(fighter);
    render(fighter);
  }
  renderDuel();
  renderChapter();
  updateControls();
}

function begin() {
  if (state === 'ending') return;
  if (state === 'over' && roundWon && levelIndex === LEVELS.length - 1) {
    beginEnding();
    return;
  }
  if (state === 'epilogue' || (state === 'over' && roundWon)) {
    levelIndex = (levelIndex + 1) % LEVELS.length;
    resetRound('ready');
    message.textContent = 'Start the duel when you’re ready.';
    start.textContent = 'Start duel';
    return;
  }
  resetRound('playing');
  message.textContent = 'Duel in progress';
  start.textContent = 'Restart';
}

function beginEnding() {
  state = 'ending';
  endingGrid = Array(WIDTH * HEIGHT).fill(null);
  const bottom = (HEIGHT - 1) * WIDTH;
  endingGrid[bottom + 2] = endingGrid[bottom + 3] = 'fire';
  resetEndingPiece();
  ending.classList.remove('hearths-lit');
  get('ending-epilogue').hidden = true;
  get('ending-instructions').hidden = false;
  get('ending-title').textContent = 'Six Hearths';
  get('ending-fighter').src = 'assets/' + CHARACTERS[player.element].sprite + '.png';
  get('chapter-card').hidden = true;
  get('level-label').textContent = 'The Last Ember · Finale';
  get('arena-name').hidden = true;
  message.textContent = 'Make one final match to light the valley.';
  renderEnding();
  updateControls();
}

function resetEndingPiece() {
  endingPiece = { x: spawnColumn, y: endingTop, blocks: ['fire', 'sword', 'potion'] };
}

function renderEnding() {
  const offset = endingTop * WIDTH;
  const destination = endingPiece && landingRow(endingGrid, endingPiece.x, endingPiece.y);
  endingCells.forEach((cell, index) => {
    const absoluteIndex = index + offset;
    const x = absoluteIndex % WIDTH;
    const y = Math.floor(absoluteIndex / WIDTH);
    const active = endingPiece?.x === x && y >= endingPiece.y && y < endingPiece.y + endingPiece.blocks.length;
    const ghost = endingPiece?.x === x && y >= destination && y < destination + endingPiece.blocks.length;
    const type = active ? endingPiece.blocks[y - endingPiece.y] : endingGrid[absoluteIndex];
    paintTile(cell, type, 'cell', active ? ' active' : ghost ? ' ghost' : '');
  });
}

function placeEndingPiece() {
  const { x, y, blocks } = endingPiece;
  const trial = endingGrid.slice();
  put(trial, blocks, x, landingRow(trial, x, y));
  const matches = findGroups(trial);
  if (!matches.length) {
    resetEndingPiece();
    message.textContent = 'The ember is still whole. Try dropping beside the two Fire blocks.';
    return;
  }

  clearGroups(trial, matches);
  endingGrid = trial;
  endingPiece = null;
  state = 'epilogue';
  ending.classList.add('hearths-lit');
  get('ending-title').textContent = 'The Valley Rekindled';
  get('ending-epilogue').hidden = false;
  get('ending-instructions').hidden = true;
  message.textContent = 'All six hearths are lit.';
  start.textContent = 'Replay campaign';
  playTone(SPECIAL_COMBO, true);
  updateControls();
  get('ending-title').focus({ preventScroll: true });
}

function handleEndingAction(action) {
  const { x, y, blocks } = endingPiece;
  if (action === 'cycle') cycle(blocks);
  if (action === 'left' && canPlace(endingGrid, x - 1, y)) endingPiece.x--;
  if (action === 'right' && canPlace(endingGrid, x + 1, y)) endingPiece.x++;
  if (action === 'down') {
    if (canPlace(endingGrid, x, y + 1)) endingPiece.y++;
    else placeEndingPiece();
  }
  if (action === 'drop') placeEndingPiece();
  renderEnding();
}

function togglePause() {
  if (state !== 'playing' && state !== 'paused') return;
  state = state === 'playing' ? 'paused' : 'playing';
  lastFrame = null;
  message.textContent = state === 'paused' ? 'Paused' : 'Duel in progress';
  updateControls();
}

function handleAction(action) {
  if (state === 'ending') {
    handleEndingAction(action);
    return;
  }
  if (state !== 'playing' || !player.piece || player.frozenUntil > time) return;
  if (player.paralyzedUntil > time) {
    if (time < player.inputAt) return;
    player.inputAt = time + 300;
  }
  act(player, action);
  finishIfNeeded();
  render(player);
  if (state === 'over') renderDuel();
}

function hasRecoveryVisuals(fighter) {
  const { feedback } = fighter;
  return time < aftermathEndsAt(fighter) || (feedback && time - feedback.at < (feedback.special ? specialAfterglow(feedback) : 650));
}

function frame(timestamp) {
  if (state === 'playing') {
    const delta = lastFrame === null ? 0 : Math.min(timestamp - lastFrame, 50);
    time += delta;
    lastFrame = timestamp;
    tick(delta);
    fighters.forEach(render);
    renderDuel();
  } else if (state === 'over' && fighters.some(hasRecoveryVisuals)) {
    time += Math.min(timestamp - (lastFrame ?? timestamp), 50);
    lastFrame = timestamp;
    fighters.forEach(fighter => { fighter.action = null; });
    fighters.forEach(render);
    renderDuel();
  }
  requestAnimationFrame(frame);
}

start.addEventListener('click', () => {
  begin();
  if (state === 'playing') controls[0].focus({ preventScroll: true });
  else if (state === 'ending') get('ending-title').focus();
  else get('chapter-title').focus({ preventScroll: true });
});
pause.addEventListener('click', () => {
  togglePause();
  if (state === 'playing') controls[0].focus({ preventScroll: true });
});
function playTone(combo, special = false) {
  if (!soundEnabled || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const note = audio.createOscillator();
  const volume = audio.createGain();
  const duration = special ? 0.22 : 0.13;
  note.type = 'triangle';
  note.frequency.value = 330 * 2 ** (Math.min(combo - 1, 8) / 6);
  if (special) note.frequency.exponentialRampToValueAtTime(note.frequency.value * 1.5, now + 0.16);
  volume.gain.setValueAtTime(0.001, now);
  volume.gain.exponentialRampToValueAtTime(0.065, now + 0.015);
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
  note.connect(volume);
  volume.connect(audio.destination);
  note.start(now);
  note.stop(now + duration);
}

soundButton.addEventListener('click', async () => {
  if (soundEnabled) {
    soundEnabled = false;
  } else {
    try {
      audio ??= new AudioContext();
      await audio.resume();
      soundEnabled = audio.state === 'running';
    } catch {
      soundButton.disabled = true;
    }
    playTone(1);
  }
  soundButton.setAttribute('aria-pressed', soundEnabled);
});

characterPicker.addEventListener('change', () => {
  renderCharacter();
  render(player);
  renderDuel();
});

controls.forEach(button => button.addEventListener('click', () => handleAction(button.dataset.action)));
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'cycle', ArrowDown: 'down', ' ': 'drop' };
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input, select')) return;
  if (event.key.toLowerCase() === 'p' && !event.repeat) togglePause();
  if (!Object.hasOwn(keys, event.key) || (state !== 'playing' && state !== 'ending')) return;
  if (event.key === ' ' && event.target.matches('button') && !controls.includes(event.target)) return;
  event.preventDefault();
  if (!event.repeat || ['left', 'right', 'down'].includes(keys[event.key])) handleAction(keys[event.key]);
});

resetRound('ready');
requestAnimationFrame(frame);
