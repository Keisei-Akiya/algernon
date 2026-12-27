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
