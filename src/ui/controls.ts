import { DEFAULT_CENTER, DEFAULT_ZOOM, PROVIDER_IDS } from '../config'
import type { ProviderId } from '../config'
import { GoogleMapsProvider } from '../map/GoogleMapsProvider'
import { MapTilerProvider } from '../map/MapTilerProvider'
import type { MapProvider } from '../map/MapProvider'

type ControlsElements = {
  map: HTMLElement
  providerButtons: NodeListOf<HTMLButtonElement>
  searchForm: HTMLFormElement
  addressInput: HTMLInputElement
}

type ViewState = { lat: number; lng: number; zoom: number }

export async function setupControls(elements: ControlsElements): Promise<void> {
  const controller = new MapController(elements)
  await controller.init()
}

class MapController {
  private provider: MapProvider | null = null
  private activeProvider: ProviderId | null = null
  // 切り替え時にも同じ視点を維持するための状態
  private view: ViewState = { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng, zoom: DEFAULT_ZOOM }
  // 連打や非同期重複を抑止するフラグ
  private isBusy = false

  private readonly elements: ControlsElements

  constructor(elements: ControlsElements) {
    this.elements = elements
  }

  async init(): Promise<void> {
    this.bindEvents()
    await this.switchProvider('google')
  }

  private bindEvents(): void {
    this.elements.providerButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const providerId = button.dataset.provider
        if (isProviderId(providerId)) {
          void this.switchProvider(providerId)
        }
      })
    })

    this.elements.searchForm.addEventListener('submit', (event) => {
      event.preventDefault()
      const address = this.elements.addressInput.value.trim()
      if (address.length === 0) return
      void this.searchAddress(address)
    })
  }

  private async switchProvider(providerId: ProviderId): Promise<void> {
    if (this.isBusy || providerId === this.activeProvider) {
      return
    }
    this.isBusy = true

    try {
      // 切り替え時は必ず破棄してイベントや Map インスタンスを残さない
      this.provider?.destroy()
      this.provider = this.createProvider(providerId)
      this.activeProvider = providerId
      this.updateActiveButton(providerId)

      await this.provider.init(this.elements.map)
      this.provider.setCenter(this.view.lat, this.view.lng, this.view.zoom)
    } catch (error) {
      console.error(error)
      alert('地図の切り替えに失敗しました。再度お試しください')
      this.provider = null
      this.activeProvider = null
    } finally {
      this.isBusy = false
    }
  }

  private createProvider(id: ProviderId): MapProvider {
    if (id === 'google') {
      return new GoogleMapsProvider()
    }
    return new MapTilerProvider()
  }

  private async searchAddress(address: string): Promise<void> {
    if (!this.provider || this.isBusy) return
    this.isBusy = true

    try {
      const { lat, lng } = await this.provider.geocode(address)
      // 検索結果は「移動 + マーカー」を共通手順に統一
      this.provider.setCenter(lat, lng, DEFAULT_ZOOM)
      this.provider.addMarker(lat, lng)
      this.view = { lat, lng, zoom: DEFAULT_ZOOM }
    } catch (error) {
      console.error(error)
      alert('検索に失敗しました。再度お試しください。')
    } finally {
      this.isBusy = false
    }
  }

  private updateActiveButton(providerId: ProviderId): void {
    this.elements.providerButtons.forEach((button) => {
      const isActive = button.dataset.provider === providerId
      if (isActive) {
        button.classList.add('is-active')
      } else {
        button.classList.remove('is-active')
      }
    })
  }
}

function isProviderId(value: string | null | undefined): value is ProviderId {
  return PROVIDER_IDS.includes(value as ProviderId)
}
