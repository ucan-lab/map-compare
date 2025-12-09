import './style.css'
import { setupControls } from './ui/controls'

async function bootstrap(): Promise<void> {
  const map = document.querySelector<HTMLElement>('#map')
  const providerButtons = document.querySelectorAll<HTMLButtonElement>('.provider-button')
  const searchForm = document.querySelector<HTMLFormElement>('#search-form')
  const addressInput = document.querySelector<HTMLInputElement>('#address-input')

  if (!map || providerButtons.length === 0 || !searchForm || !addressInput) {
    // UI が欠けていると動作不能なので早期に落とす
    throw new Error('UI要素の取得に失敗しました')
  }

  await setupControls({
    map,
    providerButtons,
    searchForm,
    addressInput,
  })
}

bootstrap().catch((error) => {
  console.error(error)
  alert('アプリの起動に失敗しちゃった。再読み込みしてね。')
})
