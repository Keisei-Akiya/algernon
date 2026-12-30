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

export type GraphNode = { item: CurriculumItem; x: number; y: number }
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

export const layoutGraph = (items: CurriculumItem[], _edges: GraphEdge[]): GraphNode[] =>
  items.map((item, index) => ({
    item,
    x: 12 + (index % 2) * 178,
    y: 18 + Math.floor(index / 2) * 96,
  }))
