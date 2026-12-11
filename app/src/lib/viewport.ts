/**
 * iOS no encoge la página cuando sale el teclado: lo que está fijo abajo (las hojas, la barra de
 * navegación) queda tapado o "flotando" encima del teclado. Aquí se lee el área realmente visible
 * (visualViewport) y se publica en CSS:
 *   --vvh     alto visible (sin el teclado)
 *   --vv-top  cuánto se desplazó iOS la vista para mostrar el campo
 *   html.kb-open  mientras el teclado está abierto (la barra inferior se esconde)
 */
export function trackViewport() {
  const vv = window.visualViewport
  const root = document.documentElement
  if (!vv) return

  let frame = 0
  const update = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      root.style.setProperty('--vvh', `${vv.height}px`)
      root.style.setProperty('--vv-top', `${vv.offsetTop}px`)
      // El teclado ocupa al menos ~150 px; diferencias menores son la barra de Safari.
      const open = window.innerHeight - vv.height > 150
      if (open !== root.classList.contains('kb-open')) {
        root.classList.toggle('kb-open', open)
        // Al cerrar el teclado iOS a veces deja la página corrida y la barra "levantada".
        if (!open) window.scrollTo(window.scrollX, window.scrollY)
      }
    })
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()

  // El campo enfocado se centra en el área visible cuando el teclado termina de abrir.
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement
    if (!el.matches('input:not([type=checkbox]):not([type=radio]), textarea, select')) return
    window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320)
  })
}
