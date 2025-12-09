export const DEFAULT_CENTER = { lat: 35.681236, lng: 139.767125 }
export const DEFAULT_ZOOM = 14
export const MAPTILER_STYLE = 'streets-v2'

export const PROVIDER_IDS = ['google', 'maptiler'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]

export const GOOGLE_MAPS_API_KEY = requireEnv('VITE_GOOGLE_MAPS_API_KEY')
export const MAPTILER_API_KEY = requireEnv('VITE_MAPTILER_API_KEY')

function requireEnv(key: 'VITE_GOOGLE_MAPS_API_KEY' | 'VITE_MAPTILER_API_KEY'): string {
  const value = import.meta.env[key]
  if (!value) {
    throw new Error(`環境変数 ${key} を設定してください`)
  }
  return value
}
