/* GemCheck – static, hand-maintained data tables.
 * Declared as var globals so content.js (IIFE) can access them without imports.
 * GEM_COLORS and TRANSFIG_GEMS are generated into src/gen/gems.js (loaded first). */

// ─── Harvest crafting config ──────────────────────────────────────────────
var HARVEST_TABS = {
  // oils: hidden for now
  catalysts: { label: 'Catalysts', type: 'Currency',    lifeforce: 'Vivid Crystallised Lifeforce',  cost: 30, useExchange: true,
               nameFilter: n => n.includes('Catalyst'),
               exclude: new Set(['Dextral Catalyst', 'Sinistral Catalyst', 'Tainted Catalyst']),
               showProb: true,
               // Observed drop rates from 2000-swap experiment
               weights: {
                 'Intrinsic Catalyst':    0.2425,
                 'Imbued Catalyst':       0.1505,
                 'Noxious Catalyst':      0.1485,
                 'Turbulent Catalyst':    0.1480,
                 'Abrasive Catalyst':     0.1460,
                 'Prismatic Catalyst':    0.0455,
                 'Fertile Catalyst':      0.0440,
                 'Tempering Catalyst':    0.0415,
                 'Accelerating Catalyst': 0.0175,
                 'Unstable Catalyst':     0.0160,
               } },
  essences:  { label: 'Essences',  type: 'Essence',     lifeforce: 'Primal Crystallised Lifeforce', cost: 30, useExchange: true },
  // Hidden for now: astrolabe swap weights are unknown (a uniform guess), so
  // the tab is not shown and the Astrolabes page gets no panel.
  // astrolabes:{ label: 'Astrolabes', type: 'Astrolabe', lifeforce: 'Primal Crystallised Lifeforce', cost: 400, useExchange: true },
  delirium:  { label: 'Deli Orbs', type: 'DeliriumOrb', lifeforce: 'Primal Crystallised Lifeforce', cost: 30, useExchange: true, showProb: true,
               // Observed drop rates from a ~1955-swap experiment (pre-3.29); processHarvest renormalises
               // over the orbs present on the exchange. No newer data exists as of 3.30 (Covens).
               // 3.30: Skittering was renamed Threaded (weight carried over); Fragmented was removed;
               // Abyssal and Timeless are no longer obtainable since 3.29 — all three dropped here.
               weightsNote: 'Swap chances were measured before 3.29 \u2014 treat them as a rough guide.',
               weights: {
                 "Jeweller's Delirium Orb":     0.1497,
                 "Armoursmith's Delirium Orb":  0.1386,
                 'Fine Delirium Orb':           0.1367,
                 "Blacksmith's Delirium Orb":   0.1224,
                 'Whispering Delirium Orb':     0.0680,
                 "Diviner's Delirium Orb":      0.0588,
                 "Cartographer's Delirium Orb": 0.0452,
                 "Thaumaturge's Delirium Orb":  0.0452,
                 'Threaded Delirium Orb':       0.0402,
                 'Blighted Delirium Orb':       0.0396,
                 'Singular Delirium Orb':       0.0285,
               } },
};

