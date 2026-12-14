import { Tag, Tooltip, theme } from 'antd'
import { PaperClipOutlined } from '@ant-design/icons'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'

interface AchievementTitleCellProps {
  title: string
  category: string
  organizer: string | null
  attachmentUrl: string | null
}

/**
 * Sel "Prestasi" bersama untuk tabel per santri dan tabel per lomba: judul
 * satu baris dengan ellipsis, baris kedua tag kategori + penyelenggara.
 */
export function AchievementTitleCell({
  title,
  category,
  organizer,
  attachmentUrl,
}: AchievementTitleCellProps) {
  const { token } = theme.useToken()
  const meta = ACHIEVEMENT_CATEGORY_META[category] ?? ACHIEVEMENT_CATEGORY_META.lainnya

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <span
          title={title}
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </span>
        {attachmentUrl && (
          <Tooltip title="Buka lampiran">
            <a
              href={attachmentUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Buka lampiran prestasi"
              style={{ flexShrink: 0 }}
            >
              <PaperClipOutlined />
            </a>
          </Tooltip>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, marginTop: 2 }}>
        <Tag
          color={meta.color}
          style={{
            marginInlineEnd: 0,
            flexShrink: 0,
            fontSize: 11,
            lineHeight: '16px',
            paddingInline: 6,
          }}
        >
          {meta.label}
        </Tag>
        {organizer && (
          <span
            title={organizer}
            style={{
              flex: '1 1 auto',
              minWidth: 0,
              fontSize: 12,
              color: token.colorTextTertiary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {organizer}
          </span>
        )}
      </div>
    </div>
  )
}

interface AchievementLevelCellProps {
  level: string | null
  rank: string | null
}

/** Sel "Tingkat": label tingkat + peringkat, masing-masing satu baris. */
export function AchievementLevelCell({ level, rank }: AchievementLevelCellProps) {
  const { token } = theme.useToken()

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {level ? ACHIEVEMENT_LEVEL_LABEL[level] ?? level : '—'}
      </div>
      {rank && (
        <div
          title={rank}
          style={{
            fontSize: 12,
            color: token.colorTextTertiary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {rank}
        </div>
      )}
    </div>
  )
}
