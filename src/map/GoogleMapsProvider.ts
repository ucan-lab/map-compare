import { DEFAULT_CENTER, DEFAULT_ZOOM, GOOGLE_MAPS_API_KEY } from '../config'
import type { MapProvider } from './MapProvider'

type LatLngLiteral = { lat: number; lng: number }

type GoogleMapsMouseEvent = { latLng: { lat(): number; lng(): number } | null }
type GoogleMapsListener = { remove(): void }

type GoogleMap = {
  setCenter(position: LatLngLiteral): void
  setZoom(zoom: number): void
  addListener(eventName: 'click', handler: (event: GoogleMapsMouseEvent) => void): GoogleMapsListener
}

type GoogleMarkerOptions = { position: LatLngLiteral; map?: GoogleMap }
type GoogleMarker = { setMap(map: GoogleMap | null): void }

type GoogleGeocoderResult = { geometry: { location: { lat(): number; lng(): number } } }
type GoogleGeocoderResponse = { results: GoogleGeocoderResult[] }
type GoogleGeocoder = { geocode(request: { address: string }): Promise<GoogleGeocoderResponse> }

type GoogleMapsApi = {
  Map: new (container: HTMLElement, options: { center: LatLngLiteral; zoom: number }) => GoogleMap
  Marker: new (options: GoogleMarkerOptions) => GoogleMarker
  Geocoder: new () => GoogleGeocoder
  event?: { clearInstanceListeners(target: object): void }
}

type GoogleNamespace = { maps: GoogleMapsApi }

export class GoogleMapsProvider implements MapProvider {
  private map: GoogleMap | null = null
  private markers: GoogleMarker[] = []
  private clickListener: GoogleMapsListener | null = null
  private scriptPromise: Promise<void> | null = null
  private mapsApi: GoogleMapsApi | null = null

  async init(container: HTMLElement): Promise<void> {
    await this.loadScript()
    const mapsApi = this.getMapsApi()
    const map = new mapsApi.Map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    })

    this.mapsApi = mapsApi
    this.map = map
    this.bindClick(map)
  }

  setCenter(lat: number, lng: number, zoom?: number): void {
    if (!this.map) return
    this.map.setCenter({ lat, lng })
    if (typeof zoom === 'number') {
      this.map.setZoom(zoom)
    }
  }

  addMarker(lat: number, lng: number): void {
    if (!this.map || !this.mapsApi) return
    const marker = new this.mapsApi.Marker({
      position: { lat, lng },
      map: this.map,
    })
    this.markers.push(marker)
  }

  async geocode(address: string): Promise<LatLngLiteral> {
    if (!this.mapsApi) {
      throw new Error('Google Maps が初期化されていません')
    }

    const geocoder = new this.mapsApi.Geocoder()
    const response = await geocoder.geocode({ address })
    const firstResult = response.results[0]

    if (!firstResult) {
      throw new Error('住所が見つかりませんでした。')
    }

    const location = firstResult.geometry.location
    return { lat: location.lat(), lng: location.lng() }
  }

  destroy(): void {
    if (this.clickListener) {
      this.clickListener.remove()
      this.clickListener = null
    }

    if (this.mapsApi && this.map && this.mapsApi.event) {
      // Map インスタンスに紐づく全イベントを破棄してリークを避ける
      this.mapsApi.event.clearInstanceListeners(this.map)
    }

    this.markers.forEach((marker) => marker.setMap(null))
    this.markers = []
    this.map = null
  }

  private bindClick(map: GoogleMap): void {
    // init の再実行時に重複登録しないよう、前のリスナーを外してから付ける
    this.clickListener?.remove()
    this.clickListener = map.addListener('click', (event) => {
      const latLng = event.latLng
      if (!latLng) return
      this.addMarker(latLng.lat(), latLng.lng())
    })
  }

  private getMapsApi(): GoogleMapsApi {
    const maybeGoogle = (window as Window & { google?: unknown }).google
    if (!isGoogleNamespace(maybeGoogle)) {
      throw new Error('Google Maps API の読み込みに失敗しました。')
    }
    return maybeGoogle.maps
  }

  private loadScript(): Promise<void> {
    if (isGoogleNamespace((window as Window & { google?: unknown }).google)) {
      return Promise.resolve()
    }

    if (this.scriptPromise) {
      // 既に読み込み中なら同じ Promise を返して二重ロードを防ぐ
      return this.scriptPromise
    }

    this.scriptPromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>('script[data-google-maps]')
      if (existingScript) {
        // 別インスタンスが追加した script があればそれに便乗する
        existingScript.addEventListener('load', () => resolve())
        existingScript.addEventListener('error', () => {
          this.scriptPromise = null
          reject(new Error('Google Maps API の読み込みに失敗しました。'))
        })
        return
      }

      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`
      script.async = true
      script.defer = true
      script.dataset.googleMaps = 'true'
      script.addEventListener('load', () => resolve())
      script.addEventListener('error', () => {
        this.scriptPromise = null
        reject(new Error('Google Maps API の読み込みに失敗しました。'))
      })
      document.head.append(script)
    })

    return this.scriptPromise
  }
}

function isGoogleNamespace(value: unknown): value is GoogleNamespace {
  if (!value || typeof value !== 'object') {
    return false
  }
  const maybeMaps = (value as { maps?: unknown }).maps
  return Boolean(maybeMaps && typeof maybeMaps === 'object')
}
