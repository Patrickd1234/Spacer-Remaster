import { useEffect } from "react"

const TOAST_DURATION_MS = 4500

const STYLES = {
    success: { icon: "check_circle", accent: "bg-[var(--primary-color)]/15 text-accent-ink", border: "border-line/80" },
    error: { icon: "error", accent: "bg-danger/15 text-danger", border: "border-danger/30" },
}

// Small top-center notice. `toast` is { type: "success" | "error", title, message } or null.
export default function Toast({ toast, onClose }) {
    useEffect(() => {
        if (!toast) return
        const timer = setTimeout(onClose, TOAST_DURATION_MS)
        return () => clearTimeout(timer)
    }, [toast, onClose])

    if (!toast) return null
    const style = STYLES[toast.type] || STYLES.success

    return (
        <div
            role={toast.type === "error" ? "alert" : "status"}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[min(92vw,380px)] bg-raised/95 backdrop-blur-xl border ${style.border} rounded-2xl shadow-2xl px-4 py-3 flex items-start gap-3 animate-fadeIn transition-all duration-200`}
        >
            <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${style.accent}`}>
                <span className="material-symbols-outlined text-[16px]">{style.icon}</span>
            </span>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white leading-snug">{toast.title}</p>
                {toast.message && <p className="text-xs text-muted mt-0.5 leading-relaxed">{toast.message}</p>}
            </div>
            <button
                type="button"
                onClick={onClose}
                aria-label="Dismiss"
                className="w-7 h-7 rounded-full flex items-center justify-center text-muted hover:text-white hover:bg-white/5 transition-colors duration-200 cursor-pointer shrink-0"
            >
                <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
        </div>
    )
}
