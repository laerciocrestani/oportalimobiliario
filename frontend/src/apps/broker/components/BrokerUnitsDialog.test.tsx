import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BrokerUnitsDialog } from '@/apps/broker/components/BrokerUnitsDialog'
import type { BuildingWithUnits } from '@/apps/broker/lib/group-units-by-building'
import type { Unit } from '@/lib/api'

vi.mock('sonner', () => ({
  toast: {
    message: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('@/lib/api', () => ({
  brokerApi: {
    cancelReservation: vi.fn(),
    createDraft: vi.fn(),
    createPreHold: vi.fn(),
    listUnits: vi.fn(),
    listBuildingMedia: vi.fn(),
    fetchBuildingMediaBlob: vi.fn(),
    buildingMap: vi.fn(),
  },
  ApiRequestError: class ApiRequestError extends Error {
    status: number

    constructor(message: string, status: number) {
      super(message)
      this.status = status
    }
  },
}))

vi.mock('@/apps/broker/components/BrokerPreHoldDialog', () => ({
  BrokerPreHoldDialog: () => null,
}))

vi.mock('@/apps/broker/components/BrokerReservationDialog', () => ({
  BrokerReservationDialog: () => null,
}))

import { brokerApi } from '@/lib/api'

const building: BuildingWithUnits = {
  id: '1',
  slug: 'aurora',
  name: 'Aurora',
  description: null,
  city: 'São Paulo',
  state: 'SP',
  published: true,
  seo_title: null,
  seo_description: null,
  units: [
    {
      id: '10',
      code: '1201',
      floor: 12,
      area_m2: '72',
      price: '450000',
      status: 'available',
    },
    {
      id: '11',
      code: '1202',
      floor: 12,
      area_m2: '72',
      price: '460000',
      status: 'pre_reserved',
      pre_hold: {
        reservation_id: 55,
        expires_at: '2026-07-10T21:00:00.000000Z',
        held_by_me: false,
      },
    },
    {
      id: '12',
      code: '1203',
      floor: 12,
      area_m2: '72',
      price: '470000',
      status: 'reserved',
      reservation: {
        id: 99,
        unit_id: '12',
        client_id: 2,
        broker_id: 1,
        expires_at: '2026-06-14T12:00:00.000000Z',
        client: {
          id: 2,
          name: 'Ana Silva',
          phone: '(11) 88888-8888',
          email: null,
        },
      },
    },
  ],
}

async function revealUnits(user = userEvent.setup()) {
  await user.click(screen.getByRole('tab', { name: 'Unidades' }))
  await waitFor(() => {
    expect(screen.queryByRole('status', { name: 'Carregando unidades' })).not.toBeInTheDocument()
  })
  return user
}

async function openFloor(name: RegExp) {
  const user = await revealUnits()
  await user.click(screen.getByRole('button', { name }))
  return user
}

describe('BrokerUnitsDialog', () => {
  beforeEach(() => {
    vi.mocked(brokerApi.createPreHold).mockReset()
    vi.mocked(brokerApi.cancelReservation).mockReset()
    vi.mocked(brokerApi.listUnits).mockReset()
    vi.mocked(brokerApi.listBuildingMedia).mockReset()
    vi.mocked(brokerApi.listBuildingMedia).mockResolvedValue([])
    vi.mocked(brokerApi.buildingMap).mockReset()
  })

  it('asks to consult when the calculated price is missing', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '20',
              code: '1301',
              floor: 13,
              area_m2: '80',
              price: null,
              price_base: '500000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits()

    const floor = screen.getByRole('button', { name: /13º andar/ }).closest('[data-floor-tone]')
    expect(floor).toHaveTextContent('13º pavimento')
    expect(floor).toHaveTextContent('1 unidade')
    expect(screen.queryByText(/500000/)).not.toBeInTheDocument()
  })

  it('summarizes the floor and reveals the reserve action when it opens', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={building}
        onReserved={() => {}}
      />,
    )

    await revealUnits()

    const floor = screen.getByRole('button', { name: /12º andar/ }).closest('[data-floor-tone]')
    const header = floor?.querySelector('.pointer-events-none')
    expect(header).toHaveTextContent('12º pavimento')
    expect(header).toHaveTextContent('3 unidades')
    expect(header).toHaveTextContent(/R\$\s*450\.000,00 até R\$\s*470\.000,00/)
    expect(header).toHaveTextContent('72,00 m²')
    expect(screen.queryByRole('button', { name: 'Reservar' })).not.toBeInTheDocument()

    await openFloor(/12º andar/)

    expect(screen.getByRole('button', { name: 'Reservar' })).toBeInTheDocument()
    expect(screen.getAllByText('72,00 m²').length).toBeGreaterThan(0)
  })

  it('keeps a not-sellable floor visible without reserve actions', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '30',
              code: '301',
              floor: 3,
              floor_kind: 'residential',
              area_m2: '80',
              price: '400000',
              status: 'available',
              floor_not_sellable: true,
              not_sellable: true,
            },
            {
              id: '31',
              code: '302',
              floor: 3,
              floor_kind: 'residential',
              area_m2: '80',
              price: '410000',
              status: 'available',
              floor_not_sellable: true,
              not_sellable: true,
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits()

    const floor = screen.getByRole('button', { name: /3º andar/ }).closest('[data-floor-tone]')
    expect(floor).toHaveAttribute('data-not-sellable', 'true')
    expect(floor).toHaveTextContent('Não vendável')
    expect(floor).toHaveTextContent('2/0 unidades')

    await openFloor(/3º andar/)

    expect(screen.getAllByText('Não vendável').length).toBeGreaterThan(1)
    expect(screen.queryByRole('button', { name: 'Reservar' })).not.toBeInTheDocument()
  })

  it('shows a dashed reserved card for units held by another broker', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={building}
        onReserved={() => {}}
      />,
    )

    await openFloor(/12º andar/)

    const card = screen.getByText('Reservado').closest('[data-unit-status="pre_reserved"]')
    expect(card).toHaveClass('border-dashed')
    expect(card).toHaveAttribute('aria-disabled', 'true')
  })

  it('shows sold units as dashed cards that cannot be reserved', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '40',
              code: '401',
              floor: 4,
              bedrooms: 2,
              area_m2: '100',
              price: '98000',
              status: 'available',
            },
            {
              id: '41',
              code: '402',
              floor: 4,
              bedrooms: 2,
              area_m2: '123',
              price: '232000',
              status: 'sold',
            },
            {
              id: '42',
              code: '403',
              floor: 4,
              bedrooms: 3,
              area_m2: '110',
              price: '150000',
              status: 'reserved',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits()

    const floor = screen.getByRole('button', { name: /4º andar/ }).closest('[data-floor-tone]')
    expect(floor).toHaveTextContent('4º pavimento')
    expect(floor).toHaveTextContent('3 unidades')

    await openFloor(/4º andar/)

    expect(screen.getAllByLabelText('2 dorms').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('3 dorms')).toBeInTheDocument()


    const sold = screen.getByText('Vendido').closest('[data-unit-status="sold"]')
    const reserved = screen.getByText('Reservado').closest('[data-unit-status="reserved"]')

    expect(sold).toHaveClass('border-dashed')
    expect(sold).toHaveAttribute('aria-disabled', 'true')
    expect(reserved).toHaveClass('border-dashed')
    expect(reserved).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getAllByRole('button', { name: 'Reservar' })).toHaveLength(1)
  })

  it('shows client reservation and remove button', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={building}
        onReserved={() => {}}
      />,
    )

    await openFloor(/12º andar/)

    expect(screen.getByText('Reservado para Ana Silva')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remover reserva' })).toBeInTheDocument()
  })

  it('creates a proposal draft before opening the proposal dialog', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 77,
      unit_id: '10',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={building}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /12º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.getByRole('radio', { name: 'Sem vaga de garagem' })).toBeChecked()
    expect(brokerApi.createDraft).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('10', [])
    })
  })

  it('does not show Reservar for a garage linked to a unit', async () => {
    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '30',
              code: 'V01',
              floor: 0,
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              private_area_m2: '12.5',
              price: '45000',
              status: 'available',
            },
            {
              id: '10',
              code: '1201',
              floor: 12,
              area_m2: '72',
              price: '450000',
              status: 'available',
              assigned_garage_units: [{ id: '30', code: 'V01' }],
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await openFloor(/Térreo/)

    expect(screen.getByText('V01')).toBeInTheDocument()
    expect(screen.getByText('Vinculada à 1201')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reservar' })).not.toBeInTheDocument()

    await openFloor(/12º andar/)

    expect(screen.getAllByRole('button', { name: 'Reservar' })).toHaveLength(1)
  })

  it('lets the broker optionally attach garage spots before reserving', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockReset()
    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 88,
      unit_id: '10',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
      garage_units: [{ id: '30', code: 'S1-01', price: '45000', status: 'pre_reserved', floor_kind: 'garage' }],
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '10',
              code: '1201',
              floor: 12,
              floor_id: 'floor-12',
              area_m2: '72',
              price: '450000',
              status: 'available',
              garage_stock_floor_ids: ['floor-hall'],
            },
            {
              id: '30',
              code: 'S1-01',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              private_area_m2: '12.5',
              price: '45000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /12º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.getByRole('heading', { name: 'Vagas de garagem' })).toBeInTheDocument()
    expect(brokerApi.createDraft).not.toHaveBeenCalled()

    const withoutGarage = screen.getByRole('radio', { name: 'Sem vaga de garagem' })
    const spot = screen.getByRole('checkbox', { name: 'Selecionar vaga S1-01' })
    expect(withoutGarage).toBeChecked()

    await user.click(spot)
    expect(withoutGarage).not.toBeChecked()
    expect(spot).toBeChecked()

    await user.click(withoutGarage)
    expect(withoutGarage).toBeChecked()
    expect(spot).not.toBeChecked()

    await user.click(spot)
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('10', ['30'])
    })
  })

  it('does not open the garage picker when the unit has no garage', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 77,
      unit_id: 'hab',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
              no_garage: true,
              garage_stock_floor_ids: ['floor-s1'],
            },
            {
              id: 's1',
              code: 'S1-01',
              floor: -1,
              floor_id: 'floor-s1',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '45000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.queryByRole('heading', { name: 'Vagas de garagem' })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('hab', [])
    })
  })

  it('offers the building free garages when the unit has no stock', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockReset()
    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 79,
      unit_id: 'hab',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
            },
            {
              id: 's1',
              code: 'S1-01',
              floor: -1,
              floor_id: 'floor-s1',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '28000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.getByRole('heading', { name: 'Vagas de garagem' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Sem vaga de garagem' })).toBeChecked()
    expect(brokerApi.createDraft).not.toHaveBeenCalled()

    await user.click(screen.getByRole('checkbox', { name: 'Selecionar vaga S1-01' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('hab', ['s1'])
    })
  })

  it('reserves a lot without opening the garage picker', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 78,
      unit_id: 'lot-1',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'lot-1',
              code: '1',
              floor: null,
              block_id: 'quadra-a',
              block: { id: 'quadra-a', name: 'Quadra A' },
              area_m2: '360',
              price: '480000',
              status: 'available',
              garage_stock_floor_ids: ['floor-s1'],
              plot: { area_m2: '360', frontage_m: '12', rear_m: '12', left_side_m: '30', right_side_m: '30', corner: true },
              house: {
                category: 'semi_detached',
                built_area_m2: '92',
                bedrooms: 3,
                suites: 1,
                bathrooms: 2,
                powder_rooms: 0,
                balconies: 1,
                parking_spaces: 2,
                solar_position: null,
                sun_period: null,
                ceiling_type: null,
                opening_type: null,
                flooring_type: null,
              },
            },
            {
              id: 's1',
              code: 'S1-01',
              floor: -1,
              floor_id: 'floor-s1',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '45000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /Quadra A/ }))
    expect(screen.getByText('Geminada · frente 12 m · 2 vagas · esquina')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.queryByRole('heading', { name: 'Vagas de garagem' })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('lot-1', [])
    })
  })

  it('lists only a spot whose floor is in the unit garage stock', async () => {
    const user = userEvent.setup()

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
              garage_stock_floor_ids: ['floor-hall'],
            },
            {
              id: 'v01',
              code: 'V01',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '30000',
              status: 'available',
            },
            {
              id: 's2',
              code: 'S2-01',
              floor: -2,
              floor_id: 'floor-s2',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '28000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    const picker = screen.getByRole('heading', { name: 'Vagas de garagem' }).closest('[role="dialog"]')
    expect(picker).not.toBeNull()
    expect(within(picker as HTMLElement).getByRole('checkbox', { name: 'Selecionar vaga V01' })).toBeEnabled()
    expect(within(picker as HTMLElement).getByText('Não selecionável')).toBeInTheDocument()

    await user.click(within(picker as HTMLElement).getByRole('button', { name: 'Vagas do Subsolo 2' }))

    expect(within(picker as HTMLElement).getByRole('checkbox', { name: 'Vaga S2-01 indisponível para esta unidade' })).toBeDisabled()
  })

  it('shows another garage floor without letting the broker select it when the unit restricts the floor', async () => {
    const user = userEvent.setup()

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
              garage_floor_id: 'floor-hall',
              garage_stock_floor_ids: ['floor-hall', 'floor-s2'],
            },
            {
              id: 'v01',
              code: 'V01',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '30000',
              status: 'available',
            },
            {
              id: 's2',
              code: 'S2-01',
              floor: -2,
              floor_id: 'floor-s2',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '28000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    const picker = screen.getByRole('heading', { name: 'Vagas de garagem' }).closest('[role="dialog"]')
    expect(picker).not.toBeNull()
    expect(within(picker as HTMLElement).getByRole('checkbox', { name: 'Selecionar vaga V01' })).toBeEnabled()

    await user.click(within(picker as HTMLElement).getByRole('button', { name: 'Vagas do Subsolo 2' }))

    expect(within(picker as HTMLElement).getByRole('checkbox', { name: 'Vaga S2-01 indisponível para esta unidade' })).toBeDisabled()
  })

  it('shows an assigned spot as included and lets the broker add another free spot', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 91,
      unit_id: 'hab',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
              garage_stock_floor_ids: ['floor-hall'],
              assigned_garage_units: [{ id: 'v01', code: 'V01' }],
            },
            {
              id: 'v01',
              code: 'V01',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              private_area_m2: '12',
              price: '30000',
              status: 'available',
            },
            {
              id: 'v02',
              code: 'V02',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '32000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    expect(screen.getByText('Vaga V01')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    const included = screen.getByRole('checkbox', { name: 'Vaga V01 incluída' })
    expect(included).toBeChecked()
    expect(included).toBeDisabled()
    expect(screen.getByText('Incluída')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Selecionar vaga V02' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('hab', ['v01', 'v02'])
    })
  })

  it('keeps the predefined spot when the broker continues without an extra garage', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 93,
      unit_id: 'hab',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: 'hab',
              code: '201',
              floor: 2,
              floor_id: 'floor-2',
              area_m2: '70',
              price: '400000',
              status: 'available',
              garage_stock_floor_ids: ['floor-hall'],
              assigned_garage_units: [{ id: 'v01', code: 'V01' }],
            },
            {
              id: 'v01',
              code: 'V01',
              floor: 0,
              floor_id: 'floor-hall',
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '30000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /2º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('hab', ['v01'])
    })
  })

  it('offers pre-reserve on an unassigned garage and not on an assigned or unavailable one', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.createDraft).mockResolvedValue({
      id: 92,
      unit_id: 'v02',
      client_id: null,
      broker_id: 1,
      status: 'proposal_draft',
      expires_at: null,
      draft_expires_at: '2026-07-10T21:20:00.000000Z',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          units: [
            {
              id: '201',
              code: '201',
              floor: 2,
              area_m2: '70',
              price: '400000',
              status: 'available',
              assigned_garage_units: [{ id: 'v01', code: 'V01' }],
            },
            {
              id: 'v01',
              code: 'V01',
              floor: 0,
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '15000',
              status: 'available',
            },
            {
              id: 'v02',
              code: 'V02',
              floor: 0,
              floor_kind: 'hall',
              is_garage: true,
              floor_id: 'floor-hall',
              garage_stock_floor_ids: ['floor-s1'],
              area_m2: null,
              price: '20000',
              status: 'available',
            },
            {
              id: 'v03',
              code: 'V03',
              floor: 0,
              floor_kind: 'hall',
              is_garage: true,
              area_m2: null,
              price: '15000',
              status: 'sold',
            },
            {
              id: 's1',
              code: 'S1-01',
              floor: -1,
              floor_id: 'floor-s1',
              floor_kind: 'garage',
              is_garage: true,
              area_m2: null,
              price: '18000',
              status: 'available',
            },
          ],
        }}
        onReserved={() => {}}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /Térreo/ }))

    const freeCard = screen.getByText('V02').closest('[data-unit-status]')
    const linkedCard = screen.getByText('V01').closest('[data-unit-status]')
    const soldCard = screen.getByText('V03').closest('[data-unit-status]')

    expect(freeCard).not.toBeNull()
    expect(linkedCard).not.toBeNull()
    expect(soldCard).not.toBeNull()

    expect(within(freeCard as HTMLElement).getByRole('button', { name: 'Reservar' })).toBeInTheDocument()
    expect(within(linkedCard as HTMLElement).queryByRole('button', { name: 'Reservar' })).not.toBeInTheDocument()
    expect(within(linkedCard as HTMLElement).getByText('Vinculada à 201')).toBeInTheDocument()
    expect(within(soldCard as HTMLElement).queryByRole('button', { name: 'Reservar' })).not.toBeInTheDocument()

    await user.click(within(freeCard as HTMLElement).getByRole('button', { name: 'Reservar' }))

    expect(screen.queryByRole('heading', { name: 'Vagas de garagem' })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(brokerApi.createDraft).toHaveBeenCalledWith('v02', [])
    })
  })

  it('cancels reservation and refreshes list', async () => {
    const user = userEvent.setup()
    const onReserved = vi.fn()

    vi.mocked(brokerApi.cancelReservation).mockResolvedValue(undefined)

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={building}
        onReserved={onReserved}
      />,
    )

    await revealUnits(user)
    await user.click(screen.getByRole('button', { name: /12º andar/ }))
    await user.click(screen.getByRole('button', { name: 'Remover reserva' }))

    expect(brokerApi.cancelReservation).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Motivo *'), 'Cliente desistiu')
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }))

    await waitFor(() => {
      expect(brokerApi.cancelReservation).toHaveBeenCalledWith(99, 'Cliente desistiu')
      expect(onReserved).toHaveBeenCalled()
    })
  })

  it('shows building info, images, a pdf catalog and the map', async () => {
    const user = userEvent.setup()

    vi.mocked(brokerApi.listBuildingMedia).mockResolvedValue([
      {
        id: 7,
        building_id: '1',
        category: 'external',
        original_name: 'fachada.jpg',
        mime_type: 'image/jpeg',
        size_bytes: 1200,
        published: true,
        sort_order: 1,
        url: '/broker/buildings/1/media/7/file',
      },
      {
        id: 8,
        building_id: '1',
        category: 'floor_plan',
        original_name: 'catalogo.pdf',
        mime_type: 'application/pdf',
        size_bytes: 2400,
        published: false,
        sort_order: 2,
        url: '/broker/buildings/1/media/8/file',
      },
    ])
    vi.mocked(brokerApi.fetchBuildingMediaBlob).mockResolvedValue(new Blob(['img'], { type: 'image/jpeg' }))
    if (typeof URL.createObjectURL !== 'function') {
      Object.assign(URL, {
        createObjectURL: () => 'blob:fachada',
        revokeObjectURL: () => {},
      })
    }
    vi.mocked(brokerApi.buildingMap).mockResolvedValue({
      latitude: -29.4669,
      longitude: -51.9614,
      label: 'Rua do Comércio, Lajeado',
    })

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          description: 'Vista para o parque',
          ceiling_type: 'plaster',
          street: 'Rua do Comércio',
          number: '100',
        }}
        onReserved={() => {}}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Informações' }))

    expect(await screen.findByText('Vista para o parque')).toBeInTheDocument()
    expect(screen.getByText('Gesso')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'fachada.jpg' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'catalogo.pdf' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Localização' }))

    expect(await screen.findByTitle('Mapa de Aurora')).toHaveAttribute(
      'src',
      expect.stringContaining('openstreetmap.org'),
    )
    expect(screen.getByText('Rua do Comércio, Lajeado')).toBeInTheDocument()
  })

  it('opens on informações and keeps a loader until each tab is ready', async () => {
    const user = userEvent.setup()
    let resolveMedia: (items: []) => void = () => {}
    let resolveUnits: (items: Unit[] | undefined) => void = () => {}
    let resolveMap: (point: { latitude: number; longitude: number; label: string }) => void = () => {}

    vi.mocked(brokerApi.listBuildingMedia).mockReturnValue(
      new Promise((resolve) => {
        resolveMedia = resolve
      }),
    )
    const unitsPromise = new Promise<Unit[] | undefined>((resolve) => {
      resolveUnits = resolve
    })
    vi.mocked(brokerApi.listUnits).mockReturnValue(unitsPromise as Promise<Unit[]>)
    vi.mocked(brokerApi.buildingMap).mockReturnValue(
      new Promise((resolve) => {
        resolveMap = resolve
      }),
    )

    render(
      <BrokerUnitsDialog
        open
        onOpenChange={() => {}}
        building={{
          ...building,
          description: 'Vista para o parque',
        }}
        onReserved={() => {}}
      />,
    )

    expect(screen.getByRole('tab', { name: 'Informações' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('status', { name: 'Carregando informações' })).toBeInTheDocument()
    expect(screen.queryByText('Vista para o parque')).not.toBeInTheDocument()

    resolveMedia([])
    expect(await screen.findByText('Vista para o parque')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Unidades' }))
    expect(screen.getByRole('status', { name: 'Carregando unidades' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /12º andar/ })).not.toBeInTheDocument()

    resolveUnits(undefined)
    expect(await screen.findByRole('button', { name: /12º andar/ })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Localização' }))
    expect(screen.getByRole('status', { name: 'Carregando localização' })).toBeInTheDocument()
    expect(screen.queryByTitle('Mapa de Aurora')).not.toBeInTheDocument()

    resolveMap({ latitude: -29.46, longitude: -51.96, label: 'Lajeado' })
    expect(await screen.findByTitle('Mapa de Aurora')).toBeInTheDocument()
  })
})
