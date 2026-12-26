// Everything the page says.
export const NTH = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth']
export const nth = (g) => NTH[g] || `${g}th`
const TEN = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
export const touch = () => matchMedia('(pointer: coarse)').matches

/** What the others have grown. has: as it is said of some of them; means: what comes of it. */
export const GROWN = {
  wall: ['thick walls', 'a wall outlasts one burst'],
  shy: ['grown shy', 'they won’t stay beside their like for long'],
  anchor: ['hooks', 'they hold on when the chain is pulled back'],
  swimmer: ['flagella', 'the more of them, the faster the whole chain'],
  divider: ['learned to hurry', 'they divide while they are still on their way'],
  slime: ['a coat of slime', 'stingers and eaters slip off'],
  toxin: ['poison', 'burst one close to your egg and a cell of yours goes numb']
}
const verb = (g) => (g === 'shy' || g === 'divider' ? '' : 'grown ')
export function generation(gen, news, arms, captives, known) {
  const who = `<b>${nth(gen)} generation.</b> `, two = (arms > 1 ? 'Two chains this time. ' : '') + (captives ? (captives > 1 ? 'They have two of yours with them. ' : 'They have one of yours with them. ') : '')
  if (captives && !known) return `${who}${two}<b>Burst a cell right beside ${captives > 1 ? 'one of them' : 'it'} and it comes home.</b>`
  if (!news) return who + (two || 'They have changed little.')
  const [has, means] = GROWN[news.gene], share = Math.max(1, Math.round(news.share * 10)), was = Math.round(news.was * 10)
  if (news.new) return `${who}${two}Some of them have ${verb(news.gene)}${has}: ${means}.`
  return `${who}${two}${TEN[share]} in ten have ${verb(news.gene)}${has}${was < share && was > 0 ? `, up from ${TEN[was].toLowerCase()}` : ''}. Those were the ones that outlived the others: ${means}.`
}

export const HINTS = {
  tap: () => `${touch() ? 'Touch' : 'Click'} a cell of the chain. It turns into the kind you have loaded, and <b>three alike in a row burst</b>.`,
  gap: () => 'The gap pulls everything in front of it back. <b>Nothing else holds it.</b>',
  chain: () => 'Where the ends that meet are alike, <b>it goes on</b>. Look for those.',
  swap: () => (touch() ? 'Nothing fits? <b>Touch your egg</b> to swap what is loaded for what comes next.' : 'Nothing fits? <b>Space or the right button</b> swaps what is loaded for what comes next.'),
  coat: () => 'It is boring through the coat. Pull it back!'
}

/** What is said when something has got in. True, every one; the page about it says where from. */
export const FACTS = [
  'About eight per cent of your own genome got in like this.',
  'The placenta is built with the help of a protein that once belonged to a virus. What gets in can be put to use.',
  'They take things along, too. The gene with which one virus gives chickens cancer was once the chicken’s own.',
  'Bacteria keep pieces of the viruses they survive, to know them again. That is what CRISPR is.',
  'Animals guard their germline in the same way: with small copies of what got in long ago.',
  'It is happening to koalas now: a virus is on its way into their germline.'
]
const COLOUR = ['green', 'amber', 'blue', 'red', 'violet', 'silver']
export const home = (organ) => `<b>It is home.</b> ${{ plain: 'One more to stand between them and the others.', gland: 'It fires for you again.', sting: 'It has its harpoon ready.', cilia: 'It beats again.', eater: 'It is hungry.', light: 'It shines again.', drum: 'It listens again.', nerve: 'It feels you again.', ink: 'It is dark with ink.', jelly: 'Your coat is thicker again.' }[organ]}`
export const turned = 'It held out as long as it could. <b>Now it is one of them.</b>'
export const breach = () => '<b>It is through.</b> Every ten that follow it cost you a cell. Burst them while they pour in!'
export const healed = (fact, kind) => `<b>What got in stays in.</b> From now on your line knows the ${COLOUR[kind] || ''} ones: two of them are enough. ${fact}`

/** What one sees in a medusa, and why. */
const SEEN = { sting: 'long threads that sting', cilia: 'combs that break the light into colours', eater: 'a frilled mouth', light: 'a lamp at the tip of every arm', drum: 'stones to hear with', nerve: 'a ring of nerve that sparks', ink: 'a stomach dark with ink', jelly: 'a thick bell' }
export const KINDS = ['Spirogyra', 'Zygnema', 'Ulothrix', 'Anabaena', 'Oedogonium', 'Fragilaria']
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
export function hatched({ name, organs, knows }, burst, best) {
  const has = Object.keys(SEEN).filter((k) => organs[k]), in_ = Object.keys(knows).map((k) => `<i>${KINDS[k]}</i>`)
  return `<h2>It hatches.</h2><p><b><i>${name}</i></b>, the first of its kind. ${has.length ? `It has ${list(has.map((k) => SEEN[k]))}, because that is what you chose.` : 'It has nothing it could do without, because that is what you chose.'}</p>
<p>${in_.length ? `The coloured spots are not its own: ${list(in_)} got in once, and ${in_.length > 1 ? 'they stay' : 'it stays'} in the family.` : 'Nothing ever got in. There is not a spot on it.'}</p>
<p class="quiet">Ten generations. ${burst.toLocaleString('en')} of the others burst; the longest reaction had ${best} steps.</p>`
}

export const about = `<h2>What stays in the line</h2>
<p>The germline is the line of cells that runs from egg to egg, through every animal that ever lived. Whatever gets into it is handed down to everyone after.</p>
<p>That has happened to us, often. About eight per cent of the human genome is what is left of retroviruses that got into somebody’s germline. Most of it lies still. Some of it was put to use: syncytin, a protein that helps to build the placenta, was part of a virus’s coat.</p>
<p>Viruses carry things off, too. The gene with which Rous sarcoma virus gives chickens tumours is one of the chicken’s own; the virus had picked it up on the way.</p>
<p>And what got in once helps against the next. Bacteria store pieces of the viruses they survive and cut whatever matches (CRISPR). In animals, small RNAs made from the remains of old intruders guard the germline itself.</p>
<p>The chain in this game really evolves. Each one descends from the cells of the one before that outlived their neighbours. Nothing in it knows how you play; what you leave alive has the children.</p>
<p>The six kinds are real and live in fresh water, and one tells them apart as you do: by the spiral of <i>Spirogyra</i>, the two stars of <i>Zygnema</i>, the band of <i>Ulothrix</i>, the beads of <i>Anabaena</i>, the net of <i>Oedogonium</i>, the ribs of <i>Fragilaria</i>. What hatches in the end is modelled on an ephyra, a young jellyfish.</p>
<p class="quiet">Eight per cent: International Human Genome Sequencing Consortium, <i>Nature</i> 409 (2001). Syncytin: Mi and others, <i>Nature</i> 403 (2000). What a virus carried off: Stehelin and others, <i>Nature</i> 260 (1976). CRISPR: Barrangou and others, <i>Science</i> 315 (2007). Small RNAs: Brennecke and others, <i>Cell</i> 128 (2007). Koalas: Tarlinton and others, <i>Nature</i> 442 (2006).</p>`
