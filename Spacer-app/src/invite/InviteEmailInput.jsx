import { useId, useRef, useState } from "react"
import { splitInviteText, suggestPeople } from "./inviteList"

// Where an address ends while typing: a comma, semicolon, space or new line
const LAST_SEPARATOR = /[,;\s][^,;\s]*$/

const initialOf = (text) => String(text || "?").trim().charAt(0).toUpperCase() || "?"

const CHIP_CLASS = {
    person: "border-line bg-raised text-white",
    new: "border-line bg-raised text-white",
    member: "border-warning/40 bg-warning/10 text-warning",
    invalid: "border-danger/50 bg-danger/10 text-danger",
}
const CHIP_TITLE = {
    person: "In your organization: added straight away",
    new: "New to Spacer: gets an email to set up their account",
    member: "Already in this team space: skipped",
    invalid: "Not an email address: click to fix",
}

function EntryChip({ entry, isDisabled, onRemove, onEdit }) {
    const label = entry.name || entry.email
    return (
        <li className={`inline-flex items-center gap-1.5 max-w-full rounded-full border pl-1 pr-0.5 py-0.5 text-small ${CHIP_CLASS[entry.state]}`} title={`${entry.email}. ${CHIP_TITLE[entry.state]}`}>
            {entry.state === "person" || entry.state === "member" ? (
                <span aria-hidden="true" className="w-5 h-5 shrink-0 rounded-full bg-violet-500/80 text-[#ffffff] text-micro font-semibold flex items-center justify-center">{initialOf(label)}</span>
            ) : (
                <span className="material-symbols-outlined text-[16px] pl-0.5" aria-hidden="true">{entry.state === "invalid" ? "error" : "mail"}</span>
            )}
            {entry.state === "invalid" ? (
                <button type="button" disabled={isDisabled} onClick={() => onEdit(entry.email)} className="truncate underline decoration-dotted underline-offset-2 cursor-pointer">{entry.email}</button>
            ) : (
                <span className="truncate">{label}</span>
            )}
            {entry.state === "member" && <span className="text-caption shrink-0">· already here</span>}
            <span className="sr-only">. {CHIP_TITLE[entry.state]}</span>
            <button type="button" disabled={isDisabled} onClick={() => onRemove(entry.email)} aria-label={`Remove ${label}`} className="w-5 h-5 shrink-0 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-line cursor-pointer">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
            </button>
        </li>
    )
}

/**
 * Addresses as chips, with a box to type or paste more. Typing a name offers
 * the organization's people; a comma, space or Enter turns a typed address
 * into a chip; a pasted list becomes many at once.
 */
export default function InviteEmailInput({ entries, people, memberIds, isDisabled, describedBy, onAdd, onRemove }) {
    const [text, setText] = useState("")
    const [activeIndex, setActiveIndex] = useState(0)
    const [isOpen, setIsOpen] = useState(false)
    const [hint, setHint] = useState(null)
    const inputRef = useRef(null)
    const listId = useId()
    const suggestions = isOpen ? suggestPeople(people, memberIds, entries, text) : []
    const active = suggestions[Math.min(activeIndex, suggestions.length - 1)]

    const commit = (raw) => {
        const emails = splitInviteText(raw)
        if (emails.length > 0) onAdd(emails)
        return emails.length > 0
    }
    const pick = (person) => {
        onAdd([person.email])
        setText("")
        setHint(null)
        inputRef.current?.focus()
    }
    const change = (value) => {
        setHint(null)
        setIsOpen(true)
        setActiveIndex(0)
        const cut = value.search(LAST_SEPARATOR)
        // A finished address followed by a separator becomes a chip; names may have spaces
        if (cut >= 0 && value.slice(0, cut).includes("@") && commit(value.slice(0, cut))) setText(value.slice(cut + 1))
        else setText(value)
    }
    const submitText = () => {
        if (active && !text.includes("@")) return pick(active)
        if (commit(text)) { setText(""); return }
        if (text.trim()) setHint(`No one in your organization matches “${text.trim()}”. Type their email address to invite them.`)
    }
    const onKeyDown = (e) => {
        if (e.key === "Enter") { e.preventDefault(); submitText() }
        else if (e.key === "ArrowDown" && suggestions.length) { e.preventDefault(); setActiveIndex((i) => (i + 1) % suggestions.length) }
        else if (e.key === "ArrowUp" && suggestions.length) { e.preventDefault(); setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length) }
        else if (e.key === "Escape" && suggestions.length) { e.stopPropagation(); setIsOpen(false) }
        else if (e.key === "Backspace" && !text && entries.length) onRemove(entries.at(-1).email)
    }
    const onPaste = (e) => {
        const pasted = e.clipboardData.getData("text")
        if (!pasted.includes("@")) return
        e.preventDefault()
        commit(`${text} ${pasted}`)
        setText("")
    }
    const edit = (email) => {
        onRemove(email)
        setText(email)
        inputRef.current?.focus()
    }

    return (
        <div className="relative">
            <div
                onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); inputRef.current?.focus() } }}
                className="min-h-24 flex flex-wrap content-start items-center gap-1.5 rounded-xl border border-line bg-canvas p-2 cursor-text transition-colors focus-within:border-accent-ink/60"
            >
                {entries.length > 0 && (
                    <ul className="contents" aria-label="People to invite">
                        {entries.map((entry) => <EntryChip key={entry.email} entry={entry} isDisabled={isDisabled} onRemove={onRemove} onEdit={edit} />)}
                    </ul>
                )}
                <input
                    ref={inputRef}
                    id="invite-people-input"
                    type="text"
                    role="combobox"
                    aria-expanded={suggestions.length > 0}
                    aria-controls={listId}
                    aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
                    aria-describedby={describedBy}
                    autoComplete="off"
                    autoFocus
                    disabled={isDisabled}
                    value={text}
                    placeholder={entries.length ? "Add more…" : "Type names or emails, or paste a list"}
                    onChange={(e) => change(e.target.value)}
                    onKeyDown={onKeyDown}
                    onPaste={onPaste}
                    onFocus={() => setIsOpen(true)}
                    onBlur={() => { setIsOpen(false); if (text.includes("@") && commit(text)) setText("") }}
                    className="flex-1 min-w-[12rem] bg-transparent border-0 px-1.5 py-1 text-ui text-white placeholder:text-faint focus:outline-none focus:ring-0 focus:ring-offset-0"
                />
            </div>
            {suggestions.length > 0 && (
                <ul id={listId} role="listbox" aria-label="People in your organization" className="absolute z-10 left-0 right-0 mt-1 rounded-xl border border-line bg-raised shadow-xl p-1">
                    {suggestions.map((person) => (
                        <li
                            key={person.id}
                            id={`${listId}-${person.id}`}
                            role="option"
                            aria-selected={person === active}
                            onMouseDown={(e) => { e.preventDefault(); pick(person) }}
                            onMouseEnter={() => setActiveIndex(suggestions.indexOf(person))}
                            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 cursor-pointer ${person === active ? "bg-surface2" : ""}`}
                        >
                            <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-full bg-violet-500/80 text-[#ffffff] text-caption font-semibold flex items-center justify-center">{initialOf(person.name || person.email)}</span>
                            <span className="min-w-0">
                                <span className="block truncate text-ui text-white">{person.name || person.email}</span>
                                {person.name && <span className="block truncate text-caption text-muted">{person.email}</span>}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {hint && <p role="status" className="text-caption text-muted mt-1.5">{hint}</p>}
        </div>
    )
}
