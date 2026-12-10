'use strict';

const WIDTH = 8;
const HEIGHT = 14;
const FALL = 620;
const STARTING_HP = 250;
const SPECIAL_COMBO = 3;
const FROST_LINE = HEIGHT - 5;
const HAZARDS = {
  seal: { label: 'Columns sealed', duration: 6500 },
  frost: { label: 'Bottom rows frozen', duration: 7200 },
  veil: { label: 'Tiles concealed', duration: 7500 },
};
const LEVELS = [
  { name: 'Bolt Bot', arena: 'Bolt Workshop', sprite: 'robot', element: 'lightning', accent: '#f7a6d6', reaction: 1275, move: 315, noise: 30 },
  { name: 'Hex Witch', arena: 'Moonlit Grove', sprite: 'witch', element: 'snow', accent: '#c6a7ff', reaction: 1010, move: 250, noise: 16 },
  { name: 'Iron Warden', arena: 'The Iron Gate', sprite: 'warden', element: 'lightning', accent: '#ffad86', reaction: 905, move: 220, noise: 12, hazard: 'seal' },
  { name: 'Rime Golem', arena: 'Glacier Stair', sprite: 'golem', element: 'snow', accent: '#8aeaff', reaction: 840, move: 210, noise: 10, hazard: 'frost' },
  { name: 'Veil Moth', arena: 'Lantern Hollow', sprite: 'moth', element: 'fire', accent: '#e9a8ff', reaction: 790, move: 200, noise: 8, hazard: 'veil' },
  { name: 'Ember Drake', arena: 'Ember Forge', sprite: 'dragon', element: 'fire', accent: '#ffb46d', reaction: 740, move: 190, noise: 7 },
];
const CHAPTERS = {
  robot: {
    title: 'The Qualification Test',
    intro: 'The valley’s furnace has gone cold. At Bolt Workshop, an eager repair bot guards the key to the forge.',
    challenge: 'Technician detected. Please demonstrate basic match efficiency.',
    victory: 'The workshop lights come back on. Bolt Bot hands you the furnace key and points you toward the Moonlit Grove.',
    farewell: 'Qualification complete. Please bring back the heat.',
    feat: 'Workshop Ace',
    goal: 'Win after clearing at least five blocks in one match.',
  },
  witch: {
    title: 'A Path Through Frost',
    intro: 'Frost covers every trail out of the grove. Hex Witch knows the way and wants to see if you can keep your footing in her spell.',
    challenge: 'A little frost first. If you can find your rhythm in it, I’ll show you the path.',
    victory: 'The frost melts from the trail. Hex Witch lifts her lantern and reveals the mountain road leading to Ember Forge.',
    farewell: 'There you are. I was beginning to think I’d have to thaw you myself.',
    feat: 'Grove Breaker',
    goal: 'Win after making a cascade of at least three clears.',
  },
  warden: {
    title: 'The Iron Toll',
    intro: 'Iron Warden guards the mountain road. Its iron seals can close off two columns of your board.',
    challenge: 'Key accepted. Passage requires a second demonstration.',
    victory: 'The Warden retracts its iron gates and lets you onto the glacier stair.',
    farewell: 'Passage granted. Mind the ice.',
    feat: 'Gatebreaker', goal: 'Win after making a cascade of at least three clears.',
  },
  golem: {
    title: 'The Glacier Stair',
    intro: 'Rime Golem stands on the highest step. Its special can freeze the bottom five rows of your board.',
    challenge: 'Can your flame wait out the winter?',
    victory: 'The ice cracks and Rime Golem lowers a stone hand to help you across.',
    farewell: 'Go on, before the steps freeze again.',
    feat: 'Icebreaker', goal: 'Win after making a cascade of at least three clears.',
  },
  moth: {
    title: 'The Lantern Thief',
    intro: 'Veil Moth has dimmed the lanterns on the road to the forge. Its special hides the symbols on parts of your board.',
    challenge: 'Let’s see how well you remember what was in the light.',
    victory: 'Veil Moth lights the lanterns one by one. Behind the last, Ember Forge comes into view.',
    farewell: 'Follow the lights. The forge is close.',
    feat: 'Lamplighter', goal: 'Win after making a cascade of at least three clears.',
  },
  dragon: {
    title: 'The Last Living Flame',
    intro: 'Ember Drake has kept a single coal alive through the cold. The drake challenges you to prove the valley can tend the flame together.',
    challenge: 'I’ve carried this ember alone. Show me you can carry it with me.',
    victory: 'You and Ember Drake relight the forge. Bolt Bot and Hex Witch arrive as the furnace warms the valley again.',
    farewell: 'It’s warm. I’d forgotten how that felt.',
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
  dragon: { hit: 'Hrrmph!', special: 'Time to stoke the forge!', low: 'Still smoldering', win: 'The forge is mine!', loss: 'My embers fade…', draw: 'We burn evenly.' },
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
const SPECIAL_AFTERGLOW = 1450;
const AFTERMATH_DELAY = 500;
const BURN_VISUAL_LENGTH = 2200;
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
  board.append(...cells);
  preview.append(...next);
  const slot = get(id + '-avatar');
  const sprite = slot.querySelector('.avatar');
  const aftermath = document.createElement('div');
  aftermath.className = 'elemental-aftermath';
  aftermath.setAttribute('aria-hidden', 'true');
  slot.append(aftermath);
  const prop = document.createElement('div');
  const flash = document.createElement('div');
  const damageNumber = document.createElement('div');
  const healNumber = document.createElement('div');
  for (const effect of [prop, flash, damageNumber, healNumber]) effect.setAttribute('aria-hidden', 'true');
  const charge = makeSpecialLayer();
  const burst = makeSpecialLayer();
  battlefield.append(charge, prop, burst, flash, damageNumber, healNumber);
  return { id, board, cells, preview, next, slot, sprite, aftermath, prop, flash, charge, burst, damageNumber, healNumber, status: '' };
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
    grid: Array(WIDTH * HEIGHT).fill(null), hp: STARTING_HP, peakHp: STARTING_HP, index: 0, piece: null,
    groups: [], combo: 0, status: '', clock: 0, frozenUntil: 0, paralyzedUntil: 0, burnAt: -Infinity, frostAt: -Infinity, stunAt: -Infinity, inputAt: 0, toppedOut: false, lastMatch: null,
    hazard: null, thawPending: false, actions: [], action: null, feedback: null, damage: null, healing: null,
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
  const sizeMultiplier = 1 + (cells.size - 3) * 0.5;
  const comboMultiplier = 1 + (combo - 1) * 0.5;
  const { healing, damage } = TYPES[type];
  return {
    type, size: cells.size, combo,
    healing: Math.round(healing * sizeMultiplier * comboMultiplier),
    damage: Math.round(damage * sizeMultiplier * comboMultiplier),
  };
}

function specialEffect(type, combo) {
  const status = type === 'snow' ? 'frozen' : type === 'lightning' ? 'paralyzed' : null;
  return {
    type, combo, special: true, name: SPECIAL_NAMES[type], status,
    healing: type === 'potion' ? 12 * combo : 0,
    damage: type === 'potion' ? 0 : (type === 'fire' ? 12 : 5) * combo,
    duration: type === 'snow' ? 500 * combo : type === 'lightning' ? 750 * combo : 0,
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
    }
    clearGroups(trial, groups);
    groups = findGroups(trial);
  }
  score += Math.max(0, combo - 1) * 24;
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
    const score = move.score + followUp * 0.68 + Math.random() * currentLevel().noise * 0.65;
    if (!best || score > best.score) best = { x: move.x, rotations: move.rotations, score };
    if (seenBoards.size === 12) break;
  }
  return best;
}

