import { expect, test } from 'vitest'
import {
  associationNeighbors,
  liftAssociations,
  longestPathRanks,
  transitiveReduction,
} from '#modules/concept/features/get-curriculum/client/view.ts'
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

test('reduces transitive precedes edges and assigns longest-path ranks', () => {
  const items = [item('a', 0), item('b', 1), item('c', 2), item('d', 3)]
  const edges = [
    edge('ab', 'precedes', 'a', 'b'),
    edge('bc', 'precedes', 'b', 'c'),
    edge('ac', 'precedes', 'a', 'c'),
    edge('cd', 'precedes', 'c', 'd'),
  ].map((value) => ({ ...value, from: value.originId, to: value.destinationId }))
  expect(transitiveReduction(edges).map((value) => value.identifier)).toEqual(['ab', 'bc', 'cd'])
  expect(longestPathRanks(items, transitiveReduction(edges)).map((node) => [node.item.identifier, node.rank])).toEqual([
    ['a', 0],
    ['b', 1],
    ['c', 2],
    ['d', 3],
  ])
})

test('returns real, de-duplicated predecessor and successor endpoints outside a subtree', () => {
  const associations = [
    edge('pre-1', 'precedes', 'external-pre', 'inside-a'),
    edge('pre-2', 'precedes', 'external-pre', 'inside-b'),
    edge('inside', 'precedes', 'inside-a', 'inside-b'),
    edge('post-1', 'precedes', 'inside-a', 'external-post'),
    edge('post-2', 'precedes', 'inside-b', 'external-post'),
  ]
  expect(associationNeighbors(associations, new Set(['inside-a', 'inside-b']))).toEqual({
    predecessors: ['external-pre'],
    successors: ['external-post'],
  })
})
