import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { TenantAdminSetupPage } from '@/apps/builder/TenantAdminSetupPage'
import { builderApi, saveToken } from '@/lib/api'

vi.mock('@/lib/api', () => ({
  builderApi: {
    previewTenantAdminSetup: vi.fn().mockResolvedValue({
      name: 'Nova Construtora',
      email: 'ana@nova.com',
      tenant_name: 'Nova Construtora',
      status: 'pending',
      expires_at: '2026-12-31T00:00:00Z',
    }),
    acceptTenantAdminSetup: vi.fn().mockResolvedValue({
      token: 'api-token',
      user: { id: 1, name: 'Ana Gestora', email: 'ana@nova.com', role: 'builder', tenant_id: 3 },
    }),
  },
  saveToken: vi.fn(),
}))

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/setup/demo-token']}>
      <Routes>
        <Route path="/setup/:token" element={<TenantAdminSetupPage />} />
        <Route path="/" element={<div>Home</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TenantAdminSetupPage', () => {
  it('shows the invited email and creates the password', async () => {
    const user = userEvent.setup()
    renderPage()

    await waitFor(() => {
      expect(screen.getByText(/Nova Construtora/)).toBeInTheDocument()
    })

    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@nova.com')

    await user.clear(screen.getByLabelText('Seu nome'))
    await user.type(screen.getByLabelText('Seu nome'), 'Ana Gestora')
    await user.type(screen.getByLabelText('Senha'), 'senha-segura-1')
    await user.type(screen.getByLabelText('Confirmar senha'), 'senha-segura-1')
    await user.click(screen.getByRole('button', { name: 'Criar senha e entrar' }))

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument()
    })

    expect(builderApi.acceptTenantAdminSetup).toHaveBeenCalledWith({
      token: 'demo-token',
      name: 'Ana Gestora',
      password: 'senha-segura-1',
    })
    expect(saveToken).toHaveBeenCalledWith('api-token')
  })
})
