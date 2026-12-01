// The fixed test world every run starts from: one organization, two
// departments and one account per role (docs/RBAC.md). Tests that change
// things create their own data with unique names on top of it.

import { join } from "node:path"
import { E2E_DIR } from "../scripts/paths.mjs"
import { adminClient, createConfirmedUser, findProfileByEmail, must } from "./admin.js"

// Meets src/passwordRules.js. Local test accounts only.
export const PASSWORD = "E2e-Spacer-Pass-1!"

export const ORG_NAME = "E2E Org"
export const DEPARTMENTS = { engineering: "Engineering", design: "Design" }

// role = memberships.role; department = key of DEPARTMENTS, or null for the whole organization
export const PEOPLE = {
  owner:     { email: "e2e-owner@example.com",      name: "Olive Owner",     role: "super_admin", department: null },
  orgAdmin:  { email: "e2e-org-admin@example.com",  name: "Oscar Orgadmin",  role: "admin",       department: null },
  deptAdmin: { email: "e2e-dept-admin@example.com", name: "Dana Deptadmin",  role: "admin",       department: "engineering" },
  teamLead:  { email: "e2e-team-lead@example.com",  name: "Theo Teamlead",   role: "team_lead",   department: "engineering" },
  member:    { email: "e2e-member@example.com",     name: "Mia Member",      role: "member",      department: "engineering" },
  viewer:    { email: "e2e-viewer@example.com",     name: "Victor Viewer",   role: "viewer",      department: "engineering" },
  designer:  { email: "e2e-designer@example.com",   name: "Desi Designer",   role: "member",      department: "design" },
}

export const ROLES = Object.keys(PEOPLE)

// Saved signed-in browser state per person (gitignored)
export function authFile(person) {
  return join(E2E_DIR, ".auth", `${person}.json`)
}

async function readWorld() {
  const admin = adminClient()
  const owner = await findProfileByEmail(PEOPLE.owner.email)
  if (!owner?.organization_id) return null
  const teams = must(await admin
    .from("team_spaces")
    .select("id, name")
    .eq("organization_id", owner.organization_id), "read departments")
  const departmentIds = Object.fromEntries(Object.entries(DEPARTMENTS)
    .map(([key, name]) => [key, teams.find((team) => team.name === name)?.id]))
  return { organizationId: owner.organization_id, departmentIds }
}

// Founder launches the organization the way the app does (launch_organization RPC)
async function launchOrganization(ownerId) {
  const launched = must(await adminClient().rpc("launch_organization", {
    p_user_id: ownerId,
    p_organization_name: ORG_NAME,
    p_team_spaces: Object.values(DEPARTMENTS).map((name) => ({ name })),
  }), "launch_organization")
  const departmentIds = Object.fromEntries(Object.entries(DEPARTMENTS)
    .map(([key, name]) => [key, launched.team_spaces.find((team) => team.name === name)?.id]))
  return { organizationId: launched.organization.id, departmentIds }
}

async function addToOrganization(userId, person, world) {
  const admin = adminClient()
  must(await admin.from("users").update({ organization_id: world.organizationId }).eq("id", userId),
    `join ${person.email} to the organization`)
  const teamSpaceId = person.department ? world.departmentIds[person.department] : null
  must(await admin.from("memberships").insert({ user_id: userId, team_space_id: teamSpaceId, role: person.role }),
    `give ${person.email} role ${person.role}`)
}

// Launch makes the founder an Organization Admin; the Owner is role super_admin
async function makeOwner(userId) {
  must(await adminClient()
    .from("memberships")
    .update({ role: "super_admin" })
    .eq("user_id", userId)
    .is("team_space_id", null), "make the founder Owner")
}

/** Creates the world if it isn't there yet. Returns its ids. */
export async function ensureWorld() {
  const existing = await readWorld()
  if (existing) return existing

  const ids = {}
  for (const [key, person] of Object.entries(PEOPLE)) {
    const profile = await findProfileByEmail(person.email)
    ids[key] = profile?.id ?? (await createConfirmedUser({ ...person, password: PASSWORD })).id
  }

  const world = await launchOrganization(ids.owner)
  await makeOwner(ids.owner)
  for (const [key, person] of Object.entries(PEOPLE)) {
    if (key !== "owner") await addToOrganization(ids[key], person, world)
  }
  return world
}
