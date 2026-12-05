import { Switch, Typography } from 'antd'

interface AutoWaRowProps {
  title: string
  description: string
  checked: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}

export function AutoWaRow({ title, description, checked, disabled, onChange }: AutoWaRowProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
      <div>
        <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
          {title}
        </Typography.Text>
        <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: 0 }}>
          {description}
        </Typography.Paragraph>
      </div>
      <Switch checked={checked} disabled={disabled} onChange={onChange} />
    </div>
  )
}
