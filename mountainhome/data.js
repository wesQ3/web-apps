// Everything tunable about Mountainhome lives here: the map, the buildings, the ranks.
// Widths are in 16px tiles. One level is 32px tall. Money is in dwarfbucks (☼).

export const W = 64            // tiles across
export const D = 60            // deepest level; level 0 is the surface
export const HOUR = 7.5        // seconds per game hour at normal speed
export const DAY = HOUR * 24   // every day is one month of the dwarven year
export const GATE = 29         // left tile of the front gate
export const GATE_W = 6
export const JOIN = 3          // gaps up to this wide, beside a new room or shaft, are opened along with it
export const CRANK_REACH = 14  // tiles either side of a crankshaft that receive power

export const MONTHS = ['Granite', 'Slate', 'Felsite', 'Hematite', 'Malachite', 'Galena', 'Limestone', 'Sandstone', 'Timber', 'Moonstone', 'Opal', 'Obsidian']
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter']

export const STRATA = [
  { from: 1, to: 5, id: 'soil', name: 'Loam', dig: 8 },
  { from: 6, to: 14, id: 'sand', name: 'Sandstone', dig: 12 },
  { from: 15, to: 26, id: 'granite', name: 'Granite', dig: 18 },
  { from: 27, to: 31, id: 'cavern', name: 'Cavern moss', dig: 16 },
  { from: 32, to: 44, id: 'gabbro', name: 'Gabbro', dig: 26 },
  { from: 45, to: 53, id: 'basalt', name: 'Basalt', dig: 34 },
  { from: 54, to: 60, id: 'slade', name: 'Obsidian', dig: 48 },
]
export const stratumAt = y => STRATA.find(s => y >= s.from && y <= s.to) || STRATA[0]

export const CATS = [
  { id: 'move', name: 'Shafts' },
  { id: 'home', name: 'Homes' },
  { id: 'trade', name: 'Trade' },
  { id: 'fun', name: 'Leisure' },
  { id: 'earth', name: 'Earth' },
  { id: 'works', name: 'Works' },
]

