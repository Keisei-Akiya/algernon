import type { AnyD1Database } from 'drizzle-orm/d1'

export type CurriculumBindings = { DB?: AnyD1Database }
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
export type Curriculum = {
  document: { identifier: string; title: string; creator: string; version: string } | null
  items: CurriculumItem[]
  associations: CurriculumAssociation[]
}