// ─── Boss drop data ───────────────────────────────────────────────────────
// Drop rates sourced from poewiki screenshots.
// drops[] = guaranteed unique pool (rates sum to ~100%); rate null = unknown.
// extraDrops[] = independent additional drops (reliquary keys etc.) whose
//   chance does NOT consume the main unique slot — additive EV contribution.
var BOSS_DATA = [
  {
    id: 'shaper', label: 'The Shaper',
    additionalDrops: [
      { name: "Shaper's Exalted Orb", rate: 0.12 },
      { name: 'Orb of Dominance',     rate: 0.03 },
    ],
    normal: {
      entry: [
        { name: 'Fragment of the Hydra',    qty: 1 }, { name: 'Fragment of the Chimera', qty: 1 },
        { name: 'Fragment of the Phoenix',  qty: 1 }, { name: 'Fragment of the Minotaur', qty: 1 },
      ],
      drops: [
        { name: "Shaper's Touch", rate: 0.56 },
        { name: 'Voidwalker',     rate: 0.26 },
        { name: 'Solstice Vigil', rate: 0.15 },
        { name: 'Dying Sun',      rate: 0.03 },
      ],
    },
    uber: {
      entry: [{ name: 'Cosmic Fragment', qty: 4 }],
      drops: [
        { name: 'Echoes of Creation',   rate: 0.40 },
        { name: 'Entropic Devastation', rate: 0.36 },
        { name: 'The Tides of Time',    rate: 0.22 },
        { name: 'Starforge',            rate: 0.02 },
        { name: 'Sublime Vision',       rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Cosmic Reliquary Key', rate: 0.01 },
      ],
    },
  },
  {
    id: 'elder', label: 'Uber Elder',
    additionalDrops: [
      { name: "Watcher's Eye",        rate: 0.30 },
      { name: "Shaper's Exalted Orb", rate: 0.15 },
      { name: "Elder's Exalted Orb",  rate: 0.10 },
      { name: 'Orb of Dominance',     rate: 0.05 },
    ],
    normal: {
      entry: [
        { name: 'Fragment of Knowledge', qty: 1 }, { name: 'Fragment of Shape',    qty: 1 },
        { name: 'Fragment of Terror',    qty: 1 }, { name: 'Fragment of Emptiness', qty: 1 },
      ],
      drops: [
        { name: 'Mark of the Shaper', rate: 0.35 },
        { name: 'Mark of the Elder',  rate: 0.35 },
        { name: 'Voidfletcher',       rate: 0.15 },
        { name: 'Indigon',            rate: 0.12 },
        { name: 'Disintegrator',      rate: 0.03 },
      ],
    },
    uber: {
      entry: [{ name: 'Decaying Fragment', qty: 4 }],
      drops: [
        { name: 'Call of the Void',      rate: 0.40 },
        { name: 'The Devourer of Minds', rate: 0.30 },
        { name: 'Soul Ascension',        rate: 0.10 },
        { name: 'Impresence',            rate: 0.10 },
        { name: 'The Eternity Shroud',   rate: 0.06 },
        { name: 'Voidforge',             rate: 0.04 },
      ],
      extraDrops: [
        { name: 'Sublime Vision',         rate: 0.01  },
        { name: 'Decaying Reliquary Key', rate: 0.015 },
      ],
    },
  },
  {
    id: 'maven', label: 'The Maven',
    additionalDrops: [
      { name: 'Orb of Conflict', rate: 0.30 },
    ],
    normal: {
      entry: [{ name: "The Maven's Writ", qty: 1 }],
      drops: [
        { name: 'Legacy of Fury',     rate: 0.44 },
        { name: "Graven's Secret",    rate: 0.16 },
        { name: "Arn's Anguish",      rate: 0.16 },
        { name: "Olesya's Delight",   rate: 0.16 },
        { name: 'Doppelg\u00e4nger Guise', rate: 0.07 },
        { name: 'Echoforge',          rate: 0.01 },
      ],
    },
    uber: {
      entry: [{ name: 'Reality Fragment', qty: 4 }],
      drops: [
        { name: "Viridi's Veil",        rate: 0.50 },
        { name: 'Impossible Escape',    rate: 0.30 },
        { name: 'Grace of the Goddess', rate: 0.18 },
        { name: 'Progenesis',           rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Shiny Reliquary Key', rate: 0.015 },
      ],
    },
  },
  {
    id: 'sirus', label: 'Sirus',
    additionalDrops: [
      { name: "Awakener's Orb", rate: 0.15 },
      { name: 'Orb of Dominance', rate: 0.10 },
    ],
    normal: {
      entry: [
        { name: "Al-Hezmin's Crest", qty: 1 }, { name: "Veritania's Crest", qty: 1 },
        { name: "Drox's Crest",      qty: 1 }, { name: "Baran's Crest",     qty: 1 },
      ],
      drops: [
        { name: 'Hands of the High Templar', rate: 0.40 },
        { name: 'Crown of the Inward Eye',   rate: 0.35 },
        { name: 'The Burden of Truth',       rate: 0.20 },
        { name: 'Thread of Hope',            rate: 0.05 },
      ],
    },
    uber: {
      entry: [{ name: 'Awakening Fragment', qty: 4 }],
      drops: [
        { name: 'Thread of Hope',     rate: 0.55  },
        { name: 'The Tempest Rising', rate: 0.37  },
        { name: "Oriath's End",       rate: 0.075 },
        { name: 'The Saviour',        rate: 0.005 },
      ],
      extraDrops: [
        { name: 'Oubliette Reliquary Key', rate: 0.015 },
      ],
    },
  },
  {
    id: 'exarch', label: 'Searing Exarch',
    additionalDrops: [
      { name: 'Exceptional Eldritch Ember',  rate: 0.15 },
      { name: 'Forbidden Flame',             rate: 0.05 },
      { name: 'Eldritch Exalted Orb',        rate: 0.05 },
      { name: 'Eldritch Orb of Annulment',   rate: 0.05 },
      { name: 'Eldritch Chaos Orb',          rate: 0.05 },
    ],
    normal: {
      entry: [{ name: 'Incandescent Invitation', qty: 1 }],
      drops: [
        { name: 'Dawnbreaker',              rate: 0.63 },
        { name: 'Dawnstrider',              rate: 0.35 },
        { name: 'Dissolution of the Flesh', rate: 0.02 },
      ],
    },
    uber: {
      entry: [{ name: 'Blazing Fragment', qty: 4 }],
      drops: [
        { name: 'The Annihilating Light',   rate: 0.455 },
        { name: "Annihilation's Approach",  rate: 0.29  },
        { name: 'Crystallised Omniscience', rate: 0.24  },
        { name: 'The Celestial Brace',      rate: 0.015 },
      ],
      extraDrops: [
        { name: 'Archive Reliquary Key', rate: 0.015 },
      ],
    },
  },
  {
    id: 'eater', label: 'Eater of Worlds',
    additionalDrops: [
      { name: 'Exceptional Eldritch Ichor', rate: 0.15 },
      { name: 'Forbidden Flesh',            rate: 0.05 },
      { name: 'Eldritch Exalted Orb',       rate: 0.05 },
      { name: 'Eldritch Orb of Annulment',  rate: 0.05 },
      { name: 'Eldritch Chaos Orb',         rate: 0.05 },
    ],
    normal: {
      entry: [{ name: 'Screaming Invitation', qty: 1 }],
      drops: [
        { name: 'Inextricable Fate',    rate: 0.55 },
        { name: 'The Gluttonous Tide',  rate: 0.43 },
        { name: 'Melding of the Flesh', rate: 0.02 },
      ],
    },
    uber: {
      entry: [{ name: 'Devouring Fragment', qty: 4 }],
      drops: [
        { name: 'Ravenous Passion',   rate: 0.68 },
        { name: 'Ashes of the Stars', rate: 0.30 },
        { name: 'Nimis',              rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Visceral Reliquary Key', rate: 0.01 },
      ],
    },
  },
  {
    id: 'fear', label: 'Fear',
    additionalDrops: [
      { name: 'Orb of Intention', rate: 0.50 },
    ],
    normal: {
      entry: [{ name: 'Echo of Trauma', qty: 1 }],
      drops: [
        { name: 'The Unseen Hue',   rate: null },
        { name: 'Servant of Decay', rate: null },
        { name: "Enmity's Embrace", rate: null },
        { name: 'Starcaller',       rate: 0.02 },
      ],
    },
    uber: {
      entry: [{ name: 'Traumatic Fragment', qty: 4 }],
      drops: [
        { name: 'Coiling Whisper',    rate: null },
        { name: 'The Caged Mammoth',  rate: null },
        { name: 'Wing of the Wyvern', rate: null },
        { name: 'Woespike',           rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Traumatic Reliquary Key', rate: 0.01 },
      ],
    },
  },
  {
    id: 'neglect', label: 'Neglect',
    additionalDrops: [
      { name: 'Orb of Remembrance', rate: 0.33 },
      { name: 'Bound By Destiny',   rate: 0.10 },
    ],
    normal: {
      entry: [{ name: 'Echo of Loneliness', qty: 1 }],
      drops: [
        { name: "Betrayal's Sting",    rate: 0.50 },
        { name: "The Arkhon's Tools",  rate: 0.38 },
        { name: "Venarius' Astrolabe", rate: 0.10 },
        { name: 'Legacy of the Rose',  rate: 0.02 },
      ],
    },
    uber: {
      entry: [{ name: 'Lonely Fragment', qty: 4 }],
      drops: [
        { name: 'Refuge in Isolation',  rate: 0.55 },
        { name: 'Bitter Instinct',      rate: 0.30 },
        { name: 'Haunting Memories',    rate: 0.13 },
        { name: 'Festering Resentment', rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Lonely Reliquary Key', rate: 0.01 },
      ],
    },
  },
  {
    id: 'dread', label: 'Dread',
    additionalDrops: [
      { name: 'Orb of Unravelling', rate: 0.33 },
      { name: 'Bound By Destiny',   rate: 0.10 },
    ],
    normal: {
      entry: [{ name: 'Echo of Reverence', qty: 1 }],
      drops: [
        { name: 'Bonemeld',            rate: 0.55 },
        { name: 'The Dark Monarch',    rate: 0.35 },
        { name: 'Seven Teachings',     rate: 0.08 },
        { name: 'Wine of the Prophet', rate: 0.02 },
      ],
    },
    uber: {
      entry: [{ name: 'Reverent Fragment', qty: 4 }],
      drops: [
        { name: 'The Hallowed Monarch',  rate: 0.54 },
        { name: 'Whispers of Infinity',  rate: 0.30 },
        { name: 'Wellwater Phylactery',  rate: 0.14 },
        { name: 'The Golden Charlatan',  rate: 0.02 },
      ],
      extraDrops: [
        { name: 'Reverent Reliquary Key', rate: 0.01 },
      ],
    },
  },
];

// ─── Misc lookup tables ───────────────────────────────────────────────────
var HIGH_ESSENCE_TIERS = new Set(['Deafening']);

// UI colour of each gem colour: a CSS custom property of the panel theme
// (red/green reuse the profit/loss tokens and are always shown with a label).
var COLOR_META = {
  r: { label: 'Red',   noun: 'red',   token: '--gc-gem-r' },
  g: { label: 'Green', noun: 'green', token: '--gc-gem-g' },
  b: { label: 'Blue',  noun: 'blue',  token: '--gc-gem-b' },
  u: { label: '?',     noun: 'other', token: '--gc-text-2' },
};

var HIDDEN_ASCENDANCIES = new Set([
  'Fury of Nature', 'Harness the Void', 'Nine Lives', 'Searing Purity',
  'Fatal Flourish', 'Indomitable Resolve', 'Unleashed Potential',
]);

// Endpoint names per tab, for the console only (not shown in the UI).
var TAB_API_HINT = {
  // Lifeforce prices come from exchange/Currency; stash/<type> adds icons.
  gems:       'stash/SkillGem \u00b7 exchange/Currency',
  catalysts:  'exchange/Currency \u00b7 stash/Currency',
  essences:   'exchange/Essence \u00b7 stash/Essence \u00b7 exchange/Currency',
  delirium:   'exchange/DeliriumOrb \u00b7 stash/DeliriumOrb \u00b7 exchange/Currency',
  // astrolabes: hidden (see HARVEST_TABS)
  fjewels:    'stash/ForbiddenJewel \u00b7 stash/UniqueJewel',
  bosses:     'stash/Unique\u00d76+Invitation+ForbiddenJewel \u00b7 exchange/Fragment+Currency',
};
