import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  StructureEditorFloorWorkspace,
  StructureEditorMirrorPanel,
  StructureEditorProvider,
  StructureEditorSelectedUnit,
  StructureEditorSkeleton,
  StructureEditorTowerTabs,
} from '@/apps/builder/components/StructureEditor'
import type { Building } from '@/lib/api'
import {
  buildSkeleton,
  cloneMirror,
  DEFAULT_MIRROR,
  DEFAULT_SKELETON,
  mirrorDraftFromTower,
  stacksFromBuilding,
  updateFloorUnit,
  type MirrorDraft,
  type SkeletonInput,
  type StackTower,
  type StackUnit,
} from '@/apps/builder/lib/floor-stack'

function StructureEditorHarness({ initialTowers = [] }: { initialTowers?: StackTower[] }) {
  const [towers, setTowers] = useState<StackTower[]>(initialTowers)
  const [selectedTowerIndex, setSelectedTowerIndex] = useState(0)
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<number | null>(
    initialTowers[0]?.floors.find((floor) => floor.kind === 'hall')?.number ??
      initialTowers[0]?.floors[0]?.number ??
      null,
  )
  const [skeleton, setSkeleton] = useState<SkeletonInput>({
    ...DEFAULT_SKELETON,
    floorsAbove: 3,
    basementCount: 1,
    unitsPerFloor: 2,
    spotsPerBasement: 2,
  })
  const [mirror, setMirror] = useState<MirrorDraft>(
    initialTowers[0] ? mirrorDraftFromTower(initialTowers[0]) : { ...DEFAULT_MIRROR },
  )
  const selectedTower = towers[selectedTowerIndex] ?? towers[0] ?? null
  const selectedFloor =
    selectedTower?.floors.find((floor) => floor.number === selectedFloorNumber) ?? null

  return (
    <StructureEditorProvider
      state={{ towers, selectedTowerIndex, selectedFloorNumber, skeleton, mirror }}
      actions={{
        setSkeleton: (patch) => setSkeleton((current) => ({ ...current, ...patch })),
        generateSkeleton: () => {
          const input = { ...skeleton, unitsPerFloor: 1, spotsPerBasement: 1 }
          setSkeleton(input)
          const next = buildSkeleton(input)
          setTowers(next)
          setSelectedTowerIndex(0)
          setSelectedFloorNumber(next[0]?.floors.find((floor) => floor.kind === 'residential')?.number ?? next[0]?.floors[0]?.number ?? null)
          setMirror(mirrorDraftFromTower(next[0]))
        },
        selectTower: (index) => {
          setSelectedTowerIndex(index)
          setMirror(mirrorDraftFromTower(towers[index]))
        },
        selectFloor: setSelectedFloorNumber,
        updateUnit: (unitKey: string, patch: Partial<StackUnit>) => {
          setTowers((current) =>
            current.map((tower, index) =>
              index === selectedTowerIndex && selectedFloorNumber != null
                ? updateFloorUnit(tower, selectedFloorNumber, unitKey, patch)
                : tower,
            ),
          )
        },
        updateTower: (tower) => {
          setTowers((current) =>
            current.map((item, index) => (index === selectedTowerIndex ? tower : item)),
          )
        },
        setMirror: (patch) => setMirror((current) => ({ ...current, ...patch })),
        cloneMirror: () => {
          setTowers((current) =>
            current.map((tower, index) =>
              index === selectedTowerIndex
                ? cloneMirror(tower, mirror.referenceNumber, mirror)
                : tower,
            ),
          )
        },
      }}
      meta={{ selectedTower, selectedFloor }}
    >
      <StructureEditorSkeleton />
      <StructureEditorTowerTabs />
      <StructureEditorMirrorPanel />
      <StructureEditorFloorWorkspace />
      <StructureEditorSelectedUnit unit={selectedFloor?.units[0] ?? null} />
    </StructureEditorProvider>
  )
}

function clickSwitch(toggle: HTMLElement) {
  const checkbox =
    toggle.querySelector('input[type="checkbox"]') ?? toggle.parentElement?.querySelector('input[type="checkbox"]')

  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Switch sem input')
  }

  fireEvent.click(checkbox)
}

async function generateTower(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
  await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
  await user.click(screen.getByRole('button', { name: /2º pavimento/ }))
}

