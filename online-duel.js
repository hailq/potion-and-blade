'use strict';

const rules = require('./rules');
const { WIDTH, HEIGHT, FALL, MAX_HP, SPECIAL_COMBO, canPlace, landingRow, put, findGroups, clearGroups, cycle, matchEffect, BOLT_SPECIAL_IMPACT, BOLT_SPECIAL_COOLDOWN, EMBER_PHASE_HP, PVP_FIGHTERS, ELEMENTAL_STATUS, controlDuration, FROST_LINE, chooseSealColumns, createHazard, isVeilRevealed } = rules;
const { fallMultiplier, adjustedDamage, adjustedHealing, fighterActionTiming, applyCounter } = rules;
const FIGHTER_IDS = new Set(Object.keys(PVP_FIGHTERS));
const ACTIONS = new Set(['left', 'right', 'cycle', 'down', 'drop']);
const PIECE_TYPES = ['potion', 'sword', 'arrow', 'element'];
const SPECIAL_NAMES = {
  potion: 'Second Sunrise', sword: 'Mooncleaver', arrow: 'Starfall Volley',
  fire: 'Dragonfall', snow: 'Whiteout', lightning: 'Thunder Crown',
};
const CLEAR_DELAY = 245;
const { fire, lightning } = ELEMENTAL_STATUS;

const SPAWN_X = Math.floor((WIDTH - 1) / 2);

function finisher(type, combo) {
  const multiplier = combo / SPECIAL_COMBO;
  return {
    type,
    special: true,
    name: SPECIAL_NAMES[type],
    healing: type === 'potion' ? 12 * combo : 0,
    damage: type === 'potion' ? 0 : type === 'fire' ? Math.round(25 * multiplier) : 5 * combo,
    duration: type === 'fire' ? fire.duration : controlDuration(type, combo),
  };
}

function fighter(character) {
  return {
    character, element: PVP_FIGHTERS[character].element, grid: Array(WIDTH * HEIGHT).fill(null), hp: MAX_HP, index: 0,
    piece: null, fall: 0, inputAt: 0, frozenUntil: 0, paralyzedUntil: 0, burningUntil: 0,
    hazard: null, thawPending: false, boardWaitingForAction: false, specialReadyAt: 0, forgeFlared: false, clock: 0, action: null, moves: [], pending: null, combo: 0, lastMatch: null, toppedOut: false,
    feedback: null, damage: null, healing: null, burnAt: null, frostAt: null, stunAt: null,
  };
}

class OnlineDuel {
  constructor(characters, random = Math.random) {
    this.random = random;
    this.sequence = [];
    this.time = 0;
    this.result = null;
    this.impactId = 0;
    this.fighters = characters.map(fighter);
    for (const side of this.fighters) this.spawn(side);
  }

  pieceAt(index, element) {
    while (this.sequence.length <= index) {
      this.sequence.push(Array.from({ length: 3 }, () => PIECE_TYPES[Math.floor(this.random() * PIECE_TYPES.length)]));
    }
    return this.sequence[index].map(type => type === 'element' ? element : type);
  }

  spawn(side) {
    if (!canPlace(side.grid, SPAWN_X, 0)) {
      side.toppedOut = true;
      return;
    }
    side.piece = { x: SPAWN_X, y: 0, blocks: this.pieceAt(side.index++, side.element) };
    side.fall = 0;
  }

  activeHazard(side) {
    return side.hazard?.until > this.time ? side.hazard : null;
  }

  matchLimit(side) {
    return this.activeHazard(side)?.kind === 'frost' ? FROST_LINE : HEIGHT;
  }

  landingLimit(side) {
    const hazard = this.activeHazard(side);
    return hazard?.kind === 'frost' && hazard.fallingPiece !== side.piece ? FROST_LINE : HEIGHT;
  }

  sealed(side) {
    const hazard = this.activeHazard(side);
    return hazard?.kind === 'seal' && hazard.cells.has(side.piece.x);
  }

  isBurning(side) {
    return side.burnAt !== null && this.time >= side.burnAt + fire.delay && this.time < side.burningUntil;
  }

  canQueueSpecial(side) {
    return this.time >= side.specialReadyAt &&
      (side.character !== 'bolt-bot' || (!side.action?.boltCharge && !side.moves.some(move => move.special)));
  }

  scan(side) {
    const limit = this.matchLimit(side);
    if (side.thawPending && limit === HEIGHT) {
      clearGroups(side.grid, []);
      side.thawPending = false;
    }
    const groups = findGroups(side.grid, limit);
    if (groups.length) {
      side.pending = { groups, at: this.time + CLEAR_DELAY };
    } else if (side.combo >= SPECIAL_COMBO && side.lastMatch && this.canQueueSpecial(side)) {
      side.pending = null;
      const special = finisher(side.lastMatch, side.combo);
      side.lastMatch = null;
      this.queueMoves(side, [special]);
      if (this.isBurning(side)) this.spawn(side);
      else side.boardWaitingForAction = true;
    } else {
      side.pending = null;
      this.spawn(side);
    }
  }

