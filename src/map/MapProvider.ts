export interface MapProvider {
  init(container: HTMLElement): Promise<void>
  setCenter(lat: number, lng: number, zoom?: number): void
  addMarker(lat: number, lng: number): void
  geocode(address: string): Promise<{ lat: number; lng: number }>
  destroy(): void
}
