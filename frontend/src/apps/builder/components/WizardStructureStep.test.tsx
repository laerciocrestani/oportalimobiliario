import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return {
    ...actual,
    builderApi: {
      ...actual.builderApi,
      listInccIndices: vi.fn(() => new Promise(() => {})),
    },
  }
})
import { emptyIdentityForm } from '@/apps/builder/lib/building-identity-form'
import { WizardStructureStep } from '@/apps/builder/components/WizardStructureStep'
import {
  BuildingWizardContext,
  type BuildingWizardContextValue,
  type WizardActions,
} from '@/apps/builder/components/building-wizard-context'
import { buildSkeleton, DEFAULT_MIRROR, DEFAULT_SKELETON } from '@/apps/builder/lib/floor-stack'
import { emptyBuildingDefaults } from '@/apps/builder/lib/unit-spec'

function wizardActions(overrides: Partial<WizardActions> = {}) {
  const actions = {
    setForm: vi.fn(),
    setSkeleton: vi.fn(),
    generateSkeleton: vi.fn(),
    startEntranceHall: vi.fn(),
    updateStackUnit: vi.fn(),
    updateSelectedTower: vi.fn(),
    addTower: vi.fn(),
    removeSelectedTower: vi.fn(),
    setMirror: vi.fn(),
    cloneMirror: vi.fn(),
    setSelectedTowerIndex: vi.fn(),
    setSelectedFloor: vi.fn(),
    setDescription: vi.fn(),
    setDefaults: vi.fn(),
    setIsDraft: vi.fn(),
    setListingStatus: vi.fn(),
    setCurrentStep: vi.fn(),
    lookupCep: vi.fn(async () => {}),
    generateDescription: vi.fn(async () => {}),
    persistStep: vi.fn(async () => {}),
    submit: vi.fn(async () => {}),
  }

  return Object.assign(actions, overrides)
}

function renderStep(
  overrides: Partial<BuildingWizardContextValue['actions']> = {},
  towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 2, floorsAbove: 1, unitsPerFloor: 1 }),
  state: Partial<BuildingWizardContextValue['state']> = {},
) {
  const actions = wizardActions(overrides)
  const value: BuildingWizardContextValue = {
    state: {
      form: { ...emptyIdentityForm, name: 'Aurora', category: 'mixed' },
      stackTowers: towers,
      skeleton: { ...DEFAULT_SKELETON, towerCount: 1 },
      selectedTowerIndex: 0,
      selectedFloor: 0,
      mirror: { ...DEFAULT_MIRROR },
      description: '',
      defaults: emptyBuildingDefaults(),
      isDraft: true,
      listingStatus: 'draft',
      updatingExisting: false,
      generatingDescription: false,
      generateHint: null,
      currentStep: 1,
      maxReachable: 1,
      loading: false,
      saving: false,
      lookingUpCep: false,
      cepHint: null,
      error: null,
      ...state,
    },
    actions,
    meta: { canContinue: true },
  }

  render(
    <BuildingWizardContext value={value}>
      <WizardStructureStep />
    </BuildingWizardContext>,
  )

  return { actions, towers }
}