// need: which appetite a visit satisfies. make/use: production per finished batch.
// where: 'soil' | 'rock' | 'gems' | 'river' | 'magma' | 'surface' | 'adamant' | 'deep'
export const ROOMS = {
  dorm: { name: 'Bunk Dormitory', cat: 'home', w: 4, cost: 600, rank: 1, beds: 6, rent: 22, quality: -4, text: 'Six bunks, eleven snorers. Cheap beds to get a colony going.' },
  apt: { name: 'Apartment', cat: 'home', w: 4, cost: 1000, rank: 1, beds: 3, rent: 62, quality: 7, text: 'Private rooms with a door that shuts. Happier dwarves, better rent.' },
  inn: { name: 'Inn Room', cat: 'home', w: 3, cost: 750, rank: 2, guests: 2, price: 85, text: 'Travellers pay by the night. Rooms must be cleaned by a Chamber Crew after each stay.' },
  noble: { name: 'Noble Quarters', cat: 'home', w: 6, cost: 4500, rank: 3, beds: 2, rent: 330, quality: 16, text: 'Lavish rent. Nobles hate queues, noise, and being ignored.' },

  kitchen: { name: 'Food Hall', cat: 'trade', w: 5, cost: 1000, rank: 1, jobs: 2, cap: 10, need: 'food', price: 11, eat: 'food', noise: 1, text: 'Hot meals from your farms. Without a harvest, it buys imported food at a loss of profit.' },
  tavern: { name: 'Tavern', cat: 'trade', w: 6, cost: 1500, rank: 1, jobs: 2, cap: 14, need: 'drink', price: 14, eat: 'ale', noise: 1, text: 'A dwarf needs alcohol to get through the working day. Serves ale from your brewery.' },
  market: { name: 'Market Stalls', cat: 'trade', w: 5, cost: 1300, rank: 2, jobs: 2, cap: 8, need: 'shop', price: 32, eat: 'goods', text: 'Sells your crafts to residents and visitors for more than the caravans pay.' },
  brewery: { name: 'Brewery', cat: 'trade', w: 5, cost: 1400, rank: 1, jobs: 2, power: 4, use: ['food', 1], make: ['ale', 3], hours: 0.9, noise: 1, text: 'Turns mushrooms and cave wheat into ale. Needs power for the mash paddles.' },
  mason: { name: 'Mason', cat: 'trade', w: 4, cost: 1000, rank: 1, jobs: 2, use: ['stone', 2], make: ['goods', 1], hours: 1.5, noise: 1, text: 'Turns quarry stone into statues, mugs and doors. No power needed.' },
  carpenter: { name: 'Carpenter', cat: 'trade', w: 4, cost: 1200, rank: 1, jobs: 2, power: 3, use: ['food', 1], make: ['goods', 1], hours: 1.3, noise: 1, text: 'Saws giant mushroom stalks into beds and barrels. Needs power.' },
  weaver: { name: 'Weaver', cat: 'trade', w: 4, cost: 1500, rank: 2, jobs: 3, power: 2, use: ['food', 1], make: ['goods', 1], hours: 1.1, text: 'Powered looms weave cave-wheat fibre into cloth. A quiet workshop.' },
  gemsetter: { name: 'Gemsetter', cat: 'trade', w: 4, cost: 3200, rank: 3, jobs: 2, power: 3, use: ['gems', 1], make: ['goods', 5], hours: 2, text: 'Encrusts everything with everything. Turns gems into very valuable crafts.' },
  forge: { name: 'Metalworks', cat: 'trade', w: 5, cost: 6000, rank: 4, jobs: 4, power: 8, use: ['stone', 3], make: ['goods', 4], hours: 1.5, noise: 1, hot: 1, text: 'Smelts ore from quarry stone. Runs half as fast again within ten levels of the magma sea.' },

  statue: { name: 'Statue Garden', cat: 'fun', w: 4, cost: 700, rank: 1, cap: 8, need: 'fun', price: 0, joy: 45, text: 'A free place to loiter and admire carvings of dwarves admiring carvings.' },
  fountain: { name: 'Mist Fountain', cat: 'fun', w: 3, cost: 1100, rank: 1, power: 2, cap: 6, need: 'fun', price: 0, joy: 50, soothe: 1, text: 'Its mist calms every dwarf walking past. Pumps need power.' },
  library: { name: 'Library', cat: 'fun', w: 5, cost: 2200, rank: 2, jobs: 1, cap: 10, need: 'fun', price: 6, joy: 65, text: 'Scholars, scrolls and stern shushing.' },
  sauna: { name: 'Sauna', cat: 'fun', w: 5, cost: 2600, rank: 2, jobs: 1, power: 4, cap: 10, need: 'fun', price: 16, joy: 75, relax: 25, text: 'Steams the stress out of a beard. Needs power.' },
  onsen: { name: 'Onsen', cat: 'fun', w: 8, cost: 7000, rank: 3, jobs: 2, power: 5, cap: 20, need: 'fun', price: 28, joy: 95, relax: 45, text: 'A hot spring bath under lantern light. Visitors travel for weeks to soak here.' },
  theater: { name: 'Theater', cat: 'fun', w: 8, h: 2, cost: 8000, rank: 3, jobs: 3, power: 3, cap: 32, need: 'fun', price: 24, joy: 90, noise: 1, text: 'Two levels tall. Fills up when a play is new, so commission fresh ones.' },
  wonder: { name: 'Natural Wonder', cat: 'fun', w: 6, cost: 2500, rank: 1, cap: 24, need: 'fun', price: 12, joy: 100, hidden: 1, text: 'A marvel the mountain made. Open it to visitors, and hold weddings in it.' },

  shroom: { name: 'Mushroom Farm', cat: 'earth', w: 6, cost: 700, rank: 1, jobs: 2, where: 'soil', make: ['food', 2], hours: 0.9, text: 'Plump helmets grow in the dark. Needs loam (levels 1–5) or cavern moss (27–31).' },
  cereal: { name: 'Cave Wheat Farm', cat: 'earth', w: 8, cost: 1000, rank: 1, jobs: 3, where: 'soil', make: ['food', 2], hours: 0.75, text: 'Pale wheat for bread, beer and cloth. Bigger harvests than mushrooms. Needs loam or cavern moss.' },
  quarry: { name: 'Stone Quarry', cat: 'earth', w: 5, cost: 800, rank: 1, jobs: 3, where: 'rock', make: ['stone', 2], hours: 1.1, noise: 1, text: 'Cuts blocks from solid rock. Build at level 6 or below.' },
  gemmine: { name: 'Gem Mine', cat: 'earth', w: 4, cost: 2400, rank: 2, jobs: 3, where: 'gems', make: ['gems', 1], hours: 2.2, noise: 1, text: 'Must be dug on a glittering gem seam. Dig near the rock to reveal seams.' },
  adamant: { name: 'Adamantine Vein', cat: 'earth', w: 4, cost: 20000, rank: 5, jobs: 4, where: 'adamant', make: ['goods', 9], hours: 1.4, noise: 1, text: 'The blue metal of legend. Nobody has ever regretted digging here.' },

  windmill: { name: 'Windmill', cat: 'works', w: 3, cost: 1100, rank: 1, where: 'surface', gen: 12, text: 'Stands on the surface. Makes around 12 power, depending on the wind.' },
  wheel: { name: 'Water Wheel', cat: 'works', w: 4, cost: 2800, rank: 1, where: 'river', gen: 45, text: 'Steady power from the underground river. Find the river first.' },
  magma: { name: 'Magma Engine', cat: 'works', w: 5, cost: 14000, rank: 4, jobs: 2, where: 'magma', gen: 220, text: 'Vast power from the magma sea. Completely safe.' },
  hall: { name: 'Great Hall', cat: 'works', w: 8, cost: 2000, rank: 2, cap: 30, need: 'fun', price: 0, joy: 30, text: 'A grand meeting place. Deep Lifts stop only at the surface and at Great Halls. Weddings can be held here.' },
  barracks: { name: 'Barracks', cat: 'works', w: 5, cost: 2500, rank: 2, jobs: 4, upkeep: 90, text: 'The militia fights fires, thieves and worse. Required to become a Village.' },
  cleaner: { name: 'Chamber Crew', cat: 'works', w: 3, cost: 900, rank: 2, jobs: 3, upkeep: 40, text: 'Scrubs inn rooms after checkout. Keeps the vermin away.' },
  hospital: { name: 'Hospital', cat: 'works', w: 6, cost: 6000, rank: 3, jobs: 3, upkeep: 150, text: 'Soap, sutures and a stern Chief Medical Dwarf. The whole colony sheds stress faster. Required to become a Town.' },
  station: { name: 'Minecart Station', cat: 'works', w: 10, cost: 16000, rank: 4, jobs: 3, power: 12, where: 'deep', upkeep: 200, text: 'Trains of visitors arrive straight into the deeps. Build at level 20 or below. Required to become a City.' },
  throne: { name: 'Throne Hall', cat: 'works', w: 12, h: 2, cost: 60000, rank: 5, jobs: 4, power: 10, where: 'throne', text: 'Build it at level 45 or below and the monarch will come. The crowning work of a Mountainhome.' },
}
for (const [id, r] of Object.entries(ROOMS)) { r.id = id; r.h ||= 1 }

