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
      interpretation: v.string(),
    }),
  ),
})

export const loadCurriculum = async (examId: string) => {
  const response = await fetch(`/api/exams/${encodeURIComponent(examId)}/curriculum`)
  if (!response.ok) throw new Error('curriculum unavailable')
  return v.parse(curriculumSchema, await response.json())
}

export const saveAssociationInterpretation = async (
  examId: string,
  associationId: string,
  interpretation: string,
): Promise<string> => {
  const response = await fetch(
    `/api/exams/${encodeURIComponent(examId)}/curriculum/associations/${encodeURIComponent(associationId)}`,
    { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ interpretation }) },
  )
  if (!response.ok) throw new Error('interpretation unavailable')
  const result: unknown = await response.json()
  return v.parse(v.object({ interpretation: v.string() }), result).interpretation
}
