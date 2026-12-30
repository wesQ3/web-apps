// Fifteen postings. Fixed seeds, so everyone fights over the same stars.
// goal kinds are explained in Sim.goal(). tweak.mark picks the world the goal is about.
export const MISSIONS = [
  { id: 1, name: 'Fresh meat', seed: 11, n: 7, shape: 'cloud', foes: ['vermilion'], level: 'recruit', goal: { k: 'colonies', n: 4 }, par: 14, tweak: { bonus: 1, calm: 40, gifts: 3 },
    brief: 'Congratulations on your commission, citizen. The frontier is empty and it is ours. Plant the flag on four worlds. Reports of large insects are exaggerated and also classified.' },
  { id: 2, name: 'Pest control', seed: 23, n: 8, shape: 'cloud', foes: ['vermilion'], level: 'recruit', goal: { k: 'conquer' }, par: 45, tweak: { bonus: 1 },
    brief: 'The insects are real. They have thrown the first stone, and the stone was the size of a city. Find Brood Vermilion and wipe out every last nest.' },
  { id: 3, name: 'No taxation', seed: 31, n: 10, shape: 'cloud', foes: ['ballot'], level: 'recruit', goal: { k: 'capture' }, par: 45, tweak: { bonus: 1, mark: 'foe' },
    brief: 'The colony of Suffrage has declared that anyone may vote, whether or not they have served. The Senate is appalled. Take their capital and explain civics to them.' },
  { id: 4, name: 'Saucepan summer', seed: 44, n: 11, shape: 'spiral', foes: ['ochre'], level: 'recruit', goal: { k: 'metal', n: 600 }, limit: 70, par: 40, tweak: {},
    brief: 'The yards are starving. Stockpile 600 metal before the brood eats the ore out from under us. Dig, scrap and collect cookware.' },
  { id: 5, name: 'Hold the wall', seed: 52, n: 12, shape: 'lanes', foes: ['vermilion'], level: 'trooper', goal: { k: 'hold', turn: 40 }, par: 40, tweak: { mark: 'front', bonus: 1 },
    brief: 'One fortress world stands between the brood and everyone you have ever met. Keep it in our hands until turn 40. Relief is on the way. Probably.' },
  { id: 6, name: 'The merchant war', seed: 67, n: 14, shape: 'cloud', foes: ['carthage'], level: 'trooper', goal: { k: 'conquer' }, par: 70, tweak: {},
    brief: 'New Carthage has stopped paying its taxes and started buying warships. Send the auditors. The auditors wear powered armour.' },
  { id: 7, name: 'Glass and fire', seed: 71, n: 14, shape: 'ring', foes: ['viridian'], level: 'trooper', goal: { k: 'conquer' }, par: 80, tweak: {},
    brief: 'Brood Viridian lobs plasma into orbit from its own backside. Military Intelligence said this was impossible. Military Intelligence has been reassigned.' },
  { id: 8, name: 'Two fronts', seed: 88, n: 18, shape: 'lanes', foes: ['vermilion', 'ballot'], level: 'trooper', goal: { k: 'conquer' }, par: 100, tweak: { bonus: 1 },
    brief: 'The rebels claim the bugs would leave us alone if we left them alone. The bugs have declined to comment. Destroy both.' },
  { id: 9, name: 'Capture the thinker', seed: 93, n: 16, shape: 'spiral', foes: ['vermilion'], level: 'trooper', goal: { k: 'brain' }, limit: 120, par: 75, tweak: { mark: 'foe', brain: 1 },
    brief: 'Something down there is doing their thinking for them, and we want it alive. Do not bombard the world of Redmaw to ash. Land, and bring the brain home.' },
  { id: 10, name: 'Hoppers', seed: 104, n: 20, shape: 'cloud', foes: ['ochre', 'ochre'], level: 'trooper', goal: { k: 'colonies', n: 14 }, limit: 110, par: 80, tweak: {},
    brief: 'Two swarms of Brood Ochre are settling everything that stands still. Hold fourteen worlds before they do.' },
  { id: 11, name: 'The loud pacifists', seed: 117, n: 18, shape: 'ring', foes: ['quiet'], level: 'veteran', goal: { k: 'capture' }, par: 90, tweak: { mark: 'foe' },
    brief: 'The Quiet Sun wishes only to be left in peace behind nine hundred torpedo launchers. Take Stillpoint. Softly, if you can.' },
  { id: 12, name: 'Franchise', seed: 126, n: 20, shape: 'cloud', foes: ['vermilion', 'carthage'], level: 'veteran', goal: { k: 'citizens', n: 200 }, limit: 130, par: 85, tweak: {},
    brief: 'The Senate needs new citizens, and there is only one way to make them. Earn 200 honour in battle. Everybody fights.' },
  { id: 13, name: 'Last ship out', seed: 131, n: 20, shape: 'lanes', foes: ['viridian', 'ochre'], level: 'veteran', goal: { k: 'hold', turn: 60 }, par: 60, tweak: { mark: 'front', bonus: 2 },
    brief: 'Two broods, one outpost, nine thousand civilians on the pad. Hold until turn 60.' },
  { id: 14, name: 'Civil war', seed: 149, n: 26, shape: 'spiral', foes: ['ballot', 'carthage', 'quiet'], level: 'veteran', goal: { k: 'conquer' }, par: 130, tweak: { bonus: 1 },
    brief: 'The rebels have finally found something to agree on, and it is you. Restore the Republic, one capital at a time.' },
  { id: 15, name: 'Would you like to know more?', seed: 158, n: 32, shape: 'cloud', foes: ['vermilion', 'viridian', 'ochre', 'ballot'], level: 'veteran', goal: { k: 'conquer' }, par: 150, tweak: { bonus: 2 },
    brief: 'This is it. Every brood, every traitor, every star on the map. Come on, you apes. Your grandchildren will read about this in a mandatory course.' },
]
export const missionOptions = m => ({ seed: m.seed * 7919, shape: m.shape, foes: m.foes, level: m.level, mission: { id: m.id, goal: m.goal, limit: m.limit || 0, par: m.par }, tweak: { n: m.n, ...m.tweak } })
// Three medals inside par, two within half as long again, one for coming home at all.
export const medals = (m, turn) => turn <= m.par ? 3 : turn <= m.par * 1.5 ? 2 : 1

