export const D1_DATABASE_NAMES = {
  production: 'algernon-db',
  preview: 'algernon-db-preview',
} as const

type D1Database = { name: string; uuid: string }

export function resolveD1DatabaseId(databases: readonly D1Database[], name: string): string {
  const matches = databases.filter((database) => database.name === name)
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one D1 database named ${name}, found ${matches.length}`)
  }
  return matches[0]!.uuid
}

export function parseD1DatabaseList(output: string): readonly D1Database[] {
  const value: unknown = JSON.parse(output)
  const rows = Array.isArray(value)
    ? value
    : typeof value === 'object' && value !== null && 'result' in value
      ? value.result
      : typeof value === 'object' && value !== null && 'data' in value
        ? value.data
        : undefined
  if (!Array.isArray(rows)) throw new Error('cf d1 list returned an unexpected response')
  return rows.filter(
    (row): row is D1Database =>
      typeof row === 'object' &&
      row !== null &&
      'name' in row &&
      typeof row.name === 'string' &&
      'uuid' in row &&
      typeof row.uuid === 'string',
  )
}
