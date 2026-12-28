import type { JSX } from '@solidjs/web'
import { createSignal } from 'solid-js'

type Theme = 'light' | 'dark'

const readTheme = (): Theme => {
  const explicitTheme = document.documentElement.dataset['theme']
  if (explicitTheme === 'dark' || explicitTheme === 'light') return explicitTheme
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const ThemePicker = (): JSX.Element => {
  const [theme, setTheme] = createSignal<Theme>(readTheme())
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const syncSystemTheme = () => {
    if (localStorage.getItem('algernon-theme') === null) {
      setTheme(media.matches ? 'dark' : 'light')
    }
  }
  media.addEventListener('change', syncSystemTheme)
  const toggleTheme = () => {
    const nextTheme = theme() === 'dark' ? 'light' : 'dark'
    localStorage.setItem('algernon-theme', nextTheme)
    document.documentElement.dataset['theme'] = nextTheme
    setTheme(nextTheme)
  }

  return (
    <button
      class="theme-picker"
      type="button"
      aria-label={`テーマを${theme() === 'dark' ? 'ライト' : 'ダーク'}に切り替え`}
      aria-pressed={theme() === 'dark' ? 'true' : 'false'}
      onClick={toggleTheme}
    >
      {theme() === 'dark' ? 'ダーク' : 'ライト'}
    </button>
  )
}
