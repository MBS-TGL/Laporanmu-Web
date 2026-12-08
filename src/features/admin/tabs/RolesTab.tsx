import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, App, Button, Col, Form, Grid, Input, InputNumber, Popconfirm, Row, Select, Space, Spin, theme } from 'antd'
import { SafetyCertificateOutlined, PlusOutlined, EditOutlined, DeleteOutlined, UndoOutlined } from '@ant-design/icons'
import { motion } from 'motion/react'
import { swapTransition, swapVariants } from '../../../shared/motion'
import { AppModal } from '../../../shared/components/AppModal'
import { StatusTag } from '../../../shared/components/StatusTag'
import { Badge, Panel } from '../ui'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { ROLE_META } from '../usersMeta'
import {
  useRoles,
  useRolePermissionMap,
  useRoleOverrideKeys,
  useRoleUserCounts,
  useSaveRolePermissions,
  useResetRoleToDefault,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
  effectivePermissions,
  type RbacRole,
} from '../rbac'
import { defaultPermissionsForRole, permissionSummary } from '../../../shared/rbac/permissions'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { RolesMatrix, LockedRoleIcon } from '../components/RolesMatrix'

// Preset warna tag AntD yang dipakai aplikasi — role baru hanya boleh
// memilih dari sini agar badge role konsisten dengan seluruh UI.
const ROLE_COLORS = ['purple', 'geekblue', 'blue', 'cyan', 'green', 'gold', 'orange', 'volcano', 'red', 'magenta', 'default']

/** Role statis bila tabel roles belum ada (migrasi 0039 belum jalan) — matrix tetap bisa dibaca. */
const FALLBACK_ROLES: RbacRole[] = ROLE_META.map((m, i) => ({
  key: m.value,
  label: m.label,
  color: m.color,
  description: null,
  sort_order: (i + 1) * 10,
  is_locked: m.value === 'developer',
}))

interface RoleFormValues {
  key: string
  label: string
  color: string
  description?: string
  sort_order?: number
}

