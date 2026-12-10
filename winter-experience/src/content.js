// Shared content model. The same shape is stored as JSON in
// public.site_content.content (rows 'draft' and 'live', see supabase/schema.sql).

export const uid = () => Math.random().toString(36).slice(2, 10)

export const SECTIONS = [
  'Opening',
  'Main Characters',
  'Our Numbers',
  'Our Memories',
  'Love Language',
  'Our Soundtrack',
  'Plot Twists',
  'Our Faith',
  'Our Little Christmas Archive',
  'The Final Chapter',
]

export const SLIDE_COUNT = SECTIONS.length

export const DEFAULTS = {
  startDate: '',
  stats: {
    memories: '000',
    dates: '00',
    photos: '000',
    word: 'our favorite word',
    phrase: 'our most repeated phrase',
  },
  lastMessage: 'Whatever comes next, I will keep choosing you.',
  letter: [
    'Eunice,',
    'I am not always the calmest person. Sometimes I overthink, and sometimes I react too fast. You have seen that side of me, and you stayed. Thank you for that.',
    'This year taught me that love is not only the happy moments. It is also the hard talks, the patience, and the choice to keep trying. I want to keep choosing that, every day.',
    'You are kind, humble and sincere. You work hard for your dreams, and I am proud of you. I want you to always feel safe with me.',
    'I want us to keep growing together, with honesty, trust, and God at the center of our story. I cannot wait for our first Christmas together, and for every chapter after it.',
    'Thank you for being part of my 2026.',
    'Always yours,\nNathan',
  ],
  // [label, title, text] shown on slide 4 when no dated photos are assigned to it
  moments: [
    ['Special date', 'Our first date', 'Add the story, the place, what you remember.'],
    ['Funny memory', 'The one that still makes us laugh', 'What happened, and why was it funny?'],
    ['Romantic moment', 'A moment that felt special', 'Describe it in a few lines.'],
    ['Meaningful conversation', 'The talk that brought us closer', 'What did you understand about each other?'],
    ['Christmas 2026', 'Our first Christmas together', 'The first of many.'],
  ],
  // photo: { id, url, path, caption, date, slides: number[] }
  photos: [],
  // song: { id, url, path, title, artist }
  songs: [],
  // slide index (0-9) or 'last' -> song id
  assign: {},
}

const list = (value, fallback) => (Array.isArray(value) && value.length ? value : fallback)

// Always returns a complete, safe content object, whatever is stored in the database.
export function merge(content) {
  const src = content && typeof content === 'object' ? content : {}
  return {
    ...DEFAULTS,
    ...src,
    stats: { ...DEFAULTS.stats, ...(src.stats || {}) },
    letter: list(src.letter, DEFAULTS.letter),
    moments: list(src.moments, DEFAULTS.moments),
    photos: Array.isArray(src.photos) ? src.photos : [],
    songs: Array.isArray(src.songs) ? src.songs : [],
    assign: src.assign && typeof src.assign === 'object' ? src.assign : {},
  }
}
