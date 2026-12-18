import { theme, Tooltip } from 'antd'
import { ACTIVITY_ICONS } from '../activityIcons'

interface IconPickerProps {
  value?: string
  suggestedKey?: string
  onChange?: (value: string) => void
}

export function IconPicker({ value, suggestedKey, onChange }: IconPickerProps) {
  const { token } = theme.useToken()
  const activeKey = value || suggestedKey || 'trophy'

  return (
    <div
      role="radiogroup"
      aria-label="Ikon kegiatan"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))',
        gap: 6,
      }}
    >
      {ACTIVITY_ICONS.map(({ key, label, Icon }) => {
        const active = key === activeKey
        return (
          <Tooltip key={key} title={label} mouseEnterDelay={0.2}>
            <button
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={label}
              onClick={() => onChange?.(key)}
              style={{
                height: 44,
                borderRadius: 10,
                border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
                background: active ? token.colorPrimaryBg : token.colorBgContainer,
                color: active ? token.colorPrimary : token.colorTextSecondary,
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
                fontSize: 18,
              }}
            >
              <Icon />
            </button>
          </Tooltip>
        )
      })}
    </div>
  )
}
