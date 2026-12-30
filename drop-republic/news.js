// Newsnet: the Republic's only news service, and therefore its best. Also the field manual.
import { FACTIONS, TECHS, HULL_NAMES, BUILDINGS, HULLS } from './data.js'
const N = v => Math.round(v).toLocaleString('en')
const s = (n, w) => `${N(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`
const cap = t => t[0].toUpperCase() + t.slice(1)

// Turns one simulation event into a story. big stories open the bulletin; the rest wait in the ticker.
export function story(S, e) {
  const p = e.p && S.planet(e.p), at = p?.name, foe = i => FACTIONS[S.players[i].f].name, pick = (...l) => l[(e.turn * 7 + (e.p || 0) * 3) % l.length], bug = i => S.players[i].kind === 'bug', cas = n => n ? `We lost ${s(n, 'ship')}.` : 'We lost nothing.'
  switch (e.k) {
    case 'space': return e.won
      ? { tone: 'good', face: 'marshal', big: 1, title: e.defend ? `${at} stands` : `Victory above ${at}`, text: `${s(e.kills, 'enemy ship')} destroyed. ${cas(e.lost)}${e.metal ? ` Salvage crews recovered ${N(e.metal)} metal.` : ''} ${pick('Fleet command calls it a textbook engagement and will be printing a textbook.', 'Crews have been awarded an extra pudding.', 'The enemy could not be reached for comment, or found.')}`, p: e.p }
      : { tone: 'bad', face: 'marshal', big: 1, title: e.fled ? `Fleet repositions from ${at}` : `Heroic sacrifice at ${at}`, text: `${s(e.lost, 'ship')} lost, ${N(e.kills)} of theirs with them. ${e.fled ? 'The survivors are advancing in the direction of home.' : pick('Their names will be read aloud, briefly.', 'Citizens are reminded that morale is mandatory.')}`, p: e.p }
    case 'ground': return e.won
      ? { tone: 'good', face: 'sergeant', big: 1, title: e.defend ? `Garrison holds ${at}` : `${at} is ours`, text: e.defend ? `The landing was thrown back. ${s(e.left, 'regiment')} still on their feet.` : `${s(e.sent, 'regiment')} dropped, ${N(e.left)} standing at the end of it. ${pick('Everyone who walked back is eligible to vote.', 'The flag went up at local noon.', 'I am almost proud of you apes.')}`, p: e.p }
      : { tone: 'bad', face: 'sergeant', big: 1, title: e.defend ? `${at} has fallen` : e.fled ? `Retrieval from ${at}` : `The drop on ${at} failed`, text: e.defend ? `${cap(foe(e.foe))} holds the surface. We will want it back.` : e.fled ? `The boats got ${s(e.left, 'regiment')} out. Nobody was left behind who could still shout.` : `${s(e.sent, 'regiment')} went down. None came back up.`, p: e.p }
    case 'settle': return { tone: 'good', face: 'anchor', title: `New colony on ${at}`, text: pick('Ten thousand volunteers have found out what they volunteered for.', 'The first building completed was the recruiting office.', 'Settlers describe the view as "present".'), p: e.p }
    case 'rival': return { tone: 'bad', face: 'anchor', title: `${cap(foe(e.by))} ${bug(e.by) ? 'nests on' : 'settles'} ${at}`, text: 'Experts agree that this was our planet all along.', p: e.p }
    case 'taken': return { tone: 'info', face: 'anchor', title: `${foe(e.by)} takes ${at}`, text: `${foe(e.from)} has one world fewer. Newsnet wishes both sides every misfortune.`, p: e.p }
    case 'ash': return { tone: e.by ? 'bad' : 'info', face: 'marshal', big: !e.by || !e.from, title: `${at} is silent`, text: e.by ? 'Bombardment has emptied the colony. The world is unclaimed.' : 'Our bombardment is complete. There is nobody left to surrender. The world is free to settle.', p: e.p }
    case 'bombard': return e.by ? { tone: 'bad', face: 'anchor', title: `${at} under bombardment`, text: 'Citizens are advised to stand somewhere else.', p: e.p } : { tone: 'info', face: 'marshal', title: `Bombardment of ${at} continues`, text: 'Their numbers and works are being ground down from orbit.', p: e.p }
    case 'scoutlost': return { tone: 'bad', face: 'marshal', title: `Scout lost at ${at}`, text: 'It did report back first. Mostly screaming.', p: e.p }
    case 'fall': return e.o ? { tone: 'good', face: 'anchor', big: 1, sting: 1, title: `${foe(e.o)} is destroyed`, text: bug(e.o) ? 'The last nest is ash. Schoolchildren have been given the afternoon off to stamp on things.' : 'The rebellion is over. The rebels have been offered a very long course in civics.' } : null
    case 'tech': return { tone: 'good', face: 'boffin', title: `${TECHS[e.t].name} reaches level ${e.lv}`, text: e.t === 'suits' ? 'Troopers feel the difference at once.' : e.t === 'mini' ? 'The same ship, with less ship in it.' : 'New designs can use it. Batteries already do. Visit the shipyard to redraw your hulls.', go: e.t === 'suits' ? null : 'designs' }
    case 'radical': return { tone: 'good', face: 'boffin', big: 1, title: 'The eggheads have had an idea', text: { tech: `A lucky accident: ${e.t ? `${TECHS[e.t].name} jumps to level ${e.lv}` : 'mostly smoke, this time'}.`, warm: 'Orbital mirrors! Every colony moves 14 degrees closer to perfect.', ore: `Deep sounding finds 90 more metal under ${at}.`, survey: 'A very large telescope shows us every world on the map, as it is today.', grant: `They have patented the wheel again. Royalties come to ${N(e.n)} credits.`, recruits: 'A stirring new jingle brings two regiments to every colony.' }[e.what], p: e.p }
    case 'vote': return { tone: 'good', face: 'marshal', big: 1, sting: 1, vote: 1, title: 'New citizens, new vote', text: 'Service guarantees citizenship. Your veterans have earned the franchise, and they would like to use it.' }
    case 'dry': return { tone: 'bad', face: 'anchor', title: `The mines on ${at} are empty`, text: 'Every gram is out. Its funds now go to other work.', p: e.p }
    case 'green': return { tone: 'good', face: 'boffin', title: `${at} is paradise`, text: 'The temperature is exactly right. Beaches open Tuesday.', p: e.p }
    case 'broke': return { tone: 'bad', face: 'marshal', title: 'Spending exceeds income', text: 'Upkeep is eating the treasury. Scrap old ships or raise more taxpayers.', go: 'treasury' }
    case 'sold': return { tone: 'bad', face: 'marshal', title: `${HULL_NAMES.republic[e.k]} sold to pay the bills`, text: 'The treasury is empty.', go: 'treasury' }
  }
  return null
}
// Finished work is rolled into one line, so a busy empire is not a noisy one.
export function works(S, list) {
  if (!list.length) return null
  const by = {}; for (const e of list) { const n = BUILDINGS[e.what]?.name || HULL_NAMES.republic[e.what], k = `${n} at ${S.planet(e.p).name}`; by[k] = (by[k] || 0) + 1 }
  const l = Object.entries(by).map(([k, n]) => n > 1 ? `${n} × ${k}` : k)
  return { tone: 'good', face: 'anchor', title: l.length === 1 ? `Ready: ${l[0]}` : `${list.length} projects finished`, text: l.join('. ') + '.', p: list[0].p }
}

