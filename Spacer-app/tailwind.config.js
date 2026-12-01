import forms from "@tailwindcss/forms";
import containerQueries from "@tailwindcss/container-queries";

// Moved unchanged from the inline `tailwind.config` in index.html, which was
// read by the Play CDN at runtime (not suitable for production).
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // App palette roles (values in index.css, :root for dark, html.light for light)
        canvas: "rgb(var(--c-canvas) / <alpha-value>)",
        panel: "rgb(var(--c-panel) / <alpha-value>)",
        field: "rgb(var(--c-field) / <alpha-value>)",
        raised: "rgb(var(--c-raised) / <alpha-value>)",
        surface1: "rgb(var(--c-surface) / <alpha-value>)",
        surface2: "rgb(var(--c-surface-2) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        "line-strong": "rgb(var(--c-line-strong) / <alpha-value>)",
        fg: "rgb(var(--c-fg) / <alpha-value>)",
        soft: "rgb(var(--c-soft) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        faint: "rgb(var(--c-faint) / <alpha-value>)",
        accent: "rgb(var(--c-accent) / <alpha-value>)",
        "accent-hover": "rgb(var(--c-accent-hover) / <alpha-value>)",
        "accent-ink": "rgb(var(--c-accent-ink) / <alpha-value>)",
        "on-accent": "rgb(var(--c-on-accent) / <alpha-value>)",
        // In a dark UI "white" meant "foreground"; it flips with the mode
        white: "rgb(var(--c-fg) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--c-soft) / <alpha-value>)",
        "surface-dim": "rgb(var(--c-canvas) / <alpha-value>)",
        "surface-container": "rgb(var(--c-raised) / <alpha-value>)",
        "secondary": "rgb(var(--c-soft) / <alpha-value>)",
        "secondary-fixed": "rgb(var(--c-soft) / <alpha-value>)",
        "primary": "rgb(var(--c-fg) / <alpha-value>)",
        "surface-container-lowest": "rgb(var(--c-canvas) / <alpha-value>)",
        "surface": "rgb(var(--c-canvas) / <alpha-value>)",
        "outline-variant": "rgb(var(--c-line) / <alpha-value>)",
        "surface-bright": "rgb(var(--c-surface-2) / <alpha-value>)",
        "on-background": "rgb(var(--c-fg) / <alpha-value>)",
        "tertiary": "rgb(var(--c-fg) / <alpha-value>)",
        "on-surface": "rgb(var(--c-fg) / <alpha-value>)",
        "primary-container": "rgb(var(--c-accent) / <alpha-value>)",
        "inverse-surface": "rgb(var(--c-fg) / <alpha-value>)",
        "error-container": "rgb(var(--c-error-fg) / <alpha-value>)",
        "surface-container-high": "rgb(var(--c-surface) / <alpha-value>)",
        "surface-variant": "rgb(var(--c-surface) / <alpha-value>)",
        "on-primary": "rgb(var(--c-on-accent) / <alpha-value>)",
        "outline": "rgb(var(--c-muted) / <alpha-value>)",
        "error": "rgb(var(--c-error-ink) / <alpha-value>)",
        "background": "rgb(var(--c-canvas) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--c-surface-2) / <alpha-value>)",
        "primary-fixed": "rgb(var(--c-accent-ink) / <alpha-value>)",
        "surface-tint": "rgb(var(--c-accent-hover) / <alpha-value>)",
        "surface-container-low": "rgb(var(--c-panel) / <alpha-value>)",
        "primary-fixed-dim": "rgb(var(--c-accent-ink) / <alpha-value>)",
        // Used by Launch_Organization / onboarding but never defined before,
        // so those pages rendered unstyled (e.g. a transparent submit button)
        "brand": "rgb(var(--c-accent) / <alpha-value>)",
        "surface-lowest": "rgb(var(--c-canvas) / <alpha-value>)",
        // Status colours (values per mode in index.css). Use these, not Tailwind's
        // red/amber/green/blue: they read well in both modes. danger-fill is the
        // solid background for destructive buttons and count badges (white text).
        danger: "rgb(var(--c-danger) / <alpha-value>)",
        "danger-fill": "rgb(var(--c-danger-fill) / <alpha-value>)",
        warning: "rgb(var(--c-warning) / <alpha-value>)",
        success: "rgb(var(--c-success) / <alpha-value>)",
        info: "rgb(var(--c-info) / <alpha-value>)",
      },
      // Three corner sizes (docs/DESIGN_SYSTEM.md): 4px for small tags, 6px for
      // controls (rounded-lg), 8px for cards (rounded-xl), 12px for dialogs and
      // large panels (rounded-2xl); full for pills and avatars.
      borderRadius: {
        custom: "8px",
        DEFAULT: "4px",
        sm: "4px",
        md: "6px",
        lg: "6px",
        xl: "8px",
        "2xl": "12px",
        "3xl": "16px",
        full: "9999px",
      },
      // Motion: short and quiet. Menus and popovers pop in, dialogs rise in,
      // backdrops fade. Use with motion-safe: so reduced motion skips them.
      keyframes: {
        "pop-in": { from: { opacity: "0", transform: "translateY(-4px) scale(0.98)" }, to: { opacity: "1", transform: "none" } },
        "rise-in": { from: { opacity: "0", transform: "translateY(8px) scale(0.98)" }, to: { opacity: "1", transform: "none" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: {
        "pop-in": "pop-in 120ms cubic-bezier(0.16, 1, 0.3, 1)",
        "rise-in": "rise-in 180ms cubic-bezier(0.16, 1, 0.3, 1)",
        "fade-in": "fade-in 150ms ease-out",
      },
      // Shadows only for things that float (menus, popovers, dialogs, dragged
      // cards); values per mode in index.css
      boxShadow: {
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-overlay)",
        xl: "var(--shadow-overlay)",
        "2xl": "var(--shadow-dialog)",
      },
      spacing: {
        gutter: "20px",
        xl: "32px",
        xs: "4px",
        sm: "8px",
        md: "16px",
        "sidebar-width": "260px",
        base: "4px",
        lg: "24px",
      },
      fontFamily: {
        "headline-md": ["Inter"],
        "headline-xl": ["Inter"],
        "body-md": ["Inter"],
        "label-md": ["Inter"],
        "label-sm": ["Inter"],
        "body-lg": ["Inter"],
        "headline-lg": ["Inter"],
        "body-sm": ["Inter"],
      },
      // The type scale (docs/DESIGN_SYSTEM.md). Font size only, so line height
      // still comes from the element (leading-*). Icons keep pixel sizes.
      fontSize: {
        micro: "10px",    // counters, avatar initials, tiny tags
        caption: "11px",  // meta lines, timestamps, column counts
        small: "12px",    // secondary text, chips, buttons in toolbars
        ui: "13px",       // default text in dense UI: rows, cards, menus
        body: "14px",     // reading text, form fields
        large: "16px",    // emphasised body, small section titles
        title: "18px",    // panel and dialog titles
        heading: "20px",  // section headings
        display: "24px",  // page titles
        hero: "30px",     // big numbers, welcome headings
        "headline-md": ["20px", { lineHeight: "28px", fontWeight: "500" }],
        "headline-xl": ["32px", { lineHeight: "40px", letterSpacing: "-0.02em", fontWeight: "600" }],
        "body-md": ["14px", { lineHeight: "20px", fontWeight: "400" }],
        "label-md": ["12px", { lineHeight: "16px", letterSpacing: "0.05em", fontWeight: "600" }],
        "label-sm": ["11px", { lineHeight: "14px", fontWeight: "500" }],
        "body-lg": ["16px", { lineHeight: "24px", fontWeight: "400" }],
        "headline-lg": ["24px", { lineHeight: "32px", letterSpacing: "-0.01em", fontWeight: "600" }],
        "body-sm": ["12px", { lineHeight: "18px", fontWeight: "400" }],
      },
    },
  },
  plugins: [forms, containerQueries],
};
