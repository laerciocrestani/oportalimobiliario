import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminHome } from '@/apps/admin/AdminHome'
import * as api from '@/lib/api'

describe('AdminHome', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api.adminApi, 'listTenants').mockResolvedValue({
      data: [
        { id: 1, name: 'Alpha', slug: 'alpha', primary_email: 'alpha@demo.com', active: true },
        { id: 2, name: 'Beta', slug: 'beta', primary_email: null, active: false },
      ],
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: 2,
    })
    vi.spyOn(api.adminApi, 'listInccIndices').mockResolvedValue([
      { id: 1, competence: '2026-11-01', value: '1000.000000', source: 'manual', fetched_at: null },
      { id: 2, competence: '2025-12-01', value: '980.000000', source: 'manual', fetched_at: null },
      { id: 3, competence: '2026-12-01', value: '1004.200000', source: 'manual', fetched_at: null },
    ])
    vi.spyOn(api.adminApi, 'listAmenities').mockResolvedValue([
      { id: 1, slug: 'piscina', name: 'Piscina', active: true },
      { id: 2, slug: 'inativo', name: 'Salão inativo', active: false },
    ])
  })

  it('mostra indicadores reais e os atalhos da visão geral', async () => {
    render(
      <MemoryRouter>
        <AdminHome />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Visão geral', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nova construtora' })).toHaveAttribute('href', '/tenants')

    const indicators = screen.getByRole('region', { name: 'Indicadores da plataforma' })

    await waitFor(() => {
      expect(within(indicators).getByRole('heading', { name: 'Construtoras ativas' })).toBeInTheDocument()
      expect(within(indicators).getByText('1')).toBeInTheDocument()
      expect(within(indicators).getByText('1 inativa')).toBeInTheDocument()
      expect(within(indicators).getByText('+0,42%')).toBeInTheDocument()
      expect(within(indicators).getByText('Acumulado 12m: +2,47%')).toBeInTheDocument()
    })

    expect(api.adminApi.listTenants).toHaveBeenCalledWith({ per_page: 100 })
    expect(within(indicators).getAllByText('Ainda sem consolidado')).toHaveLength(2)
    expect(screen.getByText('Piscina')).toBeInTheDocument()
    expect(screen.queryByText('Salão inativo')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute('href', '/tenants/1/edit')
    expect(screen.getByText('Inativa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver construtoras' })).toHaveAttribute('href', '/tenants')
    expect(screen.getByRole('button', { name: 'Atualizar INCC-M' })).toHaveAttribute('href', '/incc')
    expect(screen.getByRole('button', { name: 'Ver atividade' })).toHaveAttribute('href', '/activity')
    expect(screen.queryByText('R$ 86.400.000')).not.toBeInTheDocument()
  })
})
