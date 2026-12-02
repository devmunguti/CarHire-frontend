import { useMemo, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, ArrowUpDown, CalendarDays, CarFront, ChevronLeft, ChevronRight, Clock3, Heart, MapPin, RotateCcw, Search, Settings2, SlidersHorizontal, Users, ZoomIn, ZoomOut } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAvailableVehicles, useCreateGuestHold, useVehicle, useVehicles } from '../api/queries'
import type { GuestHoldRequest, Vehicle, VehicleGalleryView } from '../api/types'
import { Button, EmptyState, ErrorState, Input, Select, Skeleton } from '../components/ui'
import { formatKes, getVehicleImageUrl, publicImages } from '../lib'

function localDateTime(value: string) {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function detailUrl(vehicleId: string, searchParams: URLSearchParams) {
  const query = searchParams.toString()
  return `/vehicles/${encodeURIComponent(vehicleId)}${query ? `?${query}` : ''}`
}

function rentalDateLabel(value: string) {
  if (!value) return 'Choose a date'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Choose a date'
  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function rentalTimeLabel(value: string) {
  if (!value) return 'Choose a time'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Choose a time'
  return new Intl.DateTimeFormat('en-KE', { hour: '2-digit', minute: '2-digit' }).format(date)
}

function VehicleCard({
  vehicle,
  searchParams,
  isFavorite,
  onToggleFavorite,
}: {
  vehicle: Vehicle
  searchParams: URLSearchParams
  isFavorite: boolean
  onToggleFavorite: (vehicleId: string) => void
}) {
  const imageUrl = getVehicleImageUrl(vehicle)
  return <article className="public-vehicle-card">
    <div className="public-vehicle-card__topline">
      <div><h3>{vehicle.make} {vehicle.model}</h3><p>{vehicle.category ?? 'Rental vehicle'}</p></div>
      <button
        aria-label={`${isFavorite ? 'Remove' : 'Add'} ${vehicle.make} ${vehicle.model} ${isFavorite ? 'from' : 'to'} favorites`}
        aria-pressed={isFavorite}
        className={`public-vehicle-card__favorite${isFavorite ? ' public-vehicle-card__favorite--active' : ''}`}
        onClick={() => onToggleFavorite(vehicle.id)}
        type="button"
      ><Heart aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} size={18} /></button>
    </div>
    <Link aria-label={`View ${vehicle.make} ${vehicle.model}`} className="public-vehicle-card__image" to={detailUrl(vehicle.id, searchParams)}>
      {imageUrl ? <img alt={`${vehicle.make} ${vehicle.model}`} loading="lazy" src={imageUrl} /> : <CarFront aria-hidden="true" size={54} />}
    </Link>
    <div className="public-vehicle-card__body">
      <ul className="public-vehicle-card__specs">
        <li><CarFront aria-hidden="true" size={15} />{vehicle.year}</li>
        <li><Settings2 aria-hidden="true" size={15} />{vehicle.transmission === 'automatic' ? 'Automatic' : 'Manual'}</li>
        <li><Users aria-hidden="true" size={15} />{vehicle.seats} people</li>
      </ul>
      <div className="public-vehicle-card__bottom"><strong>{formatKes(vehicle.ratePerDay)}<small> / day</small></strong>
        <Link className="button button--primary public-vehicle-card__link" to={detailUrl(vehicle.id, searchParams)}>Rent now <ArrowRight aria-hidden="true" size={15} /></Link>
      </div>
    </div>
  </article>
}

export function VehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''
  const vehiclesQuery = useVehicles()
  const availableQuery = useAvailableVehicles(from, to)
  const source = from && to ? availableQuery : vehiclesQuery
  const vehicles = useMemo(() => source.data ?? [], [source.data])
  const [search, setSearch] = useState('')
  const [selectedCapacityBands, setSelectedCapacityBands] = useState<number[]>([])
  const [priceCeiling, setPriceCeiling] = useState<number | null>(null)
  const [visibleCount, setVisibleCount] = useState(9)
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set())
  const [filtersOpen, setFiltersOpen] = useState(false)
  const selectedCategories = searchParams.getAll('category')
  const categories = [...new Set(vehicles.map((vehicle) => vehicle.category).filter((value): value is string => Boolean(value)))].sort()
  const maxPrice = Math.max(0, ...vehicles.map((vehicle) => vehicle.ratePerDay))
  const activePriceCeiling = Math.min(priceCeiling ?? maxPrice, maxPrice)
  const filteredVehicles = vehicles.filter((vehicle) => (
    vehicle.status !== 'inactive'
    && (selectedCategories.length === 0 || selectedCategories.includes(vehicle.category ?? ''))
    && (selectedCapacityBands.length === 0 || selectedCapacityBands.some((band) => (
      band === 8 ? vehicle.seats >= 8 : vehicle.seats > band - 2 && vehicle.seats <= band
    )))
    && vehicle.ratePerDay <= activePriceCeiling
    && `${vehicle.make} ${vehicle.model} ${vehicle.category ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())
  ))
  const popularVehicles = filteredVehicles.slice(0, 4)
  const recommendedVehicles = filteredVehicles.slice(0, visibleCount)

  function toggleCategory(value: string) {
    const next = new URLSearchParams(searchParams)
    const categoriesInUrl = new Set(next.getAll('category'))
    if (categoriesInUrl.has(value)) categoriesInUrl.delete(value)
    else categoriesInUrl.add(value)
    next.delete('category')
    categoriesInUrl.forEach((category) => next.append('category', category))
    setSearchParams(next)
  }

  function toggleCapacity(band: number) {
    setSelectedCapacityBands((current) => current.includes(band)
      ? current.filter((value) => value !== band)
      : [...current, band])
  }

  function toggleFavorite(vehicleId: string) {
    setFavoriteIds((current) => {
      const next = new Set(current)
      if (next.has(vehicleId)) next.delete(vehicleId)
      else next.add(vehicleId)
      return next
    })
  }

  function clearFilters() {
    setSearch('')
    setSelectedCapacityBands([])
    setPriceCeiling(null)
    const next = new URLSearchParams(searchParams)
    next.delete('category')
    setSearchParams(next)
  }

  const renderVehicleCard = (vehicle: Vehicle) => <VehicleCard
    isFavorite={favoriteIds.has(vehicle.id)}
    key={vehicle.id}
    onToggleFavorite={toggleFavorite}
    searchParams={searchParams}
    vehicle={vehicle}
  />

  return <main className="public-vehicles page-shell">
    <header className="public-vehicles__header">
      <div><p className="eyebrow">Explore the fleet</p><h1>Find the right car for every journey</h1><p>Compare vehicles and book the one that fits your plans.</p></div>
      <Link className="button button--secondary" to="/">Edit your search</Link>
    </header>

    <section aria-label="Car hire offers" className="vehicles-promo">
      <article className="vehicles-promo__card vehicles-promo__card--primary">
        <div><p>Find your perfect ride</p><h2>The best way to explore Kenya</h2><span>Comfortable, reliable cars for every journey.</span><a href="#vehicle-results">Browse vehicles</a></div>
        <img alt="" aria-hidden="true" src={publicImages.landCruiser} />
      </article>
      <article className="vehicles-promo__card vehicles-promo__card--secondary">
        <div><p>Easy booking</p><h2>Great cars, ready when you are</h2><span>Choose your dates and find a car that fits.</span><a href="#vehicle-results">See our fleet</a></div>
        <img alt="" aria-hidden="true" src={publicImages.g63} />
      </article>
    </section>

    <section aria-label="Your rental dates" className="vehicles-trip-summary">
      <article><span><i />Pick-up</span>      <div><p><MapPin aria-hidden="true" size={15} />Location</p><strong>{searchParams.get('pickup') || 'Choose a location'}</strong></div><div><p><CalendarDays aria-hidden="true" size={15} />Date</p><strong>{rentalDateLabel(from)}</strong></div><div><p><Clock3 aria-hidden="true" size={15} />Time</p><strong>{rentalTimeLabel(from)}</strong></div></article>
      <span aria-hidden="true" className="vehicles-trip-summary__swap"><ArrowUpDown size={18} /></span>
      <article><span><i />Drop-off</span><div><p><MapPin aria-hidden="true" size={15} />Location</p><strong>{searchParams.get('return') || searchParams.get('pickup') || 'Choose a location'}</strong></div><div><p><CalendarDays aria-hidden="true" size={15} />Date</p><strong>{rentalDateLabel(to)}</strong></div><div><p><Clock3 aria-hidden="true" size={15} />Time</p><strong>{rentalTimeLabel(to)}</strong></div></article>
    </section>

    <div className="vehicles-catalog-toolbar">
      <label className="vehicles-search"><Search aria-hidden="true" size={18} /><input aria-label="Search vehicles" onChange={(event) => setSearch(event.target.value)} placeholder="Search make, model or type" value={search} /></label>
      <button aria-expanded={filtersOpen} className="button button--secondary vehicles-filter-toggle" onClick={() => setFiltersOpen((open) => !open)} type="button"><SlidersHorizontal aria-hidden="true" size={17} />Filters</button>
      <span>{filteredVehicles.length} {filteredVehicles.length === 1 ? 'vehicle' : 'vehicles'}</span>
    </div>

    <section aria-label="Browse vehicles" className="vehicles-catalog" id="vehicle-results">
      <aside aria-label="Vehicle filters" className={`vehicles-filter-panel${filtersOpen ? ' vehicles-filter-panel--open' : ''}`}>
        <div className="vehicles-filter-panel__heading"><h2>Filters</h2><button onClick={clearFilters} type="button">Clear all</button></div>
        <fieldset><legend>Type</legend>{categories.map((value) => <label className="vehicles-filter-option" key={value}><input checked={selectedCategories.includes(value)} onChange={() => toggleCategory(value)} type="checkbox" /><span>{value}</span><small>{vehicles.filter((vehicle) => vehicle.category === value).length}</small></label>)}</fieldset>
        <fieldset><legend>Capacity</legend>{[2, 4, 6, 8].map((band) => {
          const label = band === 8 ? '8 or more people' : `${band} people`
          const count = vehicles.filter((vehicle) => band === 8 ? vehicle.seats >= 8 : vehicle.seats > band - 2 && vehicle.seats <= band).length
          return <label className="vehicles-filter-option" key={band}><input checked={selectedCapacityBands.includes(band)} onChange={() => toggleCapacity(band)} type="checkbox" /><span>{label}</span><small>{count}</small></label>
        })}</fieldset>
        <fieldset className="vehicles-price-filter"><legend>Price per day</legend><input aria-label="Maximum price per day" max={Math.max(maxPrice, 1)} min={0} onChange={(event) => setPriceCeiling(Number(event.target.value))} step={1000} type="range" value={activePriceCeiling} /><div><span>Max.</span><strong>{formatKes(activePriceCeiling)}</strong></div></fieldset>
      </aside>

      <div className="vehicles-catalog__results">
        {source.isLoading && <div aria-label="Loading vehicles" className="public-vehicle-grid"><Skeleton rows={3} /></div>}
        {source.isError && <ErrorState onRetry={() => void source.refetch()} retryLabel="Retry" title="Vehicles could not be loaded" />}
        {!source.isLoading && !source.isError && filteredVehicles.length === 0 && <EmptyState description={from && to ? 'Try another date range or broaden your search.' : 'Try a different search or check back soon.'} title="No vehicles match your search" />}
        {!source.isLoading && !source.isError && filteredVehicles.length > 0 && <>
          <section aria-labelledby="vehicles-popular-title" className="vehicles-section vehicles-section--popular">
            <header><div><p className="eyebrow">Customer favourites</p><h2 id="vehicles-popular-title">Popular cars</h2></div><a href="#vehicles-recommendations">View all</a></header>
            <div className="public-vehicle-grid">{popularVehicles.map(renderVehicleCard)}</div>
          </section>
          <section aria-labelledby="vehicles-recommendations-title" className="vehicles-section" id="vehicles-recommendations">
            <header><div><p className="eyebrow">Picked for you</p><h2 id="vehicles-recommendations-title">Recommended cars</h2></div></header>
            <div className="public-vehicle-grid">{recommendedVehicles.map(renderVehicleCard)}</div>
            {filteredVehicles.length > visibleCount && <div className="vehicles-show-more"><button className="button button--primary" onClick={() => setVisibleCount((count) => count + 9)} type="button">Show more cars</button><span>{filteredVehicles.length} cars</span></div>}
          </section>
        </>}
      </div>
    </section>
  </main>
}

function bookingErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'VEHICLE_UNAVAILABLE') return 'This vehicle was just reserved for those dates. Choose another vehicle or try different dates.'
    if (error.code === 'PAYMENT_PROVIDER_UNAVAILABLE') return 'Online payment is not configured. Please contact us to complete your booking.'
    return error.message
  }
  return 'We could not start this booking. Please try again.'
}

const galleryViewLabels: Record<VehicleGalleryView, string> = {
  exterior: 'Exterior',
  interior: 'Interior',
  rear: 'Rear',
}

function VehicleGallery({ vehicle }: { vehicle: Vehicle }) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; offsetX: number; offsetY: number } | null>(null)
  const images = useMemo(() => {
    const additionalImages = (['exterior', 'interior', 'rear'] as const).flatMap((view) => {
      const image = vehicle.galleryImages?.find((item) => item.view === view)
      return image ? [{ label: galleryViewLabels[view], url: image.url }] : []
    })
    const allImages = [
      ...(vehicle.imageUrl ? [{ label: 'Main', url: vehicle.imageUrl }] : []),
      ...additionalImages,
    ]
    if (allImages.length > 0) return allImages
    const fallbackUrl = getVehicleImageUrl(vehicle)
    return fallbackUrl ? [{ label: 'Vehicle', url: fallbackUrl }] : []
  }, [vehicle])
  const activeIndex = Math.min(selectedIndex, Math.max(images.length - 1, 0))
  const activeImage = images[activeIndex]

  function resetView() {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    setIsDragging(false)
    dragRef.current = null
  }

  function setZoomLevel(nextZoom: number) {
    const boundedZoom = Math.min(3, Math.max(1, nextZoom))
    if (boundedZoom === 1) {
      resetView()
      return
    }
    setZoom(boundedZoom)

    const stage = stageRef.current
    if (!stage) return
    setOffset((current) => {
      const maxX = stage.clientWidth * (boundedZoom - 1) / 2
      const maxY = stage.clientHeight * (boundedZoom - 1) / 2
      return {
        x: Math.max(-maxX, Math.min(maxX, current.x)),
        y: Math.max(-maxY, Math.min(maxY, current.y)),
      }
    })
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (zoom <= 1 || (event.target instanceof Element && event.target.closest('button'))) return
    event.preventDefault()
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    }
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    setIsDragging(true)
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const maxX = event.currentTarget.clientWidth * (zoom - 1) / 2
    const maxY = event.currentTarget.clientHeight * (zoom - 1) / 2
    setOffset({
      x: Math.max(-maxX, Math.min(maxX, drag.offsetX + event.clientX - drag.startX)),
      y: Math.max(-maxY, Math.min(maxY, drag.offsetY + event.clientY - drag.startY)),
    })
  }

  function stopPan() {
    dragRef.current = null
    setIsDragging(false)
  }

  function moveBy(step: number) {
    if (!images.length) return
    resetView()
    setSelectedIndex((activeIndex + step + images.length) % images.length)
  }

  return <section aria-label={`${vehicle.make} ${vehicle.model} photos`} className="public-vehicle-gallery">
    <div
      aria-label="Vehicle photo. Zoom in, then drag to move around the image."
      className={`public-vehicle-gallery__stage${zoom > 1 ? ' public-vehicle-gallery__stage--zoomed' : ''}${isDragging ? ' public-vehicle-gallery__stage--dragging' : ''}`}
      onPointerCancel={stopPan}
      onPointerDown={startPan}
      onPointerMove={pan}
      onPointerUp={stopPan}
      ref={stageRef}
    >
      {activeImage
        ? <img
          alt={`${vehicle.make} ${vehicle.model} ${activeImage.label.toLowerCase()} view`}
          draggable={false}
          src={activeImage.url}
          style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})` }}
        />
        : <CarFront aria-hidden="true" size={88} />}
      {activeImage && <div aria-label="Image zoom controls" className="public-vehicle-gallery__zoom-controls" role="group">
        <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoomLevel(zoom - 0.5)} type="button"><ZoomOut aria-hidden="true" size={18} /></button>
        <button aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoomLevel(zoom + 0.5)} type="button"><ZoomIn aria-hidden="true" size={18} /></button>
        <button aria-label="Reset zoom" disabled={zoom === 1 && offset.x === 0 && offset.y === 0} onClick={() => setZoomLevel(1)} type="button"><RotateCcw aria-hidden="true" size={17} /></button>
      </div>}
      {images.length > 1 && <>
        <button aria-label="Previous photo" className="public-vehicle-gallery__control public-vehicle-gallery__control--previous" onClick={() => moveBy(-1)} type="button"><ChevronLeft aria-hidden="true" size={22} /></button>
        <button aria-label="Next photo" className="public-vehicle-gallery__control public-vehicle-gallery__control--next" onClick={() => moveBy(1)} type="button"><ChevronRight aria-hidden="true" size={22} /></button>
        <span aria-live="polite" className="public-vehicle-gallery__counter">{activeIndex + 1} / {images.length}</span>
      </>}
    </div>
    {images.length > 1 && <div aria-label="Choose a vehicle photo" className="public-vehicle-gallery__thumbnails" role="group">
      {images.map((image, index) => <button
        aria-label={`Show ${image.label} photo`}
        aria-pressed={index === activeIndex}
        className={`public-vehicle-gallery__thumbnail${index === activeIndex ? ' public-vehicle-gallery__thumbnail--active' : ''}`}
        key={`${image.label}-${image.url}`}
        onClick={() => { resetView(); setSelectedIndex(index) }}
        type="button"
      >
        <img alt="" loading="lazy" src={image.url} />
        <span>{image.label}</span>
      </button>)}
    </div>}
  </section>
}

