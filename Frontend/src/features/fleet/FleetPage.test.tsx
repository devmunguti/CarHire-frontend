import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MaintenanceWindow, Vehicle } from '../../api/types'
import { FleetPage } from './FleetPage'

const mocks = vi.hoisted(() => ({
  createMaintenance: vi.fn(),
  createVehicle: vi.fn(),
  deleteMaintenance: vi.fn(),
  updateMaintenance: vi.fn(),
  updateVehicle: vi.fn(),
  uploadVehicleGalleryImage: vi.fn(),
  uploadVehicleImage: vi.fn(),
}))

vi.mock('../../hooks/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'manager-1', role: 'manager' } }),
}))

vi.mock('../../api/queries', () => ({
  useVehicles: () => ({ data: [vehicle], isLoading: false, isError: false, refetch: vi.fn() }),
  useMaintenanceWindows: () => ({ data: [windowFixture], isLoading: false, isError: false, refetch: vi.fn() }),
  useCreateVehicle: () => ({ mutateAsync: mocks.createVehicle, isPending: false }),
  useUpdateVehicle: () => ({ mutateAsync: mocks.updateVehicle, isPending: false }),
  useUploadVehicleGalleryImage: () => ({ mutateAsync: mocks.uploadVehicleGalleryImage, isPending: false }),
  useUploadVehicleImage: () => ({ mutateAsync: mocks.uploadVehicleImage, isPending: false }),
  useCreateMaintenanceWindow: () => ({ mutateAsync: mocks.createMaintenance, isPending: false }),
  useUpdateMaintenanceWindow: () => ({ mutateAsync: mocks.updateMaintenance, isPending: false }),
  useDeleteMaintenanceWindow: () => ({ mutateAsync: mocks.deleteMaintenance, isPending: false }),
}))

vi.mock('../../api/client', () => ({
  ApiError: class ApiError extends Error {},
}))

const vehicle: Vehicle = {
  id: 'vehicle-1',
  make: 'Toyota',
  model: 'Prado TX',
  category: 'SUV',
  year: 2023,
  registration: 'KDA 101A',
  seats: 7,
  transmission: 'automatic',
  ratePerDay: 18000,
  status: 'available',
}

const windowFixture: MaintenanceWindow = {
  id: 'maintenance-1',
  vehicleId: vehicle.id,
  startAt: '2026-11-24T06:00:00.000Z',
  endAt: '2026-11-24T12:00:00.000Z',
  reason: 'Scheduled service',
}

