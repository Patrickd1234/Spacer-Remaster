import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../supabase"
import { useMyAvatar } from "../avatars/myAvatar"

// Signed-in user at the bottom of the sidebar, with profile/settings/log out menu
export default function SidebarProfile({ name, email, isExpanded }) {
    const navigate = useNavigate()
    const menuRef = useRef(null)
    const [isOpen, setIsOpen] = useState(false)
    const { url: avatarUrl, handleImageError } = useMyAvatar()

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) setIsOpen(false)
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    const handleLogout = async () => {
        await supabase.auth.signOut()
        localStorage.removeItem("userId")
        localStorage.removeItem("userEmail")
        navigate("/login")
    }

    const avatar = (
        <div className="w-9 h-9 rounded-full overflow-hidden bg-line-strong text-white flex items-center justify-center font-semibold text-body border border-line shrink-0">
            {avatarUrl
                ? <img src={avatarUrl} alt="" onError={handleImageError} className="w-full h-full object-cover" />
                : name.charAt(0).toUpperCase()}
        </div>
    )

    return (
        <div className="mt-auto px-4 border-t border-line pt-4 pb-2 relative" ref={menuRef}>
            <button type="button" onClick={() => setIsOpen((open) => !open)} title={isExpanded ? undefined : name} className="w-full cursor-pointer">
                {isExpanded ? (
                    <div className="flex items-center justify-between px-3 py-1 group rounded-lg hover:bg-line transition-colors">
                        <div className="flex items-center gap-3 min-w-0 text-left">
                            {avatar}
                            <div className="flex flex-col min-w-0">
                                <span className="text-white text-body font-medium leading-tight truncate">{name}</span>
                                <span className="text-muted text-small truncate">{email}</span>
                            </div>
                        </div>
                        <span className={`material-symbols-outlined text-muted group-hover:text-white transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>expand_more</span>
                    </div>
                ) : (
                    <div className="flex justify-center px-3 py-1 rounded-lg hover:bg-line transition-colors">{avatar}</div>
                )}
            </button>

            {isOpen && (
                <div className={`font-body-md absolute ${isExpanded ? "left-4 right-4" : "left-16 w-48"} bottom-full mb-2 bg-surface1 border border-line rounded-xl shadow-xl overflow-hidden z-50`}>
                    <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-4 py-3 text-muted hover:text-white hover:bg-line transition-colors">
                        <span className="material-symbols-outlined text-[20px]">person</span>
                        <span className="text-sm font-medium">Your Profile</span>
                    </Link>
                    <Link to="/settings" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-4 py-3 text-muted hover:text-white hover:bg-line transition-colors">
                        <span className="material-symbols-outlined text-[20px]">settings</span>
                        <span className="text-sm font-medium">Settings</span>
                    </Link>
                    <Link to="/help" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-4 py-3 text-muted hover:text-white hover:bg-line transition-colors">
                        <span className="material-symbols-outlined text-[20px]">help</span>
                        <span className="text-sm font-medium">Help</span>
                    </Link>
                    <div className="h-[1px] bg-line mx-2" />
                    <button type="button" onClick={() => { setIsOpen(false); handleLogout() }} className="w-full flex items-center gap-3 px-4 py-3 text-danger hover:bg-danger/10 transition-colors cursor-pointer">
                        <span className="material-symbols-outlined text-[20px]">logout</span>
                        <span className="text-sm font-medium">Log out</span>
                    </button>
                </div>
            )}
        </div>
    )
}
