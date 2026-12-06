// 自繪 SVG 圖示（找不到合適官方圖的裝備與藥品）
import { IC, CONSUM, MATS } from './data.js';
const S = (body, c = '#ccc') => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset="1" stop-color="#7e8894"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#222" stop-opacity=".9"/></linearGradient></defs>${body}</svg>`);
const ART = {
  blade: c => S(`<path d="M46 6 L52 12 L20 46 L14 44 L12 40 Z" fill="url(#m)" stroke="#333" stroke-width="1.5"/><path d="M46 6 L52 12 L22 42 Z" fill="#fff" opacity=".35"/><rect x="8" y="44" width="16" height="5" rx="2" transform="rotate(-45 16 46)" fill="url(#c)" stroke="#222"/><path d="M9 55 L15 49" stroke="#3a2a20" stroke-width="5" stroke-linecap="round"/>`, c),
  great: c => S(`<path d="M44 4 L58 10 L24 48 L12 46 Z" fill="url(#m)" stroke="#2a3138" stroke-width="1.5"/><path d="M50 8 L22 42" stroke="${c}" stroke-width="2.5"/><rect x="6" y="44" width="22" height="6" rx="2" transform="rotate(-45 17 47)" fill="url(#c)"/><path d="M7 57 L13 51" stroke="#2a2a2a" stroke-width="6" stroke-linecap="round"/>`, c),
  dagger: c => S(`<path d="M24 6 L29 30 L23 32 Z" fill="url(#m)" stroke="#333"/><path d="M40 6 L35 30 L41 32 Z" fill="url(#m)" stroke="#333"/><rect x="19" y="31" width="12" height="4" fill="url(#c)"/><rect x="33" y="31" width="12" height="4" fill="url(#c)"/><path d="M25 36 L25 50 M39 36 L39 50" stroke="#3a2a20" stroke-width="4" stroke-linecap="round"/>`, c),
  staff: c => S(`<path d="M18 58 L42 18" stroke="#4a3626" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="14" r="9" fill="url(#c)" stroke="#222"/><path d="M45 5 L50 14 L45 23 L40 14 Z" fill="#fff" opacity=".7"/><circle cx="45" cy="14" r="13" fill="none" stroke="${c}" stroke-width="1.5" opacity=".6"/>`, c),
  helm: c => S(`<path d="M12 38 Q12 12 32 10 Q52 12 52 38 L52 46 L12 46 Z" fill="url(#c)" stroke="#222" stroke-width="1.5"/><rect x="16" y="30" width="32" height="8" rx="3" fill="#1b2a36"/><rect x="18" y="31" width="14" height="3" fill="#7fd4ff" opacity=".8"/>`, c),
  mask: c => S(`<path d="M14 22 Q32 10 50 22 L46 46 Q32 54 18 46 Z" fill="url(#c)" stroke="#222" stroke-width="1.5"/><circle cx="25" cy="30" r="5" fill="#1b2a36"/><circle cx="39" cy="30" r="5" fill="#1b2a36"/><rect x="26" y="40" width="12" height="7" rx="2" fill="#333"/>`, c),
  armor: c => S(`<path d="M18 10 L26 14 L38 14 L46 10 L56 20 L50 30 L48 54 L16 54 L14 30 L8 20 Z" fill="url(#c)" stroke="#222" stroke-width="1.5"/><path d="M32 16 L32 52" stroke="#111" opacity=".4"/><rect x="22" y="28" width="20" height="5" fill="#ddd" opacity=".5"/>`, c),
  armor2: c => S(`<path d="M14 10 L50 10 L58 24 L52 30 L52 56 L12 56 L12 30 L6 24 Z" fill="url(#c)" stroke="#111" stroke-width="2"/><rect x="18" y="18" width="28" height="14" rx="2" fill="#000" opacity=".3"/><rect x="18" y="36" width="28" height="6" fill="#ffc04a" opacity=".7"/>`, c),
  coat: c => S(`<path d="M20 8 L44 8 L54 22 L50 58 L36 58 L32 22 L28 58 L14 58 L10 22 Z" fill="url(#c)" stroke="#222" stroke-width="1.5"/><path d="M20 8 L32 22 L44 8" fill="none" stroke="#eee" stroke-width="2"/><circle cx="40" cy="30" r="3" fill="#ff8c4a"/>`, c),
  boots: c => S(`<path d="M16 8 L32 8 L32 40 L52 46 L52 56 L14 56 Z" fill="url(#c)" stroke="#222" stroke-width="1.5"/><rect x="14" y="50" width="38" height="6" fill="#1a1a1a"/><path d="M18 20 L30 20 M18 28 L30 28" stroke="#ddd" stroke-width="2" opacity=".6"/>`, c),
  med: c => S(`<rect x="22" y="6" width="20" height="8" rx="2" fill="#ddd"/><rect x="16" y="14" width="32" height="44" rx="6" fill="url(#c)" stroke="#222" stroke-width="1.5"/><path d="M32 26 L32 46 M22 36 L42 36" stroke="#fff" stroke-width="6"/>`, c),
  med2: c => S(`<rect x="8" y="16" width="48" height="38" rx="6" fill="url(#c)" stroke="#222" stroke-width="1.5"/><rect x="24" y="8" width="16" height="10" rx="3" fill="none" stroke="#ccc" stroke-width="3"/><path d="M32 24 L32 46 M21 35 L43 35" stroke="#fff" stroke-width="7"/>`, c),
  flask: c => S(`<path d="M26 6 L38 6 L38 22 L52 50 Q54 58 46 58 L18 58 Q10 58 12 50 L26 22 Z" fill="#dfe7ee" opacity=".35" stroke="#ccd" stroke-width="2"/><path d="M19 38 L45 38 L50 50 Q52 56 46 56 L18 56 Q12 56 14 50 Z" fill="${c}"/><circle cx="28" cy="46" r="3" fill="#fff" opacity=".6"/><rect x="24" y="2" width="16" height="6" rx="2" fill="#8a6a4a"/>`, c),
};
const cache = new Map();
export function iconOf(it) {
  if (!it) return '';
  if (it.icon) return IC(it.icon);
  const key = it.svg + (it.c || '');
  if (!cache.has(key)) cache.set(key, ART[it.svg](it.c || '#aaa'));
  return cache.get(key);
}
export const iconId = id => { const c = CONSUM[id]; if (c) return iconOf(c); if (MATS[id]) return IC(id); return ''; };
