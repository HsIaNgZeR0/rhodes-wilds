// 戰鬥規則：純數值與幾何，方便驗證走位、連擊與破勢。
export function inArc(source, target, angle, radius, arc) {
  const dx = target.x - source.x, dy = target.y - source.y;
  if (Math.hypot(dx, dy) > radius) return false;
  return Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))) <= arc / 2;
}
export function attackBeat(player, now, interval, heavy = false) {
  const step = now <= (player.comboUntil || 0) ? (player.combo || 0) % 3 + 1 : 1;
  player.combo = step; player.comboUntil = now + Math.max(1.2, interval * 1.8);
  const counter = (player.counterUntil || 0) > now;
  player.counterUntil = 0;
  return { step, counter, mult: [0, .9, 1, 1.65][step] * (counter ? 1.5 : 1), impact: (step === 3 ? 48 : 14) * (heavy ? 1.5 : 1) + (counter ? 40 : 0), pierce: step === 3 ? 1 : 0 };
}
export function enemyStyle(E) {
  const heavy = !E.range && E.def >= 2, caster = E.t === 'caster';
  return { heavy, caster, flank: !E.range && (E.fast || E.spd >= 140), wind: heavy ? .85 : caster ? .8 : E.range ? .6 : E.fast ? .4 : .55, recovery: heavy ? 1.1 : E.range ? .65 : .5, arc: heavy ? 2.4 : 1.8 };
}
export function applyPressure(enemy, amount, now) {
  if (enemy.E.animal || (enemy.brokenUntil || 0) > now) return false;
  enemy.pressure = (enemy.pressure || 0) + amount; enemy.pressureAt = now;
  if (enemy.pressure < enemy.poise) return false;
  enemy.pressure = 0; enemy.brokenUntil = now + 2.4;
  enemy.stun = Math.max(enemy.stun || 0, enemy.boss ? .65 : 1.1);
  enemy.state = 'recover'; enemy.recoverT = enemy.stun;
  enemy.dashW = enemy.dashT = 0;
  return true;
}
export function perfectEvade(player, now) {
  if (!(player.dodgeT > .1) || player.evadeAwarded) return false;
  player.evadeAwarded = true; player.counterUntil = now + 3;
  player.sp = Math.min(100, player.sp + 8); player.atkCd = 0;
  player.dodgeCd = Math.min(player.dodgeCd, .55);
  return true;
}
// 延遲行動使用遊戲時間；暫停、死亡、傳送與切換幹員不會留下幽靈攻擊。
export function drainActions(actions, now, valid) {
  const pending = [];
  for (const action of actions) { if (!valid(action)) continue; if (action.at <= now) action.run(); else pending.push(action); }
  return pending;
}
