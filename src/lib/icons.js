// The picture beside each category. Lines are from Lucide. A shop uses its category's until you pick another.
export const STYLES = { emoji: 'Emoji', tiles: 'Coloured tiles', lines: 'Plain lines', off: 'Off' };
const SET = {
  Groceries: ['🛒', '#2f8f4e', 'M9 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0M2 3h2l2.7 12.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6L22 7H5'],
  'Eating out': ['🍔', '#d0561c', 'M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2zm0 0v7'],
  Transport: ['🚌', '#257de0', 'M8 6v6M16 6v6M2 12h20M4 18h-1a1 1 0 0 1-1-1V8a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a1 1 0 0 1-1 1h-1M9 18h6M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0'],
  Bills: ['🧾', '#5a6a8a', 'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM8 8h8M8 12h8M8 16h5'],
  Subscriptions: ['📺', '#7a52cc', 'M7 21h10M12 17v4M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2'],
  Shopping: ['🛍️', '#c43d7c', 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0'],
  Fun: ['🎉', '#a07400', 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2'],
  Health: ['💊', '#c23a3a', 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.500 3c-1.800 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.5 5.5 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z'],
  Gifts: ['🎁', '#b0489c', 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z'],
  Cash: ['💷', '#2a7f77', 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6 12h.01M18 12h.01'],
  Income: ['💰', '#0b7a4b', 'M12 17V3m-6 8 6 6 6-6M19 21H5'],
  Interest: ['📈', '#0f7f9e', 'M19 5 5 19M9 6.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M20 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0'],
  Transfer: ['🔄', '#66708a', 'M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4'],
  Other: ['📦', '#737373', 'M21 8a2 2 0 0 0-1-1.700l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.700l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.700zM3.300 7l8.700 5 8.700-5M12 22V12'],
};
const OWN = ['⭐', '', 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.900 1.100-6.100L3.200 9.400l6.100-.8z'], HUES = ['#2a7f77', '#7a52cc', '#c43d7c', '#257de0', '#a07400', '#d0561c', '#2f8f4e'];
// `mine` is the emoji you picked, if you did.
export function iconOf(cat, mine) {
  const [emoji, hue, path] = SET[cat] || OWN;
  return { emoji: mine || emoji, path, hue: hue || HUES[[...cat].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length], mine: !!mine };
}
// To choose from. Any other emoji can be typed.
export const PICKS = [...'🛒🍎🥖🍔🍕☕🍺🍰🚌🚗⛽🚆✈️🚲🏠💡🔥💧📱📶📺🎵🎮🎬📚🎓✏️👕👟💄💇🛋️🧸🐶🐱👶💊🏥🏋️⚽🎣🎨🎉🎁🎄❤️💰💷💳🏦📈🔄🧾🔧🛠️💻📦⭐🏷️🌱🙏'.matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map((m) => m[0]);
