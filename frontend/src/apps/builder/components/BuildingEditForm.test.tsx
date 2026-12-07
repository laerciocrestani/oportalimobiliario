import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BuildingEditForm } from '@/apps/builder/components/BuildingEditForm'
import { builderApi, type Building } from '@/lib/api'

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    builderApi: {
      ...actual.builderApi,
      listAmenities: vi.fn(),
      lookupCep: vi.fn(),
      updateBuilding: vi.fn(),
    },
  }
})

const building: Building = {
  id: 1,
  slug: 'residencial-aurora',
  name: 'Residencial Aurora',
  description: 'Descrição',
  zip: '01310100',
  street: 'Avenida Paulista',
  number: '100',
  complement: null,
  neighborhood: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
  published: true,
  seo_title: null,
  seo_description: null,
  amenities: [{ id: 11, slug: 'piscina', name: 'Piscina', active: true }],
}

describe('BuildingEditForm', () => {
  beforeEach(() => {
    vi.mocked(builderApi.listAmenities).mockResolvedValue([
      { id: 11, slug: 'piscina', name: 'Piscina', active: true },
      { id: 12, slug: 'closet', name: 'Closet', active: true },
    ])
  })

  it('loads address, inheritance defaults and amenities and saves them', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const updated = { ...building, street: 'Rua Augusta' }

    vi.mocked(builderApi.updateBuilding).mockResolvedValue(updated)

    render(<BuildingEditForm building={building} onSaved={onSaved} />)

    expect(screen.getByLabelText('CEP *')).toHaveValue('01310-100')
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Avenida Paulista')
    expect(screen.getByText('Padrão do empreendimento')).toBeInTheDocument()
    expect(screen.queryByLabelText('Previsão de entrega')).not.toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByLabelText('Piscina')).toBeChecked()
      expect(screen.getByLabelText('Closet')).not.toBeChecked()
    })

    await user.click(screen.getByLabelText('Forro'))
    await user.click(await screen.findByRole('option', { name: 'Gesso' }))
    await user.click(screen.getByLabelText('Closet'))
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }))

    expect(builderApi.updateBuilding).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        zip: '01310100',
        street: 'Avenida Paulista',
        ceiling_type: 'plaster',
        amenity_ids: [11, 12],
      }),
    )
    expect(onSaved).toHaveBeenCalledWith(updated)
  })

  it('saves the delivery month of a subdivision', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const lot = { ...building, form: 'subdivision' as const, delivery_month: null, ready_to_move: false }

    vi.mocked(builderApi.updateBuilding).mockClear()
    vi.mocked(builderApi.updateBuilding).mockResolvedValue({
      ...lot,
      delivery_month: '2027-12',
      ready_to_move: false,
      delivery_label: 'entrega dez/2027',
    })

    render(<BuildingEditForm building={lot} onSaved={onSaved} />)

    expect(screen.getByRole('switch', { name: 'Pronto para morar' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Previsão de entrega'), { target: { value: '2027-12' } })
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }))

    expect(builderApi.updateBuilding).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        delivery_month: '2027-12',
        ready_to_move: false,
      }),
    )
  })

  it('fills address from CEP lookup', async () => {
    const user = userEvent.setup()

    vi.mocked(builderApi.lookupCep).mockResolvedValue({
      zip: '01310100',
      street: 'Rua Augusta',
      neighborhood: 'Consolação',
      city: 'São Paulo',
      state: 'SP',
      complement: '',
    })

    render(<BuildingEditForm building={{ ...building, street: '', neighborhood: '' }} onSaved={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua Augusta')
      expect(screen.getByLabelText('Bairro *')).toHaveValue('Consolação')
    })
  })
})
