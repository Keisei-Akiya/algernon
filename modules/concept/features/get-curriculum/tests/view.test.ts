import { expect, test } from 'vitest'
import { layoutGraph, liftAssociations } from '#modules/concept/features/get-curriculum/client/view.ts'
import type { CurriculumAssociation, CurriculumItem } from '#modules/concept/features/get-curriculum/client/view.ts'

const item = (identifier: string, sortOrder: number): CurriculumItem => ({
  identifier,
  fullStatement: identifier,
  itemType: '項目',
  sortOrder,
})
const edge = (
  identifier: string,
  associationType: CurriculumAssociation['associationType'],
  originId: string,
  destinationId: string,
): CurriculumAssociation => ({ identifier, associationType, originId, destinationId, notes: '' })

test('lifts hidden endpoints to visible ancestors and removes loops and duplicates', () => {
  const associations = [
    edge('parent', 'isChildOf', 'child', 'root'),
    edge('child2', 'isChildOf', 'child-b', 'root'),
    edge('one', 'precedes', 'child', 'child-b'),
    edge('two', 'precedes', 'child2', 'child'),
  ]
  expect(liftAssociations(associations, new Set(['root']))).toEqual([])
  expect(liftAssociations(associations, new Set(['child', 'root']))).toHaveLength(1)
})

test('lays nodes into non-overlapping boxes and tolerates precedes cycles', () => {
  const items = [item('a', 0), item('b', 1), item('c', 2)]
  const edges = [
    edge('ab', 'precedes', 'a', 'b'),
    edge('bc', 'precedes', 'b', 'c'),
    edge('ca', 'precedes', 'c', 'a'),
  ].map((value) => ({ ...value, from: value.originId, to: value.destinationId }))
  const nodes = layoutGraph(items, edges)
  expect(nodes).toHaveLength(3)
  expect(
    nodes.every((left, index) =>
      nodes
        .slice(index + 1)
        .every(
          (right) =>
            left.x + 156 <= right.x || right.x + 156 <= left.x || left.y + 60 <= right.y || right.y + 60 <= left.y,
        ),
    ),
  ).toBe(true)
})
