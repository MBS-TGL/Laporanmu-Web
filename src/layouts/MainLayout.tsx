import { lazy, Suspense, useState } from 'react'
import { Drawer, Grid, Layout } from 'antd'
import { MaintenanceGate } from '../shared/components/MaintenanceGate'
import { MotionBoundary } from '../shared/components/MotionBoundary'
import { DetailProvider } from '../features/students/DetailProvider'
import { useDocumentTitle } from '../shared/hooks/useDocumentTitle'
import { useFlag } from '../shared/hooks/useFeatureFlags'
import { BottomNav } from './BottomNav'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

const { Sider, Content } = Layout

// Panel debug developer hanya hidup saat flag `system.debug_mode` aktif, tetapi
// impor statisnya menyeret `antd Table` (rc-table + rc-virtual-list) ke chunk
// awal untuk fitur yang jarang dipakai. Lazy + gate flag memindahkannya ke
// chunk sendiri yang baru diunduh ketika developer benar-benar membukanya.
const DebugPanel = lazy(() =>
  import('../shared/components/DebugPanel').then((m) => ({ default: m.DebugPanel })),
)

export function MainLayout() {
  useDocumentTitle()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.lg
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const debugEnabled = useFlag('system.debug_mode', false)

  return (
    <MotionBoundary>
    <DetailProvider>
    <Layout style={{ minHeight: '100dvh' }}>
      {!isMobile && (
        <Sider
          width={250}
          collapsedWidth={56}
          collapsed={collapsed}
          style={{ background: '#fff', borderRight: '1px solid #eef2f7' }}
          trigger={null}
        >
          <div style={{ height: '100dvh', position: 'sticky', top: 0 }}>
            <Sidebar collapsed={collapsed} />
          </div>
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        size="min(270px, 86vw)"
        styles={{ body: { padding: 0, scrollbarWidth: 'none' } }}
      >
        <Sidebar onNavigate={() => setDrawerOpen(false)} showEntity tallRows />
      </Drawer>

      <Layout>
        <Topbar
          isMobile={isMobile}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          onOpenDrawer={() => setDrawerOpen(true)}
          onCloseDrawer={() => setDrawerOpen(false)}
        />

        <Content
          style={{
            padding: isMobile
              ? '12px 12px calc(56px + env(safe-area-inset-bottom) + 16px)'
              : 20,
          }}
        >
          <div style={{ maxWidth: 1800, margin: '0 auto' }}>
            <MaintenanceGate />
          </div>
        </Content>
      </Layout>
      {isMobile && <BottomNav onOpenMore={() => setDrawerOpen(true)} />}
      {debugEnabled && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </Layout>
    </DetailProvider>
    </MotionBoundary>
  )
}
