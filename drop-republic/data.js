// Everything you would tune by hand lives here. No DOM, no logic beyond small formulas.

export const TECHS = {
  range: { name: 'Range', blurb: 'Fuel to reach further from your own colonies.' },
  speed: { name: 'Speed', blurb: 'Light-years covered each turn.' },
  guns: { name: 'Weapons', blurb: 'Hitting power of ships and batteries.' },
  shields: { name: 'Shields', blurb: 'How much ships and batteries can take.' },
  mini: { name: 'Miniaturisation', blurb: 'Builds the same ship from less metal, for more credits.' },
  suits: { name: 'Powered suits', blurb: 'Strength of infantry, dropping or dug in.' },
  radical: { name: 'Radical ideas', blurb: 'Nobody knows what the eggheads will come up with. That includes the eggheads.' },
}
// Spending has diminishing returns, as in Ho!: little and often beats all at once.
export const thrift = { tech: .78, colony: .62 }
export const PROTOTYPE = 2   // the first ship of a new design costs this many times the normal price
export const FORTS = 4        // orbital forts one world can hold
export const TECH_IDS = Object.keys(TECHS)
export const TECH_MAX = 12
export const techCost = lv => Math.round(70 * 1.42 ** (lv - 1))

// cr and metal are the level 1 price. range and speed multiply the tech figure.
export const HULLS = {
  scout: { cr: 30, metal: 3, hp: 8, gun: 0, range: 1.7, speed: 1.5 },
  frigate: { cr: 55, metal: 9, hp: 22, gun: 6, range: 1, speed: 1.2 },
  destroyer: { cr: 120, metal: 22, hp: 54, gun: 14, range: 1, speed: 1 },
  dread: { cr: 300, metal: 56, hp: 150, gun: 37, range: .95, speed: .85 },
  transport: { cr: 70, metal: 12, hp: 32, gun: 0, range: 1, speed: .95, carry: 4 },
  colony: { cr: 95, metal: 14, hp: 20, gun: 0, range: 1.05, speed: .85, pop: 10 },
  fort: { cr: 65, metal: 13, hp: 62, gun: 14, range: 0, speed: 0 },
}
export const HULL_IDS = Object.keys(HULLS)
export const HULL_NAMES = {
  republic: { scout: 'Pathfinder scout', frigate: 'Horatius frigate', destroyer: 'Leonidas destroyer', dread: 'Cincinnatus dreadnought', transport: 'Drop transport', colony: 'Colony ark', fort: 'Orbital fort' },
  bug: { scout: 'Spore', frigate: 'Stinger', destroyer: 'Ravager', dread: 'Leviathan', transport: 'Brood carrier', colony: 'Seeder', fort: 'Hive polyp' },
  rebel: { scout: 'Courier', frigate: 'Gunrunner', destroyer: 'Armed freighter', dread: 'Stolen cruiser', transport: 'Militia hauler', colony: 'Homesteader', fort: 'Mine platform' },
}
export const HULL_BLURB = {
  scout: 'Unarmed and long-legged. Usually slips past enemy guns.',
  frigate: 'Quick and cheap. Good at chasing scouts off your lawn.',
  destroyer: 'The working warship.',
  dread: 'Heavy guns and one extra nuclear torpedo per battle.',
  transport: 'Carries four regiments. Without boots on the ground you hold nothing.',
  colony: 'Settles an empty world with ten thousand volunteers.',
  fort: 'Cannot move, but gives far more gun for the metal. Four to a world.',
}

export const BUILDINGS = {
  foundry: { name: 'Foundry', max: 5, cr: 90, metal: 10, blurb: 'Builds ships faster and lifts income 8% a level.' },
  battery: { name: 'Defense batteries', max: 5, cr: 70, metal: 10, blurb: 'Ground guns that fire on anything hostile in orbit.' },
  barracks: { name: 'Barracks', max: 4, cr: 60, metal: 4, blurb: 'Trains a regiment a turn per level and houses four.' },
}
export const buildingCost = (id, lv) => ({ cr: Math.round(BUILDINGS[id].cr * 1.6 ** lv), metal: Math.round(BUILDINGS[id].metal * 1.4 ** lv) })

const grow = lv => 1.24 ** (lv - 1)
export const lift = grow
export const rangeAt = lv => 6.2 + 1.25 * (lv - 1)
export const speedAt = lv => 3 + .55 * (lv - 1)

