'use strict';

(() => {
  const { ACTION_IMPACT, ACTION_END, isElementalSpecial, ELEMENTAL_STATUS } = globalThis.PotionRules;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const ACTION_WINDUP = 125;
  const SPECIAL_WINDUP = 200;
  const SPECIAL_AFTERGLOW = 1450;
  const ELEMENTAL_AFTERGLOW = 1900;
  const BLIZZARD_VISUAL_LENGTH = 4100;
  const ICE_CRACK_LENGTH = 550;
  const ICE_SHATTER_LENGTH = 700;
  const SKY_STRIKE_VISUAL_LENGTH = 1300;
  const BOARD_BOLTS_VISUAL_LENGTH = 1750;
  const LIGHTNING_FLASH_LENGTH = 240;
  const LIGHTNING_RELEASE_LENGTH = 700;
  const AFTERMATH_DELAY = ELEMENTAL_STATUS.fire.delay;

  function createCombatView(board, slot, battlefield) {
    const blizzard = document.createElement('div');
    blizzard.className = 'special-blizzard';
    blizzard.hidden = true;
    const electricField = document.createElement('div');
    electricField.className = 'electric-field';
    electricField.hidden = true;
    const boardBolts = document.createElement('div');
    boardBolts.className = 'board-bolts';
    electricField.append(boardBolts);
    board.append(blizzard, electricField);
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
    return { slot, sprite, aftermath, iceShards, releaseSparks, prop, flash, blizzard, skyStrike, electricField, boardBolts, charge, burst, damageNumber, healNumber };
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

  function specialAfterglow(effect) {
    return isElementalSpecial(effect) ? ELEMENTAL_AFTERGLOW : SPECIAL_AFTERGLOW;
  }

  function avatarPose(fighter, source, target) {
    const action = fighter.action?.interrupted ? null : fighter.action;
    const elapsed = action ? fighter.clock - action.startedAt : 0;
    const type = action?.type;
    const direction = Math.sign(target.x - source.x);
    const windup = action?.special ? SPECIAL_WINDUP : ACTION_WINDUP;
    const impactAt = action?.impactAt ?? ACTION_IMPACT;
    const endsAt = action?.endsAt ?? ACTION_END;
    const approach = Math.min(1, Math.max(0, (elapsed - windup) / (impactAt - windup)));
    const retreat = Math.min(1, Math.max(0, (elapsed - impactAt) / (endsAt - impactAt)));
    const swordReach = (target.x - source.x) - direction * target.size * 0.55;
    const reduced = motionPreference.matches;
    const dash = !reduced && type === 'sword' && !action.special ? swordReach * approach * (1 - retreat) : 0;
    const lift = !reduced && type === 'potion' ? -Math.sin(approach * Math.PI / 2) * (1 - retreat) * 5 : 0;
    return { action, elapsed, type, direction, windup, impactAt, approach, retreat, dash, lift };
  }

  function renderAvatar(fighter, source, target, pose, time, victory) {
    const { feedback, sprite, prop, flash, damage, healing, damageNumber, healNumber } = fighter;
    const { action, elapsed, type, direction, windup, impactAt, approach, retreat, dash, lift } = pose;
    const reduced = motionPreference.matches;
    const hit = damage && time - damage.at < 150;
    const tilt = type === 'potion' ? direction * -12 * approach * (1 - retreat) : hit ? -direction * 10 : 0;
    sprite.style.transform = reduced ? '' : 'translate(' + dash + 'px,' + lift + 'px) rotate(' + tilt + 'deg)';
    for (const effect of [fighter.aftermath, fighter.iceShards, fighter.releaseSparks]) {
      effect.style.translate = dash + 'px ' + lift + 'px';
    }
    sprite.classList.toggle('hit', Boolean(hit));
    sprite.classList.toggle('healed', Boolean(healing && time - healing.at < 650));
    sprite.classList.toggle('casting', Boolean(type));
    sprite.classList.toggle('low-health', fighter.hp > 0 && fighter.hp <= 25);
    sprite.classList.toggle('victory', victory);

    prop.hidden = !type || (elapsed > impactAt + (action.special ? 140 : 70) && type !== 'potion');
    if (!prop.hidden) {
      const potion = type === 'potion';
      let flight = approach;
      if (potion) flight = 0;
      else if (type === 'sword' && !action.special) flight = Math.max(0, (approach - .75) / .25);
      else if (action.special && type === 'lightning') flight = elapsed >= impactAt ? 1 : 0;
      if (reduced && !potion) flight = elapsed >= impactAt ? 1 : 0;
      const arc = type === 'arrow' ? -source.size * 0.65 * Math.sin(approach * Math.PI) : 0;
      const fireArc = action.special && type === 'fire' ? -source.size * 0.75 * Math.sin(Math.PI * approach) : 0;
      const handX = source.x + direction * source.size * 0.3;
      const handY = source.y + (potion ? source.size * (0.22 - 0.42 * approach) : 0);
      const x = handX + (target.x - handX) * flight;
      const y = handY + (target.y - handY) * flight + (reduced ? 0 : arc + fireArc);
      prop.className = 'battle-prop ' + type + (action.special ? ' special' : type === 'arrow' && elapsed < windup ? ' drawing' : '');
      prop.style.setProperty('--facing', direction);
      prop.style.setProperty('--angle', (potion ? direction * -55 * approach : direction * (type === 'sword' ? 25 + 85 * approach : type === 'arrow' ? 41 : 0)) + 'deg');
      prop.style.left = x + 'px';
      prop.style.top = y + 'px';
      prop.style.opacity = potion ? 1 - retreat : 1;
      prop.style.scale = action.special && !reduced ? 0.65 + approach * 0.65 : 1;
    }

    const age = feedback ? time - feedback.at : Infinity;
    const burstDuration = isElementalSpecial(feedback) ? 1050 : feedback?.special ? 740 : feedback?.type === 'potion' ? 650 : 260;
    flash.hidden = age >= burstDuration;
    if (!flash.hidden) {
      flash.className = 'impact-flash ' + feedback.type + (feedback.special ? ' special' : '');
      flash.style.left = source.x + 'px';
      flash.style.top = source.y + 'px';
      flash.style.opacity = 1 - age / burstDuration;
      flash.style.scale = reduced ? '1' : 0.65 + age / (feedback.special ? 200 : 240);
    }
    renderSpecial(fighter, source, elapsed, age);
    renderAftermath(fighter, time);
    renderElementalSpectacle(fighter, source, time);
    renderNumber(damageNumber, damage, source, time, healing && time - healing.at < 650 ? 16 : 0);
    renderNumber(healNumber, healing, source, time, 0);
  }

  function aftermathEndsAt(fighter) {
    const iceEndsAt = fighter.frostAt === -Infinity ? 0 : fighter.frozenUntil + ICE_SHATTER_LENGTH;
    const sparksEndAt = fighter.stunAt === -Infinity ? 0 : fighter.paralyzedUntil + LIGHTNING_RELEASE_LENGTH;
    return Math.max(fighter.burnAt === -Infinity ? 0 : fighter.burnAt + AFTERMATH_DELAY + fighter.burnVisualLength, iceEndsAt, sparksEndAt);
  }

  function renderAftermath(fighter, time) {
    const { aftermath, iceShards, releaseSparks, burnAt, frostAt, stunAt, frozenUntil, paralyzedUntil } = fighter;
    const iced = time >= frostAt + AFTERMATH_DELAY && time < frozenUntil;
    const thawAge = time - frozenUntil;

    aftermath.classList.toggle('burning', time >= burnAt + AFTERMATH_DELAY && time < burnAt + AFTERMATH_DELAY + fighter.burnVisualLength);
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

  function renderElementalSpectacle(fighter, source, time) {
    const { blizzard, skyStrike, electricField, boardBolts, frostAt, stunAt, frozenUntil, paralyzedUntil } = fighter;
    const snowAge = time - frostAt;
    const blizzardLength = Math.min(BLIZZARD_VISUAL_LENGTH, frozenUntil - frostAt);
    blizzard.hidden = snowAge < 0 || snowAge >= blizzardLength;
    if (!blizzard.hidden) {
      blizzard.style.opacity = Math.min(1, (blizzardLength - snowAge) / Math.min(1050, blizzardLength / 3));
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

  function renderNumber(element, feedback, source, time, offset) {
    const age = feedback ? time - feedback.at : Infinity;
    element.hidden = age >= 650 || (feedback.amount === 0 && feedback.type !== 'potion');
    if (element.hidden) return;
    const { amount } = feedback;
    element.className = 'hp-float' + (feedback.type === 'potion' ? ' healing' : '');
    element.textContent = amount === 0 ? 'Full HP' : (amount > 0 ? '+' + amount : '−' + Math.abs(amount)) + ' HP';
    element.style.left = source.x + 'px';
    element.style.top = source.y - source.size * 0.27 + offset - (motionPreference.matches ? 0 : age * 0.045) + 'px';
    element.style.opacity = Math.min(1, (650 - age) / 160);
  }

  function renderCombat(battlefield, fighters, time, victor = null) {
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
    // Resolve both movements before aiming either fighter's attack.
    const poses = fighters.map((fighter, index) => avatarPose(fighter, positions[index], positions[1 - index]));
    const movingPositions = positions.map((position, index) => ({
      ...position,
      x: position.x + poses[index].dash,
      y: position.y + poses[index].lift,
    }));
    fighters.forEach((fighter, index) => renderAvatar(
      fighter, movingPositions[index], movingPositions[1 - index], poses[index], time, fighter === victor,
    ));
  }

  globalThis.PotionCombat = { AFTERMATH_DELAY, createCombatView, renderCombat, aftermathEndsAt, specialAfterglow };
})();
