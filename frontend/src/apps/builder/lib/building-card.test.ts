import { describe, expect, it } from 'vitest'
import { buildingEditorPath } from '@/apps/builder/lib/building-card'

describe('buildingEditorPath', () => {
  it('opens each commercial form on its own screen', () => {
    expect(buildingEditorPath({ id: 'casa-1', form: 'house' })).toBe('/buildings/casa-1/house')
    expect(buildingEditorPath({ id: 'sob-1', form: 'townhouse' })).toBe('/buildings/sob-1/townhouses')
    expect(buildingEditorPath({ id: 'gem-1', form: 'semi_detached' })).toBe('/buildings/gem-1/houses')
    expect(buildingEditorPath({ id: 'lot-1', form: 'subdivision' })).toBe('/buildings/lot-1/subdivision')
    expect(buildingEditorPath({ id: 'torre-1', form: 'vertical' })).toBe('/buildings/torre-1/edit')
  })
})