export function VehicleDetailsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const vehicleQuery = useVehicle(id)
  const createHold = useCreateGuestHold()
  const [pickupAt, setPickupAt] = useState(() => localDateTime(searchParams.get('from') ?? ''))
  const [returnAt, setReturnAt] = useState(() => localDateTime(searchParams.get('to') ?? ''))
  const [pickupLocation, setPickupLocation] = useState(searchParams.get('pickup') ?? 'Nairobi')
  const [mode, setMode] = useState<GuestHoldRequest['mode']>('self_drive')
  const [driverLocation, setDriverLocation] = useState<'in_town' | 'upcountry'>('in_town')
  const [formError, setFormError] = useState<string | null>(null)
  const vehicle = vehicleQuery.data

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!vehicle) return
    const start = new Date(pickupAt)
    const end = new Date(returnAt)
    if (!pickupAt || !returnAt || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      setFormError('Choose a pick-up and return date.')
      return
    }
    if (start.getTime() <= Date.now() || end <= start) {
      setFormError('Pick-up must be in the future and return must follow pick-up.')
      return
    }
    if (!pickupLocation.trim()) {
      setFormError('Enter a pick-up location.')
      return
    }
    try {
      const request: GuestHoldRequest = {
        vehicleId: vehicle.id,
        pickupAt: start.toISOString(),
        returnAt: end.toISOString(),
        pickupLocation: pickupLocation.trim(),
        mode,
        ...(mode === 'chauffeur' ? { driverLocation } : {}),
        extras: [],
      }
      const hold = await createHold.mutateAsync(request)
      navigate(`/checkout/${encodeURIComponent(hold.bookingId)}`)
    } catch (error) {
      setFormError(bookingErrorMessage(error))
    }
  }

  if (vehicleQuery.isLoading) return <div aria-label="Loading vehicle" className="page-shell"><Skeleton rows={4} /></div>
  if (vehicleQuery.isError || !vehicle) return <main className="page-shell"><ErrorState onRetry={() => void vehicleQuery.refetch()} retryLabel="Retry" title="Vehicle could not be loaded" /></main>

  return <main className="public-vehicle-detail page-shell">
    <Link className="public-vehicle-detail__back" to={`/vehicles${searchParams.size ? `?${searchParams.toString()}` : ''}`}><ArrowLeft aria-hidden="true" size={16} /> Back to vehicles</Link>
    <div className="public-vehicle-detail__layout">
      <section className="public-vehicle-detail__main">
        <VehicleGallery key={vehicle.id} vehicle={vehicle} />
        <header className="public-vehicle-detail__heading"><div><p className="eyebrow">{vehicle.category ?? 'Rental vehicle'} · {vehicle.year}</p><h1>{vehicle.make} {vehicle.model}</h1></div><strong>{formatKes(vehicle.ratePerDay)}<small> per day</small></strong></header>
        {vehicle.status === 'inactive' && <p className="public-booking-unavailable" role="status"><AlertTriangle aria-hidden="true" size={18} /> This vehicle is currently unavailable for booking.</p>}
        <ul className="public-vehicle-specs">
          <li><Users aria-hidden="true" size={20} /><span><b>{vehicle.seats} seats</b><small>Passenger capacity</small></span></li>
          <li><CarFront aria-hidden="true" size={20} /><span><b>{vehicle.transmission === 'automatic' ? 'Automatic' : 'Manual'}</b><small>Transmission</small></span></li>
          <li><span className="public-vehicle-specs__year">{vehicle.year}</span><span><b>{vehicle.category ?? 'Rental vehicle'}</b><small>Vehicle category</small></span></li>
        </ul>
        <div className="public-vehicle-detail__notice"><p>Prices are calculated by the server based on your dates and rental options. Your vehicle is reserved for 15 minutes while you complete checkout.</p></div>
      </section>

      <section aria-labelledby="public-booking-title" className="public-booking-card">
        <h2 id="public-booking-title">Reserve this vehicle</h2>
        <p>Start a guest booking — no account required.</p>
        <form className="stack stack--md" onSubmit={(event) => void submit(event)}>
          <Input label="Pick-up date and time" min={new Date().toISOString().slice(0, 16)} onChange={(event) => setPickupAt(event.target.value)} required type="datetime-local" value={pickupAt} />
          <Input label="Return date and time" min={pickupAt || new Date().toISOString().slice(0, 16)} onChange={(event) => setReturnAt(event.target.value)} required type="datetime-local" value={returnAt} />
          <Input label="Pick-up location" onChange={(event) => setPickupLocation(event.target.value)} required value={pickupLocation} />
          <Select label="Rental mode" onChange={(event) => setMode(event.target.value as GuestHoldRequest['mode'])} options={[{ value: 'self_drive', label: 'Self drive' }, { value: 'chauffeur', label: 'With a chauffeur' }]} value={mode} />
          {mode === 'chauffeur' && <Select label="Chauffeur destination" onChange={(event) => setDriverLocation(event.target.value as typeof driverLocation)} options={[{ value: 'in_town', label: 'In town' }, { value: 'upcountry', label: 'Upcountry' }]} value={driverLocation} />}
          {formError && <p className="field__error" role="alert">{formError}</p>}
          <Button disabled={createHold.isPending || vehicle.status === 'inactive'} type="submit">{createHold.isPending ? 'Reserving…' : 'Continue to checkout'} <ArrowRight aria-hidden="true" size={17} /></Button>
        </form>
        <small>Final price and availability are confirmed before your hold is created.</small>
      </section>
    </div>
  </main>
}
