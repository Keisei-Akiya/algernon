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
export type VisibleNode = { data: { id: string; label: string; itemType: string } }
export type VisibleEdge = {
  data: { id: string; source: string; target: string; associationType: string; notes: string }
}
export type VisibleElements = { nodes: VisibleNode[]; edges: VisibleEdge[] }

export const precedesRanks = (items: CurriculumItem[], associations: CurriculumAssociation[]): Map<string, number> => {
  const fields = new Set(items.filter((item) => item.itemType === '分野').map((item) => item.identifier))
  const edges = associations.filter(
    (edge) => edge.associationType === 'precedes' && fields.has(edge.originId) && fields.has(edge.destinationId),
  )
  const ranks = new Map<string, number>()
  const rank = (id: string, visiting: Set<string>): number => {
    const known = ranks.get(id)
    if (known !== undefined) return known
    if (visiting.has(id)) return 0
    const next = new Set(visiting).add(id)
    const value = Math.max(
      0,
      ...edges.filter((edge) => edge.destinationId === id).map((edge) => rank(edge.originId, next) + 1),
    )
    ranks.set(id, value)
    return value
  }
  for (const id of fields) rank(id, new Set())
  return ranks
}

export const buildVisibleElements = (
  examName: string,
  items: CurriculumItem[],
  associations: CurriculumAssociation[],
  expanded: ReadonlySet<string>,
): VisibleElements => {
  const root = 'curriculum-root'
  const hierarchy = associations.filter((edge) => edge.associationType === 'isChildOf')
  const children = (parentId: string) =>
    hierarchy.filter((edge) => edge.destinationId === parentId).map((edge) => edge.originId)
  const fields = items.filter((item) => item.itemType === '分野').toSorted((a, b) => a.sortOrder - b.sortOrder)
  const visible = new Set<string>([...fields.map((item) => item.identifier), root])
  const queue = [...visible].filter((id) => id !== root && expanded.has(id))
  while (queue.length) {
    const parent = queue.shift()
    if (!parent) continue
    for (const id of children(parent))
      if (!visible.has(id)) {
        visible.add(id)
        if (expanded.has(id)) queue.push(id)
      }
  }
  const nodes: VisibleNode[] = [
    { data: { id: root, label: examName, itemType: '試験' } },
    ...items
      .filter((item) => visible.has(item.identifier))
      .map((item) => ({ data: { id: item.identifier, label: item.fullStatement, itemType: item.itemType } })),
  ]
  const parentByChild = new Map(hierarchy.map((edge) => [edge.originId, edge.destinationId]))
  const endpoint = (id: string): string | undefined => {
    let current: string | undefined = id
    const seen = new Set<string>()
    while (current && !seen.has(current)) {
      if (visible.has(current)) return current
      seen.add(current)
      current = parentByChild.get(current)
    }
    return undefined
  }
  const precedes = associations.filter((edge) => edge.associationType === 'precedes')
  const reaches = (from: string, to: string, skip?: string): boolean => {
    const pending = [from]
    const seen = new Set<string>()
    while (pending.length) {
      const current = pending.pop()
      if (!current || seen.has(current)) continue
      if (current === to) return true
      seen.add(current)
      for (const edge of precedes)
        if (edge.identifier !== skip && edge.originId === current) pending.push(edge.destinationId)
    }
    return false
  }
  const reducedPrecedes = precedes.filter(
    (edge) =>
      !precedes.some(
        (other) =>
          other.identifier !== edge.identifier &&
          other.originId === edge.originId &&
          other.destinationId !== edge.destinationId &&
          reaches(other.destinationId, edge.destinationId, edge.identifier),
      ),
  )
  const fieldsWithoutIncomingPrecedes = fields.filter(
    (field) => !precedes.some((edge) => edge.destinationId === field.identifier),
  )
  const edges: VisibleEdge[] = []
  const keys = new Set<string>()
  const add = (id: string, type: string, from: string, to: string, notes: string) => {
    if (from === to) return
    const key = `${type}:${from}:${to}`
    if (keys.has(key)) return
    keys.add(key)
    edges.push({ data: { id, source: from, target: to, associationType: type, notes } })
  }
  for (const field of fieldsWithoutIncomingPrecedes)
    add(`root:${field.identifier}`, 'isChildOf', root, field.identifier, '')
  for (const edge of associations) {
    if (edge.associationType === 'isChildOf') {
      if (visible.has(edge.originId) && visible.has(edge.destinationId))
        add(edge.identifier, edge.associationType, edge.destinationId, edge.originId, edge.notes)
    } else if (edge.associationType === 'precedes') {
      if (reducedPrecedes.includes(edge)) {
        const from = endpoint(edge.originId)
        const to = endpoint(edge.destinationId)
        if (from && to) add(edge.identifier, edge.associationType, from, to, edge.notes)
      }
    } else {
      const from = endpoint(edge.originId)
      const to = endpoint(edge.destinationId)
      if (from && to) add(edge.identifier, edge.associationType, from, to, edge.notes)
    }
  }
  return { nodes, edges }
}
