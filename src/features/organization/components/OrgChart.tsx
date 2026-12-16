import { useEffect, useMemo, useState } from 'react'
import { Typography, theme } from 'antd'
import { buildChartLevels, hasChartNodes, type ChartNode } from '../orgChart'
import {
  buildChartConnectors,
  type ChartCardBox,
  type ChartLevelKey,
  type ConnectorSegment,
} from '../orgChartConnectors'
import type { PositionAssignment, StaffPosition } from '../types'

interface OrgChartProps {
  positions: StaffPosition[]
  assignments: PositionAssignment[]
}

function ChartCard({ node, level }: { node: ChartNode; level: ChartLevelKey }) {
  const { token } = theme.useToken()
  const topCard = node.top

  return (
    <article
      data-chart-id={node.position.id}
      data-chart-level={level}
      style={{
        position: 'relative',
        zIndex: 1,
        minWidth: 0,
        padding: topCard ? '12px 14px' : '10px 12px',
        borderRadius: topCard ? 12 : 10,
        border: `1px solid ${topCard ? token.colorPrimary : token.colorBorderSecondary}`,
        background: token.colorBgContainer,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <div
        style={{
          fontSize: topCard ? 13.5 : 12.5,
          fontWeight: 600,
          color: token.colorText,
          lineHeight: 1.35,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
        title={node.position.label}
      >
        {node.position.label}
      </div>
      {node.holderName ? (
        <div
          style={{
            fontSize: topCard ? 13 : 12.5,
            fontWeight: 500,
            color: token.colorPrimary,
            lineHeight: 1.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={node.holderName}
        >
          {node.holderName}
        </div>
      ) : (
        <div
          style={{
            fontSize: 12,
            color: token.colorTextTertiary,
            lineHeight: 1.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={node.fallbackText ?? 'Belum ditetapkan'}
        >
          {node.fallbackText ?? 'Belum ditetapkan'}
        </div>
      )}
      {topCard && (
        <div
          style={{
            fontSize: 11.5,
            color: node.signing ? token.colorPrimary : token.colorTextTertiary,
            lineHeight: 1.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {node.trail}
        </div>
      )}
    </article>
  )
}

export function OrgChart({ positions, assignments }: OrgChartProps) {
  const { token } = theme.useToken()
  const levels = useMemo(() => buildChartLevels(positions, assignments), [positions, assignments])
  const [containerElement, setContainerElement] = useState<HTMLDivElement | null>(null)
  const [segments, setSegments] = useState<ConnectorSegment[]>([])

  useEffect(() => {
    if (!containerElement) return

    let frame = 0
    const runMeasure = () => {
      const box = containerElement.getBoundingClientRect()
      if (box.width <= 0) return
      const boxes: ChartCardBox[] = []
      const elements =
        containerElement.querySelectorAll<HTMLElement>('[data-chart-id][data-chart-level]')
      for (const element of elements) {
        const id = element.dataset.chartId
        const level = element.dataset.chartLevel as ChartLevelKey | undefined
        if (!id || !level) continue
        const rect = element.getBoundingClientRect()
        boxes.push({
          id,
          level,
          left: rect.left - box.left,
          top: rect.top - box.top,
          right: rect.right - box.left,
          bottom: rect.bottom - box.top,
        })
      }
      setSegments(buildChartConnectors(boxes, box.width))
    }
    const measure = () => {
      if (typeof requestAnimationFrame !== 'function') {
        runMeasure()
        return
      }
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(runMeasure)
    }

    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(containerElement)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [containerElement, levels])

  if (!hasChartNodes(levels)) {
    return (
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>
        Belum ada jabatan untuk ditampilkan pada bagan.
      </Typography.Text>
    )
  }

  return (
    <div
      ref={setContainerElement}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: 50,
      }}
    >
      <svg
        aria-hidden="true"
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0,
          overflow: 'visible',
        }}
      >
        {segments.map((segment) => (
          <line
            key={segment.key}
            x1={segment.x1}
            y1={segment.y1}
            x2={segment.x2}
            y2={segment.y2}
            stroke={token.colorBorder}
            strokeWidth={1}
            strokeLinecap="round"
          />
        ))}
      </svg>

      {levels.top.length > 0 && (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            columnGap: 12,
            rowGap: 32,
          }}
        >
          {levels.top.map((node) => (
            <div
              key={node.position.id}
              style={{ flex: '1 1 260px', maxWidth: 360, minWidth: 0 }}
            >
              <ChartCard node={node} level="top" />
            </div>
          ))}
        </div>
      )}

      {levels.leadership.length > 0 && (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            columnGap: 10,
            rowGap: 32,
            paddingLeft: 18,
          }}
        >
          {levels.leadership.map((node) => (
            <ChartCard key={node.position.id} node={node} level="leadership" />
          ))}
        </div>
      )}

      {levels.staff.length > 0 && (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
            columnGap: 10,
            rowGap: 32,
            paddingLeft: 18,
          }}
        >
          {levels.staff.map((node) => (
            <ChartCard key={node.position.id} node={node} level="staff" />
          ))}
        </div>
      )}
    </div>
  )
}
