import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TenantsPage } from '@/apps/admin/TenantsPage'
import * as api from '@/lib/api'

describe('TenantsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api.adminApi, 'listTenants').mockResolvedValue({
      data: [
        { id: 1, name: 'Alpha', slug: 'alpha', active: true },
        { id: 2, name: 'Beta', slug: 'beta', active: false },
      ],
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: 2,
    })
  })

  it('lists construtoras with edit and impersonate actions', async () => {
    render(
      <MemoryRouter>
        <TenantsPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Gestão de Construtoras e Assinaturas', level: 1 })).toBeInTheDocument()
      expect(screen.getByText('Alpha')).toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: 'Gerenciar' })[0]).toHaveAttribute('href', '/tenants/1/edit')
    })

    expect(screen.getByRole('heading', { name: 'Contas ativas' })).toBeInTheDocument()
    expect(screen.getAllByText('Ainda sem consolidado').length).toBeGreaterThan(0)

    expect(screen.getAllByRole('button', { name: 'Acessar como construtora' })[0]).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeInTheDocument()
  })

  it('creates a construtora from the header dialog', async () => {
    const user = userEvent.setup()
    let resolveCreate: (tenant: api.Tenant) => void = () => {}
    vi.spyOn(api.adminApi, 'createTenant').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )

    render(
      <MemoryRouter>
        <TenantsPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Nova construtora' }))
    await user.type(screen.getByLabelText('Nome da construtora'), 'Nova')
    await user.type(screen.getByLabelText('E-mail principal'), 'ana@nova.com')
    await user.click(screen.getByRole('button', { name: 'Criar construtora' }))

    expect(screen.getByRole('button', { name: 'Criando...' })).toBeDisabled()
    expect(api.adminApi.createTenant).toHaveBeenCalledTimes(1)

    resolveCreate({
      id: 3,
      name: 'Nova',
      slug: 'nova',
      primary_email: 'ana@nova.com',
      active: true,
    })

    await waitFor(() => {
      expect(api.adminApi.createTenant).toHaveBeenCalledWith({
        name: 'Nova',
        email: 'ana@nova.com',
        active: true,
      })
    })

    expect(
      screen.getByText('A construtora foi criada. O link de acesso será enviado para ana@nova.com.'),
    ).toBeInTheDocument()
  })

  it('sends the selected logo with the new construtora', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.adminApi, 'createTenant').mockResolvedValue({
      id: 3,
      name: 'Nova',
      slug: 'nova',
      primary_email: 'ana@nova.com',
      logo_url: 'https://cdn.example/logo.png',
      active: true,
    })

    render(
      <MemoryRouter>
        <TenantsPage />
      </MemoryRouter>,
    )

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:logo-preview'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })

    await user.click(screen.getByRole('button', { name: 'Nova construtora' }))
    await user.type(screen.getByLabelText('Nome da construtora'), 'Nova')
    await user.type(screen.getByLabelText('E-mail principal'), 'ana@nova.com')
    const logo = new File(['logo'], 'logo.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Logo'), logo)

    expect(screen.getByRole('img', { name: 'logo.png' })).toHaveAttribute('src', 'blob:logo-preview')
    expect(screen.getByText(/pronta para envio/)).toBeInTheDocument()
    expect(api.adminApi.createTenant).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Criar construtora' }))

    await waitFor(() => {
      expect(api.adminApi.createTenant).toHaveBeenCalledWith({
        name: 'Nova',
        email: 'ana@nova.com',
        active: true,
        logo: expect.any(File),
      })
    })
  })

  it('filters construtoras by name and status', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <TenantsPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Beta')).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText('Buscar construtora'), 'alpha')
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.queryByText('Beta')).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText('Buscar construtora'))
    await user.selectOptions(screen.getByLabelText('Filtrar por status'), 'inactive')

    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('1 registro')).toBeInTheDocument()
  })

  it('opens impersonate dialog and loads tenant users', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.adminApi, 'listTenantUsers').mockResolvedValue([
      {
        id: 10,
        name: 'Gestor Alpha',
        email: 'gestor@alpha.demo',
        permissions: ['buildings.view'],
      },
    ])
    vi.spyOn(api.adminApi, 'impersonateTenant').mockResolvedValue({
      redirect_url: 'http://construtora.localhost:5173/auth/impersonate?code=test-code',
      expires_in: 60,
    })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(
      <MemoryRouter>
        <TenantsPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Alpha')).toBeInTheDocument()
    })

    await user.click(screen.getAllByRole('button', { name: 'Acessar como construtora' })[0])

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Acessar como construtora' })).toBeInTheDocument()
      expect(screen.getByText('Ver empreendimentos')).toBeInTheDocument()
      expect(screen.getByText('1/13 ativas')).toBeInTheDocument()
      expect(screen.getByText('Gestor Alpha (gestor@alpha.demo)')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Abrir portal construtora' })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: 'Abrir portal construtora' }))

    await waitFor(() => {
      expect(api.adminApi.impersonateTenant).toHaveBeenCalledWith(1, 10)
      expect(openSpy).toHaveBeenCalledWith(
        'http://construtora.localhost:5173/auth/impersonate?code=test-code',
        '_blank',
        'noopener,noreferrer',
      )
    })
  })
})
