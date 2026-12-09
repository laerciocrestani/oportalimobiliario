import '@testing-library/jest-dom/vitest'

// O switch do Base UI faz `new PointerEvent(...)` no clique. O jsdom deixa o construtor indefinido.
if (typeof window.PointerEvent !== 'function') {
  Object.defineProperty(window, 'PointerEvent', {
    configurable: true,
    writable: true,
    value: class extends MouseEvent {},
  })
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})
