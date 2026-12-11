import { createRootRoute, createRoute, createRouter, Navigate, Link } from '@tanstack/react-router'
import { AppShell } from '@/components/app-shell'
import { ActivitiesPage, MembersPage, OverviewPage } from '@/features/overview'
import { OrdersPage } from '@/features/orders'
import { ExpensesPage } from '@/features/expenses'
import { SettlementPage } from '@/features/settlement'

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: () => (
    <div className="empty-state py-9.5 px-5 text-center flex flex-col items-center gap-3 [&>p]:text-sm [&>p]:text-muted-foreground [&>p]:max-w-80">
      <h1>找不到這個頁面</h1>
      <Link to="/overview">回到活動總覽</Link>
    </div>
  ),
  errorComponent: ({ reset }) => (
    <div className="empty-state py-9.5 px-5 text-center flex flex-col items-center gap-3 [&>p]:text-sm [&>p]:text-muted-foreground [&>p]:max-w-80">
      <h1>頁面暫時出了點狀況</h1>
      <p>資料仍保留在瀏覽器，可以重試載入。</p>
      <button onClick={reset}>重新載入</button>
    </div>
  ),
})
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <Navigate to="/overview" replace />,
})
const overviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/overview',
  component: OverviewPage,
})
const activitiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/activities',
  component: ActivitiesPage,
})
const ordersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/orders',
  validateSearch: (search: Record<string, unknown>): { restaurant?: string } => ({
    restaurant: typeof search.restaurant === 'string' ? search.restaurant : undefined,
  }),
  component: OrdersPage,
})
const expensesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/expenses',
  component: ExpensesPage,
})
const settlementRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settlement',
  component: SettlementPage,
})
const membersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/members',
  component: MembersPage,
})
export const router = createRouter({
  routeTree: rootRoute.addChildren([
    indexRoute,
    overviewRoute,
    activitiesRoute,
    ordersRoute,
    expensesRoute,
    settlementRoute,
    membersRoute,
  ]),
  defaultPreload: 'intent',
  scrollRestoration: true,
})
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
