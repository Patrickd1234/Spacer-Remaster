import { Link } from "react-router-dom"
import PlanetLoader from "../PlanetLoader"
import { buttonClass, buttonIconClass, buttonIconSize } from "./uiClasses"

/**
 * The app's button. variant: primary (the one main action, lime), secondary,
 * ghost or danger; size: sm (32px) or md (36px). `to` makes it a link.
 * isLoading shows a spinner and blocks clicks while something saves.
 */
export function Button({ variant = "secondary", size = "md", icon = null, trailingIcon = null, isLoading = false, to = null, className = "", children, ...props }) {
    const classes = `${buttonClass({ variant, size })} ${className}`
    const content = (
        <>
            {isLoading
                ? <PlanetLoader className={buttonIconSize(size)} />
                : icon && <span className={buttonIconClass(size)} aria-hidden="true">{icon}</span>}
            {children}
            {trailingIcon && <span className={buttonIconClass(size)} aria-hidden="true">{trailingIcon}</span>}
        </>
    )
    if (to) return <Link to={to} className={classes} {...props}>{content}</Link>
    return (
        <button type="button" {...props} disabled={props.disabled || isLoading} aria-busy={isLoading || undefined} className={classes}>
            {content}
        </button>
    )
}

/** A square icon button; `label` is read out and shown as a tooltip. */
export function IconButton({ icon, label, variant = "ghost", size = "md", className = "", ...props }) {
    return (
        <button type="button" aria-label={label} title={label} {...props} className={`${buttonClass({ variant, size, isIconOnly: true })} ${className}`}>
            <span className={buttonIconClass(size)} aria-hidden="true">{icon}</span>
        </button>
    )
}
