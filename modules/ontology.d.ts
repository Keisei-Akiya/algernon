declare module 'virtual:algernon-ontology' {
  export const data: {
    readonly exams: readonly {
      readonly id: string
      readonly label: string
      readonly provider: string
      readonly code?: string
      readonly sample: boolean
      readonly fields: readonly string[]
    }[]
    readonly fields: readonly { readonly id: string; readonly label: string; readonly parent?: string }[]
    readonly providers: readonly string[]
  }
}