function applyHazard(fighter, kind) {
  const hazard = { kind, until: time + HAZARDS[kind].duration, cells: new Set() };
  if (kind === 'seal') {
    const columns = Array.from({ length: WIDTH }, (_, x) => x).filter(x => x !== spawnColumn && x !== fighter.piece?.x);
    for (let i = 0; i < 2; i++) {
      hazard.cells.add(columns.splice(Math.floor(Math.random() * columns.length), 1)[0]);
    }
  } else if (kind === 'veil') {
    for (const startX of [0, WIDTH / 2]) {
      const x = startX + Math.floor(Math.random() * (WIDTH / 2 - 1));
      const y = HEIGHT - Math.floor(Math.random() * 5) - 3;
      for (let row = y; row < y + 3; row++) {
        hazard.cells.add(row * WIDTH + x);
        hazard.cells.add(row * WIDTH + x + 1);
      }
    }
  }
  if (kind === 'frost') fighter.thawPending = true;
  fighter.hazard = hazard;
}

function activeHazard(fighter) {
  return fighter.hazard?.until > time ? fighter.hazard : null;
}

function matchLimit(fighter) {
  return activeHazard(fighter)?.kind === 'frost' ? FROST_LINE : HEIGHT;
}

function canDescend(fighter, x, y) {
  return canPlace(fighter.grid, x, y + 1) &&
    (matchLimit(fighter) === HEIGHT || y + 3 < FROST_LINE || y + 2 >= FROST_LINE);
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
  fighter.fallAt = fighter.clock + FALL;
  fighter.moveAt = fighter.clock + currentLevel().reaction;
  fighter.plan = fighter === computer ? chooseMove(fighter) : null;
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
  } else if (fighter.combo >= SPECIAL_COMBO && fighter.lastMatch) {
    fighter.actions = [specialEffect(fighter.lastMatch, fighter.combo)];
    fighter.status = 'Combo ' + fighter.combo + ' · ' + fighter.lastMatch + ' special!';
    fighter.lastMatch = null;
    startAvatarAction(fighter);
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
  fighter.actions = groups.map(group => matchEffect(group, fighter.combo));
  fighter.lastMatch = groups.at(-1).type;
  playTone(fighter.combo);
  clearGroups(fighter.grid, groups, matchLimit(fighter));
  fighter.groups = [];
  startAvatarAction(fighter);
}

