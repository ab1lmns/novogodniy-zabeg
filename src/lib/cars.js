// Машины рисуются как SVG носом вправо (едут слева направо). Формы описаны носом влево и зеркалятся.
// Одна функция и для телефона (превью), и для большого экрана (canvas).
// Над машиной оставлено место (y от -20) для новогоднего украшения на крыше.

export const MODELS = [
  { id: 'sport', name: 'Спорткар' },
  { id: 'supercar', name: 'Суперкар' },
  { id: 'suv', name: 'Квадратный джип' },
  { id: 'beetle', name: 'Жук' },
  { id: 'classic', name: 'Классика' },
  { id: 'mini', name: 'Мини' },
  { id: 'cyber', name: 'Кибер-пикап' },
  { id: 'muscle', name: 'Маслкар' },
  { id: 'formula', name: 'Болид' },
  { id: 'truck', name: 'Монстр-трак' },
  { id: 'van', name: 'Микроавтобус' },
  { id: 'sleigh', name: 'Сани Деда Мороза' },
]

export const COLORS = [
  '#e3262f', '#9e1b32', '#ff8a00', '#d4a017', '#ffd400', '#1f8a3b', '#3ddc97',
  '#2f6bff', '#7fd3ff', '#8e44ff', '#ff4fd8', '#f4f6fb', '#aeb6c2', '#1c1f26',
]

export const PATTERNS = [
  { id: 'none', name: 'Чистый' },
  { id: 'snowflakes', name: 'Снежинки' },
  { id: 'stripe', name: 'Полоса' },
  { id: 'racing', name: 'Гоночные' },
  { id: 'flames', name: 'Пламя' },
  { id: 'dots', name: 'Горох' },
]

export const TOPPERS = [
  { id: 'santa', name: 'Шапка Деда Мороза' },
  { id: 'antlers', name: 'Рога оленя' },
  { id: 'tree', name: 'Ёлочка' },
  { id: 'gift', name: 'Подарок' },
  { id: 'snow', name: 'Сугроб' },
  { id: 'none', name: 'Без украшения' },
]

export function randomCar() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)]
  return {
    model: pick(MODELS).id,
    color: pick(COLORS),
    accent: pick(COLORS),
    pattern: pick(PATTERNS).id,
    topper: pick(TOPPERS.slice(0, 5)).id,
    number: 1 + Math.floor(Math.random() * 99),
  }
}

