import { orgInitial } from "../orgLogo"

const SIZES = {
    sm: { box: "w-7 h-7 rounded-md", text: "text-ui" },
    lg: { box: "w-16 h-16 rounded-xl", text: "text-heading" },
}

/**
 * The organization's mark: its logo on a white tile (logos are mostly made for
 * light backgrounds, so they stay readable in dark mode), else the first
 * letter of its name. Decorative: the name is always written next to it.
 */
export default function OrgMark({ name, logoUrl = null, size = "sm", onError = undefined }) {
    const { box, text } = SIZES[size] || SIZES.sm
    if (logoUrl) {
        return (
            <span className={`${box} shrink-0 overflow-hidden bg-[#ffffff] border border-line flex items-center justify-center`}>
                <img src={logoUrl} alt="" onError={onError} className="w-full h-full object-contain p-0.5" />
            </span>
        )
    }
    return (
        <span className={`${box} ${text} shrink-0 bg-accent/15 text-accent-ink flex items-center justify-center font-semibold`} aria-hidden="true">
            {orgInitial(name)}
        </span>
    )
}
