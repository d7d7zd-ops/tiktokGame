// 礼物小图标（SVG）
const I = {
  tongue: '<path d="M12 52L36 28" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M42 6l5 11 12 2-9 8 2 12-10-6-11 6 3-12-9-8 12-2z" fill="#ffd93b"/>',
  dash: '<g transform="rotate(-45 32 32)"><rect x="8" y="20" width="48" height="24" rx="12" fill="#fff"/><path d="M32 20h12a12 12 0 010 24H32z" fill="#ff4f7b"/></g>',
  twin: '<ellipse cx="32" cy="25" rx="17" ry="20" fill="#9fe8ff" stroke="#ffd93b" stroke-width="6"/><path d="M32 46v14" stroke="#ffd93b" stroke-width="7" stroke-linecap="round"/><path d="M25 28l11-13" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  gulp: '<rect x="16" y="13" width="32" height="46" rx="7" fill="#35cf7c"/><rect x="25" y="5" width="14" height="9" rx="3" fill="#fff"/><path d="M35 20L23 39h8l-3 14 13-20h-8z" fill="#ffe95a"/>',
  boom: '<path d="M32 57C4 38 6 11 21 11c7 0 11 6 11 6s4-6 11-6c15 0 17 27-11 46z" fill="#ff3f6c" stroke="#fff" stroke-width="4"/>',
  tour: '<circle cx="42" cy="20" r="14" fill="#fff"/><path d="M34 30L12 56" stroke="#8d5bff" stroke-width="11" stroke-linecap="round"/><path d="M33 13l16 15M31 21l11 11" stroke="#b9b2dd" stroke-width="3"/>',
  pizza: '<path d="M8 22a24 18 0 0148 0z" fill="#ff8a2b"/><path d="M24 22a8 18 0 0116 0z" fill="#ffd93b"/><path d="M8 22l16 18M56 22L40 40M32 22v18" stroke="#fff" stroke-width="3"/><rect x="21" y="38" width="22" height="20" rx="3" fill="#c98d58"/>',
};
export const icon = k => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${I[k]}</svg>`);
