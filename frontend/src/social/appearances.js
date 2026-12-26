import { catIcon } from '../life/catIcon.js'

export const skins = ['#ffd4ac', '#eab285', '#bc7952', '#774536']
export const colors = ['#2a9ab4', '#ef7751', '#e2a629', '#49a572', '#9069db', '#d3689b']

// 列表和个人资料只画头像，避免每个好友都创建 3D 上下文。
export function portraitIcon(avatar, look = avatar?.catLook) {
  if (avatar?.type !== 'human') return catIcon(look)
  const skin = skins[avatar.skin] || skins[0]
  const hat = colors[avatar.color] || colors[0]
  const hair = [
    '<path d="M16 46Q30 48 39 34Q62 49 80 45V24H16Z"/>',
    '<path d="M16 53Q41 46 46 34Q57 46 80 50V24H16Z"/><ellipse cx="16" cy="69" rx="8" ry="16"/><ellipse cx="80" cy="69" rx="8" ry="16"/>',
    '<circle cx="20" cy="43" r="12"/><circle cx="37" cy="38" r="11"/><circle cx="56" cy="39" r="12"/><circle cx="76" cy="43" r="12"/>',
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <circle cx="48" cy="48" r="48" fill="#ffdf84"/>
    <circle cx="48" cy="48" r="35" fill="#502e24"/>
    <path fill="${hat}" d="M19 86Q48 54 77 86Q48 106 19 86"/>
    <g fill="${skin}"><circle cx="16" cy="58" r="7"/><circle cx="80" cy="58" r="7"/>
      <rect x="16" y="23" width="64" height="57" rx="27"/></g>
    <g fill="#502e24">${hair[avatar.hair]}</g>
    <g fill="${hat}"><path d="M15 32C17 -5 79 -5 81 32Z"/><rect x="7" y="26" width="82" height="12" rx="6"/></g>
    <path d="M15 34H81" stroke="#fff" stroke-width="4" opacity=".32" stroke-linecap="round"/>
    <g fill="#2b1718"><ellipse cx="35" cy="55" rx="4" ry="5.5"/><ellipse cx="61" cy="55" rx="4" ry="5.5"/></g>
    <path d="M42 65Q48 71 54 65" fill="none" stroke="#492024" stroke-width="3" stroke-linecap="round"/>
  </svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