describe('StructureEditor', () => {
  it('generates a floor stack from the skeleton questions', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))

    expect(screen.getByLabelText('Qtd pavimentos')).toHaveValue(3)
    expect(screen.getByLabelText('Qtd subsolos')).toHaveValue(1)
    expect(screen.queryByLabelText('Unidades por andar')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Vagas por subsolo')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))

    expect(screen.getByRole('tab', { name: 'Torre A' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /4º pavimento/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /3º pavimento/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /2º pavimento/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Térreo/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Subsolo 1/ })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '201' })).toBeInTheDocument()
    expect(screen.queryByRole('cell', { name: '202' })).not.toBeInTheDocument()
    expect(screen.getByText(/Residencial · 1 unidade/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('edits the selected floor unit', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))
    await user.type(screen.getByLabelText('Área privativa 201 (m²)'), '50')
    await user.type(screen.getByLabelText('Dormitórios 201'), '2')

    expect(screen.getByLabelText('Área privativa 201 (m²)')).toHaveValue('50')
    expect(screen.getByLabelText('Dormitórios 201')).toHaveValue('2')
  })

  it('opens the remaining unit fields in the row', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(screen.queryByLabelText('Banheiros 201')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Detalhes 201' }))
    await user.type(screen.getByLabelText('Banheiros 201'), '2')

    expect(screen.getByLabelText('Banheiros 201')).toHaveValue('2')
    expect(screen.getByRole('button', { name: 'Ocultar 201' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('marks the edited floor as an exception', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))
    await user.type(screen.getByLabelText('Área privativa 201 (m²)'), '61')

    expect(screen.getByText(/Residencial · 1 unidade · exceção/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '3º pavimento' })).not.toHaveTextContent('Exceção')
  })

  it('clones the mirror floor without overwriting exceptions', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))
    await user.type(screen.getByLabelText('Área privativa 201 (m²)'), '50')

    await user.click(screen.getByRole('button', { name: /3º pavimento/ }))
    await user.type(screen.getByLabelText('Área privativa 301 (m²)'), '61')

    await user.click(screen.getByRole('button', { name: /^Clonar$/ }))

    expect(screen.getByText(/Residencial · 1 unidade · exceção/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4º pavimento' })).not.toHaveTextContent('Exceção')
    expect(screen.getByLabelText('Área privativa 301 (m²)')).toHaveValue('61')

    await user.click(screen.getByRole('button', { name: /4º pavimento/ }))
    expect(screen.getByLabelText('Área privativa 401 (m²)')).toHaveValue('50')
  })

  it('edits a garage floor unit like any other unit', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('button', { name: /Subsolo 1/ }))

    expect(screen.getByText(/Garagem · 1 unidade/)).toBeInTheDocument()
    expect(screen.getByLabelText('Dormitórios S1-01')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Área privativa S1-01 (m²)'), '12.5')
    await user.type(screen.getByLabelText('Dormitórios S1-01'), '1')
    await user.type(screen.getByLabelText('Valor-base INCC S1-01'), '45000')

    expect(screen.getByLabelText('Área privativa S1-01 (m²)')).toHaveValue('12.5')
    expect(screen.getByLabelText('Dormitórios S1-01')).toHaveValue('1')
    expect(screen.getByLabelText('Valor-base INCC S1-01')).toHaveValue('45000')
    expect(screen.getByText(/Garagem · 1 unidade · exceção/)).toBeInTheDocument()
  })

  it('selects another tower and floor in the stack', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)

    await user.click(screen.getByRole('button', { name: 'Esqueleto do prédio' }))
    await user.clear(screen.getByLabelText('Torres'))
    await user.type(screen.getByLabelText('Torres'), '2')
    await user.click(screen.getByRole('button', { name: 'Gerar esqueleto' }))
    await user.click(screen.getByRole('tab', { name: 'Torre B' }))
    await user.click(screen.getByRole('button', { name: /2º pavimento/ }))

    expect(screen.getByRole('tab', { name: 'Torre B' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('cell', { name: '201' })).toBeInTheDocument()
  })

  it('lets a residential floor select a basement as garage stock', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)
    await generateTower(user)

    const stock = screen.getByRole('group', { name: 'Vagas de garagem' })

    expect(stock).toHaveAttribute('data-garage-floor-numbers', '')
    expect(within(stock).getByRole('checkbox', { name: 'Térreo' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Estoques escolhidos' })).not.toBeInTheDocument()

    await user.click(within(stock).getByRole('checkbox', { name: 'Subsolo 1' }))

    expect(stock).toHaveAttribute('data-garage-floor-numbers', '-1')
    expect(within(stock).getByRole('checkbox', { name: 'Subsolo 1' })).toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Térreo' }))

    expect(screen.queryByRole('group', { name: 'Vagas de garagem' })).not.toBeInTheDocument()
    expect(screen.getByText('O hall ainda não tem unidades.')).toBeInTheDocument()
    expect(screen.queryByText('Hall não tem unidades privadas.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Subsolo 1' }))

    expect(screen.queryByRole('group', { name: 'Vagas de garagem' })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'Sem unidade de garagem' })).not.toBeInTheDocument()
  })

  it('shows sem vaga checked when the saved unit has no garage', async () => {
    const user = userEvent.setup()
    const [tower] = stacksFromBuilding({
      towers: [
        {
          id: 'tower-1',
          name: 'Torre A',
          sort_order: 0,
          floors: [
            { id: 'floor-0', tower_id: 'tower-1', number: 0, kind: 'hall' },
            { id: 'floor-2', tower_id: 'tower-1', number: 2, kind: 'residential' },
          ],
          units: [
            {
              id: 'unit-201',
              code: '201',
              floor: 2,
              role: 'habitable',
              no_garage: true,
              tower_id: 'tower-1',
              area_m2: '72.50',
              price: null,
              status: 'available',
            },
          ],
        },
      ],
      units: [],
    } as unknown as Building)

    render(<StructureEditorHarness initialTowers={[tower]} />)
    await user.click(screen.getByRole('button', { name: '2º pavimento' }))

    expect(screen.getByRole('switch', { name: 'Sem unidade de garagem' })).toBeChecked()
  })

  it('clears assigned spots when the unit is marked sem vaga', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)
    await generateTower(user)

    await user.click(within(screen.getByRole('group', { name: 'Vagas de garagem' })).getByRole('checkbox', { name: 'Subsolo 1' }))
    const attached = screen.getByRole('group', { name: 'Anexar vagas de garagem' })
    await user.click(within(attached).getByRole('button', { name: 'Vagas de Subsolo 1' }))
    await user.click(within(attached).getByRole('checkbox', { name: 'S1-01' }))

    expect(attached).toHaveAttribute('data-assigned-codes', 'S1-01')
    expect(within(attached).getByRole('checkbox', { name: 'S1-01' })).toBeChecked()

    clickSwitch(screen.getByRole('switch', { name: 'Sem unidade de garagem' }))

    expect(screen.getByRole('switch', { name: 'Sem unidade de garagem' })).toBeChecked()
    expect(screen.queryByRole('group', { name: 'Anexar vagas de garagem' })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'S1-01' })).not.toBeInTheDocument()
  })

  it('attaches a spot code that belongs to the selected stock', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)
    await generateTower(user)

    expect(screen.queryByRole('checkbox', { name: 'S1-01' })).not.toBeInTheDocument()

    await user.click(within(screen.getByRole('group', { name: 'Vagas de garagem' })).getByRole('checkbox', { name: 'Subsolo 1' }))
    const attached = screen.getByRole('group', { name: 'Anexar vagas de garagem' })
    expect(within(attached).queryByRole('checkbox', { name: 'S1-01' })).not.toBeInTheDocument()
    await user.click(within(attached).getByRole('button', { name: 'Vagas de Subsolo 1' }))
    await user.click(within(attached).getByRole('checkbox', { name: 'S1-01' }))

    expect(within(attached).getByRole('checkbox', { name: 'S1-01' })).toBeChecked()
    expect(attached).toHaveAttribute('data-assigned-codes', 'S1-01')
  })

  it('lists only stock floors in the restrict control', async () => {
    const user = userEvent.setup()
    render(<StructureEditorHarness />)
    await generateTower(user)

    const stock = screen.getByRole('group', { name: 'Vagas de garagem' })

    expect(within(stock).getByRole('checkbox', { name: 'Térreo' })).toBeInTheDocument()
    await user.click(within(stock).getByRole('checkbox', { name: 'Subsolo 1' }))

    const restrict = screen.getByLabelText('Restringir ao pavimento')
    const options = within(restrict).getAllByRole('option').map((option) => option.textContent)

    expect(options).toEqual(['Todas as vagas de garagem', 'Subsolo 1'])
    expect(within(restrict).queryByRole('option', { name: 'Térreo' })).not.toBeInTheDocument()
    expect(within(restrict).queryByRole('option', { name: '3º pavimento' })).not.toBeInTheDocument()
  })

  it('keeps a spot attached to another unit visible and disabled', async () => {
    const user = userEvent.setup()
    const towers = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 2,
      spotsPerBasement: 2,
    })
    const residential = towers[0]?.floors.find((floor) => floor.number === 2)

    if (!residential) {
      throw new Error('Pavimento residencial ausente')
    }

    residential.garageFloorNumbers = [-1]
    residential.units[1].assignedGarageCodes = ['S1-01']

    render(<StructureEditorHarness initialTowers={towers} />)
    await user.click(screen.getByRole('button', { name: '2º pavimento' }))

    const attached = screen.getByRole('group', { name: 'Anexar vagas de garagem' })
    await user.click(within(attached).getByRole('button', { name: 'Vagas de Subsolo 1' }))

    const taken = within(attached).getByRole('checkbox', { name: /S1-01/ })
    const free = within(attached).getByRole('checkbox', { name: 'S1-02' })

    expect(taken).toHaveAttribute('aria-disabled', 'true')
    expect(taken).toHaveAccessibleName('S1-01. 2º pavimento, unidade 202')
    expect(free).toBeEnabled()

    const trigger = taken.closest('[data-slot="tooltip-trigger"]')

    expect(trigger).not.toBeNull()
    await user.hover(trigger as HTMLElement)

    expect(await screen.findByText('2º pavimento, unidade 202')).toBeInTheDocument()
  })
})
