import { useRef } from "react"
import { Menu } from "../components/ui"
import AwayBadge from "../availability/AwayBadge"
import { validateImage } from "../general/generalData"
import { profileSubtitle } from "./profileFields"

const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp,image/gif"

function initials(name, email) {
    const source = (name || email || "").trim()
    if (!source) return "?"
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return source.slice(0, 2).toUpperCase()
}

/**
 * The top of the Profile page: the photo (changed from its camera menu),
 * the name, "job title · location", the role and time away.
 * onPickPhoto(file) / onRemovePhoto() resolve to an error message or null;
 * onError(message) reports one (a file that isn't an image, too big…).
 */
export default function ProfileHeader({ profile, roleName, awayPeriod, avatarUrl, onAvatarError, isPhotoBusy, canChangePhoto, onPickPhoto, onRemovePhoto, onError }) {
    const inputRef = useRef(null)
    const subtitle = profileSubtitle(profile)

    const handleFile = async (e) => {
        const file = e.target.files?.[0]
        // Cleared so picking the same file again still fires a change
        e.target.value = ""
        if (!file) return
        const failure = validateImage(file) || await onPickPhoto(file)
        if (failure) onError(failure)
    }
    const handleRemove = async () => {
        const failure = await onRemovePhoto()
        if (failure) onError(failure)
    }

    const photoItems = [
        { label: avatarUrl ? "Change photo" : "Upload a photo", icon: "upload", onClick: () => inputRef.current?.click(), disabled: isPhotoBusy },
        ...(avatarUrl ? [{ label: "Remove photo", icon: "delete", isDanger: true, onClick: handleRemove, disabled: isPhotoBusy }] : []),
    ]

    return (
        <header className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative w-20 h-20 shrink-0">
                <div className={`w-20 h-20 rounded-full overflow-hidden bg-line flex items-center justify-center text-heading font-semibold text-soft ring-1 ring-line ${isPhotoBusy ? "opacity-60" : ""}`}>
                    {avatarUrl
                        ? <img src={avatarUrl} alt="" onError={onAvatarError} className="w-full h-full object-cover" />
                        : <span aria-hidden="true">{initials(profile.name, profile.email)}</span>}
                </div>
                {canChangePhoto && (
                    <div className="absolute -bottom-1 -right-1">
                        <Menu items={photoItems} label="Change your photo" icon="photo_camera" size="sm" align="left" />
                    </div>
                )}
                <input ref={inputRef} type="file" accept={ACCEPTED_TYPES} onChange={handleFile} className="hidden" aria-label="Choose a photo" />
            </div>

            <div className="min-w-0 space-y-1.5">
                <h1 className="text-display font-semibold text-white tracking-tight leading-tight break-words">{profile.name || "Your name"}</h1>
                {subtitle && <p className="text-body text-soft">{subtitle}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small font-medium text-soft">{roleName}</span>
                    {awayPeriod && <AwayBadge person={awayPeriod} />}
                </div>
            </div>
        </header>
    )
}
