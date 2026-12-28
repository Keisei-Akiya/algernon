import { Parser, type Quad } from 'n3'

export type OntologyExam = {
  id: string
  label: string
  provider: string
  code?: string
  sample: boolean
  fields: readonly string[]
}
export type OntologyField = { id: string; label: string; parent?: string }
export type OntologyData = {
  exams: readonly OntologyExam[]
  fields: readonly OntologyField[]
  providers: readonly string[]
}

const namespace = 'https://algernon.example/ontology#'
const local = (value: string): string => (value.startsWith(namespace) ? value.slice(namespace.length) : value)

export const convertOntology = (source: string): OntologyData => {
  let quads: Quad[]
  try {
    quads = new Parser({ format: 'text/turtle' }).parse(source)
  } catch (error) {
    throw new Error(`ontology.ttl: invalid Turtle: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    })
  }
  const objects = (subject: string, predicate: string) =>
    quads
      .filter((quad) => quad.subject.value === `${namespace}${subject}` && quad.predicate.value === predicate)
      .map((quad) => quad.object)
  const labelOf = (subject: string) => objects(subject, 'http://www.w3.org/2000/01/rdf-schema#label')[0]?.value
  const providerIds = quads
    .filter(
      (quad) =>
        quad.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
        quad.object.value === `${namespace}ExamProvider`,
    )
    .map((quad) => local(quad.subject.value))
  const providerDeclarations = providerIds.map((id) => {
    const label = labelOf(id)
    if (!label) throw new Error(`ontology.ttl: provider ${id} is missing rdfs:label`)
    return { id, label }
  })
  const providers = providerDeclarations.map(({ label }) => label)
  const providerLabels = new Map(providerDeclarations.map(({ id, label }) => [`${namespace}${id}`, label]))
  const classes = quads
    .filter(
      (quad) =>
        quad.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
        quad.object.value === 'http://www.w3.org/2002/07/owl#Class',
    )
    .map((quad) => local(quad.subject.value))
  const fields = classes.map((id): OntologyField => {
    const label = labelOf(id)
    if (!label) throw new Error(`ontology.ttl: field ${id} is missing rdfs:label`)
    const parent = objects(id, 'http://www.w3.org/2000/01/rdf-schema#subClassOf')[0]?.value
    return parent ? { id, label, parent: local(parent) } : { id, label }
  })
  const fieldIds = new Set(fields.map((field) => field.id))
  for (const field of fields)
    if (field.parent && !fieldIds.has(field.parent))
      throw new Error(`ontology.ttl: field ${field.id} has unknown parent ${field.parent}`)
  const visited = new Set<string>()
  const visit = (id: string, path: Set<string>) => {
    if (path.has(id)) throw new Error(`ontology.ttl: subclass cycle detected at ${id}`)
    if (visited.has(id)) return
    const next = new Set(path).add(id)
    const parent = fields.find((field) => field.id === id)?.parent
    if (parent) visit(parent, next)
    visited.add(id)
  }
  for (const field of fields) visit(field.id, new Set())
  const exams = quads
    .filter(
      (quad) =>
        quad.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
        quad.object.value === 'http://www.w3.org/2002/07/owl#NamedIndividual' &&
        !providerIds.includes(local(quad.subject.value)),
    )
    .map((quad): OntologyExam => {
      const id = local(quad.subject.value)
      const label = labelOf(id)
      const providerRef = objects(id, `${namespace}provider`)[0]?.value
      const provider = providerRef ? providerLabels.get(providerRef) : undefined
      const code = objects(id, `${namespace}code`)[0]?.value
      const sampleValue = objects(id, `${namespace}sample`)[0]?.value
      if (!label) throw new Error(`ontology.ttl: exam ${id} is missing rdfs:label`)
      if (!providerRef) throw new Error(`ontology.ttl: exam ${id} is missing provider`)
      if (!provider) throw new Error(`ontology.ttl: exam ${id} has unknown provider ${local(providerRef)}`)
      if (sampleValue !== 'true' && sampleValue !== 'false')
        throw new Error(`ontology.ttl: exam ${id} has invalid sample flag`)
      const types = quads
        .filter(
          (item) =>
            item.subject.value === quad.subject.value &&
            item.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
            item.object.value.startsWith(namespace),
        )
        .map((item) => local(item.object.value))
      const unknownField = types.find((type) => type !== id && !fieldIds.has(type))
      if (unknownField) throw new Error(`ontology.ttl: exam ${id} has unknown field ${unknownField}`)
      return {
        id,
        label,
        provider,
        ...(code ? { code } : {}),
        sample: sampleValue === 'true',
        fields: types.filter((type) => fieldIds.has(type)),
      }
    })
  return { exams, fields, providers }
}
