import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { convertOntology } from '#tooling/exam-ontology.ts'

const virtualId = 'virtual:algernon-ontology'
const resolvedId = '\0' + virtualId
const ontologyPath = fileURLToPath(new URL('../ontology.ttl', import.meta.url))

export const examOntologyPlugin = (): Plugin => ({
  name: 'algernon-exam-ontology',
  resolveId: (id) => (id === virtualId ? resolvedId : undefined),
  load: (id) => {
    if (id !== resolvedId) return undefined
    const data = convertOntology(readFileSync(ontologyPath, 'utf8'))
    return `export const data = ${JSON.stringify(data)}`
  },
})
