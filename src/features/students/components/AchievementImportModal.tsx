import { ImportWizard } from '../../../shared/import/ImportWizard'
import { localDateOnly } from '../../../shared/utils/dateOnly'
import { useAchievementRecap, useSaveAchievements } from '../../extras/hooks'
import { useStudentRoster } from '../hooks'
import {
  ACHIEVEMENT_IMPORT_COLUMNS,
  ACHIEVEMENT_IMPORT_HEADERS,
  achievementDuplicateKey,
  achievementPreviewCells,
  getAchievementRowMessage,
  getAchievementRowStatus,
  parseAchievementTable,
  toAchievementUpsert,
  type AchievementImportRow,
} from '../achievementImportParse'
import type { AchievementUpsert } from '../../extras/api'

interface AchievementImportModalProps {
  open: boolean
  onClose: () => void
}

/** Impor prestasi Excel/CSV. Satu baris = satu santri, sesuai model data. */
export function AchievementImportModal({ open, onClose }: AchievementImportModalProps) {
  const rosterQuery = useStudentRoster(open)
  const existingQuery = useAchievementRecap({}, open)
  const saveMany = useSaveAchievements()

  return (
    <ImportWizard<AchievementImportRow>
      open={open}
      onClose={onClose}
      title="Impor Prestasi"
      subtitle="Unggah daftar prestasi lintas santri dalam satu batch"
      entityLabel="prestasi"
      columns={ACHIEVEMENT_IMPORT_COLUMNS}
      template={{
        filename: 'Template Impor Prestasi',
        headers: ACHIEVEMENT_IMPORT_HEADERS,
        exampleRows: [
          [
            '1001',
            '',
            'Juara 1 Olimpiade Matematika',
            'Lomba',
            'Akademik',
            'Kabupaten/Kota',
            'Juara 1',
            '2026-05-12',
            'Ganjil',
            'MGMP Matematika',
            '',
          ],
          [
            '',
            'REG-0002',
            'Juara 2 Futsal Beregu',
            'Lomba',
            'Non-Akademik',
            'Provinsi',
            'Juara 2',
            '2026-05-20',
            'Genap',
            'Dinas Olahraga',
            'Anggota tim',
          ],
        ],
      }}
      formatHint={
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>
            Isi salah satu: <b>NIS</b> atau <b>Kode Registrasi</b>.
          </li>
          <li>
            Kategori: Lomba, Beasiswa, Organisasi, Lainnya. Kosong = Lomba.
          </li>
          <li>
            Jenis: Akademik atau Non-Akademik. Tingkat: Sekolah, Kabupaten/Kota, Provinsi,
            Nasional, Internasional.
          </li>
          <li>
            Tanggal: YYYY-MM-DD atau DD/MM/YYYY. Kosong = hari ini. Tahun ajaran diisi otomatis
            dari tanggal.
          </li>
          <li>
            Semester: Ganjil atau Genap. Kosong = tanpa semester.
          </li>
          <li>
            Baris dengan kombinasi santri, nama prestasi, dan tanggal yang sama dilewati sebagai
            duplikat.
          </li>
        </ul>
      }
      parse={async (table, ctx) => {
        const roster = rosterQuery.data ?? (await rosterQuery.refetch()).data
        if (!roster) {
          throw new Error('Gagal memuat data santri. Tutup modal lalu coba lagi.')
        }
        const existing = existingQuery.data ?? (await existingQuery.refetch()).data
        if (!existing) {
          throw new Error('Gagal memuat prestasi lama untuk cek duplikat. Tutup modal lalu coba lagi.')
        }
        const existingKeys = new Set(
          existing.map((row) => achievementDuplicateKey(row.student_id, row.title, row.achieved_at)),
        )
        return parseAchievementTable(table.slice(0, ctx.maxRows + 1), {
          roster,
          existingKeys,
          today: localDateOnly(new Date()),
        })
      }}
      getRowStatus={getAchievementRowStatus}
      getRowMessage={getAchievementRowMessage}
      previewCells={achievementPreviewCells}
      onSubmit={async (ready, ctx) => {
        const payloads = ready
          .map(toAchievementUpsert)
          .filter((value): value is AchievementUpsert => value !== null)
        const chunks = ctx.chunk(payloads, 100)
        let inserted = 0
        const failed: { label: string; error: string }[] = []

        for (let index = 0; index < chunks.length; index++) {
          try {
            await saveMany.mutateAsync(chunks[index])
            inserted += chunks[index].length
          } catch (err) {
            failed.push({
              label: `Baris ${index * 100 + 1}+`,
              error: err instanceof Error ? err.message : 'Gagal menyimpan',
            })
          }
          ctx.onProgress(Math.min((index + 1) * 100, payloads.length), payloads.length)
        }

        return { inserted, failed: failed.length > 0 ? failed : undefined }
      }}
    />
  )
}
