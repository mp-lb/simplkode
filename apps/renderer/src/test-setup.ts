import "@testing-library/jest-dom/vitest"

// jsdom has no matchMedia; the sidebar's mobile check needs one.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList

// jsdom has no ResizeObserver; resizable panels observe their group.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom has no Web Animations API; Base UI's scroll area asks for animations.
if (!("getAnimations" in Element.prototype))
  Object.defineProperty(Element.prototype, "getAnimations", {
    value: () => [],
  })

// jsdom has no scrollIntoView; cmdk scrolls the active command item into view.
Element.prototype.scrollIntoView ??= () => {}
