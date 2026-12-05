import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { getDraftLabel, moveBlock, setDraftValue, type LabelScope } from './labelDraft'
import type { LabelDraft } from './LabelEditor'
import type { ReportLabels } from '../print/labels'
import type { BlockConfig, ReportBlockId } from '../print/template'
import type { LogoSlot } from '../print/logo'

interface CanvasEditorProps {
  scope: LabelScope
  draft: LabelDraft
  resolvedLabels: ReportLabels
  resolvedIdentity: Record<string, string>
  onLogoClick: (slot: LogoSlot) => void
  onDraftChange: (next: LabelDraft) => void
  blocks: BlockConfig[]
  onBlocksChange: (next: BlockConfig[]) => void
  enabled: boolean
  children: ReactNode
}

interface EditingState {
  key: string
  value: string
  left: number
  top: number
  width: number
  height: number
}

const DRAG_THRESHOLD = 28

export function CanvasEditor({
  scope,
  draft,
  resolvedLabels,
  resolvedIdentity,
  onLogoClick,
  onDraftChange,
  blocks,
  onBlocksChange,
  enabled,
  children,
}: CanvasEditorProps) {
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [draggingId, setDraggingId] = useState<ReportBlockId | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ id: ReportBlockId; y: number } | null>(null)
  const draggedRef = useRef(false)
  const cancelRef = useRef(false)

  const beginEdit = (target: HTMLElement) => {
    const key = target.getAttribute('data-label-key')
    const host = hostRef.current
    if (!key || !host) return
    const rect = target.getBoundingClientRect()
    const base = host.getBoundingClientRect()
    const current = getDraftLabel(draft, scope, key)
    if (key.startsWith('identity:')) {
      const field = key.slice('identity:'.length)
      setEditing({
        key,
        value: current || resolvedIdentity[field] || '',
        left: rect.left - base.left,
        top: rect.top - base.top,
        width: Math.max(rect.width, 80),
        height: Math.max(rect.height, 28),
      })
      return
    }
    const resolved = resolvedLabels[key as keyof ReportLabels]
    const resolvedText = typeof resolved === 'string'
      ? resolved
      : resolved && 'id' in resolved && typeof resolved.id === 'string'
        ? resolved.id
        : ''
    setEditing({
      key,
      value: current || resolvedText,
      left: rect.left - base.left,
      top: rect.top - base.top,
      width: Math.max(rect.width, 80),
      height: Math.max(rect.height, 28),
    })
  }

  const commit = () => {
    if (!editing) return
    if (!cancelRef.current) {
      onDraftChange(setDraftValue(draft, scope, editing.key, editing.value))
    }
    cancelRef.current = false
    setEditing(null)
  }

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!enabled) return
    if (draggedRef.current) {
      draggedRef.current = false
      return
    }
    if (editing) return
    const target = event.target as HTMLElement
    const logoNode = target.closest<HTMLElement>('[data-logo-slot]')
    if (logoNode) {
      const slot = logoNode.getAttribute('data-logo-slot') as LogoSlot
      if (slot === 'unit' || slot === 'pondok') onLogoClick(slot)
      return
    }
    const labelNode = target.closest<HTMLElement>('[data-label-key]')
    if (labelNode) beginEdit(labelNode)
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || editing) return
    const target = event.target as HTMLElement
    if (target.closest('[data-label-key]') || target.closest('[data-logo-slot]')) return
    const blockNode = target.closest<HTMLElement>('[data-block-id]')
    const id = blockNode?.getAttribute('data-block-id') as ReportBlockId | undefined
    if (!id) return
    dragRef.current = { id, y: event.clientY }
    draggedRef.current = false
    setDraggingId(id)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const delta = event.clientY - drag.y
    if (Math.abs(delta) < DRAG_THRESHOLD) return
    const next = moveBlock(blocks, drag.id, delta > 0 ? 1 : -1)
    if (next !== blocks) {
      onBlocksChange(next)
      draggedRef.current = true
    }
    drag.y = event.clientY
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    setDraggingId(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <>
      <div
        ref={hostRef}
        className="canvas-edit"
        style={{ position: 'relative', width: '100%', height: '100%' }}
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        data-dragging={draggingId ?? undefined}
      >
        {children}
      </div>
      {editing && (editing.key.includes('_color_') ? (
        <input
          key={editing.key}
          autoFocus
          type="color"
          className="canvas-label-input"
          value={/^#[0-9a-fA-F]{6}$/.test(editing.value) ? editing.value : '#4f46e5'}
          style={{
            position: 'absolute',
            left: editing.left,
            top: editing.top,
            width: Math.max(editing.width, 48),
            minHeight: editing.height,
            zIndex: 20,
            padding: 2,
          }}
          onChange={(event) => {
            setEditing({ ...editing, value: event.target.value })
            onDraftChange(setDraftValue(draft, scope, editing.key, event.target.value))
          }}
          onBlur={commit}
          aria-label="Edit warna rapor"
        />
      ) : (
        <input
          key={editing.key}
          autoFocus
          className="canvas-label-input"
          value={editing.value}
          style={{
            position: 'absolute',
            left: editing.left,
            top: editing.top,
            width: editing.width,
            minHeight: editing.height,
            zIndex: 20,
          }}
          onChange={(event) => setEditing({ ...editing, value: event.target.value })}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            } else if (event.key === 'Escape') {
              cancelRef.current = true
              event.currentTarget.blur()
            }
          }}
          aria-label="Edit teks rapor"
        />
      ))}
    </>
  )
}