// A random posting, in the spirit of the old random mission generators.
export function randomMission(r, FOES) {
  const pick = l => l[Math.floor(r() * l.length)], nf = 1 + Math.floor(r() * 3), foes = [...FOES].sort(() => r() - .5).slice(0, nf)
  const n = 10 + nf * 5 + Math.floor(r() * 5), kind = pick(['conquer', 'conquer', 'capture', 'hold', 'colonies', 'citizens'])
  const goal = kind === 'colonies' ? { k: kind, n: Math.round(n * .55) } : kind === 'citizens' ? { k: kind, n: 90 + nf * 30 } : kind === 'hold' ? { k: kind, turn: 35 + nf * 8 } : { k: kind }
  const op = ['Operation', 'Case', 'Plan', 'Sortie'], a = ['Iron', 'Brave', 'Tidy', 'Loyal', 'Thunder', 'Sudden', 'Patriot', 'Polite', 'Granite', 'Righteous'], b = ['Hammer', 'Handshake', 'Broom', 'Harvest', 'Anvil', 'Picnic', 'Lantern', 'Eagle', 'Census', 'Encore']
  return { name: `${pick(op)} ${pick(a)} ${pick(b)}`, seed: Math.floor(r() * 1e9), shape: pick(['cloud', 'spiral', 'ring', 'lanes']), foes, goal, n, tweak: { n, ...(kind === 'capture' ? { mark: 'foe' } : kind === 'hold' ? { mark: 'front', bonus: 1 } : {}) } }
}
