import type { IConfiguration, IForbiddenRuleType } from 'dependency-cruiser'

type FeatureRole =
  | 'ui'
  | 'messages'
  | 'view'
  | 'state'
  | 'store'
  | 'api'
  | 'contract'
  | 'rules'
  | 'handler'
  | 'persistence'
  | 'route'
type ModuleRole = 'domain' | 'tables' | 'labels'

const featureRoleNames: FeatureRole[] = [
  'ui',
  'messages',
  'view',
  'state',
  'store',
  'api',
  'contract',
  'rules',
  'handler',
  'persistence',
  'route',
]
const featureRoles: Record<FeatureRole, string> = {
  ui: 'client/ui\\.tsx',
  messages: 'client/messages\\.ts',
  view: 'client/view\\.ts',
  state: 'client/state\\.ts',
  store: 'client/store\\.ts',
  api: 'client/api\\.ts',
  contract: 'contract\\.ts',
  rules: 'server/rules\\.ts',
  handler: 'server/handler\\.ts',
  persistence: 'server/persistence\\.ts',
  route: 'server/route\\.ts',
}
const moduleRoles: Record<ModuleRole, string> = {
  domain: 'domain\\.ts',
  tables: 'database/tables\\.ts',
  labels: 'messages\\.ts',
}

const allowedImports: Record<FeatureRole, ReadonlyArray<FeatureRole | ModuleRole>> = {
  ui: ['contract', 'messages', 'store', 'view', 'domain'],
  messages: ['labels'],
  view: [],
  state: ['contract'],
  store: ['state', 'api', 'contract'],
  api: ['contract', 'route'],
  contract: [],
  route: ['handler', 'contract', 'rules'],
  handler: ['persistence', 'rules'],
  persistence: ['tables', 'domain'],
  rules: ['domain'],
}

const featurePath = (role: FeatureRole): string => `features/$2/${featureRoles[role]}`
const modulePath = (role: ModuleRole): string => moduleRoles[role]
const isFeatureRole = (role: FeatureRole | ModuleRole): role is FeatureRole => role in featureRoles
const rolePath = (role: FeatureRole | ModuleRole): string =>
  isFeatureRole(role) ? featurePath(role) : modulePath(role)
const allFilesInScope = [...featureRoleNames.map(featurePath), ...Object.values(moduleRoles)].join('|')
const fileRule = (role: FeatureRole): IForbiddenRuleType => ({
  name: `file-${role}`,
  severity: 'error',
  from: { path: `^modules/([^/]+)/features/([^/]+)/${featureRoles[role]}$` },
  to: {
    path: `^modules/$1/(${allFilesInScope})$`,
    pathNot: allowedImports[role].map((target) => `^modules/$1/${rolePath(target)}$`),
  },
})

export default {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'platform-no-business',
      severity: 'error',
      comment: 'Platform code must not depend on applications or business modules.',
      from: { path: '^platform/' },
      to: { path: '^(apps|modules)/' },
    },
    {
      name: 'modules-no-apps',
      severity: 'error',
      from: { path: '^modules/' },
      to: { path: '^apps/' },
    },
    {
      name: 'apps-through-module-entries',
      severity: 'error',
      comment: 'Applications may import modules only through their entry files.',
      from: { path: '^apps/' },
      to: { path: '^modules/', pathNot: '^modules/[^/]+/(client|server)\\.ts$' },
    },
    {
      name: 'modules-through-entries',
      severity: 'error',
      from: { path: '^modules/([^/]+)/' },
      to: { path: '^modules/', pathNot: ['^modules/$1/', '^modules/[^/]+/(client|server)\\.ts$'] },
    },
    {
      name: 'client-entry-no-server',
      severity: 'error',
      from: { path: '^modules/([^/]+)/client\\.ts$' },
      to: { path: ['^modules/$1/server\\.ts$', '^modules/$1/features/[^/]+/server/'] },
    },
    {
      name: 'server-entry-no-client',
      severity: 'error',
      from: { path: '^modules/([^/]+)/server\\.ts$' },
      to: { path: ['^modules/$1/client\\.ts$', '^modules/$1/features/[^/]+/client/'] },
    },
    {
      name: 'feature-file-names',
      severity: 'error',
      from: {
        path: '^modules/[^/]+/features/[^/]+/',
        pathNot: [
          '^modules/[^/]+/features/[^/]+/client/(ui|messages|view|state|api|store)\\.tsx?$',
          '^modules/[^/]+/features/[^/]+/server/(route|rules|handler|persistence)\\.ts$',
          '^modules/[^/]+/features/[^/]+/contract\\.ts$',
          '^modules/[^/]+/features/[^/]+/tests/',
        ],
      },
      to: {},
    },
    ...featureRoleNames.map(fileRule),
    {
      name: 'file-api-route-type-only',
      severity: 'error',
      from: { path: '^modules/([^/]+)/features/([^/]+)/client/api\\.ts$' },
      to: {
        path: '^modules/$1/features/$2/server/route\\.ts$',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'feature-no-other-feature',
      severity: 'error',
      from: { path: '^modules/([^/]+)/features/([^/]+)/' },
      to: { path: '^modules/$1/features/', pathNot: '^modules/$1/features/$2/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)\\.cloudflare/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
} satisfies IConfiguration
