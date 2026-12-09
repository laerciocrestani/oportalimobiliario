import { describe, expect, it } from 'vitest'
import {
  appendTower,
  buildEntranceHall,
  buildSkeleton,
  cloneMirror,
  copyTowerFromPrevious,
  DEFAULT_SKELETON,
  floorPurposeOptions,
  isBelowEntranceHall,
  nextFloorNumber,
  normalizeFloorsBelowHall,
  addFloor,
  appendFloorUnit,
  floorUnitTypeOptions,
  resizeFloorUnits,
  removeFloor,
  setFloorKind,
  setFloorPurpose,
  setFloorUnitType,
  stacksFromBuilding,
  towerHasReference,
  markException,
  mirrorDraftFromTower,
  resetFloor,
  setReferenceFloor,
  structurePayload,
  unitCode,
  unitGridPayload,
  duplicateFloor,
  duplicateUnit,
  floorCharacteristics,
  pasteFloorCharacteristics,
  setFloorNotSellable,
  setUnitNotSellable,
  unitCharacteristics,
  unitIsNotSellable,
  type StackTower,
  type StackUnit,
} from '@/apps/builder/lib/floor-stack'
import type { Building } from '@/lib/api'

function withUnits(tower: StackTower, floorNumber: number, patch: Array<Partial<StackUnit>>): StackTower {
  return {
    ...tower,
    floors: tower.floors.map((floor) =>
      floor.number !== floorNumber
        ? floor
        : {
            ...floor,
            units: floor.units.map((unit, index) => ({ ...unit, ...patch[index] })),
          },
    ),
  }
}

function floor(tower: StackTower, number: number) {
  const found = tower.floors.find((item) => item.number === number)

  if (!found) {
    throw new Error(`Floor ${number} not found`)
  }

  return found
}