describe('FleetPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createVehicle.mockResolvedValue(vehicle)
    mocks.updateVehicle.mockResolvedValue(vehicle)
    mocks.uploadVehicleGalleryImage.mockResolvedValue(vehicle)
    mocks.uploadVehicleImage.mockResolvedValue(vehicle)
    mocks.createMaintenance.mockResolvedValue(windowFixture)
    mocks.updateMaintenance.mockResolvedValue(windowFixture)
    mocks.deleteMaintenance.mockResolvedValue({ deleted: true })
  })

  it('loads API-backed fleet and maintenance records and edits a vehicle', async () => {
    render(<FleetPage />)

    expect(screen.getByText('KDA 101A')).toBeInTheDocument()
    expect(screen.getByText('Scheduled service')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit KDA 101A' }))
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'Land Cruiser' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    await waitFor(() => expect(mocks.updateVehicle).toHaveBeenCalledWith({
      id: vehicle.id,
      request: expect.objectContaining({ model: 'Land Cruiser' }),
    }))
  })

  it('creates a vehicle and changes its operator-set status', async () => {
    render(<FleetPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }))
    fireEvent.change(screen.getByLabelText('Make'), { target: { value: 'Honda' } })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'Fit' } })
    fireEvent.change(screen.getByLabelText('Registration'), { target: { value: 'KDF 654A' } })
    fireEvent.change(screen.getByLabelText('Daily rate (KES)'), { target: { value: '6500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    await waitFor(() => expect(mocks.createVehicle).toHaveBeenCalledWith(expect.objectContaining({
      make: 'Honda',
      model: 'Fit',
      registration: 'KDF 654A',
    })))

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for KDA 101A' }), { target: { value: 'maintenance' } })
    await waitFor(() => expect(mocks.updateVehicle).toHaveBeenCalledWith({
      id: vehicle.id,
      request: { status: 'maintenance' },
    }))
  })

  it('uploads a selected image for the vehicle and refreshes the fleet record', async () => {
    render(<FleetPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit KDA 101A' }))
    const image = new File([new Uint8Array([1, 2, 3])], 'prado.webp', { type: 'image/webp' })
    fireEvent.change(screen.getByLabelText('Vehicle image'), { target: { files: [image] } })
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    await waitFor(() => expect(mocks.uploadVehicleImage).toHaveBeenCalledWith({
      id: vehicle.id,
      file: image,
    }))
    expect(await screen.findByText('Vehicle details updated.')).toBeVisible()
  })

  it('uploads selected exterior, interior, and rear photos to their matching views', async () => {
    render(<FleetPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit KDA 101A' }))
    const exterior = new File([new Uint8Array([1])], 'exterior.webp', { type: 'image/webp' })
    const interior = new File([new Uint8Array([2])], 'interior.jpg', { type: 'image/jpeg' })
    const rear = new File([new Uint8Array([3])], 'rear.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Exterior photo'), { target: { files: [exterior] } })
    fireEvent.change(screen.getByLabelText('Interior photo'), { target: { files: [interior] } })
    fireEvent.change(screen.getByLabelText('Rear photo'), { target: { files: [rear] } })
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    await waitFor(() => {
      expect(mocks.uploadVehicleGalleryImage).toHaveBeenNthCalledWith(1, {
        id: vehicle.id,
        view: 'exterior',
        file: exterior,
      })
      expect(mocks.uploadVehicleGalleryImage).toHaveBeenNthCalledWith(2, {
        id: vehicle.id,
        view: 'interior',
        file: interior,
      })
      expect(mocks.uploadVehicleGalleryImage).toHaveBeenNthCalledWith(3, {
        id: vehicle.id,
        view: 'rear',
        file: rear,
      })
    })
    expect(await screen.findByText('Vehicle details updated.')).toBeVisible()
  })

  it('retries a failed gallery upload without duplicating the vehicle or re-uploading completed views', async () => {
    mocks.uploadVehicleGalleryImage
      .mockResolvedValueOnce(vehicle)
      .mockRejectedValueOnce(new Error('Interior upload failed'))
      .mockResolvedValueOnce(vehicle)
    render(<FleetPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }))
    fireEvent.change(screen.getByLabelText('Make'), { target: { value: 'Honda' } })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'Fit' } })
    fireEvent.change(screen.getByLabelText('Registration'), { target: { value: 'KDF 654A' } })
    fireEvent.change(screen.getByLabelText('Daily rate (KES)'), { target: { value: '6500' } })
    const exterior = new File([new Uint8Array([1])], 'exterior.webp', { type: 'image/webp' })
    const interior = new File([new Uint8Array([2])], 'interior.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByLabelText('Exterior photo'), { target: { files: [exterior] } })
    fireEvent.change(screen.getByLabelText('Interior photo'), { target: { files: [interior] } })
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/one or more images could not be uploaded/i)
    fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

    await waitFor(() => expect(mocks.uploadVehicleGalleryImage).toHaveBeenCalledTimes(3))
    expect(mocks.createVehicle).toHaveBeenCalledTimes(1)
    expect(mocks.updateVehicle).toHaveBeenCalledTimes(1)
    expect(mocks.uploadVehicleGalleryImage.mock.calls.map(([request]) => request.view)).toEqual([
      'exterior',
      'interior',
      'interior',
    ])
    expect(await screen.findByText('Vehicle details updated.')).toBeVisible()
  })

  it('creates a maintenance window through the API mutation', async () => {
    render(<FleetPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Schedule maintenance' }))
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Brake inspection' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save schedule' }))

    await waitFor(() => expect(mocks.createMaintenance).toHaveBeenCalledWith(expect.objectContaining({
      vehicleId: vehicle.id,
      reason: 'Brake inspection',
    })))
  })
})
