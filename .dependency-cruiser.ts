import type { IConfiguration } from 'dependency-cruiser'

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
      name: 'feature-no-other-feature',
      severity: 'error',
      from: { path: '^modules/([^/]+)/features/([^/]+)/' },
      to: { path: '^modules/$1/features/', pathNot: '^modules/$1/features/$2/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
} satisfies IConfiguration