describe('floor-stack', () => {
  it('builds 101, V01, S1-01 and 201 codes from floor, position and role', () => {
    expect(unitCode(0, 1)).toBe('101')
    expect(unitCode(0, 2)).toBe('102')
    expect(unitCode(0, 1, 'garage')).toBe('V01')
    expect(unitCode(0, 2, 'garage')).toBe('V02')
    expect(unitCode(-1, 1)).toBe('S1-01')
    expect(unitCode(-1, 1, 'garage')).toBe('S1-01')
    expect(unitCode(-2, 3)).toBe('S2-03')
    expect(unitCode(2, 1)).toBe('201')
    expect(unitCode(2, 1, 'garage')).toBe('201')
    expect(unitCode(2, 3)).toBe('203')
    expect(unitCode(10, 1)).toBe('1001')
  })

  it('skips floor 1 and keeps floor 0 when moving between floors', () => {
    expect(nextFloorNumber(0, 1)).toBe(2)
    expect(nextFloorNumber(2, -1)).toBe(0)
    expect(nextFloorNumber(-1, 1)).toBe(0)
    expect(nextFloorNumber(2, 1)).toBe(3)
    expect(nextFloorNumber(0, -1)).toBe(-1)
    expect(nextFloorNumber(3, -1)).toBe(2)
  })

  it('starts with five floors, two basements and one unit per floor', () => {
    expect(DEFAULT_SKELETON).toMatchObject({
      floorsAbove: 5,
      basementCount: 2,
      unitsPerFloor: 1,
      spotsPerBasement: 1,
    })
  })

  it('builds a skeleton with garage basements, ground shops and residential floors', () => {
    const [tower] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 2,
      unitsPerFloor: 2,
      spotsPerBasement: 3,
    })

    expect(tower.name).toBe('Torre A')
    expect(tower.referenceFloor).toBe(2)
    expect(tower.floors.map((item) => [item.number, item.kind, item.customized, item.units.length])).toEqual([
      [-2, 'garage', false, 3],
      [-1, 'garage', false, 3],
      [0, 'hall', false, 0],
      [2, 'residential', false, 2],
      [3, 'residential', false, 2],
      [4, 'residential', false, 2],
    ])
    expect(tower.floors.map((item) => item.number)).not.toContain(1)
    expect(new Set(tower.floors.map((item) => item.number)).size).toBe(tower.floors.length)
    expect(floor(tower, 2).units.map((unit) => unit.code)).toEqual(['201', '202'])
    expect(floor(tower, 2).units[0]).toMatchObject({
      role: 'habitable',
      noGarage: false,
      garageFloorNumber: null,
      assignedGarageCodes: [],
    })
    expect(floor(tower, 2).garageFloorNumbers).toEqual([])
    expect(floor(tower, 0).units).toEqual([])
    expect(floor(tower, 0).garageFloorNumbers).toEqual([])
    expect(floor(tower, -1).units.map((unit) => unit.code)).toEqual(['S1-01', 'S1-02', 'S1-03'])
    expect(floor(tower, -1).units[0].role).toBe('garage')
  })

  it('puts the hall on 0, the next floor on 2, and leaves the reference empty without floors above', () => {
    const [tower] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 5,
      basementCount: 2,
      unitsPerFloor: 1,
    })

    expect(tower.referenceFloor).toBe(2)
    expect(tower.floors.map((item) => item.number)).toEqual([-2, -1, 0, 2, 3, 4, 5, 6])
    expect(floor(tower, 0)).toMatchObject({ kind: 'hall', units: [] })
    expect(floor(tower, 2).kind).toBe('residential')

    const [hallOnly] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 0,
      basementCount: 1,
      unitsPerFloor: 1,
    })

    expect(hallOnly.referenceFloor).toBeNull()
    expect(hallOnly.floors.map((item) => [item.number, item.kind])).toEqual([
      [-1, 'garage'],
      [0, 'hall'],
    ])
    expect(hallOnly.floors.map((item) => item.number)).not.toContain(1)
  })

  it('defaults the clone range to the remaining floors of the same kind', () => {
    const [tower] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 2,
      unitsPerFloor: 1,
    })

    expect(mirrorDraftFromTower(tower)).toEqual({
      referenceNumber: 2,
      direction: 'up',
      from: 3,
      to: 4,
    })
    expect(mirrorDraftFromTower({ ...tower, referenceFloor: -1 })).toEqual({
      referenceNumber: -1,
      direction: 'down',
      from: -2,
      to: -2,
    })
  })

  it('changes the model floor without copying units', () => {
    const tower = buildSkeleton({ towerCount: 1, floorsAbove: 2, basementCount: 0, unitsPerFloor: 1 })[0]
    const next = setReferenceFloor(tower, 2)

    expect(next.referenceFloor).toBe(2)
    expect(next.floors).toBe(tower.floors)
    expect(setReferenceFloor(tower, 9)).toBe(tower)
  })

  it('copies the previous tower with the next letter and new keys', () => {
    const source = buildSkeleton({ towerCount: 1, floorsAbove: 1, basementCount: 0, unitsPerFloor: 1 })[0]
    source.id = 'tower-1'
    source.name = 'Torre A'
    const [kept, copy] = copyTowerFromPrevious([source])

    expect(kept).toBe(source)
    expect(copy.name).toBe('Torre B')
    expect(copy.id).toBeUndefined()
    expect(copy.floors).toHaveLength(source.floors.length)
    expect(floor(copy, 2).units[0].key).not.toBe(floor(source, 2).units[0].key)
    expect(floor(copy, 2).units[0].code).toBe(floor(source, 2).units[0].code)
    expect(structurePayload([source, copy]).towers[0].id).toBe('tower-1')
    expect(structurePayload([source, copy]).towers[1].id).toBeUndefined()
    expect(towerHasReference([{ status: 'available' }])).toBe(false)
    expect(towerHasReference([{ status: 'sold' }])).toBe(true)
    expect(towerHasReference([{ status: 'available', reservation: { id: 1 } }])).toBe(true)
  })

  it('appends a named clone or a fresh tower from the skeleton', () => {
    const source = withUnits(
      buildSkeleton({ towerCount: 1, floorsAbove: 1, basementCount: 0, unitsPerFloor: 1 })[0],
      2,
      [{ areaM2: '88' }],
    )
    source.id = 'tower-1'
    source.name = 'Torre A'
    const sourceUnitKey = floor(source, 2).units[0].key

    const cloned = appendTower([source], { name: '  Torre Norte  ', source, skeleton: DEFAULT_SKELETON })

    expect(cloned).toHaveLength(2)
    expect(cloned[0]).toBe(source)
    expect(cloned[1].name).toBe('Torre Norte')
    expect(cloned[1].id).toBeUndefined()
    expect(floor(cloned[1], 2).units[0].areaM2).toBe('88')
    expect(floor(cloned[1], 2).units[0].key).not.toBe(sourceUnitKey)

    const fresh = appendTower([source], {
      name: 'Torre Sul',
      skeleton: { ...DEFAULT_SKELETON, floorsAbove: 2, basementCount: 0, unitsPerFloor: 1 },
    })

    expect(fresh[1].name).toBe('Torre Sul')
    expect(fresh[1].floors.map((item) => item.number)).toEqual([0, 2, 3])
    expect(floor(fresh[1], 2).units[0].areaM2).toBe('')

    const unchanged = [source]
    expect(appendTower(unchanged, { name: '   ', skeleton: DEFAULT_SKELETON })).toBe(unchanged)
  })

  it('duplicates a unit and inserts a copy of the floor above or below', () => {
    const [skeleton] = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 2, basementCount: 1, unitsPerFloor: 1 })
    const tower = withUnits(skeleton, 2, [{ areaM2: '41.41', bedrooms: '2' }])
    const source = floor(tower, 2).units[0]
    const duplicated = duplicateUnit(tower, 2, source.key)

    expect(floor(duplicated, 2).customized).toBe(true)
    expect(floor(duplicated, 2).units.map((unit) => [unit.code, unit.areaM2, unit.bedrooms])).toEqual([
      ['201', '41.41', '2'],
      ['202', '41.41', '2'],
    ])
    expect(floor(duplicated, 2).units[1].key).not.toBe(source.key)

    const withSpots = withUnits(tower, 2, [
      { garageFloorNumber: -1, assignedGarageCodes: ['S1-01'], areaM2: '41.41', bedrooms: '2' },
    ])
    const copy = duplicateUnit(withSpots, 2, floor(withSpots, 2).units[0].key).floors
      .find((item) => item.number === 2)
      ?.units[1]

    expect(copy).toMatchObject({
      code: '202',
      areaM2: '41.41',
      bedrooms: '2',
      garageFloorNumber: null,
      assignedGarageCodes: [],
    })
    expect(floor(withSpots, 2).units[0]).toMatchObject({
      garageFloorNumber: -1,
      assignedGarageCodes: ['S1-01'],
    })

    const above = duplicateFloor(tower, 2, 'above')

    expect(above.floors.map((item) => item.number)).toEqual([-1, 0, 2, 3, 4])
    expect(floor(above, 3).units[0]).toMatchObject({ code: '301', areaM2: '41.41' })
    expect(floor(above, 2).units[0].code).toBe('201')
    expect(above.referenceFloor).toBe(2)

    const below = duplicateFloor(tower, 2, 'below')

    expect(below.floors.map((item) => item.number)).toEqual([-1, 0, 2, 3, 4])
    expect(floor(below, 2).units[0]).toMatchObject({ code: '201', areaM2: '41.41' })
    expect(floor(below, 3).units[0].code).toBe('301')
    expect(below.referenceFloor).toBe(3)

    const deeper = duplicateFloor(tower, -1, 'below')

    expect(deeper.floors.map((item) => item.number)).toEqual([-2, -1, 0, 2, 3])
    expect(floor(deeper, -2).kind).toBe('garage')
    expect(floor(deeper, -2).units[0].code).toBe('S2-01')
  })

  it('adds a shop and a spot on the hall with separate sequences', () => {
    const [tower] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 1,
    })

    expect(resizeFloorUnits(tower, 0, 2)).toBe(tower)
    expect(appendFloorUnit(tower, 2, 'habitable')).toBe(tower)

    const withShop = appendFloorUnit(tower, 0, 'habitable')
    const withSpot = appendFloorUnit(withShop, 0, 'garage')
    const secondShop = appendFloorUnit(withSpot, 0, 'habitable')

    expect(floor(secondShop, 0).units.map((unit) => [unit.code, unit.role])).toEqual([
      ['101', 'habitable'],
      ['V01', 'garage'],
      ['102', 'habitable'],
    ])

    const spot = floor(withSpot, 0).units[1]
    spot.areaM2 = '12'
    const duplicated = duplicateUnit(withSpot, 0, spot.key)

    expect(floor(duplicated, 0).units.map((unit) => [unit.code, unit.role, unit.areaM2])).toEqual([
      ['101', 'habitable', ''],
      ['V01', 'garage', '12'],
      ['V02', 'garage', '12'],
    ])
  })

  it('copies every unit characteristic and keeps identity out of the clipboard', () => {
    const [skeleton] = buildSkeleton({ ...DEFAULT_SKELETON, towerCount: 1, floorsAbove: 1, basementCount: 0, unitsPerFloor: 1 })
    const source = {
      ...floor(skeleton, 2).units[0],
      areaM2: '41.41',
      bedrooms: '2',
      status: 'available',
      futureField: 'varanda',
    }
    const copied = unitCharacteristics(source)

    expect(copied).toMatchObject({ areaM2: '41.41', bedrooms: '2', futureField: 'varanda' })
    expect(copied).not.toHaveProperty('key')
    expect(copied).not.toHaveProperty('code')
    expect(copied).not.toHaveProperty('status')
  })

  it('pastes a floor purpose and its units onto another floor with new codes', () => {
    const [skeleton] = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 2,
      basementCount: 1,
      unitsPerFloor: 1,
    })
    const sourceTower = withUnits(skeleton, 2, [{ areaM2: '41.41', bedrooms: '2', status: 'sold' }])
    const source = floor(sourceTower, 2)
    source.kind = 'commercial'
    source.unitType = 'store'
    source.garageFloorNumbers = [-1]
    const copied = floorCharacteristics(source)
    const pasted = pasteFloorCharacteristics(sourceTower, 3, copied)
    const target = floor(pasted, 3)

    expect(copied.units[0]).not.toHaveProperty('key')
    expect(copied.units[0]).not.toHaveProperty('code')
    expect(copied.units[0]).not.toHaveProperty('status')
    expect(target).toMatchObject({
      kind: 'commercial',
      unitType: 'store',
      garageFloorNumbers: [-1],
      customized: true,
      notSellable: false,
    })
    expect(target.units[0]).toMatchObject({ code: '301', areaM2: '41.41', bedrooms: '2' })
    expect(target.units[0]).not.toHaveProperty('status')
    expect(target.units[0].key).not.toBe(source.units[0].key)
    expect(floor(pasted, 2).units[0]).toMatchObject({ code: '201', areaM2: '41.41', status: 'sold' })
    expect(floor(pasteFloorCharacteristics(sourceTower, -1, copied), -1).kind).toBe('garage')
    expect(floor(pasteFloorCharacteristics(sourceTower, -1, copied), -1).units[0].code).toBe('S1-01')
  })

  it('keeps a non-sellable floor out of sale and copies that flag onto its units', () => {
    const [skeleton] = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 2,
      basementCount: 1,
      unitsPerFloor: 2,
    })
    const markedFloor = setFloorNotSellable(skeleton, 2, true)
    const floorTwo = floor(markedFloor, 2)
    const spot = floor(skeleton, -1).units[0]

    expect(floorTwo.notSellable).toBe(true)
    expect(floorTwo.units.every((unit) => unitIsNotSellable(floorTwo, unit))).toBe(true)

    const withSpot = setUnitNotSellable(skeleton, -1, spot.key, true)
    const basement = floor(withSpot, -1)

    expect(basement.notSellable).not.toBe(true)
    expect(unitIsNotSellable(basement, basement.units[0])).toBe(true)

    const habitable = floor(skeleton, 2)
    const withUnit = setUnitNotSellable(skeleton, 2, habitable.units[0].key, true)
    const partial = floor(withUnit, 2)

    expect(unitIsNotSellable(partial, partial.units[0])).toBe(true)
    expect(unitIsNotSellable(partial, partial.units[1])).toBe(false)
    expect(setUnitNotSellable(markedFloor, 2, floorTwo.units[0].key, false)).toBe(markedFloor)

    const restored = setFloorNotSellable(markedFloor, 2, false)
    const sellableAgain = floor(restored, 2)

    expect(sellableAgain.notSellable).toBe(false)
    expect(sellableAgain.units.every((unit) => unitIsNotSellable(sellableAgain, unit))).toBe(false)
  })

  it('keeps the hall comparison and offers purpose by category above floor 1', () => {
    const floors = [
      { number: -2, kind: 'garage' as const },
      { number: -1, kind: 'residential' as const },
      { number: 0, kind: 'hall' as const },
      { number: 2, kind: 'residential' as const },
      { number: 3, kind: 'commercial' as const },
    ]

    expect(isBelowEntranceHall(-1, floors)).toBe(true)
    expect(isBelowEntranceHall(0, floors)).toBe(false)
    expect(isBelowEntranceHall(2, floors)).toBe(false)
    expect(isBelowEntranceHall(-1, [{ number: 0, kind: 'hall' }])).toBe(true)
    expect(isBelowEntranceHall(1, [{ number: 0, kind: 'hall' }])).toBe(false)
    expect(isBelowEntranceHall(0, [{ number: 0, kind: 'commercial' }, { number: 2, kind: 'residential' }])).toBe(false)
    expect(isBelowEntranceHall(0, [{ number: 1, kind: 'hall' }])).toBe(true)
    expect(isBelowEntranceHall(1, [{ number: 1, kind: 'hall' }])).toBe(false)
    expect(floorPurposeOptions(-1, floors)).toEqual([])
    expect(floorPurposeOptions(-2, floors, 'residential')).toEqual([])
    expect(floorPurposeOptions(0, floors)).toEqual([])
    expect(floorPurposeOptions(0, floors, 'commercial')).toEqual([])
    expect(floorPurposeOptions(1, floors)).toEqual([])
    expect(floorPurposeOptions(1, [{ number: 1, kind: 'residential' }], 'mixed')).toEqual([])
    expect(floorPurposeOptions(2, floors)).toEqual(['residential', 'commercial', 'garage'])
    expect(floorPurposeOptions(3, floors, 'mixed')).toEqual(['residential', 'commercial', 'garage'])
    expect(floorPurposeOptions(2, floors, 'residential')).toEqual(['residential', 'garage'])
    expect(floorPurposeOptions(2, floors, 'commercial')).toEqual(['commercial', 'garage'])
    expect(floorPurposeOptions(4, [], 'residential')).not.toContain('commercial')
    expect(floorPurposeOptions(4, [], 'commercial')).not.toContain('residential')
  })

  it('does not rewrite the kind of floors below the hall', () => {
    const [skeleton] = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 1,
    })
    const residentialBasement = {
      ...skeleton,
      floors: skeleton.floors.map((item) =>
        item.number === -1 ? { ...item, kind: 'residential' as const, unitType: 'apartment' as const } : item,
      ),
    }

    const normalized = normalizeFloorsBelowHall(residentialBasement)

    expect(normalized).toBe(residentialBasement)
    expect(floor(normalized, -1)).toMatchObject({ kind: 'residential', unitType: 'apartment' })
    expect(floor(normalized, -1).units[0].code).toBe('S1-01')
    expect(floor(normalized, 0).kind).toBe('hall')
    expect(floor(normalized, 2).kind).toBe('residential')
    expect(normalizeFloorsBelowHall(normalized)).toBe(normalized)
    expect(setFloorPurpose(residentialBasement, -1, 'commercial')).toBe(residentialBasement)
    expect(floor(setFloorPurpose(residentialBasement, -1, 'commercial'), -1).kind).toBe('residential')
  })

  it('builds a tower with only the entrance hall on floor 0', () => {
    const tower = buildEntranceHall()

    expect(tower.name).toBe('Torre A')
    expect(tower.id).toBeUndefined()
    expect(tower.referenceFloor).toBeNull()
    expect(tower.floors).toEqual([
      {
        number: 0,
        kind: 'hall',
        unitType: null,
        customized: false,
        garageFloorNumbers: [],
        units: [],
      },
    ])
  })

  it('adds floor 2 above the hall and refuses to remove floor 0', () => {
    const hall = buildEntranceHall()
    const above = addFloor(hall, 'above')

    expect(above.floors.map((item) => [item.number, item.kind])).toEqual([
      [0, 'hall'],
      [2, 'residential'],
    ])
    expect(above.floors.map((item) => item.number)).not.toContain(1)
    expect(floor(above, 2).units[0]).toMatchObject({ code: '201', role: 'habitable' })
    expect(removeFloor(above, 0)).toBe(above)

    const removed = removeFloor(above, 2)

    expect(removed.floors.map((item) => item.number)).toEqual([0])
    expect(removeFloor(removed, 0)).toBe(removed)

    const [sample] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 0,
      unitsPerFloor: 2,
    })
    const extended = addFloor(sample, 'above')

    expect(extended.floors.map((item) => item.number)).toEqual([0, 2, 3])
    expect(floor(extended, 3).kind).toBe('residential')
    expect(floor(extended, 3).units.map((unit) => unit.code)).toEqual(['301', '302'])

    const withBasement = addFloor(hall, 'basement')

    expect(removeFloor(withBasement, -1).floors.map((item) => item.number)).toEqual([0])
    expect(floor(setFloorKind(hall, 0, 'garage'), 0).units[0]).toMatchObject({ code: 'V01', role: 'garage' })
  })

  it('clones the mirror floor to a range above without touching other kinds', () => {
    const source = withUnits(
      buildSkeleton({ towerCount: 1, floorsAbove: 4, basementCount: 1, unitsPerFloor: 2 })[0],
      2,
      [
        { areaM2: '50', bedrooms: '2', bathrooms: '1', priceBase: '320000', priceCompetence: '2026-08' },
        { areaM2: '44.9', bedrooms: '1', bathrooms: '1', priceBase: '280000', priceCompetence: '2026-08' },
      ],
    )
    const cloned = cloneMirror(source, 2, { direction: 'up', from: 3, to: 5 })

    expect(cloned.referenceFloor).toBe(2)
    expect(floor(cloned, 3).units.map((unit) => [unit.code, unit.areaM2, unit.bedrooms])).toEqual([
      ['301', '50', '2'],
      ['302', '44.9', '1'],
    ])
    expect(floor(cloned, 5).units.map((unit) => unit.code)).toEqual(['501', '502'])
    expect(floor(cloned, 0).units).toEqual([])
    expect(floor(cloned, -1).units.map((unit) => unit.code)).toEqual(['S1-01', 'S1-02'])
    expect(floor(source, 3).units[0].areaM2).toBe('')
  })

  it('clones the mirror floor to a range below', () => {
    const source = withUnits(
      buildSkeleton({ towerCount: 1, floorsAbove: 4, basementCount: 0, unitsPerFloor: 1 })[0],
      5,
      [{ areaM2: '72.5', bedrooms: '3', bathrooms: '2' }],
    )
    const cloned = cloneMirror(source, 5, { direction: 'down', from: 3, to: 4 })

    expect(floor(cloned, 4).units[0]).toMatchObject({ code: '401', areaM2: '72.5', bedrooms: '3' })
    expect(floor(cloned, 3).units[0]).toMatchObject({ code: '301', areaM2: '72.5' })
    expect(floor(cloned, 2).units[0].areaM2).toBe('')
  })

  it('preserves customized floors when recloning the same range', () => {
    const source = withUnits(
      buildSkeleton({ towerCount: 1, floorsAbove: 3, basementCount: 0, unitsPerFloor: 1 })[0],
      2,
      [{ areaM2: '50' }],
    )
    const first = cloneMirror(source, 2, { direction: 'up', from: 3, to: 4 })
    const exceptional = markException(
      withUnits(first, 3, [{ areaM2: '61', bedrooms: '3' }]),
      3,
    )
    const recloned = cloneMirror(
      withUnits(exceptional, 2, [{ areaM2: '55' }]),
      2,
      { direction: 'up', from: 3, to: 4 },
    )

    expect(floor(recloned, 3)).toMatchObject({ customized: true })
    expect(floor(recloned, 3).units[0]).toMatchObject({ code: '301', areaM2: '61', bedrooms: '3' })
    expect(floor(recloned, 4).customized).toBe(false)
    expect(floor(recloned, 4).units[0]).toMatchObject({ code: '401', areaM2: '55' })
  })

  it('clones garage floors between negative numbers', () => {
    const source = withUnits(
      buildSkeleton({
        towerCount: 1,
        floorsAbove: 1,
        basementCount: 3,
        unitsPerFloor: 1,
        spotsPerBasement: 2,
      })[0],
      -1,
      [
        { areaM2: '12.5', priceBase: '45000', priceCompetence: '2026-08' },
        { areaM2: '13', priceBase: '47000', priceCompetence: '2026-08' },
      ],
    )
    const cloned = cloneMirror(source, -1, { direction: 'down', from: -3, to: -2 })

    expect(floor(cloned, -2).units.map((unit) => [unit.code, unit.areaM2, unit.priceBase])).toEqual([
      ['S2-01', '12.5', '45000'],
      ['S2-02', '13', '47000'],
    ])
    expect(floor(cloned, -3).units[0].code).toBe('S3-01')
    expect(floor(cloned, 2).units[0].areaM2).toBe('')
  })

  it('resets an exception by reapplying the reference floor', () => {
    const source = withUnits(
      buildSkeleton({ towerCount: 1, floorsAbove: 2, basementCount: 0, unitsPerFloor: 1 })[0],
      2,
      [{ areaM2: '50', bedrooms: '2' }],
    )
    const cloned = cloneMirror(source, 2, { direction: 'up', from: 3, to: 3 })
    const exceptional = markException(withUnits(cloned, 3, [{ areaM2: '90' }]), 3)
    const reset = resetFloor(exceptional, 3)

    expect(floor(reset, 3).customized).toBe(false)
    expect(floor(reset, 3).units[0]).toMatchObject({ code: '301', areaM2: '50', bedrooms: '2' })
  })

  it('keeps a hall floor empty when the building has no units there', () => {
    const [tower] = stacksFromBuilding({
      towers: [
        {
          id: 'tower-1',
          name: 'Torre A',
          sort_order: 0,
          floors: [
            { id: 'floor-0', tower_id: 'tower-1', number: 0, kind: 'hall' },
            { id: 'floor-1', tower_id: 'tower-1', number: 1, kind: 'residential' },
          ],
          units: [
            {
              id: 'unit-1',
              code: '101',
              floor: 1,
              tower_id: 'tower-1',
              area_m2: null,
              price: null,
              status: 'available',
            },
          ],
        },
      ],
      units: [],
    } as unknown as Building)

    expect(tower.floors.find((item) => item.number === 0)?.units).toEqual([])
    expect(tower.floors.find((item) => item.number === 0)?.garageFloorNumbers).toEqual([])
    expect(tower.floors.find((item) => item.number === 1)?.units[0]).toMatchObject({
      code: '101',
      role: 'habitable',
      noGarage: false,
      garageFloorNumber: null,
      assignedGarageCodes: [],
    })
  })

  it('keeps sem vaga, the predefined spot and the garage stock when a saved building is loaded and sent again', () => {
    const [tower] = stacksFromBuilding({
      towers: [
        {
          id: 'tower-1',
          name: 'Torre A',
          sort_order: 0,
          floors: [
            { id: 'floor-s1', tower_id: 'tower-1', number: -1, kind: 'garage' },
            { id: 'floor-0', tower_id: 'tower-1', number: 0, kind: 'hall' },
            {
              id: 'floor-2',
              tower_id: 'tower-1',
              number: 2,
              kind: 'residential',
              garage_floor_numbers: [-1],
            },
          ],
          units: [
            {
              id: 'unit-201',
              code: '201',
              floor: 2,
              role: 'habitable',
              no_garage: true,
              garage_floor_id: 'floor-s1',
              assigned_garage_units: [{ id: 'spot-1', code: 'S1-01' }],
              tower_id: 'tower-1',
              area_m2: '72.50',
              price: '400000',
              bedrooms: 2,
              status: 'available',
            },
            {
              id: 'spot-1',
              code: 'S1-01',
              floor: -1,
              role: 'garage',
              tower_id: 'tower-1',
              area_m2: '12',
              price: '30000',
              status: 'available',
            },
          ],
        },
      ],
      units: [],
    } as unknown as Building)

    const unit = tower.floors.find((item) => item.number === 2)?.units[0]
    const floor = tower.floors.find((item) => item.number === 2)

    expect(unit).toMatchObject({
      code: '201',
      noGarage: true,
      garageFloorNumber: -1,
      assignedGarageCodes: ['S1-01'],
    })
    expect(floor?.garageFloorNumbers).toEqual([-1])
    expect(unitGridPayload([tower]).towers[0]?.floors.find((item) => item.number === 2)?.units[0]).toMatchObject({
      code: '201',
      no_garage: true,
      garage_floor_number: -1,
      assigned_garage_codes: ['S1-01'],
      private_area_m2: 72.5,
      bedrooms: 2,
    })
    expect(structurePayload([tower]).towers[0]?.floors?.find((item) => item.number === 2)?.garage_floor_numbers).toEqual([-1])
  })

  it('keeps garage spots on the residential hall so the grid can be saved', () => {
    const [tower] = stacksFromBuilding({
      category: 'residential',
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
              id: 'spot-1',
              code: 'V01',
              floor: 0,
              role: 'garage',
              tower_id: 'tower-1',
              area_m2: '12',
              price: '32000',
              status: 'available',
            },
          ],
        },
      ],
      units: [],
    } as unknown as Building)

    expect(tower.floors.find((item) => item.number === 0)?.units[0]).toMatchObject({
      code: 'V01',
      role: 'garage',
    })
    expect(unitGridPayload([tower]).towers[0]?.floors.find((item) => item.number === 0)?.units[0]).toMatchObject({
      code: 'V01',
      role: 'garage',
    })
  })

  it('keeps sem vaga when a saved building is loaded and sent again', () => {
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
              price: '400000',
              bedrooms: 2,
              status: 'available',
            },
          ],
        },
      ],
      units: [],
    } as unknown as Building)

    expect(tower.floors.find((item) => item.number === 2)?.units[0]).toMatchObject({
      code: '201',
      noGarage: true,
    })
    expect(unitGridPayload([tower]).towers[0]?.floors.find((item) => item.number === 2)?.units[0]).toMatchObject({
      code: '201',
      no_garage: true,
      private_area_m2: 72.5,
      bedrooms: 2,
    })
  })

  it('builds structure and unit-grid payloads compatible with the API', () => {
    const [draft] = buildSkeleton({
      towerCount: 1,
      floorsAbove: 1,
      basementCount: 1,
      unitsPerFloor: 1,
      spotsPerBasement: 1,
    })
    const filled = withUnits(
      withUnits(draft, 2, [{ areaM2: '38', bedrooms: '0', bathrooms: '1', priceBase: '210000' }]),
      -1,
      [{ areaM2: '12.5', priceBase: '45000', priceCompetence: '2026-08' }],
    )
    const tower: StackTower = {
      ...filled,
      id: '10',
      referenceFloor: 2,
      floors: filled.floors.map((item) =>
        item.number === 2
          ? {
              ...item,
              garageFloorNumbers: [-1, 0],
              units: item.units.map((unit) => ({
                ...unit,
                garageFloorNumber: -1,
                assignedGarageCodes: ['S1-01'],
              })),
            }
          : item,
      ),
    }

    expect(structurePayload([tower])).toEqual({
      towers: [
        {
          id: '10',
          name: 'Torre A',
          reference_floor: 2,
          floors: [
            { number: -1, kind: 'garage', unit_type: null, not_sellable: false, garage_floor_numbers: [] },
            { number: 0, kind: 'hall', unit_type: null, not_sellable: false, garage_floor_numbers: [] },
            { number: 2, kind: 'residential', unit_type: 'apartment', not_sellable: false, garage_floor_numbers: [-1, 0] },
          ],
        },
      ],
    })
    expect(unitGridPayload([tower])).toEqual({
      towers: [
        {
          id: '10',
          reference_floor: 2,
          floors: [
            {
              number: -1,
              kind: 'garage',
              unit_type: null,
              customized: false,
              not_sellable: false,
              units: [
                {
                  code: 'S1-01',
                  role: 'garage',
                  no_garage: false,
                  not_sellable: false,
                  garage_floor_number: null,
                  assigned_garage_codes: [],
                  private_area_m2: 12.5,
                  bedrooms: null,
                  bathrooms: null,
                  suites: null,
                  powder_rooms: null,
                  balconies: null,
                  price_base: 45000,
                  price_competence: '2026-08-01',
                  property_position: null,
                  solar_position: null,
                  sun_period: null,
                  ceiling_type: null,
                  opening_type: null,
                  flooring_type: null,
                },
              ],
            },
            {
              number: 0,
              kind: 'hall',
              unit_type: null,
              customized: false,
              not_sellable: false,
              units: [],
            },
            {
              number: 2,
              kind: 'residential',
              unit_type: 'apartment',
              customized: false,
              not_sellable: false,
              units: [
                {
                  code: '201',
                  role: 'habitable',
                  no_garage: false,
                  not_sellable: false,
                  garage_floor_number: -1,
                  assigned_garage_codes: ['S1-01'],
                  private_area_m2: 38,
                  bedrooms: 0,
                  bathrooms: 1,
                  suites: null,
                  powder_rooms: null,
                  balconies: null,
                  price_base: 210000,
                  price_competence: null,
                  property_position: null,
                  solar_position: null,
                  sun_period: null,
                  ceiling_type: null,
                  opening_type: null,
                  flooring_type: null,
                },
              ],
            },
          ],
        },
      ],
    })
  })

  it('offers every residential type above the hall and keeps duplex when a floor is added', () => {
    const [tower] = buildSkeleton({
      ...DEFAULT_SKELETON,
      towerCount: 1,
      floorsAbove: 3,
      basementCount: 1,
      unitsPerFloor: 1,
    })

    expect(floorUnitTypeOptions('residential', 2, tower.floors)).toEqual([
      'penthouse',
      'duplex',
      'triplex',
      'garden',
      'loft',
      'studio',
      'flat',
      'apartment',
    ])
    expect(floorUnitTypeOptions('hall', 0, tower.floors)).toEqual([])
    expect(floorUnitTypeOptions('garage', -1, tower.floors)).toEqual([])
    expect(floorUnitTypeOptions('commercial', 0, tower.floors)).toEqual(['store'])

    const withDuplex = setFloorUnitType(tower, 2, 'duplex')

    expect(floor(withDuplex, 2).unitType).toBe('duplex')
    expect(floor(addFloor(withDuplex, 'above'), 2).unitType).toBe('duplex')
    expect(floor(setFloorUnitType(tower, -1, 'duplex'), -1).unitType).not.toBe('duplex')
  })
})