function RoleFormModal({
  open,
  editing,
  onClose,
}: {
  open: boolean
  editing: RbacRole | null
  onClose: () => void
}) {
  const [form] = Form.useForm<RoleFormValues>()
  const createMutation = useCreateRole()
  const updateMutation = useUpdateRole()

  // Reset form setiap kali modal dibuka — nilai edit diisi dari role terpilih
  useEffect(() => {
    if (open) {
      form.resetFields()
      if (editing) {
        form.setFieldsValue({
          key: editing.key,
          label: editing.label,
          color: editing.color,
          description: editing.description ?? undefined,
          sort_order: editing.sort_order,
        })
      } else {
        form.setFieldsValue({ color: 'default', sort_order: 100 })
      }
    }
  }, [open, editing, form])

  const mutation = editing ? updateMutation : createMutation

  const submit = async () => {
    const values = await form.validateFields()
    if (editing) {
      await updateMutation.mutateAsync({
        key: editing.key,
        updates: { label: values.label, color: values.color, description: values.description ?? null, sort_order: values.sort_order },
      })
    } else {
      await createMutation.mutateAsync({
        key: values.key.trim(),
        label: values.label.trim(),
        color: values.color,
        description: values.description ?? null,
        sort_order: values.sort_order ?? 100,
      })
    }
    onClose()
  }

  return (
    <AppModal
      open={open}
      title={editing ? 'Edit Role' : 'Tambah Role'}
      subtitle="Identitas role yang tampil di badge, filter, dan matrix permission"
      icon={<SafetyCertificateOutlined />}
      onCancel={onClose}
      onOk={submit}
      okButtonProps={{ loading: mutation.isPending }}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="key"
          label="Key"
          rules={[
            { required: true, message: 'Key wajib diisi' },
            { pattern: /^[a-z][a-z0-9_]*$/, message: 'Huruf kecil, angka, dan garis bawah saja (diawali huruf)' },
          ]}
          extra="Tidak bisa diubah setelah dibuat. Dipakai profiles.role di database."
        >
          <Input disabled={!!editing} placeholder="mis. operator_perpustakaan" maxLength={40} />
        </Form.Item>
        <Form.Item name="label" label="Label" rules={[{ required: true, message: 'Label wajib diisi' }]}>
          <Input placeholder="mis. Operator Perpustakaan" maxLength={40} />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="color" label="Warna Badge" rules={[{ required: true }]}>
              <Select
                options={ROLE_COLORS.map((c) => ({
                  value: c,
                  label: <StatusTag color={c}>{c === 'default' ? 'Netral' : c}</StatusTag>,
                }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="sort_order" label="Urutan" tooltip="Semakin kecil, semakin atas di daftar">
              <InputNumber min={1} max={999} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="description" label="Deskripsi">
          <Input.TextArea rows={2} placeholder="Keterangan singkat cakupan role ini" maxLength={160} />
        </Form.Item>
      </Form>
    </AppModal>
  )
}

/**
 * Tab Roles & Permission — kelola daftar role dan matrix permission
 * per modul. Layout dua kolom: daftar role (kiri) + matrix (kanan).
 * Override tersimpan di tabel role_permissions; role tanpa override
 * memakai default kode (shared/rbac/permissions.ts).
 */
export function RolesTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()

  const rolesQuery = useRoles()
  const permMapQuery = useRolePermissionMap()
  const overrideKeysQuery = useRoleOverrideKeys()
  const overrideKeys = overrideKeysQuery.data
  const userCountsQuery = useRoleUserCounts()
  const enforceDb = useFlag('rbac.enforce_db', false)
  const saveMutation = useSaveRolePermissions()
  const resetMutation = useResetRoleToDefault()
  const deleteMutation = useDeleteRole()

  const tablesReady = !rolesQuery.isError
  const roles = useMemo(() => (rolesQuery.data && rolesQuery.data.length > 0 ? rolesQuery.data : FALLBACK_ROLES), [rolesQuery.data])

  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [draft, setDraft] = useState<Set<string>>(new Set())
  const [dirty, setDirty] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<RbacRole | null>(null)
  const matrixRef = useRef<HTMLDivElement>(null)

  const selectedRole = roles.find((r) => r.key === selectedKey) ?? roles[0] ?? null
  const permRows = permMapQuery.data

  // Draft mengikuti role terpilih / data terbaru — hanya saat belum ada editan.
  // Disesuaikan saat render (pola "adjust state when props change"), bukan di effect,
  // agar tidak kena react-hooks/set-state-in-effect.
  const [draftSrc, setDraftSrc] = useState<{
    role: RbacRole | null
    rows: typeof permRows
    keys: typeof overrideKeys
    dirty: boolean
  }>({
    role: null,
    rows: undefined,
    keys: undefined,
    dirty: false,
  })
  if (
    selectedRole !== draftSrc.role ||
    permRows !== draftSrc.rows ||
    overrideKeys !== draftSrc.keys ||
    dirty !== draftSrc.dirty
  ) {
    setDraftSrc({ role: selectedRole, rows: permRows, keys: overrideKeys, dirty })
    if (selectedRole && !dirty) setDraft(effectivePermissions(selectedRole.key, permRows, overrideKeys))
  }

  const userCounts = userCountsQuery.data ?? {}
  // Ringkasan header mockup: total pengguna lintas role + total permission sah.
  const totalUsers = Object.values(userCounts).reduce((sum, n) => sum + n, 0)
  const totalPerms = permissionSummary(new Set()).total

  const switchRole = (key: string) => {
    if (key === selectedRole?.key) return
    const doSwitch = () => {
      setSelectedKey(key)
      setDirty(false)
      // Layar sempit: matrix ada di bawah daftar role — bawa ke sana agar pilihan terlihat.
      if (screens.lg === false) {
        matrixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
    if (dirty) {
      modal.confirm({
        title: 'Buang perubahan?',
        content: 'Perubahan permission pada role ini belum disimpan. Pindah role akan membuangnya.',
        okText: 'Ya, Buang & Pindah',
        cancelText: 'Batal',
        onOk: doSwitch,
      })
    } else {
      doSwitch()
    }
  }

  const save = async () => {
    if (!selectedRole) return
    await saveMutation.mutateAsync({ roleKey: selectedRole.key, permissions: [...draft] })
    setDirty(false)
    message.success(`Permission role ${selectedRole.label} tersimpan`)
  }

  const resetDefault = async () => {
    if (!selectedRole) return
    await resetMutation.mutateAsync(selectedRole.key)
    setDraft(new Set(defaultPermissionsForRole(selectedRole.key)))
    setDirty(false)
    message.success(`Role ${selectedRole.label} dikembalikan ke default`)
  }

  const removeRole = async () => {
    if (!selectedRole) return
    try {
      await deleteMutation.mutateAsync(selectedRole.key)
      setSelectedKey(null)
      message.success(`Role ${selectedRole.label} dihapus`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal menghapus role')
    }
  }

  const confirmReset = () => {
    if (!selectedRole) return
    modal.confirm({
      title: `Reset role ${selectedRole.label} ke default?`,
      content: 'Permission akan dikembalikan ke set default bawaan aplikasi.',
      okText: 'Ya, Reset',
      cancelText: 'Batal',
      onOk: resetDefault,
    })
  }

  const canManageRole = tablesReady && !!selectedRole && !selectedRole.is_locked

  // Aksi utama halaman diportal ke kanan judul shell (mockup: "Tambah Role").
  const actions = useTabActions(
    active,
    <Button
      type="primary"
      icon={<PlusOutlined />}
      disabled={!tablesReady}
      onClick={() => {
        setEditingRole(null)
        setFormOpen(true)
      }}
    >
      Tambah Role
    </Button>,
  )

  if (rolesQuery.isPending) {
    return (
      <div>
        {actions}
        <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
          <Spin size="large" />
        </div>
      </div>
    )
  }

  const summary = permissionSummary(draft)

  return (
    <div>
      {actions}
      {!tablesReady && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          title="Tabel RBAC belum tersedia"
          description="Jalankan migrasi 0039_rbac_roles.sql di Supabase untuk mengaktifkan penyimpanan role & permission. Untuk sekarang matrix ditampilkan read-only dari default aplikasi."
        />
      )}
      <Alert
        type={enforceDb ? 'success' : 'info'}
        showIcon
        style={{ marginBottom: 16 }}
        title={enforceDb ? 'Matriks ini ditegakkan di database' : 'Matriks ini baru menutup tampilan'}
        description={
          enforceDb
            ? 'Aksi tulis yang tidak diizinkan ditolak database, termasuk bila API dipanggil langsung di luar aplikasi.'
            : 'Mencabut izin menyembunyikan tombol dan menu, tetapi belum menolak permintaan API langsung. Nyalakan "Tegakkan matriks izin di database" di Pengaturan Sistem setelah verifikasi supabase/tests/rbac_matrix.sql bersih.'
        }
      />

      <Row gutter={[12, 12]}>
        {/* ── Daftar role ── */}
        <Col xs={24} lg={8}>
          <Panel
            title={`Daftar Role (${roles.length})`}
            extra={
              <span style={{ fontSize: 12, color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' }}>
                {totalUsers} pengguna
              </span>
            }
            // Padding 0: baris role harus selebar panel (full-bleed) seperti
            // referensi. Dengan padding, latar baris terpilih jadi kotak
            // terpisah di dalam panel — persis kesan "kartu dalam kartu".
            bodyStyle={{ padding: 0, display: 'flex', flexDirection: 'column' }}
          >
            {roles.map((role, idx) => {
              const isActive = selectedRole?.key === role.key
              const permCount = effectivePermissions(role.key, permRows, overrideKeys).size
              return (
                <button
                  key={role.key}
                  type="button"
                  className="role-row"
                  onClick={() => switchRole(role.key)}
                  aria-current={isActive ? 'true' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    width: '100%',
                    minHeight: 44,
                    padding: '9px 12px',
                    textAlign: 'left',
                    font: 'inherit',
                    fontSize: 13,
                    // Baris datar full-bleed: tanpa radius, tanpa kotak. Status
                    // terpilih dibawa rail kiri 2px + latar tipis — sama seperti
                    // navigasi sidebar, bukan kartu di dalam kartu.
                    borderRadius: 0,
                    border: 'none',
                    borderLeft: `2px solid ${isActive ? token.colorPrimary : 'transparent'}`,
                    borderTop: idx === 0 ? undefined : `1px dashed ${token.colorBorderSecondary}`,
                    background: isActive ? token.colorFillQuaternary : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 0.15s',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {/* Netral, tanpa ikon: setiap role punya warna sendiri
                          (ungu, biru, hijau) dan itu membuat daftar terlihat
                          ramai tanpa menambah informasi. */}
                      <Badge tone={isActive ? 'primary' : 'neutral'} variant="outline">
                        {role.label}
                      </Badge>
                      {role.is_locked && <LockedRoleIcon />}
                      {isActive && (
                        <span style={{ fontSize: 12, fontWeight: 600, color: token.colorPrimary }}>Dipilih</span>
                      )}
                    </div>
                    <div style={{ marginTop: 3, fontSize: 12, color: token.colorTextSecondary }}>
                      {userCounts[role.key] ?? 0} pengguna ·{' '}
                      {role.is_locked ? 'Akses penuh terkunci' : `${permCount} / ${totalPerms} izin aktif`}
                    </div>
                  </div>
                </button>
              )
            })}
            {/* Aksi sekunder: tautan teks kecil, bukan tombol merah selebar
                panel. `padding` disamakan dengan baris role (14px) supaya
                tombol tidak menempel ke tepi panel. */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                padding: '6px 12px',
                borderTop: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Popconfirm
                title={`Hapus role ${selectedRole?.label ?? ''}?`}
                description="Role tanpa pengguna saja yang bisa dihapus."
                okText="Ya, Hapus"
                cancelText="Batal"
                onConfirm={removeRole}
              >
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={!canManageRole}
                  loading={deleteMutation.isPending}
                  style={{ paddingInline: 8 }}
                  aria-label={selectedRole ? `Hapus role ${selectedRole.label}` : 'Hapus role'}
                >
                  Hapus Role
                </Button>
              </Popconfirm>
            </div>
            {tablesReady && selectedRole?.is_locked && (
              <div style={{ padding: '0 14px 12px', fontSize: 12, lineHeight: 1.5, color: token.colorTextSecondary }}>
                Role terkunci: permission selalu aktif dan tidak bisa diubah.
              </div>
            )}
          </Panel>
        </Col>

        {/* ── Matrix permission ── */}
        <Col xs={24} lg={16}>
          <div ref={matrixRef} style={{ scrollMarginTop: 64 }}>
            <Panel
              title={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {selectedRole ? `Matriks Izin: ${selectedRole.label}` : 'Matriks Izin'}
                  {selectedRole && (
                    <Badge variant="outline" mono>
                      {summary.checked} / {summary.total} izin
                    </Badge>
                  )}
                </span>
              }
              description={
                selectedRole ? (
                  <span>
                    Key: <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11.5 }}>{selectedRole.key}</code>
                    {' · '}
                    {selectedRole.description ?? 'Atur hak baca, tulis, dan hapus per modul'}
                  </span>
                ) : (
                  'Atur hak baca, tulis, dan hapus per modul'
                )
              }
              // Aksi simpan di header panel (bukan footer bawah): pengguna
              // langsung melihat cara menyimpan tanpa harus scroll dulu.
              // `wrap={false}`: badge "Belum disimpan" tidak boleh mendorong
              // tombol ke baris kedua — header harus tetap satu baris.
              extra={
                selectedRole ? (
                  <Space size={8} wrap={false}>
                    {dirty && <Badge tone="warning">Belum disimpan</Badge>}
                    {selectedRole.is_locked ? (
                      <Badge>Hanya baca</Badge>
                    ) : (
                      <>
                        <Button
                          icon={<EditOutlined />}
                          disabled={!canManageRole}
                          onClick={() => {
                            setEditingRole(selectedRole)
                            setFormOpen(true)
                          }}
                        >
                          Edit Info
                        </Button>
                        <Button
                          icon={<UndoOutlined />}
                          disabled={
                            !tablesReady ||
                            (!dirty && !effectiveRoleDiffersFromDefault(selectedRole.key, permRows, overrideKeys))
                          }
                          onClick={confirmReset}
                        >
                          Reset Default
                        </Button>
                        <Button
                          type="primary"
                          disabled={!dirty}
                          loading={saveMutation.isPending}
                          onClick={save}
                        >
                          Simpan Izin
                        </Button>
                      </>
                    )}
                  </Space>
                ) : undefined
              }
            >
            {selectedRole ? (
              <>
                {/* Ganti role: konten baru fade-up singkat tanpa menunggu exit (pola InsightsTab). */}
                <motion.div
                  key={selectedRole.key}
                  variants={swapVariants}
                  initial="initial"
                  animate="animate"
                  transition={swapTransition}
                >
                  <RolesMatrix
                    value={draft}
                    onChange={(next) => {
                      setDraft(next)
                      setDirty(true)
                    }}
                    locked={!tablesReady || selectedRole.is_locked}
                  />
                </motion.div>
              </>
            ) : (
              <Alert type="info" showIcon title="Pilih role di kiri untuk mengatur permission-nya." />
            )}
            </Panel>
          </div>
        </Col>
      </Row>

      <RoleFormModal open={formOpen} editing={editingRole} onClose={() => setFormOpen(false)} />
    </div>
  )
}

/** Reset Default hanya aktif saat konfigurasi role benar-benar berbeda dari default kode. */
function effectiveRoleDiffersFromDefault(
  roleKey: string,
  rows: { role_key: string; permission: string }[] | undefined,
  overrideKeys: string[] | undefined,
): boolean {
  const effective = [...effectivePermissions(roleKey, rows, overrideKeys)].sort()
  const defaults = [...defaultPermissionsForRole(roleKey)].sort()
  if (effective.length !== defaults.length) return true
  return effective.some((p, i) => p !== defaults[i])
}
