import { test } from "node:test"
import assert from "node:assert/strict"
import {
    categoryOf, isBlocking, notificationTitle, notificationIcon, notificationDetail, filterByCategory,
    unreadCounts, timeLabel, dayHeading, groupByDay, withReadState, withAllRead, mergeNewest,
} from "./notificationsView.js"

const NOW = new Date(2026, 11, 9, 15, 0) // 9 Dec 2026, 3 pm local
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
const row = (id, type, extra = {}) => ({ id, type, reference_type: "task", reference_id: "t1", body: "", read_at: null, created_at: at(9, 10), ...extra })

test("types fall into the design's categories", () => {
    assert.equal(categoryOf(row(1, "task_blocked")), "blocking")
    assert.equal(categoryOf(row(1, "department_nudge")), "blocking")
    assert.equal(categoryOf(row(1, "department_holdup")), "blocking")
    assert.equal(categoryOf(row(1, "assignment")), "assignments")
    assert.equal(categoryOf(row(1, "project_added")), "assignments")
    assert.equal(categoryOf(row(1, "mention")), "mentions")
    assert.equal(categoryOf(row(1, "comment")), "mentions")
    assert.equal(categoryOf(row(1, "task_unblocked")), "updates")
    assert.equal(categoryOf(row(1, "deadline_changed")), "updates")
    assert.equal(categoryOf(row(1, "something_new")), "updates")
    assert.equal(isBlocking(row(1, "task_blocked")), true)
    assert.equal(isBlocking(row(1, "assignment")), false)
})

test("a status change to Done reads as a completed task", () => {
    const done = row(1, "status_change", { body: '"Create design system" moved to done' })
    assert.equal(notificationTitle(done), "A task was completed.")
    assert.equal(notificationIcon(done), "check_circle")
    const review = row(2, "status_change", { body: '"API" moved to in_review' })
    assert.equal(notificationTitle(review), "A task changed status.")
    assert.equal(notificationDetail(review), '"API" moved to In review')
    assert.equal(notificationDetail(done), '"Create design system" moved to Done')
})

test("other bodies are shown as written; unknown types get a fallback", () => {
    assert.equal(notificationDetail(row(1, "assignment", { body: 'Ada assigned you to "moved to done"' })), 'Ada assigned you to "moved to done"')
    assert.equal(notificationTitle(row(1, "assignment")), "You were assigned a task.")
    assert.equal(notificationTitle(row(1, "nope")), "Something changed.")
    assert.equal(notificationIcon(row(1, "nope")), "notifications")
})

test("filters combine a category with unread only", () => {
    const list = [row(1, "task_blocked"), row(2, "assignment", { read_at: at(9, 11) }), row(3, "assignment")]
    assert.deepEqual(filterByCategory(list, "all").map((n) => n.id), [1, 2, 3])
    assert.deepEqual(filterByCategory(list, "assignments").map((n) => n.id), [2, 3])
    assert.deepEqual(filterByCategory(list, "assignments", { isUnreadOnly: true }).map((n) => n.id), [3])
    assert.deepEqual(filterByCategory(list, "mentions"), [])
})

test("unread counts per category", () => {
    assert.deepEqual(unreadCounts([{ type: "task_blocked" }, { type: "assignment" }, { type: "comment" }, { type: "status_change" }, { type: "assignment" }]),
        { all: 5, blocking: 1, updates: 1, assignments: 2, mentions: 1 })
    assert.deepEqual(unreadCounts([]), { all: 0, blocking: 0, updates: 0, assignments: 0, mentions: 0 })
})

test("time labels: clock today, Yesterday, then the date", () => {
    assert.equal(timeLabel(at(9, 10, 24), NOW), "10:24 AM")
    assert.equal(timeLabel(at(8, 16, 28), NOW), "Yesterday, 4:28 PM")
    assert.equal(timeLabel(at(2, 9, 5), NOW), "2 Dec, 9:05 AM")
    assert.equal(timeLabel(new Date(2025, 10, 30, 9).toISOString(), NOW), "30 Nov 2025, 9:00 AM")
})

test("day headings: Today, Yesterday, weekday within a week, then a date", () => {
    assert.equal(dayHeading(at(9, 1), NOW), "Today")
    assert.equal(dayHeading(at(8, 23), NOW), "Yesterday")
    assert.equal(dayHeading(at(7, 12), NOW), "Monday")
    assert.equal(dayHeading(at(1, 12), NOW), "1 December")
})

test("rows are grouped by day, newest first, keeping their order", () => {
    const list = [row(1, "assignment", { created_at: at(9, 12) }), row(2, "assignment", { created_at: at(9, 8) }), row(3, "comment", { created_at: at(8, 17) })]
    const groups = groupByDay(list, NOW)
    assert.deepEqual(groups.map((g) => g.heading), ["Today", "Yesterday"])
    assert.deepEqual(groups[0].items.map((n) => n.id), [1, 2])
    assert.deepEqual(groupByDay([], NOW), [])
})

test("marking read or unread returns new rows and leaves the input alone", () => {
    const list = [row(1, "assignment"), row(2, "comment")]
    const read = withReadState(list, [1], "2026-12-09T15:00:00Z")
    assert.equal(read[0].read_at, "2026-12-09T15:00:00Z")
    assert.equal(read[1].read_at, null)
    assert.equal(list[0].read_at, null)
    assert.equal(withReadState(read, ["1"], null)[0].read_at, null)
})

test("mark all reads unread rows up to then, keeping earlier read times and later arrivals", () => {
    const list = [
        row(1, "assignment", { created_at: at(9, 14) }),
        row(2, "comment", { created_at: at(9, 12), read_at: at(9, 13) }),
        row(3, "mention", { created_at: at(9, 10) }),
    ]
    const readAt = at(9, 13, 30)
    const after = withAllRead(list, readAt)
    assert.deepEqual(after.map((n) => n.read_at), [null, at(9, 13), readAt])
    assert.equal(list[2].read_at, null)
})

test("new rows merge in newest first without duplicates", () => {
    const list = [row(2, "comment", { created_at: at(9, 9) }), row(1, "assignment", { created_at: at(9, 8) })]
    const merged = mergeNewest(list, [row(3, "mention", { created_at: at(9, 11) }), row(2, "comment", { created_at: at(9, 9) })])
    assert.deepEqual(merged.map((n) => n.id), [3, 2, 1])
})

test("rows written in the same instant are ordered by id, newest first", () => {
    const same = at(9, 9)
    const merged = mergeNewest([row("a", "comment", { created_at: same })], [row("c", "comment", { created_at: same }), row("b", "comment", { created_at: same })])
    assert.deepEqual(merged.map((n) => n.id), ["c", "b", "a"])
})
