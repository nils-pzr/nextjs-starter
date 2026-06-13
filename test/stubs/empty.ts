/**
 * Empty stub aliased over `server-only` / `client-only` in tests. Those packages
 * are build-time boundary markers whose real runtime entry throws under plain
 * Node; replacing them with this no-op lets server modules import cleanly.
 */
export {};
