import './splash.css'

const SESSION_KEY = 'pokedex:splash:seen'
let shownInThisDocument = false

// A camada fica fora da árvore do React: mudanças de tela e StrictMode não
// reiniciam a abertura. A Pokédex monta normalmente enquanto ela é exibida.
export function showSplash(root = document.getElementById('root')) {
  if (shownInThisDocument || !root) return
  shownInThisDocument = true

  try {
    if (window.sessionStorage.getItem(SESSION_KEY) === '1') return
  } catch {
    // Mesmo sem armazenamento, a introdução só roda uma vez neste documento.
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const duration = reducedMotion ? 650 : 4800
  const splash = document.createElement('div')
  splash.className = 'pkdx-splash'
  splash.setAttribute('role', 'status')
  splash.setAttribute('aria-live', 'polite')
  splash.style.setProperty('--pkdx-splash-duration', `${duration}ms`)
  splash.innerHTML = `
    <span class="pkdx-splash__message">Abrindo a Pokédex.</span>
    <div class="pkdx-splash__ambient" aria-hidden="true"></div>
    <div class="pkdx-splash__stage" aria-hidden="true">
      <div class="pkdx-splash__halo"></div>
      <div class="pkdx-splash__sparkles">
        <span></span><span></span><span></span>
        <span></span><span></span><span></span>
      </div>
      <div class="pkdx-splash__shadow"></div>
      <div class="pkdx-splash__ball">
        <div class="pkdx-splash__rotor">
          <div class="pkdx-splash__core"></div>
          <div class="pkdx-splash__beam"></div>
          <div class="pkdx-splash__half pkdx-splash__half--bottom"></div>
          <div class="pkdx-splash__half pkdx-splash__half--top">
            <span class="pkdx-splash__button"></span>
          </div>
        </div>
      </div>
    </div>
    <div class="pkdx-splash__flare" aria-hidden="true"></div>
  `

  const wasInert = root.hasAttribute('inert')
  root.setAttribute('inert', '')
  const preventScroll = (event) => event.preventDefault()
  const preventScrollKeys = (event) => {
    if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
    }
  }

  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    window.clearTimeout(timeout)
    splash.removeEventListener('animationend', onAnimationEnd)
    splash.removeEventListener('wheel', preventScroll)
    document.removeEventListener('keydown', preventScrollKeys)
    splash.remove()
    if (!wasInert) root.removeAttribute('inert')
  }
  const onAnimationEnd = (event) => {
    if (event.target === splash && event.animationName === 'pkdx-splash-reveal') finish()
  }

  splash.addEventListener('animationend', onAnimationEnd)
  splash.addEventListener('wheel', preventScroll, { passive: false })
  document.addEventListener('keydown', preventScrollKeys)
  // O limite também libera a página se o navegador interromper as animações.
  const timeout = window.setTimeout(finish, duration + 500)
  document.body.append(splash)

  try {
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    // O guard em memória mantém a navegação interna sem repetições.
  }

  return finish
}