function startAvatarAction(fighter) {
  fighter.action = { ...fighter.actions.shift(), startedAt: fighter.clock, landed: false };
  const { size, combo, special, name } = fighter.action;
  const details = special ? name : size + '-block match';
  fighter.status = [details, combo > 1 && 'Combo ' + combo, combo >= SPECIAL_COMBO && !special && 'Special ready'].filter(Boolean).join(' · ');
  if (special) playTone(combo, true);
}

function advanceAvatarAction(fighter) {
  const action = fighter.action;
  if (!action) return null;
  const elapsed = fighter.clock - action.startedAt;
  const impactAt = action.special ? SPECIAL_IMPACT : ACTION_IMPACT;
  const endsAt = action.special ? SPECIAL_END : ACTION_END;
  if (!action.landed && elapsed >= impactAt) {
    action.landed = true;
    return action;
  }
  if (elapsed >= endsAt) {
    if (fighter.actions.length) {
      startAvatarAction(fighter);
    } else {
      fighter.action = null;
      scan(fighter);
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
  const impactAt = action?.special ? SPECIAL_IMPACT : ACTION_IMPACT;
  const endsAt = action?.special ? SPECIAL_END : ACTION_END;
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

  if (fighter.id === 'computer') renderOpponentReaction(fighter, elapsed);

  prop.hidden = !type || (elapsed > impactAt + (action.special ? 140 : 70) && type !== 'potion');
  if (!prop.hidden) {
    const potion = type === 'potion';
    const flight = potion || type === 'sword' || (action.special && type === 'lightning') ? 0 : approach;
    const travel = (target.x - source.x) * flight;
    const arc = type === 'arrow' ? -source.size * 0.65 * Math.sin(approach * Math.PI) : 0;
    const x = action.special && !potion && elapsed >= impactAt ? target.x : source.x + (reduced ? 0 : dash + travel) + direction * source.size * 0.3 * (1 - flight);
    const y = source.y + (reduced ? 0 : lift + arc) + (potion ? source.size * (0.22 - 0.42 * approach) : 0);
    prop.className = 'battle-prop ' + type + (action.special ? ' special' : type === 'arrow' && elapsed < windup ? ' drawing' : '');
    prop.style.setProperty('--facing', direction);
    prop.style.setProperty('--angle', (potion ? direction * -55 * approach : direction * (type === 'sword' ? 25 + 85 * approach : type === 'arrow' ? 41 : 0)) + 'deg');
    prop.style.left = x + 'px';
    prop.style.top = y + 'px';
    prop.style.opacity = potion ? 1 - retreat : 1;
    prop.style.scale = action.special && !reduced ? 0.65 + approach * 0.65 : 1;
  }

  const age = feedback ? time - feedback.at : Infinity;
  const burstDuration = feedback?.special ? 740 : 260;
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
  renderNumber(damageNumber, damage, source, healing && time - healing.at < 650 ? 16 : 0);
  renderNumber(healNumber, healing, source, 0);
}

function renderOpponentReaction(fighter, elapsed) {
  const bubble = get('opponent-reaction');
  let reaction = '';
  if (state === 'over') {
    reaction = victor === computer ? 'win' : victor === player ? 'loss' : 'draw';
  } else if (fighter.damage && time - fighter.damage.at < 420) {
    reaction = 'hit';
  } else if (fighter.action?.special && elapsed < SPECIAL_IMPACT) {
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
  return Math.max(fighter.burnAt + BURN_VISUAL_LENGTH, fighter.frozenUntil, fighter.paralyzedUntil);
}

function renderAftermath(fighter) {
  const { aftermath, burnAt, frostAt, stunAt, frozenUntil, paralyzedUntil } = fighter;
  aftermath.classList.toggle('burning', time >= burnAt + AFTERMATH_DELAY && time < burnAt + BURN_VISUAL_LENGTH);
  aftermath.classList.toggle('iced', time >= frostAt + AFTERMATH_DELAY && time < frozenUntil);
  aftermath.classList.toggle('sparking', time >= stunAt + AFTERMATH_DELAY && time < paralyzedUntil);
}

function renderSpecial(fighter, source, elapsed, feedbackAge) {
  const { action, feedback, charge, burst } = fighter;
  const reduced = motionPreference.matches;
  const charging = Boolean(action?.special && elapsed < SPECIAL_IMPACT);
  const bursting = Boolean(feedback?.special && feedbackAge < SPECIAL_AFTERGLOW);

  charge.hidden = !charging;
  burst.hidden = !bursting;
  if (charging) {
    const progress = elapsed / SPECIAL_IMPACT;
    paintSpecialLayer(charge, 'charge', action.type, source, reduced ? 1 : 0.6 + progress * 0.5,
      reduced ? 0 : -progress * 145, reduced ? 0.7 : 0.25 + progress * 0.7, reduced ? 17 : 40 - progress * 20);
  }
  if (bursting) {
    const progress = feedbackAge / SPECIAL_AFTERGLOW;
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
  battlefield.classList.toggle('forge-flare', state === 'playing' && currentLevel().sprite === 'dragon' && computer.hp > 0 && computer.hp <= 25);
  const bounds = battlefield.getBoundingClientRect();
  const positions = fighters.map(({ slot }) => {
    const rect = slot.getBoundingClientRect();
    return { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2, size: rect.width };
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
      fighter.fallAt = fighter.clock + FALL;
    } else if (!sealed) {
      lock(fighter);
    }
  }
  if (action === 'drop' && !sealed) {
    piece.y = fighterLandingRow(fighter, x, y);
    lock(fighter);
  }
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
  computer.moveAt = computer.clock + currentLevel().move;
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
    message.textContent = lastLevel ? 'Campaign complete!' : currentLevel().name + ' defeated!';
    start.textContent = lastLevel ? 'Replay campaign' : 'Next level';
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
    fighter.clock += time - thawedAt - slowedTime * 0.5;
  }
  for (const fighter of fighters) {
    if (fighter.frozenUntil <= time && fighter.groups.length && fighter.clock >= fighter.clearAt) resolve(fighter);
  }
  const impacts = fighters.map(fighter => fighter.frozenUntil <= time ? advanceAvatarAction(fighter) : null);
  const hazard = currentLevel().hazard;
  if (hazard && impacts[1]?.special) {
    applyHazard(player, hazard);
    if (hazard === 'frost' && player.groups.length) scan(player);
  }
  for (const [index, impact] of impacts.entries()) {
    if (!impact?.healing) continue;
    const fighter = fighters[index];
    fighter.hp += impact.healing;
    if (fighter === player && currentLevel().sprite === 'dragon' && reachedLowHealth && fighter.hp >= 50) {
      featReached = true;
    }
    fighter.peakHp = Math.max(fighter.peakHp, fighter.hp);
    showImpact(fighter, impact, impact.healing);
  }
  for (const [index, impact] of impacts.entries()) {
    if (!impact?.damage) continue;
    const fighter = opponent(fighters[index]);
    const damage = Math.min(fighter.hp, impact.damage);
    fighter.hp -= damage;
    if (fighter === player && fighter.hp > 0 && fighter.hp <= 25) reachedLowHealth = true;
    showImpact(fighter, impact, -damage);
    if (impact.status === 'frozen') fighter.frozenUntil = Math.max(fighter.frozenUntil, time + impact.duration);
    if (impact.status === 'paralyzed') fighter.paralyzedUntil = Math.max(fighter.paralyzedUntil, time + impact.duration);
  }
  finishIfNeeded();
  if (state !== 'playing') return;
  for (const fighter of fighters) {
    if (fighter.piece && fighter.frozenUntil <= time && fighter.clock >= fighter.fallAt) act(fighter, 'down');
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
    const sealed = hazard?.kind === 'seal' && hazard.cells.has(index % WIDTH);
    const frosted = hazard?.kind === 'frost' && index >= FROST_LINE * WIDTH;
    const veiled = hazard?.kind === 'veil' && hazard.cells.has(index);
    if (veiled) {
      const className = 'cell veiled' + (type ? ' concealed' : '') + extra;
      if (cell.className !== className) cell.className = className;
    } else {
      paintTile(cell, type, 'cell', extra + (sealed ? ' sealed' : frosted ? ' deep-frost' : ''));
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
  fighter.board.classList.toggle('frozen', frozen);
  fighter.board.classList.toggle('paralyzed', paralyzed);
  fighter.slot.classList.toggle('frozen', frozen);
  fighter.slot.classList.toggle('paralyzed', paralyzed);
  const meter = get(id + '-meter');
  meter.max = fighter.peakHp;
  meter.value = fighter.hp;
  const hpLabel = fighter.hp + ' HP';
  if (get(id + '-hp').textContent !== hpLabel) get(id + '-hp').textContent = hpLabel;
  const countdown = (label, until) => label + ' ' + (Math.ceil((until - time) / 100) / 10).toFixed(1) + 's';
  const conditions = [frozen && countdown('Frozen', fighter.frozenUntil), paralyzed && countdown('Paralyzed', fighter.paralyzedUntil), hazard && countdown(HAZARDS[hazard.kind].label, hazard.until)].filter(Boolean).join(' · ');
  const conditionLabel = get(id + '-conditions');
  if (conditionLabel.textContent !== conditions) conditionLabel.textContent = conditions;

  const recentDamage = fighter.damage && time - fighter.damage.at < 520;
  const trailHp = recentDamage ? Math.min(fighter.peakHp, fighter.hp - fighter.damage.amount) : fighter.hp;
  const track = get(id + '-health-track');
  track.style.setProperty('--hp', (100 * fighter.hp / fighter.peakHp) + '%');
  track.style.setProperty('--trail', (100 * trailHp / fighter.peakHp) + '%');
  track.classList.toggle('recovering', Boolean(fighter.healing && time - fighter.healing.at < 520));

  const status = get(id + '-status');
  if (status.textContent !== fighter.status) status.textContent = fighter.status;
  status.classList.toggle('special-ready', fighter.combo >= SPECIAL_COMBO && Boolean(fighter.action || fighter.groups.length));
}

function updateControls() {
  battlefield.classList.toggle('paused', state === 'paused');
  pause.disabled = state !== 'playing' && state !== 'paused';
  pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
  characterPicker.disabled = state === 'playing' || state === 'paused';
  characterPicker.hidden = characterPicker.disabled;
  controls.forEach(button => { button.disabled = state !== 'playing'; });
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
  battlefield.classList.toggle('restored', completed);
  get('chapter-card').hidden = state === 'playing' || state === 'paused';
  get('chapter-title').textContent = completed && levelIndex === LEVELS.length - 1 ? 'The Valley Rekindled' : chapter.title;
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
  if (state === 'over' && roundWon) {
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

function togglePause() {
  if (state !== 'playing' && state !== 'paused') return;
  state = state === 'playing' ? 'paused' : 'playing';
  lastFrame = null;
  message.textContent = state === 'paused' ? 'Paused' : 'Duel in progress';
  updateControls();
}

function handleAction(action) {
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
  return time < aftermathEndsAt(fighter) || (feedback && time - feedback.at < (feedback.special ? SPECIAL_AFTERGLOW : 650));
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
  renderDuel();
});

controls.forEach(button => button.addEventListener('click', () => handleAction(button.dataset.action)));
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'cycle', ArrowDown: 'down', ' ': 'drop' };
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input, select')) return;
  if (event.key.toLowerCase() === 'p' && !event.repeat) togglePause();
  if (!Object.hasOwn(keys, event.key) || state !== 'playing') return;
  if (event.key === ' ' && event.target.matches('button') && !controls.includes(event.target)) return;
  event.preventDefault();
  if (!event.repeat || ['left', 'right', 'down'].includes(keys[event.key])) handleAction(keys[event.key]);
});

resetRound('ready');
requestAnimationFrame(frame);
