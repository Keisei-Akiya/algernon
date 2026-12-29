import type { JSX } from '@solidjs/web'
import { For, createSignal } from 'solid-js'

const THEMES = [
  { value: 'light', label: 'Solarized Light' },
  { value: 'dark', label: 'Solarized Dark' },
] as const

type Theme = (typeof THEMES)[number]['value']

const readTheme = (): Theme => {
  const explicit = document.documentElement.dataset['theme']
  if (explicit === 'dark' || explicit === 'light') return explicit
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const ThemePicker = (): JSX.Element => {
  const [theme, setTheme] = createSignal<Theme>(readTheme())
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const syncSystemTheme = () => {
    if (localStorage.getItem('algernon-theme') === null) setTheme(media.matches ? 'dark' : 'light')
  }
  media.addEventListener('change', syncSystemTheme)
  const changeTheme = (next: Theme) => {
    localStorage.setItem('algernon-theme', next)
    document.documentElement.dataset['theme'] = next
    setTheme(next)
  }

  return (
    <fieldset class="theme-options" aria-label="テーマ">
      <For each={THEMES}>
        {(item) => (
          <label class="theme-option">
            <input
              type="radio"
              name="theme"
              value={item.value}
              checked={theme() === item.value}
              onChange={() => changeTheme(item.value)}
            />
            <span>{item.label}</span>
          </label>
        )}
      </For>
    </fieldset>
  )
}
