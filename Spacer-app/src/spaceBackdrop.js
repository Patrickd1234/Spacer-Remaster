// Which pages show the Orbit space backdrop (body.orbit-app in index.css).
// Home and the sign-in / getting-started pages keep it; work pages (boards,
// lists, calendar, settings and the rest) get a plain background so the
// content is easier to scan.

export const SPACE_BACKDROP_CLASS = "orbit-app";

const SPACE_PATHS = new Set([
    "/",
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/accept-invite",
    "/welcome",
    "/launch",
    "/onboarding",
]);

/**
 * @param {string | undefined} pathname the current route, e.g. "/tasks"
 * @returns {boolean} true when this page shows the space backdrop
 */
export function showsSpaceBackdrop(pathname) {
    if (!pathname) return false;
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
    return SPACE_PATHS.has(path);
}
