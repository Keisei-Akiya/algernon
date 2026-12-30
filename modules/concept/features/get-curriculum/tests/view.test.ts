import { expect, test } from 'vitest'
import { buildCurriculumTree } from '#modules/concept/features/get-curriculum/client/view.ts'
import type { CurriculumAssociation, CurriculumItem } from '#modules/concept/features/get-curriculum/contract.ts'

const items: CurriculumItem[] = [
  { identifier: 'field', fullStatement: '分野', itemType: '分野', sortOrder: 1 },
  { identifier: 'topic', fullStatement: '項目', itemType: '項目', sortOrder: 1 },
  { identifier: 'leaf', fullStatement: '小項目', itemType: '小項目', sortOrder: 1 },
]
const associations: CurriculumAssociation[] = [
  {
    identifier: 'topic-parent',
    associationType: 'isChildOf',
    originId: 'topic',
    destinationId: 'field',
    notes: '',
    interpretation: '',
  },
  {
    identifier: 'leaf-parent',
    associationType: 'isChildOf',
    originId: 'leaf',
    destinationId: 'topic',
    notes: '',
    interpretation: '',
  },
  {
    identifier: 'related',
    associationType: 'isRelatedTo',
    originId: 'leaf',
    destinationId: 'field',
    notes: '確認する',
    interpretation: '',
  },
]

test('builds a literal, fully expanded curriculum hierarchy and attaches associations', () => {
  expect(buildCurriculumTree('試験名', items, associations)).toEqual({
    id: 'curriculum-root',
    label: '試験名',
    itemType: '試験',
    associations: [],
    children: [
      {
        id: 'field',
        label: '分野',
        itemType: '分野',
        associations: [
          {
            identifier: 'related',
            associationType: 'isRelatedTo',
            originId: 'leaf',
            destinationId: 'field',
            notes: '確認する',
            interpretation: '',
          },
        ],
        children: [
          {
            id: 'topic',
            label: '項目',
            itemType: '項目',
            associations: [],
            children: [
              {
                id: 'leaf',
                label: '小項目',
                itemType: '小項目',
                associations: [
                  {
                    identifier: 'related',
                    associationType: 'isRelatedTo',
                    originId: 'leaf',
                    destinationId: 'field',
                    notes: '確認する',
                    interpretation: '',
                  },
                ],
                children: [],
              },
            ],
          },
        ],
      },
    ],
  })
})
