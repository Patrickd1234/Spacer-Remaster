// The header's light / dark switch (ThemeToggle.jsx; a different name so the two
// files can't be mixed up on a case-insensitive disk). Free of React for `npm test`.

export const nextTheme = (theme) => (theme === "light" ? "dark" : "light")

// The button says what it will do, not what's on now
export const themeToggleLabel = (theme) => (theme === "light" ? "Switch to dark mode" : "Switch to light mode")
