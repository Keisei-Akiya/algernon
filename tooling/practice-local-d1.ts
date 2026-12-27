import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const filesUnder = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = resolve(directory, entry.name)
      return entry.isDirectory() ? filesUnder(path) : Promise.resolve([path])
    }),
  )
  return nested.flat()
}

export const localDatabasePath = async (stateDirectory: string): Promise<string> => {
  const files = await filesUnder(stateDirectory)
  const databases = files.filter(
    (path) => path.includes('/v3/d1/') && path.endsWith('.sqlite') && !path.endsWith('/metadata.sqlite'),
  )
  assert.equal(databases.length, 1, `expected one local D1 file, found ${databases.join(', ')}`)
  const databasePath = databases[0]
  assert.ok(databasePath)
  return databasePath
}

export const seedLocalDatabase = async (stateDirectory: string, migrationDirectory: string): Promise<void> => {
  const database = new DatabaseSync(await localDatabasePath(stateDirectory))
  try {
    database.exec('CREATE TABLE IF NOT EXISTS _algernon_migrations (name TEXT PRIMARY KEY NOT NULL)')
    const migrations = (await readdir(migrationDirectory)).filter((name) => name.endsWith('.sql')).toSorted()
    for (const name of migrations) {
      const applied = database.prepare('SELECT name FROM _algernon_migrations WHERE name = ?').get(name)
      if (applied) continue
      const migration = await readFile(resolve(migrationDirectory, name), 'utf8')
      database.exec('BEGIN')
      try {
        for (const statement of migration.split('--> statement-breakpoint').map((item) => item.trim())) {
          if (statement !== '') database.exec(statement)
        }
        database.prepare('INSERT INTO _algernon_migrations (name) VALUES (?)').run(name)
        database.exec('COMMIT')
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    }
    database.exec(await readFile(new URL('../modules/practice/database/fictional-seed.sql', import.meta.url), 'utf8'))
    database.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  } finally {
    database.close()
  }
}

if (import.meta.main) {
  const stateDirectory = process.env['ALGERNON_PERSIST_STATE']
  assert.ok(stateDirectory, 'set ALGERNON_PERSIST_STATE to the path used by the running dev server')
  await seedLocalDatabase(stateDirectory, resolve('modules/practice/database/migrations'))
  process.stdout.write('Local D1 migrations applied and fictional questions seeded.\n')
}
