import type { Vehicle } from '../api/types'

function publicImage(fileName: string) {
  return encodeURI(`/${fileName}`)
}

export const publicImages = {
  fleetLineup: publicImage('hero image.jfif'),
  g63: publicImage('G 63 Black edition.jfif'),
  landCruiser: publicImage('𝟐𝟎𝟏𝟗 𝐓𝐎𝐘𝐎𝐓𝐀 𝐋𝐀𝐍𝐃𝐂𝐑𝐔𝐈𝐒𝐄𝐑….jfif'),
  prado: publicImage('🎖️ TOYOTA PRADO 2018 V6.jfif'),
}

type VehicleImageSource = Pick<Vehicle, 'make' | 'model' | 'imageUrl'>

export function getVehicleImageUrl(vehicle: VehicleImageSource): string | undefined {
  if (vehicle.imageUrl) return vehicle.imageUrl

  const make = vehicle.make.trim().toLowerCase()
  const model = vehicle.model.trim().toLowerCase()

  if (make === 'toyota' && model.includes('land cruiser')) return publicImages.landCruiser
  if (make === 'toyota' && model.includes('prado')) return publicImages.prado
  if (make.includes('mercedes') && (model.includes('g 63') || model.includes('g63') || model.includes('g-class') || model.includes('g class'))) {
    return publicImages.g63
  }

  return undefined
}
