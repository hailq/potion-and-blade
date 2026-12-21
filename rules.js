'use strict';

(() => {
  const WIDTH = 8;
  const HEIGHT = 14;
  const FALL = 620;
  const MAX_HP = 250;
  const SPECIAL_COMBO = 3;
  const TYPES = {
    potion: { healing: 10, damage: 0 },
    sword: { healing: 0, damage: 15 },
    fire: { healing: 0, damage: 10 },
    arrow: { healing: 0, damage: 5 },
    snow: { healing: 0, damage: 10 },
    lightning: { healing: 0, damage: 10 },
  };
  const directions = [[1, 0], [0, 1], [1, 1], [-1, 1]];

  function canPlace(grid, x, y, height = HEIGHT) {
    if (x < 0 || x >= WIDTH || y < 0 || y + 2 >= height) return false;
    return [0, 1, 2].every(offset => !grid[(y + offset) * WIDTH + x]);
  }

  function landingRow(grid, x, y, height = HEIGHT) {
    while (canPlace(grid, x, y + 1, height)) y++;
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
      diagonal: [...cells].some(index => {
        const x = index % WIDTH;
        return [-1, 1].some(dx => x + 2 * dx >= 0 && x + 2 * dx < WIDTH &&
          cells.has(index + WIDTH + dx) && cells.has(index + 2 * (WIDTH + dx)));
      }),
      healing: Math.round(healing * sizePercent * comboPercent / 10000),
      damage: Math.round(damage * sizePercent * comboPercent / 10000),
    };
  }

  const ACTION_IMPACT = 460;
  const ACTION_END = 720;
  const SPECIAL_IMPACT = 700;
  const BOLT_SPECIAL_IMPACT = 1050;
  const BOLT_SPECIAL_COOLDOWN = 2000;
  const EMBER_PHASE_HP = 125;
  const SPECIAL_END = 1100;
  const ELEMENTAL_IMPACT = 900;
  const ELEMENTAL_END = 1450;

  function isElementalSpecial(action) {
    return action?.special && ['fire', 'snow', 'lightning'].includes(action.type);
  }

  function actionTiming(move, customImpact) {
    if (!move.special) return { impactAt: ACTION_IMPACT, endsAt: ACTION_END };
    if (customImpact !== undefined) return { impactAt: customImpact, endsAt: customImpact + ELEMENTAL_END - ELEMENTAL_IMPACT };
    if (isElementalSpecial(move)) return { impactAt: ELEMENTAL_IMPACT, endsAt: ELEMENTAL_END };
    return { impactAt: SPECIAL_IMPACT, endsAt: SPECIAL_END };
  }

  const ELEMENTAL_STATUS = {
    snow: { duration: 5300 },
    lightning: { duration: 8850, slowdown: 0.5, inputDelay: 300 },
    fire: { duration: 6550, fallMultiplier: 3.5, delay: 500 },
  };

  function controlDuration(type, combo) {
    const base = type === 'snow' || type === 'lightning' ? ELEMENTAL_STATUS[type].duration : 0;
    return Math.round(base * combo / SPECIAL_COMBO);
  }

  const FROST_LINE = HEIGHT - 5;
  const HAZARDS = {
    seal: { label: 'Columns sealed', duration: 10300 },
    frost: { label: 'Bottom rows frozen', duration: 11200 },
    veil: { label: 'Tiles concealed', duration: 9000, revealLength: 1100, patchWidth: 3, patchHeight: 4 },
  };

  function chooseSealColumns(activeColumn, spawnColumn, random = Math.random) {
    const columns = Array.from({ length: WIDTH }, (_, x) => x)
      .filter(x => x !== spawnColumn && x !== activeColumn);
    const first = columns.splice(Math.floor(random() * columns.length), 1)[0];
    return new Set([first, columns[Math.floor(random() * columns.length)]]);
  }

  function createHazard(kind, time, piece, spawnColumn, sealColumns, random = Math.random) {
    const hazard = { kind, until: time + HAZARDS[kind].duration, cells: new Set() };
    if (kind === 'seal') {
      hazard.cells = sealColumns ?? chooseSealColumns(piece?.x, spawnColumn, random);
    } else if (kind === 'veil') {
      const { patchWidth, patchHeight } = HAZARDS.veil;
      const halfWidth = WIDTH / 2;
      for (const startX of [0, halfWidth]) {
        const x = startX + Math.floor(random() * (halfWidth - patchWidth + 1));
        const y = HEIGHT - patchHeight - Math.floor(random() * 5);
        for (let row = y; row < y + patchHeight; row++) {
          for (let column = x; column < x + patchWidth; column++) {
            hazard.cells.add(row * WIDTH + column);
          }
        }
      }
    } else if (kind === 'frost') {
      hazard.fallingPiece = piece && piece.y + piece.blocks.length > FROST_LINE ? piece : null;
    }
    return hazard;
  }

  function isVeilRevealed(hazard, time) {
    if (hazard?.kind !== 'veil') return false;
    const { duration, revealLength } = HAZARDS.veil;
    const concealedTime = (duration - revealLength) / 2;
    const remaining = hazard.until - time;
    return remaining <= duration - concealedTime && remaining > concealedTime;
  }

  const DUEL_ARENAS = {
    robot: 'Bolt Workshop', witch: 'Moonlit Grove', warden: 'The Iron Gate',
    golem: 'Glacier Stair', moth: 'Lantern Hollow', dragon: 'Ember Forge',
    meadow: 'Clover Meadow', carnival: 'Jelly Carnival', clouds: 'Cloudtop Picnic',
  };

  function normalizePlayerName(value) {
    if (typeof value !== 'string') return null;
    const name = value.normalize('NFC').trim();
    return name && [...name].length <= 24 && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name) ? name : null;
  }

  const PVP_FIGHTERS = {
    'storm-knight': { name: 'Storm Knight', sprite: 'knight', nativeFacing: 1, element: 'lightning', accent: '#ffe285' },
    'ember-drake': { name: 'Ember Drake', sprite: 'dragon', nativeFacing: -1, element: 'fire', accent: '#ffb46d' },
    'frost-witch': { name: 'Frost Witch', sprite: 'witch', nativeFacing: -1, element: 'snow', accent: '#a4eaff' },
    'bolt-bot': { name: 'Bolt Bot', sprite: 'robot', nativeFacing: -1, element: 'lightning', accent: '#f7a6d6' },
    'hex-witch': { name: 'Hex Witch', sprite: 'witch', nativeFacing: -1, element: 'snow', accent: '#c6a7ff' },
    'iron-warden': { name: 'Iron Warden', sprite: 'warden', nativeFacing: -1, element: 'lightning', accent: '#ffad86', hazard: 'seal' },
    'rime-golem': { name: 'Rime Golem', sprite: 'golem', nativeFacing: -1, element: 'snow', accent: '#8aeaff', hazard: 'frost' },
    'veil-moth': { name: 'Veil Moth', sprite: 'moth', nativeFacing: 0, element: 'fire', accent: '#e9a8ff', hazard: 'veil' },
  };

  const SUDDEN_DEATH = 180000;
  function fallMultiplier(time) {
    return [1, 1.15, 1.3, 1.5, 1.75, 1.75, 2][Math.min(6, Math.floor(time / 30000))];
  }

  function battlePace(time) {
    return (time >= SUDDEN_DEATH ? 'Sudden death · ' : '') + fallMultiplier(time) + '× drop' +
      (time >= SUDDEN_DEATH ? ' · +25% damage · ½ healing' : '');
  }

  function adjustedDamage(impact, attacker, target, time) {
    let multiplier = time >= SUDDEN_DEATH ? 1.25 : 1;
    const type = impact.type;
    if (attacker.character === 'storm-knight' && type === 'sword') multiplier *= 1.15;
    if (attacker.character === 'frost-witch' && type === 'snow') multiplier *= 1.2;
    if (attacker.character === 'ember-drake' && type === 'fire' && attacker.hp <= EMBER_PHASE_HP) multiplier *= 1.25;
    if (attacker.character === 'veil-moth' && impact.diagonal) multiplier *= 1.25;
    if (target.character === 'iron-warden' && type === 'sword') multiplier *= .8;
    if (target.character === 'rime-golem' && type === 'arrow') multiplier *= .8;
    return Math.round(impact.damage * multiplier);
  }

  function adjustedHealing(impact, fighter, time) {
    return Math.round(impact.healing * (fighter.character === 'hex-witch' ? 1.25 : 1) * (time >= SUDDEN_DEATH ? .5 : 1));
  }

  function fighterActionTiming(move, character, customImpact) {
    const timing = actionTiming(move, customImpact);
    if (character !== 'bolt-bot') return timing;
    const impactAt = customImpact ?? Math.round(timing.impactAt * .8);
    return { impactAt, endsAt: impactAt + Math.round((timing.endsAt - timing.impactAt) * .8) };
  }

  function applyCounter(impact, fighter, rival, time, burnKey) {
    const hazard = fighter.hazard;
    const burning = fighter[burnKey] > time;
    if (burning && (impact.type === 'potion' || impact.type === 'snow')) {
      fighter[burnKey] = impact.type === 'snow' ? time : Math.max(time, fighter[burnKey] - 2000);
      return impact.type === 'snow' ? 'Flames extinguished' : 'Burn shortened';
    }
    if (hazard?.until > time && impact.type === 'sword' && hazard.kind === 'seal') {
      hazard.cells.delete(hazard.cells.has(fighter.piece?.x) ? fighter.piece.x : hazard.cells.values().next().value);
      if (!hazard.cells.size) hazard.until = time;
      return 'Column unsealed';
    }
    if (hazard?.until > time && impact.type === 'fire' && hazard.kind === 'frost') {
      hazard.until = Math.max(time, hazard.until - 3000);
      return 'Bottom frost shortened';
    }
    if (impact.type === 'lightning' && rival.action?.special && !rival.action.landed) {
      rival.action.landed = true;
      rival.action.interrupted = true;
      rival.action.endsAt = Math.min(rival.action.endsAt, rival.clock - rival.action.startedAt + 250);
      if (rival.action.boltCharge) rival.specialReadyAt = time + BOLT_SPECIAL_COOLDOWN;
      return 'Special interrupted';
    }
    return '';
  }

  const rules = { SUDDEN_DEATH, fallMultiplier, battlePace, adjustedDamage, adjustedHealing, fighterActionTiming, applyCounter, WIDTH, HEIGHT, FALL, MAX_HP, SPECIAL_COMBO, canPlace, landingRow, put, findGroups, clearGroups, cycle, matchEffect, ACTION_IMPACT, ACTION_END, ELEMENTAL_IMPACT, ELEMENTAL_END, BOLT_SPECIAL_IMPACT, BOLT_SPECIAL_COOLDOWN, EMBER_PHASE_HP, isElementalSpecial, actionTiming, PVP_FIGHTERS, DUEL_ARENAS, normalizePlayerName, ELEMENTAL_STATUS, controlDuration, FROST_LINE, HAZARDS, chooseSealColumns, createHazard, isVeilRevealed };
  if (typeof module !== 'undefined') module.exports = rules;
  else globalThis.PotionRules = rules;
})();
