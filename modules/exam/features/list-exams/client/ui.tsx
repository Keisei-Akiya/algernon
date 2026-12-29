import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { Input } from '#platform/ui/input.tsx'
import { CheckIcon, SearchIcon } from '#platform/ui/icons.tsx'
import { loadCatalog, type Catalog } from '#modules/concept/client.ts'
import { filterExams, type Provider } from '#modules/exam/domain.ts'

export type ExamListProps = {
  onAdd: () => void
  onEdit: (examId: string) => void
  onBrowseFields: () => void
  onResume: () => void
  hasLastPosition: boolean
}

export const ExamList = (props: ExamListProps): JSX.Element => {
  const [catalog, setCatalog] = createSignal<Catalog>()
  const [loading, setLoading] = createSignal(true)
  const [error, setError] = createSignal(false)
  const [provider, setProvider] = createSignal<Provider>('すべて')
  const [query, setQuery] = createSignal('')
  createEffect(
    () => true,
    () => {
      void loadCatalog()
        .then(setCatalog)
        .catch(() => setError(true))
        .finally(() => setLoading(false))
    },
  )
  const providers = () => catalog()?.providers.map(({ name }) => name) ?? []
  const visibleExams = () => {
    const data = catalog()
    if (!data) return []
    const exams = data.exams.map((exam) => ({
      id: exam.id,
      provider: data.providers.find(({ id }) => id === exam.providerId)?.name ?? '',
      name: exam.name,
      ...(exam.code ? { code: exam.code } : {}),
      sample: exam.isSample,
      acquired: exam.acquired,
    }))
    return filterExams(exams, provider(), query())
  }
  return (
    <main class="screen exam-screen">
      <h1>学習対象</h1>
      <p class="intro">資格を選んで学習を始めます。</p>
      <Show when={!loading() && !error()}>
        <div class="exam-controls">
          <label class="search-label" for="exam-search">
            資格名・コードで検索
          </label>
          <div class="exam-search-wrap">
            <SearchIcon />
            <Input
              id="exam-search"
              class="exam-search"
              type="search"
              value={query()}
              onValueChange={setQuery}
              placeholder="例: AZ-900"
            />
          </div>
          <div class="provider-filters" role="group" aria-label="提供元で絞り込む">
            <For each={['すべて', ...providers()]}>
              {(item) => (
                <button
                  class="provider-filter"
                  type="button"
                  aria-pressed={provider() === item ? 'true' : 'false'}
                  onClick={() => setProvider(item)}
                >
                  {item}
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>
      <Show when={props.hasLastPosition}>
        <button class="resume" type="button" onClick={props.onResume}>
          前回の続きから
        </button>
      </Show>
      <button class="primary-button exam-add" type="button" onClick={props.onAdd}>
        資格を追加
      </button>
      <button class="secondary-button field-browse" type="button" onClick={props.onBrowseFields}>
        分野から探す
      </button>
      <Show when={loading()}>
        <p role="status">資格一覧を読み込んでいます。</p>
      </Show>
      <Show when={error()}>
        <p role="alert">資格一覧を読み込めませんでした。再読み込みしてください。</p>
      </Show>
      <Show when={catalog()}>
        <section class="exam-list" aria-label="資格一覧">
          <For each={visibleExams()}>
            {(exam) => (
              <article class={`exam-row ${exam.sample ? 'exam-row-sample' : ''}`}>
                <button
                  class="exam-row-main exam-row-open"
                  type="button"
                  aria-label={`${exam.name}を編集`}
                  onClick={() => props.onEdit(exam.id ?? '')}
                >
                  <span class="exam-provider">{exam.provider}</span>
                  <strong>{exam.code ? `${exam.code} ${exam.name}` : exam.name}</strong>
                </button>
                <Show
                  when={exam.acquired}
                  fallback={
                    <Show when={exam.sample} fallback={<span class="exam-state">準備中</span>}>
                      <button class="sample-open" type="button" onClick={props.onBrowseFields}>
                        <span>見本</span>
                        <span>分野を見る</span>
                      </button>
                    </Show>
                  }
                >
                  <span class="acquired-mark">
                    <CheckIcon />
                    取得済み
                  </span>
                </Show>
              </article>
            )}
          </For>
          <Show when={visibleExams().length === 0}>
            <p class="empty-exams">一致する資格がありません。条件を変えてください。</p>
          </Show>
        </section>
      </Show>
    </main>
  )
}