const SHAPES = {
  sport: {
    body: 'M6 40 Q6 32 18 30 L40 26 L52 16 Q56 14 62 14 L84 14 Q90 14 96 22 L104 28 Q114 30 114 38 L114 42 Q114 45 110 45 L10 45 Q6 45 6 40 Z',
    windows: ['M50 26 L57 18 L74 17 L74 26 Z', 'M78 17 L86 17 Q90 18 94 26 L78 26 Z'],
    wheels: [[28, 45, 9], [92, 45, 9]],
    numberAt: [64, 36],
    roof: [72, 14],
    light: [9, 32],
  },
  supercar: {
    body: 'M2 41 L3 35 L30 31 L54 19 Q58 17 64 17 L80 17 L102 25 L116 26 L118 33 L118 42 Q118 44 115 44 L5 44 Q2 44 2 41 Z',
    windows: ['M48 28 L58 21 L76 21 L76 28 Z'],
    front: '<path d="M104 22 L119 19 L119 23 L106 25 Z" fill="#111"/><path d="M80 32 L96 32 L94 37 L82 37 Z" fill="#111" opacity="0.8"/>',
    wheels: [[26, 45, 9], [96, 45, 9]],
    numberAt: [64, 36],
    roof: [68, 17],
    light: [6, 35],
  },
  suv: {
    body: 'M5 46 L5 28 Q5 24 9 23 L26 22 L30 8 Q31 6 34 6 L102 6 Q106 6 106 9 L108 22 L113 23 Q115 23 115 27 L115 46 Z',
    windows: ['M33 21 L36 10 L60 10 L60 21 Z', 'M64 10 L86 10 L86 21 L64 21 Z', 'M90 10 L102 10 L103 21 L90 21 Z'],
    front: '<circle cx="113" cy="33" r="7" fill="#1a1a1a"/><circle cx="113" cy="33" r="3.5" fill="#888"/><rect x="2" y="40" width="10" height="4" rx="1" fill="#ccc"/>',
    wheels: [[26, 47, 10], [92, 47, 10]],
    numberAt: [72, 34],
    roof: [68, 6],
    light: [7, 27],
  },
  beetle: {
    body: 'M8 46 Q3 46 5 38 Q8 30 22 28 Q30 10 58 9 Q84 9 96 26 Q114 28 115 38 Q116 46 110 46 Z',
    windows: ['M32 26 Q38 14 56 13 L56 26 Z', 'M60 13 Q78 13 88 26 L60 26 Z'],
    wheels: [[26, 46, 9.5], [92, 46, 9.5]],
    numberAt: [58, 36],
    roof: [58, 9],
    light: [10, 31],
  },
  classic: {
    body: 'M4 44 L4 31 Q4 28 8 28 L30 27 L40 15 Q41 14 43 14 L80 14 Q82 14 83 15 L92 27 L113 28 Q116 28 116 31 L116 44 Z',
    windows: ['M36 27 L44 17 L60 17 L60 27 Z', 'M64 17 L79 17 L87 27 L64 27 Z'],
    front: '<rect x="1" y="39" width="13" height="3" rx="1" fill="#ddd"/><rect x="106" y="39" width="13" height="3" rx="1" fill="#ddd"/>',
    wheels: [[26, 45, 8.5], [94, 45, 8.5]],
    numberAt: [62, 36],
    roof: [62, 14],
    light: [6, 31],
  },
  mini: {
    body: 'M12 45 L12 32 Q12 27 18 26 L30 25 L33 13 Q34 10 38 10 L96 10 Q100 10 101 14 L104 26 Q108 27 108 32 L108 45 Z',
    windows: ['M33 25 L36 14 L56 14 L56 25 Z', 'M60 14 L80 14 L80 25 L60 25 Z', 'M84 14 L97 14 L99 25 L84 25 Z'],
    wheels: [[30, 46, 9], [90, 46, 9]],
    numberAt: [60, 35],
    roof: [66, 10],
    light: [14, 30],
  },
  cyber: {
    body: 'M3 44 L3 31 L58 9 L117 23 L117 44 Z',
    windows: ['M30 24 L57 13 L80 18 L80 25 Z'],
    front: '<rect x="3" y="30" width="16" height="2" fill="#fff"/>',
    wheels: [[24, 46, 10], [96, 46, 10]],
    numberAt: [62, 34],
    roof: [58, 10],
    light: null,
  },
  muscle: {
    body: 'M4 38 L4 32 Q4 28 10 28 L36 26 L46 15 L84 15 L96 26 L112 28 Q116 29 116 34 L116 42 Q116 46 112 46 L8 46 Q4 46 4 42 Z',
    windows: ['M42 26 L49 18 L66 18 L66 26 Z', 'M70 18 L82 18 L90 26 L70 26 Z'],
    wheels: [[26, 46, 10], [94, 46, 10]],
    numberAt: [62, 37],
    roof: [65, 15],
    light: [6, 31],
  },
  formula: {
    body: 'M2 38 L2 33 L16 33 L22 30 L52 28 L60 21 Q67 17 74 21 L80 28 L104 29 L104 20 L118 20 L118 40 L2 40 Z',
    windows: [],
    helmet: [67, 21, 6],
    wheels: [[24, 42, 11], [96, 42, 11]],
    numberAt: [42, 34],
    roof: [67, 15],
    light: null,
  },
  truck: {
    body: 'M4 40 L4 28 Q4 24 10 24 L30 24 L40 9 L68 9 L70 24 L114 24 Q116 24 116 27 L116 40 Q116 42 113 42 L7 42 Q4 42 4 40 Z',
    windows: ['M36 24 L43 13 L55 13 L55 24 Z', 'M58 13 L65 13 L66 24 L58 24 Z'],
    wheels: [[28, 46, 13], [92, 46, 13]],
    numberAt: [68, 33],
    roof: [54, 9],
    light: [7, 28],
  },
  van: {
    body: 'M4 46 L4 26 Q4 14 16 8 L110 8 Q116 8 116 14 L116 46 Z',
    windows: [
      'M8 26 Q8 17 18 12 L26 12 L26 26 Z', 'M30 12 L50 12 L50 26 L30 26 Z', 'M54 12 L74 12 L74 26 L54 26 Z',
      'M78 12 L98 12 L98 26 L78 26 Z', 'M102 12 L112 12 L112 26 L102 26 Z',
    ],
    wheels: [[24, 47, 9], [96, 47, 9]],
    numberAt: [62, 37],
    roof: [60, 8],
    light: [6, 33],
  },
  sleigh: {
    body: 'M6 30 Q4 18 14 18 Q20 18 20 24 L28 32 L98 32 L104 14 Q106 10 112 10 Q118 12 114 18 L106 44 L24 44 Q12 44 6 30 Z',
    back:
      '<path d="M66 33 Q58 10 80 7 Q102 10 96 33 Z" fill="#8b5a2b" stroke="#111" stroke-width="1.2"/>' +
      '<rect x="40" y="20" width="16" height="13" fill="#2f6bff" stroke="#111"/><rect x="46.5" y="20" width="3" height="13" fill="#ffd400"/>' +
      '<rect x="52" y="24" width="13" height="9" fill="#1f8a3b" stroke="#111"/><rect x="57" y="24" width="3" height="9" fill="#e3262f"/>',
    front:
      '<path d="M2 52 Q0 57 8 57 L114 57 Q119 57 118 53" fill="none" stroke="#d4a017" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M30 44 L30 57 M60 44 L60 57 M90 44 L90 57" stroke="#d4a017" stroke-width="2.5"/>',
    wheels: [],
    numberAt: [62, 38],
    roof: [81, 8],
    light: null,
  },
}