describe('WizardStructureStep', () => {
  it('shows tower tabs and hides the inline tower form', () => {
    renderStep()

    expect(screen.getByRole('tab', { name: 'Torre A' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Torre B' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar torre' })).toBeInTheDocument()
    expect(screen.queryByText('Adicionar torre')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remover torre' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nome da torre')).not.toBeInTheDocument()
  })

  it('selects a tower from its tab', async () => {
    const user = userEvent.setup()
    const { actions } = renderStep()

    await user.click(screen.getByRole('tab', { name: 'Torre B' }))

    expect(actions.setSelectedTowerIndex).toHaveBeenCalledWith(1)
  })

  it('adds a tower with only a name when clone stays off', async () => {
    const user = userEvent.setup()
    const { actions } = renderStep()

    await user.click(screen.getByRole('button', { name: 'Adicionar torre' }))
    expect(screen.getByRole('dialog', { name: 'Nova torre' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Torre de origem' })).not.toBeInTheDocument()

    const name = screen.getByLabelText('Nome da torre')
    await user.clear(name)
    await user.type(name, 'Torre Norte')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(actions.addTower).toHaveBeenCalledWith({ name: 'Torre Norte', sourceKey: null })
  })

  it('clones the selected existing tower when the switch is on', async () => {
    const user = userEvent.setup()
    const { actions, towers } = renderStep()

    await user.click(screen.getByRole('button', { name: 'Adicionar torre' }))
    const toggle = screen.getByRole('switch', { name: 'Clonar dados de torre existente' })
    const checkbox = toggle.parentElement?.querySelector('input[type="checkbox"]')

    if (!(checkbox instanceof HTMLInputElement)) {
      throw new Error('Switch sem input')
    }

    // O switch do Base UI dispara um PointerEvent, que o jsdom não constrói.
    fireEvent.click(checkbox)
    fireEvent.click(screen.getByRole('combobox', { name: 'Torre de origem' }))
    await user.click(await screen.findByRole('option', { name: 'Torre B' }))

    const name = screen.getByLabelText('Nome da torre')
    await user.clear(name)
    await user.type(name, 'Torre Cópia')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(actions.addTower).toHaveBeenCalledWith({ name: 'Torre Cópia', sourceKey: towers[1].key })
  })

  it('shows the floor map and selects a pavement', async () => {
    const user = userEvent.setup()
    const { actions } = renderStep()

    expect(screen.getByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mapa de pavimentos' })).toBeInTheDocument()
    expect(screen.queryByText('Pavimento selecionado')).not.toBeInTheDocument()
    expect(screen.queryByText('Selecione uma unidade no pavimento.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Finalidade do pavimento 0' })).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Finalidade' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Finalidade' })).toHaveTextContent('Hall')
    expect(screen.queryByRole('button', { name: 'Hall' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Garagem' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clonar pavimento' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remover pavimento' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Térreo').length).toBeGreaterThan(0)
    expect(screen.getByText('O hall ainda não tem unidades.')).toBeInTheDocument()
    expect(screen.queryByText('Hall não tem unidades privadas.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(actions.setSelectedFloor).toHaveBeenCalledWith(2)
  })

  it('changes the selected floor purpose and type from the side panel', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 1 })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    expect(screen.queryByRole('button', { name: 'Finalidade do pavimento 2' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tipo do pavimento 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Finalidade' })).toHaveTextContent('Residencial')
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('Apartamento')

    fireEvent.click(screen.getByRole('combobox', { name: 'Finalidade' }))
    expect(await screen.findByRole('option', { name: 'Garagem' })).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: 'Comercial' }))

    const next = actions.updateSelectedTower.mock.calls.at(-1)?.[0]
    expect(next.floors.find((item: { number: number }) => item.number === 2).kind).toBe('commercial')
    expect(next.floors.find((item: { number: number }) => item.number === 2).unitType).toBe('store')
  })

  it('mirrors the selected floor type on the map icon and next to the floor name', () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })
    const residential = towers[0]?.floors.find((floor) => floor.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.unitType = 'loft'
    renderStep({}, towers, { selectedFloor: 2 })

    const row = screen.getByRole('button', { name: /2º pavimento/ }).closest('[data-floor-tone]')

    expect(row?.querySelector('svg')).toHaveClass('lucide-lamp')
    expect(within(row as HTMLElement).queryByText('Loft')).not.toBeInTheDocument()
    expect(within(row as HTMLElement).getByText('2º pavimento')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('Loft')
  })

  it('offers every residential type on floors above the hall', async () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 0,
      unitsPerFloor: 1,
    })
    const names = ['Apartamento', 'Cobertura', 'Garden', 'Duplex', 'Triplex', 'Loft', 'Studio', 'Flat']

    renderStep({}, towers, { selectedFloor: 2 })
    fireEvent.click(screen.getByRole('combobox', { name: 'Tipo' }))

    for (const name of names) {
      expect(await screen.findByRole('option', { name })).toBeInTheDocument()
    }

    cleanup()
    renderStep({}, towers, { selectedFloor: 4 })
    fireEvent.click(screen.getByRole('combobox', { name: 'Tipo' }))

    expect(await screen.findByRole('option', { name: 'Cobertura' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Duplex' })).toBeInTheDocument()
  })

  it('locks a floor below the hall as garage and still offers garage above', async () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 1,
      unitsPerFloor: 1,
    })

    renderStep({}, towers, { selectedFloor: 4 })

    fireEvent.click(screen.getByRole('combobox', { name: 'Finalidade' }))
    expect(await screen.findByRole('option', { name: 'Garagem' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Hall' })).not.toBeInTheDocument()

    cleanup()
    renderStep({}, towers, { selectedFloor: -1 })

    const basement = within(screen.getByRole('group', { name: 'Finalidade' }))
    expect(basement.getByText('Garagem')).toBeInTheDocument()
    expect(basement.queryByRole('button', { name: 'Residencial' })).not.toBeInTheDocument()
    expect(basement.queryByRole('button', { name: 'Comercial' })).not.toBeInTheDocument()
    expect(basement.queryByRole('button', { name: 'Hall' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Subsolo 1').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Garagem').length).toBeGreaterThan(1)
  })

  it('opens unit mini cards under the selected floor', () => {
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 2 })
    const residential = towers[0]?.floors.find((item) => item.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.units[0].areaM2 = '41.41'
    residential.units[0].priceBase = '445889.98'
    residential.units[0].status = 'available'
    residential.units[1].areaM2 = '38'
    residential.units[1].priceBase = '320000'
    residential.units[1].status = 'sold'

    renderStep({}, towers, { selectedFloor: 2 })

    const open = document.getElementById('floor-units-2')

    expect(open?.parentElement).not.toHaveAttribute('aria-hidden')
    expect(open).toHaveTextContent('201')
    expect(open).toHaveTextContent('R$ 445.889,98')
    expect(open).toHaveTextContent('41,41 m²')
    expect(open).not.toHaveTextContent('Disponível')
    const unitCards = within(open as HTMLElement).getAllByRole('button', { name: /Unidade/ })

    expect(unitCards[0]).toHaveTextContent('202')
    expect(unitCards[1]).toHaveTextContent('201')
    expect(open?.querySelectorAll('[data-unit-row]')).toHaveLength(2)
    expect(open).toHaveTextContent('202')
    expect(open).toHaveTextContent('R$ 320.000,00')
    expect(open).toHaveTextContent('38,00 m²')
    expect(open).not.toHaveTextContent('Vendido')
    expect(document.getElementById('floor-units-0')?.parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('selects a unit from the row body and keeps the choice on another open floor', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 2,
      basementCount: 0,
      unitsPerFloor: 2,
    })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })
    const floor2 = document.getElementById('floor-units-2')

    if (!floor2) {
      throw new Error('Sanfona do pavimento ausente')
    }

    const card201 = within(floor2).getByRole('button', { name: 'Unidade 201' })
    await user.click(card201)

    expect(screen.getByLabelText('Unidade')).toHaveValue('201')
    expect(card201).toHaveAttribute('data-state', 'selected')
    expect(card201.querySelector('.lucide-pencil')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /3º pavimento/ }))

    const floor3 = document.getElementById('floor-units-3')

    if (!floor3) {
      throw new Error('Sanfona do 3º pavimento ausente')
    }

    const card301 = within(floor3).getByRole('button', { name: 'Unidade 301' })
    await user.click(card301)

    expect(actions.setSelectedFloor).toHaveBeenCalledWith(3)
    expect(card301).toHaveAttribute('data-state', 'selected')
    expect(card301.querySelector('.lucide-pencil')).not.toBeInTheDocument()
    expect(card201).not.toHaveAttribute('data-state', 'selected')
  })

  it('converts the INCC quantity to reais on the unit card', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 1 })
    const residential = towers[0]?.floors.find((item) => item.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.units[0].priceBase = '332988'
    residential.units[0].priceCompetence = '2026-02'

    const { builderApi } = await import('@/lib/api')
    vi.mocked(builderApi.listInccIndices).mockResolvedValueOnce([
      { competence: '2026-07-01', value: '1020.500000' },
      { competence: '2026-02-01', value: '1000.000000' },
    ])

    renderStep({}, towers, { selectedFloor: 2 })

    const price = await screen.findByText('R$ 339.814,25')

    expect(price).toHaveAttribute('title', '332.988 INCC')

    await user.hover(price)

    expect(await screen.findByText('332.988 INCC')).toBeInTheDocument()
  })

  it('toggles each floor accordion and keeps the others open', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 1 })
    renderStep({}, towers, { selectedFloor: 2 })

    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')

    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Mapa de pavimentos' }))

    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')

    fireEvent.click(screen.getByRole('combobox', { name: 'Finalidade' }))

    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')

    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(document.getElementById('floor-units-2')?.parentElement).toHaveAttribute('aria-hidden', 'true')

    await user.click(screen.getByRole('button', { name: /Térreo/ }))

    expect(document.getElementById('floor-units-0')?.parentElement).not.toHaveAttribute('aria-hidden')
    expect(document.getElementById('floor-units-2')?.parentElement).toHaveAttribute('aria-hidden', 'true')

    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(document.getElementById('floor-units-0')?.parentElement).not.toHaveAttribute('aria-hidden')
    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')
  })

  it('shows and hides every floor from the add menu', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 1,
    })
    renderStep({}, towers, { selectedFloor: 2 })

    expect(screen.queryByRole('button', { name: 'Mostrar unidades' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Esconder unidades' })).not.toBeInTheDocument()
    expect(document.getElementById('floor-units-0')?.parentElement).toHaveAttribute('aria-hidden', 'true')
    expect(document.getElementById('floor-units--1')?.parentElement).toHaveAttribute('aria-hidden', 'true')

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.queryByRole('menuitem', { name: 'Esconder unidades' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('menuitem', { name: 'Mostrar unidades' }))

    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')
    expect(document.getElementById('floor-units-0')?.parentElement).not.toHaveAttribute('aria-hidden')
    expect(document.getElementById('floor-units--1')?.parentElement).not.toHaveAttribute('aria-hidden')

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.queryByRole('menuitem', { name: 'Mostrar unidades' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('menuitem', { name: 'Esconder unidades' }))

    expect(document.getElementById('floor-units-2')?.parentElement).toHaveAttribute('aria-hidden', 'true')
    expect(document.getElementById('floor-units-0')?.parentElement).toHaveAttribute('aria-hidden', 'true')
    expect(document.getElementById('floor-units--1')?.parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('opens floor and unit actions from the context menu', async () => {
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 1 })
    renderStep({}, towers, { selectedFloor: 2 })
    const unitCard = document.getElementById('floor-units-2')?.querySelector('[data-unit-row]')

    if (!(unitCard instanceof HTMLElement)) {
      throw new Error('Card da unidade ausente')
    }

    fireEvent.contextMenu(screen.getByRole('button', { name: /2º pavimento/ }))

    expect((await screen.findByRole('menuitem', { name: 'Adicionar unidade' })).querySelector('svg')).toHaveClass('lucide-house')
    expect(screen.getByRole('menuitem', { name: 'Duplicar pavimento acima' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Remover pavimento' })).toBeInTheDocument()

    const accordion = document.getElementById('floor-units-2')

    if (!accordion) {
      throw new Error('Sanfona do pavimento ausente')
    }

    fireEvent.contextMenu(accordion)

    expect(await screen.findByRole('menuitem', { name: 'Duplicar pavimento abaixo' })).toBeInTheDocument()

    fireEvent.contextMenu(unitCard)

    expect(await screen.findByRole('menuitem', { name: 'Copiar características da unidade' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Colar características' })).toBeInTheDocument()
  })

  it('selects the floor or the unit when the context menu or the actions trigger opens', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 3,
      unitsPerFloor: 2,
    })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })
    const floor2 = document.getElementById('floor-units-2')

    if (!floor2) {
      throw new Error('Sanfona do pavimento ausente')
    }

    await user.click(within(floor2).getByRole('button', { name: 'Unidade 201' }))
    expect(screen.getByLabelText('Unidade')).toHaveValue('201')

    fireEvent.contextMenu(screen.getByRole('button', { name: /3º pavimento/ }))

    expect(actions.setSelectedFloor).toHaveBeenCalledWith(3)
    expect(screen.queryByLabelText('Unidade')).not.toBeInTheDocument()
    expect(await screen.findByRole('menuitem', { name: 'Adicionar unidade' })).toBeInTheDocument()
    expect(document.getElementById('floor-units-2')?.parentElement).not.toHaveAttribute('aria-hidden')

    await user.keyboard('{Escape}')
    fireEvent.click(floor2)

    fireEvent.contextMenu(within(floor2).getByRole('button', { name: 'Unidade 202' }))

    expect(actions.setSelectedFloor).toHaveBeenCalledWith(2)
    expect(screen.getByLabelText('Unidade')).toHaveValue('202')
    expect(await screen.findByRole('menuitem', { name: 'Duplicar unidade' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    fireEvent.click(floor2)
    await user.click(screen.getByRole('button', { name: 'Ações da unidade 201' }))

    expect(screen.getByLabelText('Unidade')).toHaveValue('201')
    expect(await screen.findByRole('menuitem', { name: 'Copiar características da unidade' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Ações do pavimento 3' }))

    expect(actions.setSelectedFloor).toHaveBeenCalledWith(3)
    expect(screen.queryByLabelText('Unidade')).not.toBeInTheDocument()
    expect(await screen.findByRole('menuitem', { name: 'Duplicar pavimento acima' })).toBeInTheDocument()
    expect(document.getElementById('floor-units-3')?.parentElement).not.toHaveAttribute('aria-hidden')
  })

  it('shows floor details from the row or the accordion body, and unit details from a unit', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 1,
      unitsPerFloor: 2,
    })
    const floors = towers[0]?.floors ?? []
    const commercial = floors.find((floor) => floor.number === 3)
    const garage = floors.find((floor) => floor.number === 4)

    if (!commercial || !garage) {
      throw new Error('Pavimentos de exemplo ausentes')
    }

    commercial.kind = 'commercial'
    garage.kind = 'garage'

    renderStep({}, towers, { selectedFloor: 2 })

    expect(screen.getByRole('button', { name: /Térreo/ }).closest('[data-floor-tone]')).toHaveAttribute(
      'data-floor-tone',
      'hall',
    )
    expect(screen.getByRole('button', { name: /2º pavimento/ }).closest('[data-floor-tone]')).toHaveAttribute(
      'data-floor-tone',
      'residential',
    )
    expect(screen.getByRole('button', { name: /2º pavimento/ }).closest('[data-floor-tone]')).toHaveClass('ring-primary')
    expect(screen.getAllByText('2º pavimento').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Térreo').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Subsolo 1').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /3º pavimento/ }).closest('[data-floor-tone]')).toHaveAttribute(
      'data-floor-tone',
      'commercial',
    )
    expect(screen.getByRole('button', { name: /4º pavimento/ }).closest('[data-floor-tone]')).toHaveAttribute(
      'data-floor-tone',
      'garage',
    )
    expect(screen.getByRole('button', { name: /Subsolo 1/ }).closest('[data-floor-tone]')).toHaveAttribute(
      'data-floor-tone',
      'basement',
    )

    const open = document.getElementById('floor-units-2')

    if (!open) {
      throw new Error('Sanfona do pavimento ausente')
    }

    await user.click(within(open).getByRole('button', { name: 'Unidade 202' }))

    expect(screen.getByLabelText('Unidade')).toHaveValue('202')
    expect(open.parentElement).not.toHaveAttribute('aria-hidden')

    fireEvent.click(open)

    expect(screen.getByRole('group', { name: 'Finalidade' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Unidade')).not.toBeInTheDocument()
    expect(open.parentElement).not.toHaveAttribute('aria-hidden')

    await user.click(within(open).getByRole('button', { name: 'Unidade 202' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(screen.getByRole('group', { name: 'Finalidade' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Unidade')).not.toBeInTheDocument()
    expect(open.parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('edits the unit chosen from the floor accordion', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 1 })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })
    const open = document.getElementById('floor-units-2')

    if (!open) {
      throw new Error('Sanfona do pavimento ausente')
    }

    await user.click(within(open).getByRole('button', { name: 'Unidade 201' }))

    const unitKey = towers[0]?.floors.find((floor) => floor.number === 2)?.units[0]?.key

    expect(screen.getByLabelText('Unidade')).toHaveValue('201')
    expect(screen.getByLabelText('Área privativa')).toBeInTheDocument()
    expect(screen.getByLabelText('Dormitórios')).toBeInTheDocument()
    expect(screen.getByLabelText('Banheiros')).toBeInTheDocument()
    expect(screen.getByLabelText('Suítes')).toBeInTheDocument()
    expect(screen.getByLabelText('Lavabos')).toBeInTheDocument()
    expect(screen.getByLabelText('Valor (INCC)')).toBeInTheDocument()
    expect(screen.getByLabelText('Área privativa').closest('[data-slot="input-group"]')).toHaveTextContent('m²')
    expect(screen.getByLabelText('Valor (INCC)').closest('[data-slot="input-group"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'MAIS' })).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(`unit-more-${unitKey}`)).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('button', { name: 'Remover unidade' })).not.toBeInTheDocument()
    const editor = screen.getByLabelText('Unidade').closest('[data-slot="card"]')
    expect(within(editor as HTMLElement).queryByRole('button', { name: 'Unidade 201' })).not.toBeInTheDocument()
    expect(within(open).getByRole('button', { name: 'Unidade 201' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Banheiros'), 'a2')
    await user.type(screen.getByLabelText('Valor (INCC)'), 'a3')

    expect(actions.updateStackUnit).toHaveBeenCalledWith(unitKey, { bathrooms: '2' })
    expect(actions.updateStackUnit).not.toHaveBeenCalledWith(unitKey, { bathrooms: 'a2' })
    expect(actions.updateStackUnit).toHaveBeenCalledWith(unitKey, { priceBase: '3' })
    expect(actions.updateStackUnit).not.toHaveBeenCalledWith(unitKey, { priceBase: 'a3' })

    await user.type(screen.getByLabelText('Unidade'), 'X')

    expect(actions.updateStackUnit).toHaveBeenCalledWith(unitKey, { code: '201X' })

    await user.click(screen.getByRole('button', { name: 'MAIS' }))

    expect(screen.getByRole('button', { name: 'MAIS' })).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(`unit-more-${unitKey}`)).not.toHaveAttribute('aria-hidden')
    expect(screen.getByLabelText('Sacadas')).toBeInTheDocument()
    expect(screen.getByLabelText('Posição')).toBeInTheDocument()
    expect(screen.queryByLabelText('Posição 201')).not.toBeInTheDocument()
  })

  it('shows only private area and price for a basement unit', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 1,
    })
    renderStep({}, towers, { selectedFloor: -1 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento -1' }))
    expect((await screen.findByRole('menuitem', { name: 'Adicionar garagem' })).querySelector('svg')).toHaveClass('lucide-car')
    expect(screen.queryByRole('menuitem', { name: 'Adicionar unidade' })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Adicionar vaga' })).not.toBeInTheDocument()

    const open = document.getElementById('floor-units--1')

    if (!open) {
      throw new Error('Sanfona do subsolo ausente')
    }

    await user.click(within(open).getByRole('button', { name: 'Unidade S1-01' }))

    expect(screen.getByLabelText('Área privativa')).toBeInTheDocument()
    expect(screen.getByLabelText('Valor (INCC)')).toBeInTheDocument()
    expect(screen.queryByLabelText('Dormitórios')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Banheiros')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'MAIS' })).not.toBeInTheDocument()
  })

  it('copies unit characteristics and pastes them onto another unit', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 2 })
    const residential = towers[0]?.floors.find((floor) => floor.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.units[0].areaM2 = '41.41'
    residential.units[0].bedrooms = '3'
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações da unidade 201' }))
    expect(await screen.findByRole('menuitem', { name: 'Colar características' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByRole('menuitem', { name: 'Copiar características da unidade' }))

    fireEvent.click(screen.getByRole('button', { name: 'Ações da unidade 202' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Colar características' }))

    expect(actions.updateStackUnit).toHaveBeenCalledWith(
      residential.units[1]?.key,
      expect.objectContaining({ areaM2: '41.41', bedrooms: '3' }),
    )
    const patch = actions.updateStackUnit.mock.calls.at(-1)?.[1] as Record<string, unknown>
    expect(patch).not.toHaveProperty('key')
    expect(patch).not.toHaveProperty('code')
    expect(patch).not.toHaveProperty('status')
  })

  it('copies a floor and pastes its characteristics and units onto another floor', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 2,
      basementCount: 0,
      unitsPerFloor: 2,
    })
    const source = towers[0]?.floors.find((floor) => floor.number === 2)

    if (!source) {
      throw new Error('Pavimento de origem ausente')
    }

    source.kind = 'commercial'
    source.unitType = 'store'
    source.units[0].areaM2 = '41.41'
    source.units[0].bedrooms = '2'
    source.units[1].areaM2 = '38'
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 3' }))
    expect(await screen.findByRole('menuitem', { name: 'Colar características do pavimento' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await user.keyboard('{Escape}')

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Copiar características do pavimento' }))

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 3' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Colar características do pavimento' }))

    const next = actions.updateSelectedTower.mock.calls.at(-1)?.[0]
    const target = next.floors.find((item: { number: number }) => item.number === 3)

    expect(target).toEqual(
      expect.objectContaining({
        kind: 'commercial',
        unitType: 'store',
      }),
    )
    expect(target.units).toEqual([
      expect.objectContaining({ code: '301', areaM2: '41.41', bedrooms: '2' }),
      expect.objectContaining({ code: '302', areaM2: '38' }),
    ])
    expect(target.units[0].key).not.toBe(source.units[0].key)
    expect(actions.setSelectedFloor).toHaveBeenCalledWith(3)
  })

  it('marks a floor or a single unit as not sellable', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 1,
    })
    const basement = towers[0]?.floors.find((floor) => floor.number === -1)

    if (basement) {
      basement.notSellable = true
    }

    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    expect(screen.getAllByText('Não vendável')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Marcar como não vendável' }))

    const markedFloor = actions.updateSelectedTower.mock.calls.at(-1)?.[0].floors.find(
      (item: { number: number }) => item.number === 2,
    )

    expect(markedFloor.notSellable).toBe(true)

    await user.keyboard('{Escape}')
    fireEvent.click(screen.getByRole('button', { name: 'Ações da unidade 201' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Marcar como não vendável' }))

    const markedUnit = actions.updateSelectedTower.mock.calls.at(-1)?.[0].floors.find(
      (item: { number: number }) => item.number === 2,
    ).units[0]

    expect(markedUnit.notSellable).toBe(true)
  })

  it('dims not-sellable rows, counts sellable units and lists garage links', () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 4,
      spotsPerBasement: 4,
    })
    const residential = towers[0]?.floors.find((floor) => floor.number === 2)
    const basement = towers[0]?.floors.find((floor) => floor.number === -1)

    if (!residential || !basement) {
      throw new Error('Pavimentos ausentes')
    }

    residential.units[0].notSellable = true
    residential.garageFloorNumbers = [-1, 0]
    residential.units[1].garageFloorNumber = -1
    residential.units[1].assignedGarageCodes = ['S1-01', 'S1-02']
    basement.notSellable = true

    renderStep({}, towers, { selectedFloor: 2 })

    const floorRow = screen.getByRole('button', { name: /2º pavimento/ }).closest('[data-floor-tone]')

    if (!(floorRow instanceof HTMLElement)) {
      throw new Error('Linha do pavimento ausente')
    }

    expect(within(floorRow).getByText('4/3 unidades')).toBeInTheDocument()
    expect(within(floorRow).queryByText('Apartamento')).not.toBeInTheDocument()
    expect(within(floorRow).getByLabelText('Garagens: Subsolo 1, Térreo')).toHaveTextContent('Subsolo 1, Térreo')
    expect(floorRow.querySelector('.lucide-car')).toBeInTheDocument()

    const blockedUnit = within(document.getElementById('floor-units-2') as HTMLElement).getByRole('button', {
      name: 'Unidade 201',
    })
    expect(blockedUnit).toHaveAttribute('data-not-sellable', 'true')
    expect(blockedUnit).toHaveClass('bg-muted')

    fireEvent.click(blockedUnit)

    expect(blockedUnit).toHaveAttribute('data-state', 'selected')
    expect(blockedUnit.className).toContain('oklch(from_var(--primary)_0.93')
    expect(blockedUnit).not.toHaveClass('bg-muted')

    const linkedUnit = within(document.getElementById('floor-units-2') as HTMLElement).getByRole('button', {
      name: 'Unidade 202',
    })
    expect(linkedUnit).toHaveTextContent('S1-01, S1-02')
    expect(linkedUnit).not.toHaveTextContent('Anexar vagas de garagem')

    const basementRow = document.getElementById('floor-units--1')?.closest('[data-floor-tone]')

    if (!(basementRow instanceof HTMLElement)) {
      throw new Error('Linha do subsolo ausente')
    }

    expect(basementRow).toHaveAttribute('data-not-sellable', 'true')
    expect(basementRow).toHaveClass('bg-muted')
    expect(basementRow).not.toHaveClass('bg-violet-100')

    const basementHeader = basementRow.querySelector('.pointer-events-none')

    if (!(basementHeader instanceof HTMLElement)) {
      throw new Error('Cabeçalho do subsolo ausente')
    }

    expect(within(basementHeader).getByText('4/0 unidades')).toBeInTheDocument()
    expect(within(basementHeader).getByText('Não vendável')).toBeInTheDocument()

    const basementUnits = document.getElementById('floor-units--1')

    if (!basementUnits) {
      throw new Error('Unidades do subsolo ausentes')
    }

    const basementRows = basementUnits.querySelectorAll('[data-unit-row]')

    expect(basementRows).toHaveLength(4)
    expect(Array.from(basementRows).every((row) => row.getAttribute('data-not-sellable') === 'true')).toBe(true)
    expect(Array.from(basementRows).every((row) => row.classList.contains('bg-muted'))).toBe(true)
  })

  it('duplicates and removes a unit from the card menu', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 2 })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações da unidade 201' }))
    expect(await screen.findAllByRole('separator')).toHaveLength(2)
    await user.click(screen.getByRole('menuitem', { name: 'Duplicar unidade' }))

    const duplicated = actions.updateSelectedTower.mock.calls.at(-1)?.[0]
    expect(duplicated.floors.find((item: { number: number }) => item.number === 2).units).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))
    expect(await screen.findByRole('menuitem', { name: 'Adicionar unidade' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Duplicar pavimento acima' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Duplicar pavimento abaixo' })).toBeInTheDocument()
    expect(screen.getAllByRole('separator')).toHaveLength(2)
    expect(screen.getByRole('menuitem', { name: 'Remover pavimento' })).toBeInTheDocument()
  })

  it('adds a blank unit after the last one from the floor menu', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 2 })
    const residential = towers[0]?.floors.find((floor) => floor.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.units[0].areaM2 = '41.41'
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar unidade' }))

    const next = actions.updateSelectedTower.mock.calls.at(-1)?.[0]
    const units = next.floors.find((item: { number: number }) => item.number === 2).units

    expect(units).toHaveLength(3)
    expect(units[0]).toEqual(expect.objectContaining({ code: '201', areaM2: '41.41' }))
    expect(units[1]).toEqual(expect.objectContaining({ code: '202' }))
    expect(units[2]).toEqual(
      expect.objectContaining({
        code: '203',
        areaM2: '',
        bedrooms: '',
        bathrooms: '',
        priceBase: '',
      }),
    )
    expect(actions.setSelectedFloor).toHaveBeenCalledWith(2)
  })

  it('confirms before removing a unit or a floor', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, unitsPerFloor: 2 })
    const { actions } = renderStep({}, towers, { selectedFloor: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Ações da unidade 201' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remover unidade' }))

    expect(screen.getByRole('dialog', { name: 'Remover unidade 201?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(actions.updateSelectedTower).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remover pavimento' }))
    expect(screen.getByRole('dialog', { name: 'Remover 2º pavimento?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover' }))

    expect(actions.updateSelectedTower).toHaveBeenCalled()
    expect(actions.setSelectedFloor).toHaveBeenCalled()
  })

  it('adds a floor or a basement from the map column', async () => {
    const user = userEvent.setup()
    renderStep()

    expect(screen.queryByRole('menuitem', { name: 'Esqueleto do prédio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mais opções' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(await screen.findByRole('menuitem', { name: 'Adicionar pavimento' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Adicionar subsolo' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Esqueleto do prédio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Adicionar torre' })).not.toBeInTheDocument()
  })

  it('filters the floor map by kind', async () => {
    const user = userEvent.setup()
    renderStep()

    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Garagem' }))

    expect(screen.getByRole('button', { name: /Subsolo 1/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Térreo/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /2º pavimento/ })).not.toBeInTheDocument()
  })

  it('starts from an empty structure with skeleton and manual options', async () => {
    const user = userEvent.setup()
    const { actions } = renderStep({}, [])

    expect(screen.getByText('Nenhuma estrutura ainda')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Esqueleto do prédio' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Criar esqueleto do prédio' }))
    expect(screen.getByRole('dialog', { name: 'Esqueleto do prédio' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    await user.click(screen.getByRole('button', { name: 'Criar prédio manual' }))
    expect(actions.startEntranceHall).toHaveBeenCalled()
  })

  it('shows the hall at floor 0 and hides its remove control', async () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })

    renderStep({}, towers, { selectedFloor: 0 })

    expect(towers[0]?.floors.map((floor) => [floor.number, floor.kind])).toEqual([
      [0, 'hall'],
      [2, 'residential'],
    ])
    expect(screen.getByRole('button', { name: /Térreo/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /1 pavimento \(térreo\)/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 0' }))

    expect(screen.queryByRole('menuitem', { name: 'Remover pavimento' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Adicionar loja' }).querySelector('svg')).toHaveClass('lucide-store')
    expect(screen.getByRole('menuitem', { name: 'Adicionar garagem' }).querySelector('svg')).toHaveClass('lucide-car')
    expect(screen.queryByRole('menuitem', { name: 'Adicionar unidade' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 2' }))

    expect(await screen.findByRole('menuitem', { name: 'Remover pavimento' })).toBeInTheDocument()
  })

  it('does not offer commercial purpose on a residential floor', async () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })

    renderStep({}, towers, {
      selectedFloor: 2,
      form: { ...emptyIdentityForm, name: 'Aurora', category: 'residential' },
    })

    fireEvent.click(screen.getByRole('combobox', { name: 'Finalidade' }))

    expect(await screen.findByRole('option', { name: 'Residencial' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Garagem' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Comercial' })).not.toBeInTheDocument()
  })

  it('does not offer residential purpose on a commercial floor', async () => {
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })

    renderStep({}, towers, {
      selectedFloor: 2,
      form: { ...emptyIdentityForm, name: 'Aurora', category: 'commercial' },
    })

    fireEvent.click(screen.getByRole('combobox', { name: 'Finalidade' }))

    expect(await screen.findByRole('option', { name: 'Comercial' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Garagem' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Residencial' })).not.toBeInTheDocument()
  })

  it.each(['commercial', 'mixed'] as const)('adds shop 101 and spot V01 on a %s hall', async (category) => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })
    const form = { ...emptyIdentityForm, name: 'Aurora', category }
    const { actions } = renderStep({}, towers, { selectedFloor: 0, form })

    expect(screen.getByText('O hall ainda não tem unidades.')).toBeInTheDocument()
    expect(screen.queryByText('Hall não tem unidades privadas.')).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Vagas de garagem' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 0' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar loja' }))

    const withShop = actions.updateSelectedTower.mock.calls.at(-1)?.[0]

    expect(withShop.floors.find((item: { number: number }) => item.number === 0).units).toEqual([
      expect.objectContaining({ code: '101', role: 'habitable' }),
    ])

    cleanup()
    const { actions: nextActions } = renderStep({}, [withShop], { selectedFloor: 0, form })

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 0' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar garagem' }))

    const units = nextActions.updateSelectedTower.mock.calls.at(-1)?.[0].floors.find(
      (item: { number: number }) => item.number === 0,
    ).units

    expect(units.map((unit: { code: string }) => unit.code)).toEqual(['101', 'V01'])
    expect(units[1]).toEqual(expect.objectContaining({ role: 'garage' }))
  })

  it('adds only a spot on a residential hall', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 0,
      basementCount: 0,
      unitsPerFloor: 1,
    })
    const { actions } = renderStep({}, towers, {
      selectedFloor: 0,
      form: { ...emptyIdentityForm, name: 'Aurora', category: 'residential' },
    })

    expect(screen.getByText('O hall ainda não tem unidades.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Vagas de garagem' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ações do pavimento 0' }))

    expect(screen.queryByRole('menuitem', { name: 'Adicionar loja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Adicionar unidade' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Adicionar garagem' })).toBeInTheDocument()

    await user.click(screen.getByRole('menuitem', { name: 'Adicionar garagem' }))

    const units = actions.updateSelectedTower.mock.calls.at(-1)?.[0].floors.find(
      (item: { number: number }) => item.number === 0,
    ).units

    expect(units).toEqual([expect.objectContaining({ code: 'V01', role: 'garage' })])
    expect(units.map((unit: { code: string }) => unit.code)).not.toContain('101')
  })
})
