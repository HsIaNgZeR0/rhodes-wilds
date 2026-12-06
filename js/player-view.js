// 正上／正下保留原本左右朝向，避免浮點誤差造成突然翻面。
export function playerFacing(previous, dx, dy) {
  // 等角視角：畫面上的左右＝世界 x − y
  const sx = dx - dy, length = Math.hypot(sx, (dx + dy) * .5);
  return length > 0 && Math.abs(sx) / length > .18 ? (sx > 0 ? 1 : -1) : (previous === -1 ? -1 : 1);
}
// 玩家以骨架根節點落地、以頭部骨架統一身高，武器長度不改變角色身形。
export function spriteLayout(info, fit, rooted, cell = 128, foot = 16) {
  if (!rooted) {
    const scale = Math.min(Math.min(fit, cell - foot - 10) / Math.max(60, info.h), (cell - 20) / Math.max(60, info.w));
    return { scale, cx: info.cx, bottom: info.bottom, foot, pixelToWorld: fit / Math.min(fit, cell - foot - 10) };
  }
  const rootX = info.rootX || 0, rootY = info.rootY || 0;
  const bodyHeight = Math.max(60, info.bodyHeight || info.h);
  const side = Math.max(30, Math.abs(info.cx - info.w / 2 - rootX), Math.abs(info.cx + info.w / 2 - rootX));
  const down = Math.max(0, rootY - info.bottom), up = Math.max(60, info.bottom + info.h - rootY);
  const scale = Math.min(fit / bodyHeight, (cell - 20) / (side * 2), (cell - 20) / (up + down));
  return { scale, cx: rootX, bottom: rootY, foot: 10 + down * scale, pixelToWorld: fit / (bodyHeight * scale) };
}
