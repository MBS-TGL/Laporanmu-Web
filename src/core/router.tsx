import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Link, Navigate, useParams } from 'react-router-dom'
import { PublicGate } from '../shared/components/PublicGate'
import { ErrorBoundary } from '../shared/components/ErrorBoundary'

// Antd boundary (ConfigProvider + App) dimuat lazy dan hanya membungkus route
// selain "/". Dengan begitu landing page tidak mengunduh antd sama sekali.
const AntdBoundary = lazy(() =>
  import('./AntdBoundary').then((m) => ({ default: m.AntdBoundary })),
)

// ─── Shell aplikasi (lazy) ───────────────────────────────────────────────────
// MainLayout + guard hanya dibutuhkan route ber-auth. Diimpor statis, mereka
// menyeret Sidebar/Topbar, 45 ikon nav, motion, dan antd shell ke dalam graph
// entry — padahal pengunjung "/" dan "/login" tidak memakainya (61 preload
// saat audit, 39 di antaranya chunk ikon). Semua di-lazy di sini.
const MainLayout = lazy(() =>
  import('../layouts/MainLayout').then((m) => ({ default: m.MainLayout })),
)
const ModuleGuard = lazy(() =>
  import('../shared/components/ModuleGuard').then((m) => ({ default: m.ModuleGuard })),
)
const ProtectedRoute = lazy(() =>
  import('../shared/components/ProtectedRoute').then((m) => ({ default: m.ProtectedRoute })),
)
const PublicRoute = lazy(() =>
  import('../shared/components/ProtectedRoute').then((m) => ({ default: m.PublicRoute })),
)
const RoleRoute = lazy(() =>
  import('../shared/components/RoleRoute').then((m) => ({ default: m.RoleRoute })),
)