  lock(side) {
    const { blocks, x, y } = side.piece;
    put(side.grid, blocks, x, y);
    side.piece = null;
    side.combo = 0;
    side.lastMatch = null;
    this.scan(side);
  }

  lower(side) {
    if (canPlace(side.grid, side.piece.x, side.piece.y + 1, this.landingLimit(side))) side.piece.y++;
    else if (!this.sealed(side)) this.lock(side);
  }

  input(seat, action) {
    const side = this.fighters[seat];
    if (this.result || !ACTIONS.has(action) || !side?.piece || this.time < side.frozenUntil || this.time < side.inputAt) return false;
    const { piece, grid } = side;
    side.inputAt = this.time + (this.time < side.paralyzedUntil ? lightning.inputDelay : 26);
    if (action === 'cycle') cycle(piece.blocks);
    if (action === 'left' && canPlace(grid, piece.x - 1, piece.y)) piece.x--;
    if (action === 'right' && canPlace(grid, piece.x + 1, piece.y)) piece.x++;
    if (action === 'down') {
      this.lower(side);
      side.fall = 0;
    }
    if (action === 'drop' && !this.sealed(side)) {
      piece.y = landingRow(grid, piece.x, piece.y, this.landingLimit(side));
      this.lock(side);
    }
    this.checkResult();
    return true;
  }

  resolve(side) {
    const { groups } = side.pending;
    side.pending = null;
    side.combo++;
    side.lastMatch = groups.at(-1).type;
    this.queueMoves(side, groups.map(group => matchEffect(group, side.combo)));
    clearGroups(side.grid, groups, this.matchLimit(side));
    if (this.isBurning(side)) this.scan(side);
    else side.boardWaitingForAction = true;
  }

  queueMoves(side, moves) {
    side.moves.push(...moves);
    if (!side.action) this.startMove(side);
  }

  startMove(side) {
    const move = side.moves.shift();
    const boltCharge = Boolean(move?.special && side.character === 'bolt-bot');
    side.action = move ? {
      ...move, ...fighterActionTiming(move, side.character, boltCharge ? BOLT_SPECIAL_IMPACT : undefined),
      startedAt: side.clock, landed: false, boltCharge,
    } : null;
    if (move?.special && PVP_FIGHTERS[side.character].hazard === 'seal') {
      const target = this.fighters.find(fighter => fighter !== side);
      side.action.sealColumns = [...chooseSealColumns(target.piece?.x, SPAWN_X, this.random)];
    }
  }

  advanceMove(side) {
    const action = side.action;
    if (!action) return [];
    const elapsed = side.clock - action.startedAt;
    if (!action.landed && elapsed >= action.impactAt) {
      action.landed = true;
      if (action.boltCharge) side.specialReadyAt = this.time + BOLT_SPECIAL_COOLDOWN;
      return [action];
    }
    if (elapsed >= action.endsAt) {
      this.startMove(side);
      if (!side.action && side.boardWaitingForAction) {
        side.boardWaitingForAction = false;
        this.scan(side);
      }
    }
    return [];
  }

