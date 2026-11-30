// The Sprint tab's backlog order (tasks.backlog_rank, migration 20261127090000).
// Ranked tasks come first, lowest rank at the top; tasks never ranked follow,
// newest first, which is how the backlog showed before ordering existed.

const RANK_STEP = 1000;

const time = (value) => (value ? new Date(value).getTime() : 0);

export function sortBacklog(tasks = []) {
    return [...tasks].sort((a, b) => {
        const aRanked = a.backlog_rank != null;
        const bRanked = b.backlog_rank != null;
        if (aRanked && bRanked) return a.backlog_rank - b.backlog_rank;
        if (aRanked !== bRanked) return aRanked ? -1 : 1;
        return time(b.created_at) - time(a.created_at);
    });
}

// Move one task within the sorted backlog. Returns the new order and the rank
// updates to save: only the tasks whose rank actually changes, so swapping two
// ranked neighbours saves two rows. The first move in an unranked backlog ranks
// the whole list once.
export function moveInBacklog(sorted, fromIndex, toIndex) {
    const inRange = (i) => Number.isInteger(i) && i >= 0 && i < sorted.length;
    if (!inRange(fromIndex) || !inRange(toIndex) || fromIndex === toIndex) {
        return { order: sorted, changes: [] };
    }
    const order = [...sorted];
    const [moved] = order.splice(fromIndex, 1);
    order.splice(toIndex, 0, moved);

    const changes = [];
    const ranked = order.map((task, i) => {
        const rank = (i + 1) * RANK_STEP;
        if (task.backlog_rank === rank) return task;
        changes.push({ id: task.id, backlog_rank: rank });
        return { ...task, backlog_rank: rank };
    });
    return { order: ranked, changes };
}
