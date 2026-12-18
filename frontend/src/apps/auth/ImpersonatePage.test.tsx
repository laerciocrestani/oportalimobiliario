import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearPendingImpersonationExchanges, ImpersonatePage } from '@/apps/auth/ImpersonatePage'
import * as api from '@/lib/api'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

describe('ImpersonatePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    navigateMock.mockReset()
    localStorage.clear()
    clearPendingImpersonationExchanges()
  })

  it('exchanges code and stores token', async () => {
    const exchangeSpy = vi.spyOn(api, 'exchangeImpersonationCode').mockResolvedValue({
      token: 'builder-token',
      user: {
        id: 10,
        name: 'Gestor',
        email: 'gestor@alpha.demo',
        role: 'builder',
        tenant_id: 1,
      },
    })

    render(
      <MemoryRouter initialEntries={['/auth/impersonate?code=550e8400-e29b-41d4-a716-446655440000']}>
        <Routes>
          <Route path="/auth/impersonate" element={<ImpersonatePage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(exchangeSpy).toHaveBeenCalledWith('550e8400-e29b-41d4-a716-446655440000')
      expect(api.getToken()).toBe('builder-token')
      expect(navigateMock).toHaveBeenCalledWith('/', { replace: true })
    })
  })

  it('exchanges the code once when the page mounts twice', async () => {
    const exchangeSpy = vi.spyOn(api, 'exchangeImpersonationCode').mockResolvedValue({
      token: 'builder-token',
      user: {
        id: 20,
        name: 'Abialbi',
        email: 'jeyiso4822@5ivedom.com',
        role: 'builder',
        tenant_id: 6,
      },
    })

    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/auth/impersonate?code=550e8400-e29b-41d4-a716-446655440010']}>
          <Routes>
            <Route path="/auth/impersonate" element={<ImpersonatePage />} />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    )

    await waitFor(() => {
      expect(api.getToken()).toBe('builder-token')
      expect(navigateMock).toHaveBeenCalledWith('/', { replace: true })
    })

    expect(exchangeSpy).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Não foi possível validar o acesso. O link pode ter expirado.')).not.toBeInTheDocument()
  })

  it('shows error when code is missing', async () => {
    render(
      <MemoryRouter initialEntries={['/auth/impersonate']}>
        <Routes>
          <Route path="/auth/impersonate" element={<ImpersonatePage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Link de acesso inválido.')).toBeInTheDocument()
    })
  })
})