const gun = Object.entries(HULLS)
export const MANUAL = [
  ['Winning', 'icon.honour', 'Missions state their goal under the turn counter. In a random posting, destroy every enemy or hold seven worlds in ten.'],
  ['Money', 'icon.credits', 'Colonies earn by population. Cold, hot, heavy or feeble worlds cost upkeep until they are improved. Each turn the surplus splits three ways, as you set in the treasury: savings, research and colony work. Doubling the spending on one thing never doubles the result, so spread it about.'],
  ['Metal', 'icon.metal', 'There is only so much of it. Every ship takes metal, every mine runs dry, and scrap returns part of what went in. Win battles to keep the wrecks. Miniaturised designs need less metal and more money.'],
  ['Worlds', 'icon.temp', 'Our people like 20 degrees and 1 g. Colony funds can correct the temperature. Nothing corrects gravity. An arc under an empty world shows how it would suit us: green is good, amber will need work, red is an outpost at best.'],
  ['Ships', 'icon.speed', 'A fleet may travel to any world within its range of one of your colonies, at the pace of its slowest ship. Fleets fight only at worlds. Damage is repaired over your own colonies.'],
  ['Designs', 'icon.mini', 'Research does not improve ships already built. Redraw a hull in the shipyard to use your new technology. The first ship of a new design costs double, so do not redraw for every small gain.'],
  ['Battles', 'icon.nuke', 'Take command and your torpedoes are yours to aim. Tap an enemy to focus fire. Faster fleets shoot first. Withdraw early if you mean to withdraw at all.'],
  ['The drop', 'icon.troops', 'Warships alone cannot take a world. Clear its orbit and batteries, then land regiments from transports. Tap the battlefield to call an orbital strike. Warships left in orbit bombard: slow, thorough, and bad for property values.'],
  ['Citizenship', 'icon.honour', 'Battles and liberated worlds earn honour. Every so often there is enough of it to enfranchise a new class of veterans, who vote in a doctrine that lasts for the rest of the war.'],
  ...Object.entries(FACTIONS).slice(1).map(([k, F]) => [F.name, `face.${k}`, F.blurb + ' ' + (F.kind === 'bug' ? 'Bugs never negotiate, never retreat and never pay for parking.' : 'Rebels fly stolen and converted hulls, and carry torpedoes on their cruisers.')]),
]
