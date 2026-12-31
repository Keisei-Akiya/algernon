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
  interpretation: string
}

export type CurriculumTreeNode = {
  id: string
  label: string
  itemType: '試験' | CurriculumItem['itemType']
  children: CurriculumTreeNode[]
  associations: CurriculumAssociation[]
}

const ordered = (children: CurriculumItem[]) => children.toSorted((a, b) => a.sortOrder - b.sortOrder)

export const buildCurriculumTree = (
  examName: string,
  items: CurriculumItem[],
  associations: CurriculumAssociation[],
): CurriculumTreeNode => {
  const childrenByParent = new Map<string, CurriculumItem[]>()
  for (const association of associations) {
    if (association.associationType !== 'isChildOf') continue
    const child = items.find((item) => item.identifier === association.originId)
    if (child)
      childrenByParent.set(association.destinationId, [
        ...(childrenByParent.get(association.destinationId) ?? []),
        child,
      ])
  }
  const buildNode = (item: CurriculumItem, ancestors: ReadonlySet<string>): CurriculumTreeNode => {
    const path = new Set(ancestors).add(item.identifier)
    return {
      id: item.identifier,
      label: item.fullStatement,
      itemType: item.itemType,
      children: ordered(childrenByParent.get(item.identifier) ?? [])
        .filter((child) => !path.has(child.identifier))
        .map((child) => buildNode(child, path)),
      associations: associations.filter(
        (association) =>
          association.associationType !== 'isChildOf' &&
          (association.originId === item.identifier || association.destinationId === item.identifier),
      ),
    }
  }
  return {
    id: 'curriculum-root',
    label: examName,
    itemType: '試験',
    children: ordered(items.filter((item) => item.itemType === '分野')).map((item) => buildNode(item, new Set())),
    associations: [],
  }
}
