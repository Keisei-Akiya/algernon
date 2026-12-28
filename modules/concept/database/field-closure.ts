export type FieldLink = { id: string; parent?: string }
export type ClosureRow = { ancestorId: string; descendantId: string; depth: number }

export const buildFieldClosure = (links: readonly FieldLink[]): ClosureRow[] => {
  const parents = new Map(links.map(({ id, parent }) => [id, parent]))
  if (parents.size !== links.length) throw new Error('Field ids must be unique')
  for (const { id, parent } of links) {
    if (parent && !parents.has(parent)) throw new Error(`Unknown parent ${parent} for ${id}`)
  }
  const rows: ClosureRow[] = []
  for (const { id } of links) {
    const visited = new Set<string>()
    let current: string | undefined = id
    let depth = 0
    while (current !== undefined) {
      if (visited.has(current)) throw new Error(`Field hierarchy contains a cycle at ${current}`)
      visited.add(current)
      rows.push({ ancestorId: current, descendantId: id, depth })
      current = parents.get(current)
      depth += 1
    }
  }
  return rows
}