function snowflake(x, y, color) {
  return `<path d="M${x - 2.6} ${y} L${x + 2.6} ${y} M${x - 1.3} ${y - 2.3} L${x + 1.3} ${y + 2.3} M${x - 1.3} ${y + 2.3} L${x + 1.3} ${y - 2.3}" stroke="${color}" stroke-width="0.9" stroke-linecap="round"/>`
}

function patternSvg(pattern, accent) {
  switch (pattern) {
    case 'stripe':
      return `<rect x="0" y="31" width="120" height="7" fill="${accent}"/>`
    case 'racing':
      return `<rect x="0" y="28" width="120" height="3" fill="${accent}"/><rect x="0" y="34" width="120" height="3" fill="${accent}"/>`
    case 'flames':
      return `<path d="M0 46 L0 26 Q14 30 10 22 Q22 30 22 20 Q32 32 34 24 Q40 36 50 30 Q46 40 60 36 Q52 44 66 46 Z" fill="${accent}"/>`
    case 'dots': {
      let s = ''
      for (let x = 8; x < 120; x += 12)
        for (let y = 10; y < 48; y += 10) s += `<circle cx="${x + ((y / 10) % 2) * 6}" cy="${y}" r="2.6" fill="${accent}"/>`
      return s
    }
    case 'snowflakes': {
      let s = ''
      for (let x = 8; x < 120; x += 13)
        for (let y = 10; y < 48; y += 11) s += snowflake(x + ((y / 11) % 2) * 6, y, accent)
      return s
    }
    default:
      return ''
  }
}

