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
export function generation(gen, news, arms) {
  const who = `<b>${nth(gen)} generation.</b> `, two = arms > 1 ? 'Two chains this time. ' : ''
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
  'No placenta without a protein that once belonged to a virus. What gets in can be put to use.',
  'Bacteria keep a piece of every virus they survive, to know it again. That is what CRISPR is.',
  'Your germline is guarded in the same way: by small copies of what got in long ago.',
  'It is happening to koalas now: a virus is on its way into their germline.'
]
export const breach = (knew) => `<b>It is through.</b> Every dozen that follow it cost you a cell. Burst them while they pour in!`
export const healed = (fact, kind) => `<b>What got in stays in.</b> From now on your line knows its kind: two of them are enough. ${fact}`

export const about = `<h2>What stays in the line</h2>
<p>The germline is the line of cells that runs from egg to egg, through every animal that ever lived. Whatever gets into it is handed down to everyone after.</p>
<p>That has happened to us, often. About eight per cent of the human genome is what is left of retroviruses that got into somebody’s germline. Most of it lies still. Some of it was put to use: syncytin, without which there is no placenta, comes from a virus’s coat.</p>
<p>And what got in once helps against the next. Bacteria store pieces of the viruses they survive and cut whatever matches (CRISPR). In animals, small RNAs made from old intruders guard the germline itself.</p>
<p>The chain in this game really evolves. Each one descends from the cells of the one before that outlived their neighbours. Nothing in it knows how you play; what you leave alive has the children. The six kinds live in fresh water, and they do look like that inside: <i>Spirogyra, Zygnema, Ulothrix, Anabaena, Oedogonium, Fragilaria</i>.</p>
<p class="quiet">Eight per cent: International Human Genome Sequencing Consortium, <i>Nature</i> 409 (2001). Syncytin: Mi and others, <i>Nature</i> 403 (2000). CRISPR: Barrangou and others, <i>Science</i> 315 (2007). Small RNAs: Brennecke and others, <i>Cell</i> 128 (2007). Koalas: Tarlinton and others, <i>Nature</i> 442 (2006).</p>`
