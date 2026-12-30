import * as v from 'valibot'

const curriculumSchema = v.object({
  document: v.nullable(
    v.object({ identifier: v.string(), title: v.string(), creator: v.string(), version: v.string() }),
  ),
  items: v.array(
    v.object({
      identifier: v.string(),
      fullStatement: v.string(),
      itemType: v.picklist(['分野', '項目', '小項目']),
      sortOrder: v.number(),
    }),
  ),
  associations: v.array(
    v.object({
      identifier: v.string(),
      associationType: v.picklist(['isChildOf', 'isPartOf', 'precedes', 'isRelatedTo']),
      originId: v.string(),
      destinationId: v.string(),
      notes: v.string(),
    }),
  ),
})

export const loadCurriculum = async (examId: string) => {
  const response = await fetch(`/api/exams/${encodeURIComponent(examId)}/curriculum`)
  if (!response.ok) throw new Error('curriculum unavailable')
  return v.parse(curriculumSchema, await response.json())
}
