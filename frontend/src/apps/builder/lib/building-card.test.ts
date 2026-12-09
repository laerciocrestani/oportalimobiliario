import { describe, expect, it } from 'vitest'
import { buildingEditorPath, commercialFormLabel, newBuildingPath } from '@/apps/builder/lib/building-card'

describe('buildingEditorPath', () => {
  it('opens each commercial form on its own screen', () => {
    expect(buildingEditorPath({ id: 'casa-1', form: 'house' })).toBe('/buildings/casa-1/house')
    expect(buildingEditorPath({ id: 'sob-1', form: 'townhouse' })).toBe('/buildings/sob-1/townhouses')
    expect(buildingEditorPath({ id: 'gem-1', form: 'semi_detached' })).toBe('/buildings/gem-1/houses')
    expect(buildingEditorPath({ id: 'lot-1', form: 'subdivision' })).toBe('/buildings/lot-1/subdivision')
    expect(buildingEditorPath({ id: 'torre-1', form: 'vertical' })).toBe('/buildings/torre-1/edit')
  })

  it('opens the new-building menu on the route of each form', () => {
    expect(newBuildingPath('vertical')).toBe('/buildings/new')
    expect(newBuildingPath('subdivision')).toBe('/buildings/new/subdivision')
    expect(newBuildingPath('house')).toBe('/buildings/new/house')
    expect(newBuildingPath('townhouse')).toBe('/buildings/new/townhouses')
    expect(newBuildingPath('semi_detached')).toBe('/buildings/new/houses')
  })

  it('labels casa, sobrados and geminados from the form', () => {
    expect(commercialFormLabel('house')).toBe('Casa')
    expect(commercialFormLabel('townhouse')).toBe('Sobrados')
    expect(commercialFormLabel('semi_detached')).toBe('Geminados')
    expect(commercialFormLabel('vertical')).toBeNull()
    expect(commercialFormLabel('subdivision')).toBeNull()
  })
})