export const SHAFTS = {
  stairs: { name: 'Stairwell', cat: 'move', w: 2, rank: 1, base: 60, per: 90, max: 5, start: 2, text: 'Always quick, never queues. Dwarves grumble after climbing more than four flights.' },
  lift: { name: 'Mine Lift', cat: 'move', w: 2, rank: 1, base: 500, per: 90, max: 15, start: 6, cap: 8, speed: 2.2, fast: 5, car: 450, cars: 6, power: 1.5, text: 'Up to 15 levels. Hand-cranked and slow without power. Add cars when queues grow.' },
  deep: { name: 'Deep Lift', cat: 'move', w: 3, rank: 3, base: 4000, per: 120, max: 60, start: 20, cap: 18, speed: 3, fast: 11, car: 1500, cars: 6, power: 5, text: 'An express for the whole mountain. Stops only at the surface and at Great Halls.' },
  crank: { name: 'Crankshaft', cat: 'move', w: 1, rank: 1, base: 80, per: 45, max: 60, start: 4, text: 'Carries power down from windmills or up from the deep. Powers rooms up to 14 tiles away on each level it crosses.' },
}
for (const [id, s] of Object.entries(SHAFTS)) { s.id = id; s.shaft = true }
export const CORRIDOR = { id: 'corridor', name: 'Corridor', cat: 'move', w: 1, h: 1, cost: 0, rank: 1, text: 'Opens any gap between two tunnels, however wide, or digs on to explore. New rooms, stairs and lifts open small gaps themselves.' }

export const RANKS = [
  null,
  { name: 'Outpost', bonus: 0 },
  { name: 'Hamlet', pop: 24, bonus: 2000, needs: [['tavern', 'a Tavern']] },
  { name: 'Village', pop: 70, bonus: 5000, tithe: .1, needs: [['barracks', 'a Barracks'], ['@fun', 'a place of leisure']] },
  { name: 'Town', pop: 150, bonus: 12000, tithe: .2, needs: [['hospital', 'a Hospital'], ['@liaison', 'a good report from the Outpost Liaison']] },
  { name: 'City', pop: 270, bonus: 30000, tithe: .3, needs: [['station', 'a Minecart Station'], ['wonder', 'an open Natural Wonder']] },
  { name: 'Mountainhome', pop: 420, bonus: 100000, tithe: 0, needs: [['throne', 'a Throne Hall'], ['@mood', 'average mood of 60']] },
]

export const WONDERS = [
  { id: 'crystal', name: 'Crystal Grotto' },
  { id: 'glow', name: 'Glowcap Forest' },
  { id: 'falls', name: 'Hidden Falls' },
  { id: 'bones', name: 'Bones of the Old Wyrm' },
]

export const FIRST = 'Urist Kadol Bomrek Zon Ingish Litast Rigoth Mistem Sibrek Lokum Erush Olin Asob Vabok Domas Edem Fath Kogan Tekkud Zuglar Ast Rakust Stukos Iden Rovod Tosid Melbil Unib Cog Deduk Reg Shorast Zas Goden Medtob Nish Obok Dastot Ducim Feb Led Limul Mebzuth Morul Onul Sodel Thob Tirist Udib Aban'.split(' ')
export const LAST_A = 'Gem Copper Ale Iron Moss Lantern Granite Beard Hammer Mug Coal Amber Tunnel Boulder Silver Barrel Pebble Anvil Torch Cavern'.split(' ')
export const LAST_B = 'clod fist brew foot delver helm song whisker shield pick belly forge cap keeper stone gleam braid toe chant spark'.split(' ')
