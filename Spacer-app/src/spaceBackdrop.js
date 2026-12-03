// How strongly each page shows the Orbit space design (body.orbit-app in
// index.css, on everywhere). Home and the sign-in / getting-started pages show
// it in full; every other page shows only the big moon (body.orbit-dim).

export const SPACE_DIM_CLASS = "orbit-dim";

const FULL_SPACE_PATHS = new Set([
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
 * @returns {boolean} true when this page shows the space design in full
 */
export function showsFullSpace(pathname) {
    if (!pathname) return true;
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
    return FULL_SPACE_PATHS.has(path);
}
