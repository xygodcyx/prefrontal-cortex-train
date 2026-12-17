/** 界面图标（24x24 viewBox 的 svg 片段） */
export const icons = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  soundOn: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
  soundOff: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>',
  chev: '<path d="M9 18l6-6-6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  reset: '<path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z"/><path d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
  arrowLeft: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  arrowRight: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  /** B站小电视图标 */
  bili: '<path d="M8 4l3 3.5M16 4l-3 3.5"/><rect x="3" y="7.5" width="18" height="12.5" rx="3"/><path d="M9 12.5v2.4M15 12.5v2.4"/>',
  /** 默认用户头像剪影 */
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>',
  /** 本游戏等级徽章图标（星芒/脑电节点） */
  bolt: '<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12l1-8z"/>',
} as const
