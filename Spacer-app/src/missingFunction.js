// Whether a database function call failed because the function isn't there
// yet (its migration not applied): PostgREST's PGRST202, or Postgres' 42883.
// Callers then fall back to the older way of doing the same thing.
export function isMissingFunction(error) {
    return error?.code === "PGRST202" || error?.code === "42883"
}
