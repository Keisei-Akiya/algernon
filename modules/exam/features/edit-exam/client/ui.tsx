import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { ChevronLeftIcon } from '#platform/ui/icons.tsx'
import { Input } from '#platform/ui/input.tsx'
import { loadCatalog, type Catalog } from '#modules/concept/client.ts'
import { saveExam } from '#modules/exam/features/edit-exam/client/store.ts'

export type ExamEditorProps = {
  examId?: string
  initialField?: string | undefined
  onBack: () => void
  onSaved: () => void
}

export const ExamEditor = (props: ExamEditorProps): JSX.Element => {
  const [catalog, setCatalog] = createSignal<Catalog>()
  const [name, setName] = createSignal('')
  const [providerId, setProviderId] = createSignal('')
  const [code, setCode] = createSignal('')
  const [fields, setFields] = createSignal<string[]>([])
  const [acquired, setAcquired] = createSignal(false)
  const [loading, setLoading] = createSignal(true)
  const [saving, setSaving] = createSignal(false)
  const [error, setError] = createSignal('')
  createEffect(
    () => props.examId,
    (id) => {
      void loadCatalog()
        .then((data) => {
          setCatalog(data)
          const exam = id ? data.exams.find((item) => item.id === id) : undefined
          if (id && !exam) setError('資格が見つかりません。')
          if (exam) {
            setName(exam.name)
            setProviderId(exam.providerId)
            setCode(exam.code ?? '')
            setFields(exam.fields)
            setAcquired(exam.acquired)
          } else {
            setProviderId(data.providers[0]?.id ?? '')
            setFields(props.initialField ? [props.initialField] : [])
          }
        })
        .catch(() => setError('資格情報を読み込めませんでした。'))
        .finally(() => setLoading(false))
    },
  )
  const fieldDepth = (id: string): number => {
    const field = catalog()?.fields.find((item) => item.id === id)
    return field?.parent ? 1 + fieldDepth(field.parent) : 0
  }
  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await saveExam(props.examId, {
        name: name().trim(),
        providerId: providerId(),
        code: code().trim(),
        fields: fields(),
        acquired: acquired(),
      })
      props.onSaved()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '資格を保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }
  return (
    <main class="screen exam-editor-screen">
      <button class="text-button" type="button" onClick={props.onBack}>
        <ChevronLeftIcon /> 学習対象
      </button>
      <h1>{props.examId ? '資格を編集' : '資格を追加'}</h1>
      <Show when={loading()}>
        <p role="status">資格情報を読み込んでいます。</p>
      </Show>
      <Show when={!loading()}>
        <form class="exam-editor" onSubmit={submit}>
          <label>
            資格名
            <Input
              id="exam-name"
              class="exam-editor-input"
              required
              maxlength="200"
              value={name()}
              onValueChange={setName}
            />
          </label>
          <label>
            提供元
            <select value={providerId()} onChange={(event) => setProviderId(event.currentTarget.value)}>
              <For each={catalog()?.providers ?? []}>
                {(provider) => <option value={provider.id}>{provider.name}</option>}
              </For>
            </select>
          </label>
          <label>
            コード（任意）
            <Input id="exam-code" class="exam-editor-input" maxlength="100" value={code()} onValueChange={setCode} />
          </label>
          <fieldset class="exam-field-options">
            <legend>分野</legend>
            <For each={catalog()?.fields ?? []}>
              {(field) => (
                <label style={{ 'padding-left': `${fieldDepth(field.id) * 14}px` }}>
                  <input
                    type="checkbox"
                    checked={fields().includes(field.id)}
                    onChange={(event) =>
                      setFields(
                        event.currentTarget.checked
                          ? [...fields(), field.id]
                          : fields().filter((id) => id !== field.id),
                      )
                    }
                  />
                  {field.name}
                </label>
              )}
            </For>
          </fieldset>
          <label class="exam-acquired">
            <input
              type="checkbox"
              checked={acquired()}
              onChange={(event) => setAcquired(event.currentTarget.checked)}
            />
            取得済み
          </label>
          <Show when={error()}>
            <p role="alert">{error()}</p>
          </Show>
          <div class="exam-editor-actions">
            <button class="secondary-button" type="button" onClick={props.onBack}>
              戻る
            </button>
            <button class="primary-button" type="submit" disabled={saving() || !name().trim()}>
              {saving() ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </Show>
    </main>
  )
}
