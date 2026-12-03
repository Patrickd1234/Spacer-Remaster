import { test } from "node:test";
import assert from "node:assert/strict";
import { sortBacklog, moveInBacklog } from "./backlogOrder.js";

const ids = (list) => list.map((t) => t.id);

test("sortBacklog puts ranked tasks first, then unranked newest first", () => {
    const tasks = [
        { id: "old", backlog_rank: null, created_at: "2026-11-01" },
        { id: "r2", backlog_rank: 2000, created_at: "2026-10-01" },
        { id: "new", backlog_rank: null, created_at: "2026-11-20" },
        { id: "r1", backlog_rank: 1000, created_at: "2026-10-05" },
    ];
    assert.deepEqual(ids(sortBacklog(tasks)), ["r1", "r2", "new", "old"]);
});

test("sortBacklog does not change the list it was given", () => {
    const tasks = [{ id: "b", backlog_rank: 2 }, { id: "a", backlog_rank: 1 }];
    sortBacklog(tasks);
    assert.deepEqual(ids(tasks), ["b", "a"]);
});

test("moving a ranked task up one place saves only the two swapped tasks", () => {
    const sorted = [
        { id: "a", backlog_rank: 1000 },
        { id: "b", backlog_rank: 2000 },
        { id: "c", backlog_rank: 3000 },
    ];
    const { order, changes } = moveInBacklog(sorted, 2, 1);
    assert.deepEqual(ids(order), ["a", "c", "b"]);
    assert.deepEqual(changes, [{ id: "c", backlog_rank: 2000 }, { id: "b", backlog_rank: 3000 }]);
});

test("the first move in an unranked backlog ranks every task", () => {
    const sorted = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const { order, changes } = moveInBacklog(sorted, 0, 2);
    assert.deepEqual(ids(order), ["b", "c", "a"]);
    assert.equal(changes.length, 3);
    assert.deepEqual(order.map((t) => t.backlog_rank), [1000, 2000, 3000]);
});

test("moves off either end, or to the same place, change nothing", () => {
    const sorted = [{ id: "a", backlog_rank: 1000 }, { id: "b", backlog_rank: 2000 }];
    assert.deepEqual(moveInBacklog(sorted, 0, -1).changes, []);
    assert.deepEqual(moveInBacklog(sorted, 1, 2).changes, []);
    assert.deepEqual(moveInBacklog(sorted, 1, 1).changes, []);
});
