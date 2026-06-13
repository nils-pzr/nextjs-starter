/**
 * Liveness / readiness probe.
 *
 * Cheap, unauthenticated, and secret-free — safe to expose to the Docker
 * `HEALTHCHECK`, a reverse proxy, or a container orchestrator. It deliberately
 * does NOT touch the database or any external service: it answers "is the
 * Node server up and serving requests?", nothing more. Keeping it dependency-
 * free means a transient DB blip never flaps the container's health.
 *
 * - `runtime = "nodejs"`: matches the standalone server runtime.
 * - `dynamic = "force-dynamic"`: never statically optimise or cache — each
 *   probe must hit the live process.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({ status: "ok", ts: Date.now() });
}
