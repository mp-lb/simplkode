// Stub for T3 Code's apps/server/src/speech/platform.ts.
// Simplcode doesn't port voice transcription. Grow this only as ported code
// needs more of the upstream interface.
export function isSpeechPlatformSupported(
  _platform: string,
  _architecture: string,
  _libc: "gnu" | "musl" | undefined,
): boolean {
  return false;
}
