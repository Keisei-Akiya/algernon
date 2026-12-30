export type CurriculumItem = {
  identifier: string
  fullStatement: string
  itemType: '分野' | '項目' | '小項目'
  sortOrder: number
}
export type CurriculumAssociation = {
  identifier: string
  associationType: 'isChildOf' | 'isPartOf' | 'precedes' | 'isRelatedTo'
  originId: string
  destinationId: string
  notes: string
}

export type GraphNode = { item: CurriculumItem; rank: number }
export type GraphEdge = CurriculumAssociation & { from: string; to: string }

export const liftAssociations = (associations: CurriculumAssociation[], visible: ReadonlySet<string>): GraphEdge[] => {
  const parents = new Map<string, string>()
  for (const association of associations)
    if (association.associationType === 'isChildOf') parents.set(association.originId, association.destinationId)
  const ancestor = (identifier: string): string | undefined => {
    const seen = new Set<string>()
    let current: string | undefined = identifier
    while (current && !seen.has(current)) {
      if (visible.has(current)) return current
      seen.add(current)
      current = parents.get(current)
    }
    return undefined
  }
  const merged = new Map<string, GraphEdge>()
  for (const association of associations) {
    if (association.associationType === 'isChildOf') continue
    const from = ancestor(association.originId)
    const to = ancestor(association.destinationId)
    if (!from || !to || from === to) continue
    const key = `${association.associationType}:${from}:${to}`
    if (!merged.has(key)) merged.set(key, { ...association, from, to })
  }
  return [...merged.values()]
}

export const transitiveReduction = (edges: GraphEdge[]): GraphEdge[] => {
  const precedes = edges.filter((edge) => edge.associationType === 'precedes')
  const hasAlternatePath = (start: string, target: string, omitted: GraphEdge): boolean => {
    const queue = [start]
    const seen = new Set(queue)
    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue
      for (const edge of precedes) {
        if (edge === omitted || edge.from !== current || seen.has(edge.to)) continue
        if (edge.to === target) return true
        seen.add(edge.to)
        queue.push(edge.to)
      }
    }
    return false
  }
  return edges.filter((edge) => edge.associationType !== 'precedes' || !hasAlternatePath(edge.from, edge.to, edge))
}

export const longestPathRanks = (items: CurriculumItem[], edges: GraphEdge[]): GraphNode[] => {
  const precedes = edges.filter((edge) => edge.associationType === 'precedes')
  const ranks = new Map(items.map((item) => [item.identifier, 0]))
  for (let pass = 0; pass < items.length; pass++) {
    let changed = false
    for (const edge of precedes) {
      const rank = ranks.get(edge.from)
      if (rank === undefined || !ranks.has(edge.to)) continue
      const next = Math.max(ranks.get(edge.to) ?? 0, rank + 1)
      if (next !== ranks.get(edge.to)) {
        ranks.set(edge.to, next)
        changed = true
      }
    }
    if (!changed) break
  }
  return items.map((item) => ({ item, rank: ranks.get(item.identifier) ?? 0 }))
}

const unique = (values: string[]) => [...new Set(values)]

export const associationNeighbors = (associations: CurriculumAssociation[], subtree: ReadonlySet<string>) => {
  return {
    predecessors: unique(
      associations
        .filter(
          (edge) =>
            edge.associationType === 'precedes' && subtree.has(edge.destinationId) && !subtree.has(edge.originId),
        )
        .map((edge) => edge.originId),
    ),
    successors: unique(
      associations
        .filter(
          (edge) =>
            edge.associationType === 'precedes' && subtree.has(edge.originId) && !subtree.has(edge.destinationId),
        )
        .map((edge) => edge.destinationId),
    ),
  }
}