// ─── Lazy pages ──────────────────────────────────────────────────────────────
// Dashboard & landing juga lazy — recharts dan halaman publik tidak
// ikut terunduh saat load awal aplikasi
const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const LandingPage = lazy(() =>
  import('../features/public/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const AccountPage = lazy(() =>
  import('../features/account/AccountPage').then((m) => ({ default: m.AccountPage })),
)
const TasksPage = lazy(() =>
  import('../features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })),
)
const ReportsPage = lazy(() =>
  import('../features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const WarningsPage = lazy(() =>
  import('../features/warnings/WarningsPage').then((m) => ({ default: m.WarningsPage })),
)
const ResetPasswordPage = lazy(() =>
  import('../features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)

const StudentsPage = lazy(() =>
  import('../features/students/StudentsPage').then((m) => ({ default: m.StudentsPage })),
)
const AdmissionsPage = lazy(() =>
  import('../features/admissions/AdmissionsPage').then((m) => ({ default: m.AdmissionsPage })),
)
const EmployeesPage = lazy(() =>
  import('../features/employees/EmployeesPage').then((m) => ({ default: m.EmployeesPage })),
)
const CurriculumPage = lazy(() =>
  import('../features/curriculum/CurriculumPage').then((m) => ({ default: m.CurriculumPage })),
)
const HelpdeskPage = lazy(() =>
  import('../features/helpdesk/HelpdeskPage').then((m) => ({ default: m.HelpdeskPage })),
)
const ClassesPage = lazy(() =>
  import('../features/classes/ClassesPage').then((m) => ({ default: m.ClassesPage })),
)
const DormsPage = lazy(() =>
  import('../features/dorms/DormsPage').then((m) => ({ default: m.DormsPage })),
)
const YearsPage = lazy(() =>
  import('../features/academic-years/YearsPage').then((m) => ({ default: m.YearsPage })),
)
const OrganizationPage = lazy(() =>
  import('../features/organization/OrganizationPage').then((m) => ({ default: m.OrganizationPage })),
)
const GatePage = lazy(() =>
  import('../features/gate/GatePage').then((m) => ({ default: m.GatePage })),
)
const CardsPage = lazy(() =>
  import('../features/report-cards/CardsPage').then((m) => ({ default: m.CardsPage })),
)
const InputPage = lazy(() =>
  import('../features/report-cards/InputPage').then((m) => ({ default: m.InputPage })),
)
const PreviewPage = lazy(() =>
  import('../features/report-cards/PreviewPage').then((m) => ({ default: m.PreviewPage })),
)
const GradesPage = lazy(() =>
  import('../features/grades/GradesPage').then((m) => ({ default: m.GradesPage })),
)
const GradeInput = lazy(() =>
  import('../features/grades/InputPage').then((m) => ({ default: m.InputPage })),
)
const SettingsPage = lazy(() =>
  import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const AttendancePage = lazy(() =>
  import('../features/attendance/AttendancePage').then((m) => ({ default: m.AttendancePage })),
)
const HealthPage = lazy(() =>
  import('../features/health/HealthPage').then((m) => ({ default: m.HealthPage })),
)
const CounselingPage = lazy(() =>
  import('../features/counseling/CounselingPage').then((m) => ({ default: m.CounselingPage })),
)
const OfficePage = lazy(() =>
  import('../features/office/OfficePage').then((m) => ({ default: m.OfficePage })),
)
const PermitPage = lazy(() =>
  import('../features/leave-permit/PermitPage').then((m) => ({ default: m.PermitPage })),
)
const AdminPage = lazy(() =>
  import('../features/admin/AdminPage').then((m) => ({ default: m.AdminPage })),
)
const AnnouncementsPage = lazy(() =>
  import('../features/announcements/AnnouncementsPage').then((m) => ({
    default: m.AnnouncementsPage,
  })),
)
const SubjectsPage = lazy(() =>
  import('../features/subjects/SubjectsPage').then((m) => ({ default: m.SubjectsPage })),
)
const InventoryPage = lazy(() =>
  import('../features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })),
)
const SchedulesPage = lazy(() =>
  import('../features/schedules/SchedulesPage').then((m) => ({ default: m.SchedulesPage })),
)
const HalaqahPage = lazy(() =>
  import('../features/halaqah/HalaqahPage').then((m) => ({ default: m.HalaqahPage })),
)
const ExtracurricularPage = lazy(() =>
  import('../features/extracurricular/ExtracurricularPage').then((m) => ({ default: m.ExtracurricularPage })),
)
const LibraryPage = lazy(() =>
  import('../features/library/LibraryPage').then((m) => ({ default: m.LibraryPage })),
)
const SavingsPage = lazy(() =>
  import('../features/savings/SavingsPage').then((m) => ({ default: m.SavingsPage })),
)
const CheckPage = lazy(() =>
  import('../features/public/CheckPage').then((m) => ({ default: m.CheckPage })),
)
const SubmitPage = lazy(() =>
  import('../features/public/SubmitPage').then((m) => ({ default: m.SubmitPage })),
)
const QuranPage = lazy(() =>
  import('../features/quran/QuranPage').then((m) => ({ default: m.QuranPage })),
)
const VerifyPage = lazy(() =>
  import('../features/public/VerifyPage').then((m) => ({ default: m.VerifyPage })),
)
const DisiplinPage = lazy(() =>
  import('../features/behavior/DisiplinPage').then((m) => ({ default: m.DisiplinPage })),
)
const GuardianPage = lazy(() =>
  import('../features/suspension/GuardianPage').then((m) => ({ default: m.GuardianPage })),
)
const CbtPage = lazy(() =>
  import('../features/cbt/CbtPage').then((m) => ({ default: m.CbtPage })),
)
const ExamPage = lazy(() =>
  import('../features/public/ExamPage').then((m) => ({ default: m.ExamPage })),
)
const FinancePage = lazy(() =>
  import('../features/finance/FinancePage').then((m) => ({ default: m.FinancePage })),
)
const EvaluationPage = lazy(() =>
  import('../features/evaluation/EvaluationPage').then((m) => ({ default: m.EvaluationPage })),
)
const WorshipPage = lazy(() =>
  import('../features/worship/WorshipPage').then((m) => ({ default: m.WorshipPage })),
)
const SurveyPage = lazy(() =>
  import('../features/public/SurveyPage').then((m) => ({ default: m.SurveyPage })),
)
const TracerPage = lazy(() =>
  import('../features/public/TracerPage').then((m) => ({ default: m.TracerPage })),
)
const DocumentsPage = lazy(() =>
  import('../features/documents/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
)
const FormsPage = lazy(() =>
  import('../features/print/FormsPage').then((m) => ({ default: m.FormsPage })),
)
const PortalPage = lazy(() =>
  import('../features/portal/PortalPage').then((m) => ({ default: m.PortalPage })),
)

function PageFallback() {
  // Spinner CSS murni: jangan impor antd Spin di entry hanya untuk fallback.
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }} aria-label="Memuat">
      <span className="route-spinner" />
    </div>
  )
}

/** Bungkus lazy page dengan Suspense — pola tunggal untuk semua route dalam aplikasi. */
function page(component: ReactNode): ReactNode {
  return <Suspense fallback={<PageFallback />}>{component}</Suspense>
}

/** Bungkus element layout lazy (guard/layout) yang merender Outlet. */
function shell(component: ReactNode): ReactNode {
  return <Suspense fallback={<PageFallback />}>{component}</Suspense>
}

/**
 * Route non-landing: beri konteks antd (theme/App) tanpa menaruhnya di entry.
 * Landing ("/") sengaja TIDAK memakai ini.
 */
function themed(component: ReactNode): ReactNode {
  return (
    <Suspense fallback={<PageFallback />}>
      <AntdBoundary>{component}</AntdBoundary>
    </Suspense>
  )
}

/**
 * Route ber-guard permission `<module>:read` — pola layout route + index child
 * (sama seperti /admin). Role tanpa izin melihat 403 RoleRoute, bukan halaman.
 */
function guarded(
  perm: string,
  component: ReactNode,
): { element: ReactNode; children: { index: true; element: ReactNode }[] } {
  return {
    element: shell(<RoleRoute perm={perm} />),
    children: [{ index: true, element: page(component) }],
  }
}

// Redirect path lama berparam — Navigate tidak menginterpolasi :id
function SuspensionIdRedirect() {
  const { id } = useParams()
  return <Navigate to={`/discipline?tab=suspension&detail=${id}`} replace />
}

// 404 publik tanpa antd: error/URL salah tetap ringan dan tidak memuat library.
function NotFoundPage() {
  const btn: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    padding: '0 16px',
    borderRadius: 10,
    border: '1px solid #e2e8f0',
    background: '#fff',
    color: '#0f172a',
    fontSize: 14,
    fontWeight: 500,
    textDecoration: 'none',
  }
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8fafc',
        padding: 24,
        textAlign: 'center',
        fontFamily:
          "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <div style={{ width: '100%', maxWidth: 520 }}>
        <div style={{ fontSize: 64, fontWeight: 800, color: '#4f46e5', letterSpacing: '-0.04em', lineHeight: 1 }}>
          404
        </div>
        <h1 style={{ margin: '14px 0 4px', fontSize: 22, letterSpacing: '-0.02em', color: '#0f172a' }}>
          Halaman tidak ditemukan
        </h1>
        <p style={{ margin: '0 0 24px', color: '#475569', lineHeight: 1.6 }}>
          Alamat yang Anda tuju tidak tersedia atau sudah dipindahkan.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          <Link
            to="/"
            style={{ ...btn, background: '#4f46e5', borderColor: '#4f46e5', color: '#fff' }}
          >
            Kembali ke Beranda
          </Link>
          <Link to="/check" style={btn}>
            Cek Wali Santri
          </Link>
          <Link to="/dashboard" style={btn}>
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}

// ─── Alias redirect lama ─────────────────────────────────────────────────────
// Pasangan [path, tujuan]. Semua alias statis terpusat di sini agar mudah
// diaudit; alias yang perlu interpolasi :id ditulis manual di bawah.
// (lihat SKILLS.md §Skill 5 — URL lama tidak boleh mati begitu saja)
const ALIAS_REDIRECTS: [path: string, to: string][] = [
  ['settings/users', '/admin?tab=users'],
  ['settings/audit-log', '/admin?tab=audit'],
  ['insights', '/admin?tab=insights'],
  ['master/students', '/students'],
  ['master/students/archive', '/students/archive'],
  ['master/students/alumni', '/students/alumni'],
  ['master/teachers', '/employees'],
  ['master/teachers/archive', '/employees?tab=archive'],
  ['teachers', '/employees'],
  ['teachers/archive', '/employees?tab=archive'],
  ['teachers/attendance', '/attendance?tab=employees'],
  ['master/classes', '/classes'],
  ['master/academic-years', '/academic-years'],
  ['master/subjects', '/subjects'],
  ['master/inventory', '/inventory'],
  ['academic/schedules', '/schedules'],
  ['academic/tahfidz', '/halaqah?tab=setoran'],
  ['academic/halaqah', '/halaqah'],
  ['academic/ekskul', '/extracurricular'],
  ['ekskul', '/extracurricular'],
  ['finance', '/finance'],
  ['academic/library', '/library'],
  ['finance/savings', '/savings'],
  ['boarding/attendance', '/attendance'],
  ['boarding/gate', '/gate'],
  ['gate/logs', '/gate'],
  ['boarding/dorms', '/dorms'],
  ['boarding/health', '/health'],
  ['boarding/counseling', '/counseling'],
  ['boarding/leave-permit', '/leave-permit'],
  ['boarding/suspension', '/discipline?tab=suspension'],
  ['suspension', '/discipline?tab=suspension'],
  ['points/rules', '/point-rules'],
  ['points/reports', '/point-reports'],
  ['settings/school', '/school'],
  ['settings/announcements', '/announcements'],
  // Surat pindah ke satu arsip Persuratan; tab BK tetap ada sebagai tampilan
  // tersaring, jadi tautan lama tidak mati.
  ['counseling/letters', '/office'],
  ['official-letters', '/office'],
  // ── hasil penggabungan page se-domain (pola ?tab=) ──
  ['admin/insights', '/admin?tab=insights'],
  ['admin/users', '/admin?tab=users'],
  ['admin/roles', '/admin?tab=roles'],
  ['admin/settings', '/admin?tab=settings'],
  ['admin/tasks', '/admin?tab=automation'],
  ['admin/database', '/admin?tab=database'],
  ['admin/trash', '/admin?tab=trash'],
  ['admin/storage', '/admin?tab=storage'],
  ['admin/media', '/admin?tab=media'],
  ['admin/audit-log', '/admin?tab=audit'],
  ['students/archive', '/students?tab=archive'],
  ['students/alumni', '/students?tab=alumni'],
  ['students/promote', '/students'],
  ['point-rules', '/discipline?tab=rules'],
  ['point-reports', '/discipline?tab=notes'],
  ['suspensions', '/discipline?tab=suspension'],
  ['teaching-load', '/employees?tab=workload'],
  ['attendance/machines', '/attendance?tab=machines'],
  ['grades/leger', '/grades?tab=ledger'],
  ['report-cards/archive', '/report-cards?tab=archive'],
  // Tahfidz digabung ke Halaqah sebagai tab Setoran
  ['tahfidz', '/halaqah?tab=setoran'],
]

export const appRouter = createBrowserRouter([
  // Halaman publik (tanpa login). /suspension/:token & /login tidak digate
  // maintenance: surat resmi wali harus tetap terjangkau dan developer butuh
  // login saat perbaikan (lihat PublicGate).
  {
    path: '/',
    element: (
      <ErrorBoundary>
        <PublicGate>
          {page(<LandingPage />)}
        </PublicGate>
      </ErrorBoundary>
    ),
  },
  {
    path: '/check',
    element: (
      <ErrorBoundary>
        {themed(<PublicGate>{page(<CheckPage />)}</PublicGate>)}
      </ErrorBoundary>
    ),
  },
  {
    path: '/submit',
    element: (
      <ErrorBoundary>
        {themed(<PublicGate>{page(<SubmitPage />)}</PublicGate>)}
      </ErrorBoundary>
    ),
  },
  {
    path: '/verify',
    element: (
      <ErrorBoundary>
        {themed(<PublicGate>{page(<VerifyPage />)}</PublicGate>)}
      </ErrorBoundary>
    ),
  },
  {
    path: '/quran',
    element: (
      <ErrorBoundary>
        {themed(<PublicGate>{page(<QuranPage />)}</PublicGate>)}
      </ErrorBoundary>
    ),
  },
  {
    path: '/suspension/:token',
    element: <ErrorBoundary>{themed(page(<GuardianPage />))}</ErrorBoundary>,
  },
  // Ujian CBT santri — tanpa maintenance gate agar ujian berjalan tidak terhalang.
  // Token TIDAK pernah lewat URL: santri mengetiknya di /exam, sesi disimpan
  // di sessionStorage dan di-replay lewat RPC yang sama saat refresh.
  { path: '/exam', element: <ErrorBoundary>{themed(page(<ExamPage />))}</ErrorBoundary> },
  // Angket evaluasi santri — token via URL (/survey/:token) ATAU diketik
  // di form pada /survey (modal token guru menuntun ke /survey)
  { path: '/survey', element: <ErrorBoundary>{themed(page(<SurveyPage />))}</ErrorBoundary> },
  { path: '/survey/:token', element: <ErrorBoundary>{themed(page(<SurveyPage />))}</ErrorBoundary> },
  // Tracer alumni — token dari sekolah + kode registrasi. Tanpa akun.
  { path: '/tracer', element: <ErrorBoundary>{themed(page(<TracerPage />))}</ErrorBoundary> },
  { path: '/tracer/:token', element: <ErrorBoundary>{themed(page(<TracerPage />))}</ErrorBoundary> },
  // Portal santri (P5c) — kode registrasi + PIN; flag dicek server-side
  // di RPC portal_login (halaman publik tak bisa membaca feature_flags)
  {
    path: '/portal',
    element: (
      <ErrorBoundary>
        {themed(<PublicGate>{page(<PortalPage />)}</PublicGate>)}
      </ErrorBoundary>
    ),
  },
  {
    path: '/login',
    element: themed(shell(<PublicRoute />)),
    children: [{ index: true, element: <ErrorBoundary>{page(<LoginPage />)}</ErrorBoundary> }],
  },
  // Pemulihan kata sandi: ditempatkan seperti /login agar tetap terbuka saat
  // maintenance. Supabase membuat sesi sementara dari tautan recovery.
  {
    path: '/reset-password',
    element: themed(<ErrorBoundary>{page(<ResetPasswordPage />)}</ErrorBoundary>),
  },
  {
    element: themed(shell(<ProtectedRoute />)),
    children: [
      {
        element: (
          <ErrorBoundary>
            {shell(<MainLayout />)}
          </ErrorBoundary>
        ),
        children: [
          { path: 'dashboard', ...guarded('dashboard:read', <DashboardPage />) },
          { path: 'tasks', ...guarded('tasks:read', <TasksPage />) },
          { path: 'reports', ...guarded('reports:read', <ReportsPage />) },
          { path: 'warnings', ...guarded('warning:read', <WarningsPage />) },
          { path: 'discipline', ...guarded('discipline:read', <DisiplinPage />) },
          { path: 'students', ...guarded('students:read', <StudentsPage />) },
          { path: 'employees', ...guarded('employees:read', <EmployeesPage />) },
          { path: 'classes', ...guarded('classes:read', <ClassesPage />) },
          { path: 'academic-years', ...guarded('academic_years:read', <YearsPage />) },
          { path: 'organization', ...guarded('organization:read', <OrganizationPage />) },
          { path: 'subjects', ...guarded('subjects:read', <SubjectsPage />) },
          // Modul opsional — bisa dimatikan via flag module.* (tab Pengaturan Developer)
          { path: 'inventory', ...guarded('inventory:read', <ModuleGuard flag="module.inventory"><InventoryPage /></ModuleGuard>) },
          { path: 'schedules', ...guarded('schedules:read', <ModuleGuard flag="module.schedules"><SchedulesPage /></ModuleGuard>) },
          { path: 'curriculum', ...guarded('curriculum:read', <CurriculumPage />) },
          { path: 'helpdesk', ...guarded('helpdesk:read', <HelpdeskPage />) },
          { path: 'halaqah', ...guarded('halaqah:read', <ModuleGuard flag="module.halaqah"><HalaqahPage /></ModuleGuard>) },
          { path: 'extracurricular', ...guarded('ekskul:read', <ModuleGuard flag="module.ekskul"><ExtracurricularPage /></ModuleGuard>) },
          { path: 'library', ...guarded('library:read', <ModuleGuard flag="module.library"><LibraryPage /></ModuleGuard>) },
          { path: 'savings', ...guarded('savings:read', <ModuleGuard flag="module.savings"><SavingsPage /></ModuleGuard>) },
          { path: 'dorms', ...guarded('dorms:read', <ModuleGuard flag="module.dorms"><DormsPage /></ModuleGuard>) },
          { path: 'gate', ...guarded('gate:read', <ModuleGuard flag="module.gate"><GatePage /></ModuleGuard>) },
          { path: 'admissions', ...guarded('admissions:read', <ModuleGuard flag="module.ppdb"><AdmissionsPage /></ModuleGuard>) },
          { path: 'report-cards', ...guarded('report_cards:read', <ModuleGuard flag="module.report_cards"><CardsPage /></ModuleGuard>) },
          { path: 'report-cards/input/:classId', ...guarded('report_cards:read', <ModuleGuard flag="module.report_cards"><InputPage /></ModuleGuard>) },
          { path: 'report-cards/preview/:classId', ...guarded('report_cards:read', <ModuleGuard flag="module.report_cards"><PreviewPage /></ModuleGuard>) },
          { path: 'grades/:classSubjectId', ...guarded('grades:read', <ModuleGuard flag="module.grades"><GradeInput /></ModuleGuard>) },
          { path: 'grades', ...guarded('grades:read', <ModuleGuard flag="module.grades"><GradesPage /></ModuleGuard>) },
          { path: 'cbt', ...guarded('cbt:read', <ModuleGuard flag="module.cbt"><CbtPage /></ModuleGuard>) },
          { path: 'finance', ...guarded('finance:read', <ModuleGuard flag="module.finance_spp"><FinancePage /></ModuleGuard>) },
          { path: 'instruments', ...guarded('evaluation:read', <ModuleGuard flag="module.evaluation"><EvaluationPage /></ModuleGuard>) },
          { path: 'worship', ...guarded('worship:read', <ModuleGuard flag="module.spiritual"><WorshipPage /></ModuleGuard>) },
          { path: 'documents', ...guarded('documents:read', <ModuleGuard flag="module.documents"><DocumentsPage /></ModuleGuard>) },
          { path: 'forms', ...guarded('forms:read', <FormsPage />) },
          { path: 'account', element: page(<AccountPage />) },
          { path: 'school', ...guarded('school:read', <SettingsPage />) },
          { path: 'attendance', ...guarded('attendance:read', <AttendancePage />) },
          { path: 'health', ...guarded('health:read', <ModuleGuard flag="module.health"><HealthPage /></ModuleGuard>) },
          { path: 'counseling', ...guarded('counseling:read', <ModuleGuard flag="module.counseling"><CounselingPage /></ModuleGuard>) },
          { path: 'office', ...guarded('office:read', <OfficePage />) },
          { path: 'leave-permit', ...guarded('leave_permit:read', <ModuleGuard flag="module.leave_permit"><PermitPage /></ModuleGuard>) },
          { path: 'announcements', ...guarded('announcements:read', <AnnouncementsPage />) },
          {
            // ─── Admin & developer tools (guard permission admin:access) ───
            path: 'admin',
            element: shell(<RoleRoute perm="admin:access" />),
            children: [
              { index: true, element: page(<AdminPage />) },
            ],
          },
          // Alias lama — biarkan tautan/bookmark lama tetap berfungsi
          ...ALIAS_REDIRECTS.map(([path, to]) => ({
            path,
            element: <Navigate to={to} replace />,
          })),
          // Alias berparam — perlu interpolasi manual
          { path: 'suspensions/:id', element: <SuspensionIdRedirect /> },
          { path: 'boarding/suspension/:id', element: <SuspensionIdRedirect /> },
          { path: 'suspension/detail/:id', element: <SuspensionIdRedirect /> },
        ],
      },
    ],
  },
  // 404 publik — menangkap semua URL yang tidak dikenal
  { path: '*', element: <NotFoundPage /> },
])
