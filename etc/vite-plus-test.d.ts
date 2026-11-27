// Code ported from T3 Code imports vitest through vite-plus. The alias in
// etc/vitest.t3-port.config.ts points it at vitest; this tells TypeScript.
declare module "vite-plus/test" {
  export * from "vitest";
}