function topperSvg(topper, [x, y]) {
  switch (topper) {
    case 'santa':
      return `<path d="M${x - 10} ${y - 1} Q${x - 7} ${y - 16} ${x + 3} ${y - 17} Q${x + 12} ${y - 16} ${x + 15} ${y - 7} L${x + 10} ${y - 1} Z" fill="#e3262f" stroke="#7a0f14" stroke-width="0.8"/>
<rect x="${x - 12}" y="${y - 4}" width="24" height="5" rx="2.5" fill="#fff"/><circle cx="${x + 15}" cy="${y - 7}" r="3.4" fill="#fff"/>`
    case 'antlers':
      return `<g stroke="#8b5a2b" stroke-width="2.4" stroke-linecap="round" fill="none">
<path d="M${x - 5} ${y} L${x - 9} ${y - 16} M${x - 7} ${y - 8} L${x - 13} ${y - 11} M${x - 8} ${y - 13} L${x - 4} ${y - 17}"/>
<path d="M${x + 5} ${y} L${x + 9} ${y - 16} M${x + 7} ${y - 8} L${x + 13} ${y - 11} M${x + 8} ${y - 13} L${x + 4} ${y - 17}"/></g>`
    case 'tree':
      return `<path d="M${x} ${y - 19} L${x - 7} ${y - 9} L${x - 4} ${y - 9} L${x - 10} ${y} L${x + 10} ${y} L${x + 4} ${y - 9} L${x + 7} ${y - 9} Z" fill="#1f8a3b" stroke="#0d4d20" stroke-width="0.8"/>
<circle cx="${x - 3}" cy="${y - 4}" r="1.4" fill="#e3262f"/><circle cx="${x + 4}" cy="${y - 3}" r="1.4" fill="#ffd400"/><circle cx="${x + 1}" cy="${y - 11}" r="1.3" fill="#7fd3ff"/>
<path d="M${x} ${y - 23} L${x + 1.2} ${y - 20.5} L${x + 3.8} ${y - 20.3} L${x + 1.8} ${y - 18.6} L${x + 2.4} ${y - 16} L${x} ${y - 17.5} L${x - 2.4} ${y - 16} L${x - 1.8} ${y - 18.6} L${x - 3.8} ${y - 20.3} L${x - 1.2} ${y - 20.5} Z" fill="#ffd400"/>`
    case 'gift':
      return `<rect x="${x - 8}" y="${y - 13}" width="16" height="13" rx="1" fill="#e3262f" stroke="#7a0f14" stroke-width="0.8"/>
<rect x="${x - 1.5}" y="${y - 13}" width="3" height="13" fill="#ffd400"/><rect x="${x - 8}" y="${y - 8}" width="16" height="3" fill="#ffd400"/>
<path d="M${x} ${y - 13} Q${x - 8} ${y - 20} ${x - 6} ${y - 13} Z M${x} ${y - 13} Q${x + 8} ${y - 20} ${x + 6} ${y - 13} Z" fill="#ffd400"/>`
    case 'snow':
      return `<path d="M${x - 20} ${y + 1} Q${x - 18} ${y - 6} ${x - 10} ${y - 4} Q${x - 4} ${y - 10} ${x + 4} ${y - 5} Q${x + 12} ${y - 9} ${x + 18} ${y - 3} Q${x + 22} ${y} ${x + 20} ${y + 1} Z" fill="#fff" stroke="#cfe6ff" stroke-width="0.6"/>`
    default:
      return ''
  }
}

export function carSvg(car) {
  const c = car || randomCar()
  const shape = SHAPES[c.model] || SHAPES.sport
  const wheels = shape.wheels
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#111"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#c9ced6"/><circle cx="${x}" cy="${y}" r="${r * 0.15}" fill="#444"/>`,
    )
    .join('')
  const windows = (shape.windows || []).map((d) => `<path d="${d}" fill="#bfe6ff" stroke="#1b2a3a" stroke-width="1"/>`).join('')
  const helmet = shape.helmet
    ? `<circle cx="${shape.helmet[0]}" cy="${shape.helmet[1]}" r="${shape.helmet[2]}" fill="${c.accent}" stroke="#111" stroke-width="1"/><rect x="${shape.helmet[0] - 6}" y="${shape.helmet[1] - 2}" width="6" height="3" fill="#1b2a3a"/>`
    : ''
  const light = shape.light ? `<rect x="${shape.light[0]}" y="${shape.light[1]}" width="5" height="3" rx="1" fill="#fff6a0"/>` : ''
  const [nx, ny] = shape.numberAt
  const num = String(c.number ?? '').slice(0, 2)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -20 120 80" width="240" height="160">
<defs><clipPath id="b"><path d="${shape.body}"/></clipPath></defs>
<ellipse cx="60" cy="57" rx="54" ry="2.5" fill="rgba(0,0,0,0.3)"/>
<g transform="translate(120 0) scale(-1 1)">
${shape.back || ''}
<path d="${shape.body}" fill="${c.color}"/>
<g clip-path="url(#b)">${patternSvg(c.pattern, c.accent)}</g>
<path d="${shape.body}" fill="none" stroke="#111" stroke-width="1.5"/>
${windows}${helmet}${shape.front || ''}
${light}${wheels}${topperSvg(c.topper, shape.roof)}
</g>
<circle cx="${120 - nx}" cy="${ny}" r="6.5" fill="#fff" stroke="#111" stroke-width="1"/>
<text x="${120 - nx}" y="${ny + 3.3}" font-family="Arial, sans-serif" font-weight="bold" font-size="${num.length > 1 ? 8 : 9}" text-anchor="middle" fill="#111">${num}</text>
</svg>`
}

export function carDataUrl(car) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(carSvg(car))
}

// Соотношение сторон картинки машины (ширина / высота)
export const CAR_ASPECT = 120 / 80
