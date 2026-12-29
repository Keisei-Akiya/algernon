import { ThemePicker } from '#platform/ui/theme-picker.tsx'

export const SettingsRoute = () => (
  <section class="screen settings-screen">
    <h1>設定</h1>
    <h2 class="settings-label">テーマ</h2>
    <ThemePicker />
  </section>
)