// Traits multiply the owner's figures. ideal is the world that faction calls paradise.
export const FACTIONS = {
  republic: { kind: 'republic', name: 'The Republic', short: 'Republic', color: '#5b9bd6', ideal: { t: 20, g: 1 }, traits: { suits: 1.1 }, blurb: 'You. Naturally.' },
  vermilion: { kind: 'bug', name: 'Brood Vermilion', short: 'Vermilion', color: '#e0503a', ideal: { t: 62, g: 1.3 }, traits: { growth: 1.35, research: .72, hp: .9, cost: .85, suits: 1.05 }, blurb: 'Endless warriors. Individually stupid, collectively a problem.' },
  ochre: { kind: 'bug', name: 'Brood Ochre', short: 'Ochre', color: '#e2a92e', ideal: { t: 88, g: .7 }, traits: { growth: 1.6, research: .65, speed: 1.2, cost: .8, hp: .8 }, blurb: 'Hoppers. They spread faster than a rumour in boot camp.' },
  viridian: { kind: 'bug', name: 'Brood Viridian', short: 'Viridian', color: '#62b552', ideal: { t: 38, g: 1.9 }, traits: { growth: 1.15, research: .85, battery: 1.6, cost: .95 }, blurb: 'Plasma casters. Their worlds shoot back.' },
  ballot: { kind: 'rebel', name: 'The Ballot Front', short: 'Ballot Front', color: '#c774d8', ideal: { t: 14, g: .9 }, traits: { research: 1.1, suits: .9 }, blurb: 'They want the vote without serving for it. Imagine.' },
  carthage: { kind: 'rebel', name: 'New Carthage Compact', short: 'New Carthage', color: '#e8e0c8', ideal: { t: 30, g: .8 }, traits: { income: 1.15, suits: .8, cost: .95 }, blurb: 'Merchants who stopped paying their taxes and started buying warships.' },
  quiet: { kind: 'rebel', name: 'The Quiet Sun', short: 'Quiet Sun', color: '#4fc7b8', ideal: { t: -8, g: 1.1 }, traits: { hp: 1.15, growth: .9, battery: 1.2 }, blurb: 'Pacifists, with an alarming number of torpedoes.' },
}
export const FOES = Object.keys(FACTIONS).slice(1)

export const LEVELS = [
  { id: 'recruit', name: 'Recruit', income: .75, aggro: 1.7, start: 0, blurb: 'The enemy is as slow-witted as advertised.' },
  { id: 'trooper', name: 'Trooper', income: 1, aggro: 1.25, start: 0, blurb: 'A fair fight. Regrettable, but it happens.' },
  { id: 'veteran', name: 'Veteran', income: 1.3, aggro: 1.15, start: 1, blurb: 'They have been told how badly this will hurt and came anyway.' },
  { id: 'marshal', name: 'Sky Marshal', income: 1.7, aggro: 1.05, start: 2, blurb: 'Everybody drops. Nobody comes back.' },
]
export const SIZES = { small: { name: 'Sector', n: 14, foes: 2 }, medium: { name: 'Cluster', n: 24, foes: 3 }, large: { name: 'Quadrant', n: 38, foes: 4 } }
export const SHAPES = { cloud: 'Cloud', spiral: 'Spiral', ring: 'Ring', lanes: 'Two shores' }

// Citizenship: honour comes from battles and liberated worlds. Each step enfranchises a new class of veterans, who vote in a doctrine.
export const HONOUR_STEPS = [12, 32, 60, 95, 140, 195, 260, 335]
export const DOCTRINES = {
  drops: { name: 'Everybody drops', text: 'Transports carry 2 more regiments each.' },
  fights: { name: 'Everybody fights', text: 'Colonies raise twice the militia.' },
  service: { name: 'Service guarantees citizenship', text: 'Barracks train 1 more regiment a turn and house 4 more.' },
  taxes: { name: 'Taxpayers, do your part', text: 'All colonies earn 12% more.' },
  salvage: { name: 'Waste is treason', text: 'Scrap and battle wrecks return far more metal.' },
  terraform: { name: 'Make it look like home', text: 'Terraforming works 50% faster.' },
  deep: { name: 'Dig for victory', text: 'Mining yields 40% more for the same credits.' },
  gunnery: { name: 'Marksmanship badge', text: 'Ship guns hit 12% harder.' },
  hulls: { name: 'Built by the lowest bidder', text: 'Ships cost 12% fewer credits.' },
  science: { name: 'Fund the eggheads', text: 'Research goes 20% further.' },
  nukes: { name: 'Nuke it from here', text: 'One more nuclear torpedo and one more orbital strike per battle.' },
  medics: { name: 'Nobody left behind', text: 'A third of regiments lost in a victory return to duty.' },
}

export const MARKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'General', 'Fleet Marshal', 'Sky Marshal']

export const STAR_NAMES = 'Achernar,Agrippa,Alamo,Antietam,Bastogne,Belisar,Bismuth,Borodin,Cannae,Carillon,Catawba,Corregidor,Dakota,Deneb Minor,Drake,Dunkirk,Eisenhut,Fomalhaut,Gallipol,Gettys,Halcyon,Hastings,Inchon,Iwo Prime,Jericho,Kadesh,Khe Sanh,Kursk,Lepanto,Leyte,Lodi,Maginot,Marengo,Marne,Megiddo,Midway,Nineveh,Okinawa Deep,Ortona,Palisade,Pelelu,Pharsal,Plataea,Poitiers,Port Heron,Ramillies,Rorke,Salamis,Saratoga,Sedan,Shiloh,Tannhaus,Tarawa,Tobruk,Trafalgar,Valmy,Verdun,Vimy,Waterloo,Yorktown,Zama,Zulu Reach'.split(',')
export const HOME_NAMES = { republic: 'New Geneva', vermilion: 'Redmaw', ochre: 'Skitter', viridian: 'Rotglass', ballot: 'Suffrage', carthage: 'Carthage', quiet: 'Stillpoint' }

// Climate names double as planet sprite names.
export function climate(p) {
  if (p.t < -70) return 'ice'
  if (p.t < -20) return 'tundra'
  if (p.size < 48) return p.t > 95 ? 'lava' : 'barren'
  if (p.t > 120) return 'lava'
  if (p.t > 75) return 'toxic'
  if (p.t > 42) return 'desert'
  if (p.g > 1.7) return 'jungle'
  return p.g < .75 ? 'ocean' : 'terran'
}