  advance(delta) {
    if (this.result) return;
    const frameStart = this.time;
    this.time += delta;
    const effects = this.fighters.map(side => {
      if (side.frozenUntil > this.time) {
        if (side.pending) side.pending.at += delta;
        return [];
      }
      const start = Math.max(frameStart, side.frozenUntil);
      const slowed = Math.max(0, Math.min(this.time, side.paralyzedUntil) - start);
      const slowedDelay = slowed * lightning.slowdown;
      const elapsed = this.time - start - slowedDelay;
      side.clock += elapsed;
      if (side.boardWaitingForAction && this.isBurning(side)) {
        side.boardWaitingForAction = false;
        this.scan(side);
      } else if (side.pending) {
        side.pending.at += start - frameStart + slowedDelay;
        if (this.time >= side.pending.at) this.resolve(side);
      } else if (side.piece) {
        const burnStart = Math.max(start, (side.burnAt ?? 0) + fire.delay);
        const burned = Math.max(0, Math.min(this.time, side.burningUntil) - burnStart);
        const overlap = Math.max(0, Math.min(this.time, side.burningUntil, side.paralyzedUntil) - burnStart);
        side.fall += fallMultiplier(this.time) * (elapsed + (burned - overlap * lightning.slowdown) * (fire.fallMultiplier - 1));
        while (side.piece && side.fall >= FALL) {
          side.fall -= FALL;
          this.lower(side);
        }
      }
      return this.advanceMove(side);
    });

    for (const [seat, impacts] of effects.entries()) {
      const kind = PVP_FIGHTERS[this.fighters[seat].character].hazard;
      const special = kind && impacts.find(impact => impact.special);
      if (!special) continue;
      const target = this.fighters[1 - seat];
      const seals = special.sealColumns && new Set(special.sealColumns);
      target.hazard = createHazard(kind, this.time, target.piece, SPAWN_X, seals, this.random);
      if (kind === 'frost') {
        target.thawPending = true;
        if (target.pending) this.scan(target);
      }
    }

    for (const [seat, impacts] of effects.entries()) {
      const side = this.fighters[seat];
      const potion = impacts.find(impact => impact.healing);
      if (!potion) continue;
      const healing = Math.min(adjustedHealing(potion, side, this.time), MAX_HP - side.hp);
      side.hp += healing;
      this.showImpact(side, potion, healing);
    }
    for (const [seat, impacts] of effects.entries()) {
      const target = this.fighters[1 - seat];
      const attacks = impacts.filter(impact => impact.damage);
      if (!attacks.length) continue;
      const damage = Math.min(target.hp, attacks.reduce((amount, attack) => amount + adjustedDamage(attack, this.fighters[seat], target, this.time), 0));
      target.hp -= damage;
      if (target.character === 'ember-drake' && target.hp > 0 && target.hp <= EMBER_PHASE_HP) target.forgeFlared = true;
      const hit = attacks.at(-1);
      this.showImpact(target, hit, -damage);
      if (hit.special && hit.type === 'snow') target.frozenUntil = Math.max(target.frozenUntil, this.time + hit.duration);
      if (hit.special && hit.type === 'lightning') target.paralyzedUntil = Math.max(target.paralyzedUntil, this.time + hit.duration);
      if (hit.special && hit.type === 'fire') target.burningUntil = Math.max(target.burningUntil, this.time + fire.delay + hit.duration);
    }
    for (const [seat, impacts] of effects.entries()) {
      const side = this.fighters[seat];
      for (const impact of impacts) {
        const label = applyCounter(impact, side, this.fighters[1 - seat], this.time, 'burningUntil');
        if (label) side.counter = { label, until: this.time + 1800 };
      }
    }
    this.checkResult();
  }

  showImpact(side, effect, amount) {
    side.feedback = { id: ++this.impactId, at: this.time, type: effect.type, special: Boolean(effect.special), amount };
    side[effect.type === 'potion' ? 'healing' : 'damage'] = side.feedback;
    if (effect.special && effect.type === 'fire') side.burnAt = this.time;
    if (effect.special && effect.type === 'snow') side.frostAt = this.time;
    if (effect.special && effect.type === 'lightning') side.stunAt = this.time;
  }

  checkResult() {
    const lost = this.fighters.map(side => side.hp === 0 || side.toppedOut);
    if (!lost.some(Boolean)) return;
    if (lost.every(Boolean)) {
      this.result = { winner: null };
      return;
    }
    const loser = lost[0] ? 0 : 1;
    this.result = { winner: 1 - loser, reason: this.fighters[loser].toppedOut ? 'topout' : 'ko' };
  }

  snapshot(viewerSeat) {
    return {
      time: this.time,
      result: this.result,
      fighters: this.fighters.map((side, seat) => {
        const hazard = this.activeHazard(side);
        const masked = viewerSeat === seat && hazard?.kind === 'veil' && !isVeilRevealed(hazard, this.time);
        const grid = masked ? side.grid.map((type, index) => type && hazard.cells.has(index) ? '?' : type) : side.grid;
        const piece = masked && side.piece ? {
          ...side.piece,
          blocks: side.piece.blocks.map((type, offset) =>
            hazard.cells.has((side.piece.y + offset) * WIDTH + side.piece.x) ? '?' : type),
        } : side.piece;
        return {
          character: side.character, element: side.element, grid, hp: side.hp, combo: side.combo,
          piece, pieceId: side.index, next: this.pieceAt(side.index, side.element),
          clearing: side.pending?.groups?.flatMap(group => [...group.cells]) ?? [],
          clock: side.clock, action: side.action, forgeFlared: side.forgeFlared, specialReady: this.canQueueSpecial(side),
          hazard: hazard ? { kind: hazard.kind, until: hazard.until, cells: [...hazard.cells], masked } : null,
          landingLimit: this.landingLimit(side),
          burnAt: side.burnAt, frostAt: side.frostAt, stunAt: side.stunAt,
          frozenUntil: side.frozenUntil, paralyzedUntil: side.paralyzedUntil, burningUntil: side.burningUntil,
          counter: side.counter, feedback: side.feedback, damage: side.damage, healing: side.healing,
        };
      }),
    };
  }

}

module.exports = { OnlineDuel, FIGHTER_IDS, ACTIONS };
