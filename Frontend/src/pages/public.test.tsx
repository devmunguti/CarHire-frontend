import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { setAccessToken } from '../api/client'
import { VehicleDetailsPage, VehiclesPage } from './public'

const vehicle = {
  id: 'vehicle-001',
  make: 'Toyota',
  model: 'RAV4',
  category: 'SUV',
  year: 2024,
  registration: 'KDA 123A',
  seats: 5,
  transmission: 'automatic' as const,
  ratePerDay: 8000,
  status: 'available' as const,
}

function CheckoutRoute() {
  const { bookingId } = useParams()
  return <p>Checkout booking: {bookingId}</p>
}

function renderPage(path = '/vehicles/vehicle-001') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<VehicleDetailsPage />} path="/vehicles/:id" />
          <Route element={<CheckoutRoute />} path="/checkout/:bookingId" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function renderVehiclesPage(path = '/vehicles') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route element={<VehiclesPage />} path="/vehicles" /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function apiResponse(data: unknown, status = 200) {
  return Response.json({ success: status < 400, data: status < 400 ? data : null, error: status < 400 ? null : { code: 'VEHICLE_UNAVAILABLE', message: 'Unavailable' } }, { status })
}

beforeEach(() => {
  setAccessToken(null)
})

afterEach(() => {
  vi.unstubAllGlobals()
  setAccessToken(null)
})

describe('public vehicle details and booking', () => {
  it('filters vehicle cards by capacity and toggles favorites', async () => {
    const sedan = { ...vehicle, id: 'vehicle-002', make: 'Toyota', model: 'Corolla', category: 'Sedan', seats: 4, ratePerDay: 6000 }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname === '/api/v1/vehicles') return apiResponse({ items: [vehicle, sedan], nextCursor: null })
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderVehiclesPage('/vehicles?pickup=Nairobi')

    expect(await screen.findByRole('heading', { name: 'Popular cars' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /4 people/i }))
    expect(screen.queryByRole('heading', { name: 'Toyota RAV4' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Toyota Corolla' })).toHaveLength(2)

    fireEvent.click(screen.getAllByRole('button', { name: 'Add Toyota Corolla to favorites' })[0])
    expect(screen.getAllByRole('button', { name: 'Remove Toyota Corolla from favorites' })).toHaveLength(2)
    expect(screen.getAllByRole('link', { name: /rent now/i })[0]).toHaveAttribute('href', '/vehicles/vehicle-002?pickup=Nairobi')
  })

  it('lets customers browse the vehicle gallery while keeping booking available', async () => {
    const vehicleWithGallery = {
      ...vehicle,
      imageUrl: 'https://images.example.test/vehicles/main.webp',
      galleryImages: [
        { view: 'interior' as const, url: 'https://images.example.test/vehicles/interior.webp' },
        { view: 'rear' as const, url: 'https://images.example.test/vehicles/rear.webp' },
        { view: 'exterior' as const, url: 'https://images.example.test/vehicles/exterior.webp' },
      ],
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname === '/api/v1/vehicles/vehicle-001') return apiResponse(vehicleWithGallery)
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderPage('/vehicles/vehicle-001')

    const mainImage = await screen.findByAltText('Toyota RAV4 main view')
    expect(mainImage).toHaveAttribute('src', vehicleWithGallery.imageUrl)
    const stage = screen.getByLabelText('Vehicle photo. Zoom in, then drag to move around the image.')
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 800 })
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 450 })
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(mainImage.style.transform).toContain('scale(1.5)')
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 260, clientY: 140 })
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 260, clientY: 140 })
    expect(mainImage.style.transform).toContain('translate3d(60px, 40px, 0px)')
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }))
    expect(mainImage.style.transform).toContain('scale(1)')
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.getByAltText('Toyota RAV4 exterior view')).toHaveAttribute('src', 'https://images.example.test/vehicles/exterior.webp')
    fireEvent.click(screen.getByRole('button', { name: 'Show Rear photo' }))
    expect(screen.getByAltText('Toyota RAV4 rear view')).toHaveAttribute('src', 'https://images.example.test/vehicles/rear.webp')
    expect(screen.getByRole('button', { name: /continue to checkout/i })).toBeVisible()
  })

  it('creates an idempotent guest hold and navigates to checkout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      void init
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname === '/api/v1/vehicles/vehicle-001') return apiResponse(vehicle)
      if (url.pathname === '/api/v1/bookings/guest-holds') return apiResponse({ bookingId: 'booking-guest-01', holdExpiresAt: '2099-01-01T10:15:00.000Z' }, 201)
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderPage('/vehicles/vehicle-001')

    expect(await screen.findByRole('heading', { name: 'Toyota RAV4' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Pick-up date and time'), { target: { value: '2099-01-01T10:00' } })
    fireEvent.change(screen.getByLabelText('Return date and time'), { target: { value: '2099-01-03T10:00' } })
    fireEvent.change(screen.getByLabelText('Pick-up location'), { target: { value: 'Nairobi' } })
    fireEvent.click(screen.getByRole('button', { name: /continue to checkout/i }))

    expect(await screen.findByText('Checkout booking: booking-guest-01')).toBeInTheDocument()
    const holdCall = fetchMock.mock.calls.find(([input]) => new URL(String(input), 'http://localhost').pathname === '/api/v1/bookings/guest-holds')
    expect(holdCall).toBeDefined()
    expect(new Headers(holdCall?.[1]?.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i)
    expect(JSON.parse(String(holdCall?.[1]?.body))).toMatchObject({
      vehicleId: vehicle.id,
      pickupLocation: 'Nairobi',
      mode: 'self_drive',
      extras: [],
    })
  })

  it('keeps the customer on the details page when the vehicle becomes unavailable', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname === '/api/v1/vehicles/vehicle-001') return apiResponse(vehicle)
      if (url.pathname === '/api/v1/bookings/guest-holds') return apiResponse(null, 409)
      throw new Error(`Unexpected request: ${url.pathname}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderPage('/vehicles/vehicle-001')
    await screen.findByRole('heading', { name: 'Toyota RAV4' })
    fireEvent.change(screen.getByLabelText('Pick-up date and time'), { target: { value: '2099-01-01T10:00' } })
    fireEvent.change(screen.getByLabelText('Return date and time'), { target: { value: '2099-01-03T10:00' } })
    fireEvent.click(screen.getByRole('button', { name: /continue to checkout/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/just reserved/i)
    await waitFor(() => expect(screen.queryByText(/Checkout booking/)).not.toBeInTheDocument())
  })
})
