// Regresi: default antd menambatkan modal di `top: 100px`. Root ConfigProvider
// memasang `modal={{ centered: true }}` supaya semua modal.confirm ikut center.
// Tes ini mengunci bahwa konfirmasi imperatif benar-benar mewarisi prop tersebut.
import { useEffect } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { App as AntApp, ConfigProvider } from 'antd'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

function Trigger() {
  const { modal } = AntApp.useApp()
  useEffect(() => {
    modal.confirm({ title: 'Buang cache admin?', content: 'Isi' })
  }, [modal])
  return <div>host</div>
}

function mount(withConfig: boolean) {
  const body = (
    <AntApp>
      <Trigger />
    </AntApp>
  )
  render(withConfig ? <ConfigProvider modal={{ centered: true }}>{body}</ConfigProvider> : body)
}

describe('modal centered default', () => {
  afterEach(cleanup)

  it('modal.confirm mewarisi centered dari ConfigProvider', async () => {
    mount(true)
    await waitFor(() => expect(document.querySelector('.ant-modal-wrap.ant-modal-centered')).toBeTruthy())
    expect(screen.getAllByText('Buang cache admin?').length).toBeGreaterThan(0)
  })

  it('tanpa ConfigProvider tetap perilaku lama (tidak centered)', async () => {
    mount(false)
    await waitFor(() => expect(document.querySelector('.ant-modal-confirm')).toBeTruthy())
    expect(document.querySelector('.ant-modal-wrap.ant-modal-centered')).toBeNull()
  })
})
