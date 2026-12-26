import { coatColors, eyeColors, normalizeCatLook } from './catLooks.js'

// 轻量列表图标使用与三维模型相同的配色和形状选项。不会将输入文本插入 SVG。
const ears = {
  classic: ['M12 44Q6 0 17 9L42 27Z', 'M17 32L16 16L31 27Z'],
  round: ['M12 44C-6 17 23-6 38 28Z', 'M14 32C6 22 17 12 28 24Z'],
  fold: ['M13 43C-4 35 7 12 38 24Z', 'M9 34Q14 22 27 26Z'],
  tuft: ['M11 42L5 26L10 29L8 4L16 12L17 5L38 27Z', 'M16 34L14 16L30 28Z'],
}

export function catIcon(value, smile = false) {
  const { coat, pattern, eyes, ears: shape, face, eyeShape, blush, fur: fibers } = normalizeCatLook(value)
  const [ear, pink] = ears[shape]
  const pale = ['cream', 'snow', 'oat'].includes(coat)
  const fur = coat === 'snow' && ['tuxedo', 'calico'].includes(pattern) ? '#c1d0e1' : coatColors[coat]
  const patch = pale || ['cocoa', 'midnight'].includes(coat) ? '#ed984a' : '#614146'
  const markings = {
    tabby:
      '<path d="M31 19Q34 46 39 20M43 19Q47 53 53 19M58 19Q61 48 66 18M5 40Q31 45 7 49M5 53Q30 54 9 62M91 40Q65 45 89 49M91 53Q66 54 87 62" fill="#753724" opacity=".38"/>',
    tuxedo: '<path d="M11 75Q34 62 45 38Q48 32 51 38Q64 65 86 75V88H11Z" fill="#fff8ec"/>',
    calico:
      '<path d="M37 14Q58 44 33 83L96 86V15" fill="#fff7e8"/><path d="M57 14Q43 55 88 65L92 21Z" fill="' +
      patch +
      '"/>',
    cow:
      '<path d="M0 14H96V90H0Z" fill="#fffaec"/><path d="M7 11Q70 24 34 53Q25 57 8 40M68 80Q54 51 91 44L94 85Z" fill="' +
      (pale ? '#413b49' : fur) +
      '"/>',
    point: '<ellipse cx="48" cy="55" rx="31" ry="24" fill="#36223c" opacity=".6"/>',
    solid: '',
  }
  const edge =
    pattern === 'point' || (['cocoa', 'midnight'].includes(coat) && pattern === 'solid')
      ? '#fff4db'
      : '#633626'
  const side = `<path d="${ear}" fill="${pattern === 'point' ? '#523d4c' : fur}"/><path d="${pink}" fill="#ff9886"/>`
  const [rx, ry] = { bead: [4.1, 4.3], oval: [3.5, 5.7], bright: [5.7, 6] }[eyeShape]
  const eye = smile
    ? '<path d="M24 50Q31 42 37 50" fill="none" stroke="#633626" stroke-width="3" stroke-linecap="round"/>'
    : `<ellipse cx="31" cy="51" rx="${rx}" ry="${ry}" fill="${eyeColors[eyes]}" stroke="#322635" stroke-width=".9"/><circle cx="30" cy="49.4" r="${eyeShape === 'bright' ? 2 : 1}" fill="#fff8e0"/>`
  const cheek =
    blush === 'none'
      ? ''
      : blush === 'lines'
        ? '<path d="M22 58l-2 4m8-4-2 4" stroke="#fa8568" stroke-width="3.4" stroke-linecap="round"/>'
        : '<ellipse cx="24" cy="60" rx="7" ry="4.5" fill="#fa8568" opacity=".65"/>'
  const radius = face === 'wide' ? 29 : face === 'bun' ? 31 : 34
  const shapePath =
    face === 'round'
      ? 'M8 54C8 7 88 7 88 54C88 97 8 97 8 54Z'
      : `M5 56Q7 ${52 - radius - 6} 48 ${52 - radius - 4}Q89 ${52 - radius - 6} 91 56Q94 ${52 + radius} 48 ${52 + radius}Q2 ${52 + radius} 5 56`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs>
      <clipPath id="face"><path d="${shapePath}"/></clipPath>
      <radialGradient id="fade"><stop stop-color="#fff8e9"/><stop offset="100%" stop-color="#fff8e9" stop-opacity="0"/></radialGradient>
    </defs>
    ${side}<g transform="translate(96 0) scale(-1 1)">${side}</g>
    ${fibers === 'fluffy' ? '<path d="M9 40L1 42L6 49L0 57L7 58L5 68L16 68H80L91 68L89 58L96 57L90 49L95 42L87 40Z" fill="' + fur + '"/>' : ''}
    <g clip-path="url(#face)">
      <path fill="${fur}" d="M0 0H96V96H0Z"/> ${markings[pattern]}
      ${['tabby', 'calico', 'tuxedo'].includes(pattern) ? '<ellipse cx="48" cy="62" rx="43" ry="32" fill="url(#fade)"/>' : ''}
      ${eye}${cheek}<g transform="translate(96 0) scale(-1 1)">${eye}${cheek}</g>
      <path d="M42 54Q44 59 48 54Q52 59 54 54" fill="none" stroke="${edge}" stroke-width="2" stroke-linecap="round"/>
    </g>
  </svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
