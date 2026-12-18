/**
 * Peta route → modul RBAC. Dipakai `usePermissions()` agar gating tulis
 * (canWrite/canDelete) mengikuti matriks izin, bukan perbandingan string role.
 *
 * Modul harus sama dengan key di `MODULE_REGISTRY` (permissions.ts) dan
 * `navItems.tsx`. Route yang tidak memetakan ke modul (mis. /account)
 * mengembalikan null; halaman seperti itu tidak punya aksi tulis ber-modul.
 */
const ROUTE_MODULES: Record<string, string> = {
  dashboard: 'dashboard',
  tasks: 'tasks',
  reports: 'reports',
  warnings: 'warning',
  discipline: 'discipline',
  students: 'students',
  employees: 'employees',
  classes: 'classes',
  'academic-years': 'academic_years',
  organization: 'organization',
  subjects: 'subjects',
  inventory: 'inventory',
  schedules: 'schedules',
  halaqah: 'halaqah',
  extracurricular: 'ekskul',
  library: 'library',
  savings: 'savings',
  dorms: 'dorms',
  gate: 'gate',
  admissions: 'admissions',
  'report-cards': 'report_cards',
  grades: 'grades',
  curriculum: 'curriculum',
  cbt: 'cbt',
  finance: 'finance',
  instruments: 'evaluation',
  worship: 'worship',
  documents: 'documents',
  cocurricular: 'documents',
  forms: 'forms',
  school: 'school',
  attendance: 'attendance',
  health: 'health',
  counseling: 'counseling',
  office: 'office',
  'leave-permit': 'leave_permit',
  announcements: 'announcements',
  helpdesk: 'helpdesk',
  admin: 'admin',
  media: 'media',
  trash: 'trash',
}

/** Segmen pertama path → modul RBAC (null bila route tidak ber-modul). */
export function moduleOfPath(pathname: string): string | null {
  const path = pathname.split(/[?#]/)[0]
  const segment = path.replace(/^\/+/, '').split('/')[0] ?? ''
  return ROUTE_MODULES[segment] ?? null
}
