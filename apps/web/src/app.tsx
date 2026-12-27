import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
  useLocation,
} from '@tanstack/solid-router'
import { Show } from 'solid-js'
import { PracticeProvider } from '#apps/web/src/practice-context.tsx'
import { HomeRoute } from '#apps/web/src/routes/home.tsx'
import { MapRoute } from '#apps/web/src/routes/map.tsx'
import { QuizRoute } from '#apps/web/src/routes/quiz.tsx'
import { ResultRoute } from '#apps/web/src/routes/result.tsx'

const RootView = () => {
  const location = useLocation()
  return (
    <div class="app-shell">
      <header class="topbar">
        <Link to="/" class="brand">
          algernon<span>学びを、つなげる。</span>
        </Link>
        <Show when={location().pathname !== '/'}>
          <span class="topbar-mark">宅地建物取引士</span>
        </Show>
      </header>
      <Outlet />
      <footer class="footer">学びのつながりを、ひとつずつ。</footer>
    </div>
  )
}

const rootRoute = createRootRoute({ component: RootView })
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomeRoute })
const mapRoute = createRoute({ getParentRoute: () => rootRoute, path: '/map', component: MapRoute })
const quizRoute = createRoute({ getParentRoute: () => rootRoute, path: '/quiz', component: QuizRoute })
const resultRoute = createRoute({ getParentRoute: () => rootRoute, path: '/result', component: ResultRoute })
const router = createRouter({ routeTree: rootRoute.addChildren([homeRoute, mapRoute, quizRoute, resultRoute]) })

export const App = () => (
  <PracticeProvider>
    <RouterProvider router={router} />
  </PracticeProvider>
)
