// Connection details of the local test stack, written by `npm run e2e:up`.
// Refuses anything that isn't on this machine, so a test can never reach live.

import { existsSync, readFileSync } from "node:fs"
import { STACK_INFO_FILE } from "../scripts/paths.mjs"

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"])

export function isLocalUrl(url) {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname)
  } catch {
    return false
  }
}

/** @returns {{ apiUrl: string, anonKey: string, serviceRoleKey: string, mailUrl: string }} */
export function readStack() {
  if (!existsSync(STACK_INFO_FILE)) {
    throw new Error("The test stack isn't running. Start Docker Desktop, then run `npm run e2e:up`.")
  }
  const stack = JSON.parse(readFileSync(STACK_INFO_FILE, "utf8"))
  for (const key of ["apiUrl", "mailUrl"]) {
    if (!isLocalUrl(stack[key])) {
      throw new Error(`e2e/.stack.json ${key} is ${stack[key]}, not a local address. Tests only run against the local stack.`)
    }
  }
  return stack
}
