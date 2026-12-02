import { describe, expect, it } from 'vitest'
import { getVehicleImageUrl, publicImages } from './vehicleImages'

describe('getVehicleImageUrl', () => {
  it('uses the matching local photo for supported vehicle models', () => {
    expect(getVehicleImageUrl({ make: 'Toyota', model: 'Land Cruiser V8' })).toBe(publicImages.landCruiser)
    expect(getVehicleImageUrl({ make: 'TOYOTA', model: 'Prado TX' })).toBe(publicImages.prado)
    expect(getVehicleImageUrl({ make: 'Mercedes-Benz', model: 'AMG G 63' })).toBe(publicImages.g63)
  })

  it('prefers uploaded images and leaves unsupported models without a fallback', () => {
    expect(getVehicleImageUrl({ make: 'Toyota', model: 'Prado TX', imageUrl: 'https://cdn.example/prado.jpg' }))
      .toBe('https://cdn.example/prado.jpg')
    expect(getVehicleImageUrl({ make: 'Toyota', model: 'Corolla' })).toBeUndefined()
  })
})
