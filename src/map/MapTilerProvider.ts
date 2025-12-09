import '@maptiler/sdk/dist/maptiler-sdk.css'
import * as maptilersdk from '@maptiler/sdk'
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAPTILER_API_KEY, MAPTILER_STYLE } from '../config'
import type { MapProvider } from './MapProvider'

type MapTilerGeocodeFeature = { center?: [number, number] }
type MapTilerGeocodeResponse = { features?: MapTilerGeocodeFeature[] }

export class MapTilerProvider implements MapProvider {
  private map: maptilersdk.Map | null = null
  private markers: maptilersdk.Marker[] = []

  async init(container: HTMLElement): Promise<void> {
    maptilersdk.config.apiKey = MAPTILER_API_KEY

    const map = new maptilersdk.Map({
      container,
      style: MAPTILER_STYLE,
      // MapTiler は [lng, lat] 順なので Google と逆転に注意
      center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
      zoom: DEFAULT_ZOOM,
    })

    map.on('click', this.handleClick)

    this.map = map
  }

  setCenter(lat: number, lng: number, zoom?: number): void {
    if (!this.map) return
    this.map.setCenter([lng, lat])
    if (typeof zoom === 'number') {
      this.map.setZoom(zoom)
    }
  }

  addMarker(lat: number, lng: number): void {
    if (!this.map) return
    const marker = new maptilersdk.Marker().setLngLat([lng, lat]).addTo(this.map)
    this.markers.push(marker)
  }

  async geocode(address: string): Promise<{ lat: number; lng: number }> {
    const url = new URL(`https://api.maptiler.com/geocoding/${encodeURIComponent(address)}.json`)
    url.searchParams.set('key', MAPTILER_API_KEY)
    url.searchParams.set('limit', '1')

    // SDK のジオコーダを使わず、API を直接叩いて処理を揃える
    const response = await fetch(url.toString())
    if (!response.ok) {
      throw new Error('MapTiler のジオコーディングに失敗しました。')
    }

    const payload = (await response.json()) as unknown
    const coordinates = extractCoordinates(payload)

    return { lat: coordinates.lat, lng: coordinates.lng }
  }

  destroy(): void {
    if (this.map) {
      this.map.off('click', this.handleClick)
    }

    this.markers.forEach((marker) => marker.remove())
    this.markers = []

    this.map?.remove()
    this.map = null
  }

  private handleClick = (event: maptilersdk.MapMouseEvent): void => {
    const lat = event.lngLat.lat
    const lng = event.lngLat.lng
    this.addMarker(lat, lng)
  }
}

function extractCoordinates(payload: unknown): { lat: number; lng: number } {
  if (!isGeocodeResponse(payload)) {
    throw new Error('ジオコーディングのレスポンス形式が不正です。')
  }

  const feature = payload.features?.[0]
  if (!feature || !Array.isArray(feature.center) || feature.center.length < 2) {
    throw new Error('住所が見つかりませんでした。')
  }

  // feature.center は [lng, lat]
  const [lng, lat] = feature.center
  return { lat, lng }
}

function isGeocodeResponse(data: unknown): data is MapTilerGeocodeResponse {
  if (!data || typeof data !== 'object') {
    return false
  }
  return 'features' in data
}
