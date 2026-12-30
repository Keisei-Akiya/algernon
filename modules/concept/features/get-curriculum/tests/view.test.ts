import { expect, test } from 'vitest'
import { buildVisibleElements } from '#modules/concept/features/get-curriculum/client/view.ts'
import type { CurriculumAssociation, CurriculumItem } from '#modules/concept/features/get-curriculum/client/view.ts'

const items: CurriculumItem[] = [
  { identifier: 'f1', fullStatement: '分野一', itemType: '分野', sortOrder: 1 },
  { identifier: 'f2', fullStatement: '分野二', itemType: '分野', sortOrder: 2 },
  { identifier: 'a', fullStatement: '項目A', itemType: '項目', sortOrder: 1 },
  { identifier: 'b', fullStatement: '項目B', itemType: '項目', sortOrder: 2 },
  { identifier: 'leaf', fullStatement: '小項目', itemType: '小項目', sortOrder: 3 },
]
const associations: CurriculumAssociation[] = [
  { identifier: 'a-parent', associationType: 'isChildOf', originId: 'a', destinationId: 'f1', notes: '' },
  { identifier: 'b-parent', associationType: 'isChildOf', originId: 'b', destinationId: 'f1', notes: '' },
  { identifier: 'leaf-parent', associationType: 'isChildOf', originId: 'leaf', destinationId: 'a', notes: '' },
  { identifier: 'forward', associationType: 'precedes', originId: 'a', destinationId: 'b', notes: 'reason' },
]

test('visible curriculum always connects every node and expands hierarchy in-place', () => {
  const initial = buildVisibleElements('試験', items, associations, new Set())
  expect(initial.nodes.map(({ data }) => data.id)).toEqual(['curriculum-root', 'f1', 'f2'])
  expect(initial.edges).toHaveLength(2)
  expect(
    initial.nodes.every(({ data }) =>
      initial.edges.some(({ data: edge }) => edge.source === data.id || edge.target === data.id),
    ),
  ).toBe(true)
  const expanded = buildVisibleElements('試験', items, associations, new Set(['f1', 'a']))
  expect(expanded.nodes.map(({ data }) => data.id)).toEqual(['curriculum-root', 'f1', 'f2', 'a', 'b', 'leaf'])
  expect(
    expanded.edges.some(
      ({ data }) => data.associationType === 'precedes' && data.source === 'a' && data.target === 'b',
    ),
  ).toBe(true)
  expect(
    expanded.nodes.every(({ data }) =>
      expanded.edges.some(({ data: edge }) => edge.source === data.id || edge.target === data.id),
    ),
  ).toBe(true)
})
