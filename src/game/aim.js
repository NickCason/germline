// Which cell is meant by a place on the slide. The nearest, but among those close by one that would do something; and what has lit up stays chosen for a while, for the chain moves on under the pointer.
// spots: where every cell is, as [lane, index, x, y]. reach: how far away a cell may be; give: how much farther away one may be that would burst; lit: the cell chosen last.
export function aim(run, spots, [px, py], { reach = 1.6, give = 0.7, lit = null } = {}) {
  let best = null
  for (const [lane, i, x, y] of spots) {
    const d = Math.hypot(x - px, y - py)
    if (d > reach) continue
    const id = run.chains[lane].links[i].id, plan = run.foresee(lane, i), n = plan.flat().length, cost = d - (n ? give * Math.min(1, 0.55 + n * 0.09) : 0) - (n && id === lit ? 0.55 : 0)
    if (!best || cost < best.cost) best = { cost, lane, i, id, plan, n, x, y }
  }
  return best
}
