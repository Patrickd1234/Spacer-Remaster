import { test } from "node:test"
import assert from "node:assert/strict"
import { filterMembers, sortMembers, memberRoleLabel } from "./memberList.js"

const members = [
    { user_id: "1", name: "Mia Member", email: "mia@x.com", job_title: "Engineer", role: "member" },
    { user_id: "2", name: "Dana Admin", email: "dana@x.com", job_title: null, role: "admin" },
    { user_id: "3", name: "Theo Lead", email: "theo@x.com", job_title: "Tech Lead", role: "team_lead" },
    { user_id: "4", name: "Abe Member", email: "abe@x.com", role: "member" },
    { user_id: "5", name: "Vic Viewer", email: "vic@x.com", role: "viewer" },
]

test("search matches name, email or job title, in any case", () => {
    assert.deepEqual(filterMembers(members, "MIA").map((m) => m.user_id), ["1"])
    assert.deepEqual(filterMembers(members, "theo@").map((m) => m.user_id), ["3"])
    assert.deepEqual(filterMembers(members, "lead").map((m) => m.user_id), ["3"])
    assert.equal(filterMembers(members, "  ").length, 5)
})

test("admins come first, then team leads, members and viewers, by name within each", () => {
    assert.deepEqual(sortMembers(members).map((m) => m.user_id), ["2", "3", "4", "1", "5"])
})

test("sorting doesn't change the list it was given", () => {
    const before = members.map((m) => m.user_id)
    sortMembers(members)
    assert.deepEqual(members.map((m) => m.user_id), before)
})

test("roles read the way the rest of the app names them", () => {
    assert.equal(memberRoleLabel("d1", "admin"), "Department Admin")
    assert.equal(memberRoleLabel("d1", "team_lead"), "Team Lead")
    assert.equal(memberRoleLabel("d1", null), "Member")
})
