// 礼物小图标（SVG）
const I = {
  thumb: '<path d="M20 30L30 8c7 0 9 5 8 10l-1 8h14c6 0 7 5 6 9l-4 16c-1 4-4 6-8 6H20z" fill="#ffd93b" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><rect x="6" y="28" width="13" height="30" rx="4" fill="#ff4f8b" stroke="#fff" stroke-width="4"/>',
  tongue: '<path d="M12 52L36 28" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M42 6l5 11 12 2-9 8 2 12-10-6-11 6 3-12-9-8 12-2z" fill="#ffd93b"/>',
  dash: '<g transform="rotate(-45 32 32)"><rect x="8" y="20" width="48" height="24" rx="12" fill="#fff"/><path d="M32 20h12a12 12 0 010 24H32z" fill="#ff4f7b"/></g>',
  twin: '<ellipse cx="32" cy="25" rx="17" ry="20" fill="#9fe8ff" stroke="#ffd93b" stroke-width="6"/><path d="M32 46v14" stroke="#ffd93b" stroke-width="7" stroke-linecap="round"/><path d="M25 28l11-13" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  gulp: '<rect x="16" y="13" width="32" height="46" rx="7" fill="#35cf7c"/><rect x="25" y="5" width="14" height="9" rx="3" fill="#fff"/><path d="M35 20L23 39h8l-3 14 13-20h-8z" fill="#ffe95a"/>',
  boom: '<path d="M32 57C4 38 6 11 21 11c7 0 11 6 11 6s4-6 11-6c15 0 17 27-11 46z" fill="#ff3f6c" stroke="#fff" stroke-width="4"/>',
  party: '<circle cx="42" cy="20" r="14" fill="#fff"/><path d="M34 30L12 56" stroke="#8d5bff" stroke-width="11" stroke-linecap="round"/><path d="M33 13l16 15M31 21l11 11" stroke="#b9b2dd" stroke-width="3"/>',
  super: '<ellipse cx="32" cy="34" rx="29" ry="13" fill="#ffb03a"/><ellipse cx="32" cy="34" rx="23" ry="9.5" fill="#ff4fb8"/><circle cx="32" cy="32" r="15" fill="#2a1258"/><circle cx="32" cy="32" r="15" fill="none" stroke="#b46bff" stroke-width="4"/><path d="M4 36c8 14 48 14 56 0-10 8-46 8-56 0z" fill="#ffd93b"/><path d="M50 6l2.5 6 6 2.5-6 2.5L50 23l-2.500-6-6-2.500 6-2.500z" fill="#fff"/>',
};
export const icon = k => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${I[k]}</svg>`);
