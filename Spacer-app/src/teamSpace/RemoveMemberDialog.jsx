import { Button, Dialog } from "../components/ui"

/** Asks before taking someone out of a Team Space; `error` shows under the text. */
export default function RemoveMemberDialog({ name, teamName, error, isRemoving, onConfirm, onClose }) {
    return (
        <Dialog
            title={`Remove ${name}?`}
            size="sm"
            onClose={onClose}
            isDismissable={!isRemoving}
            footer={(
                <>
                    <Button variant="ghost" onClick={onClose} disabled={isRemoving}>Keep them</Button>
                    <Button variant="danger" icon="person_remove" isLoading={isRemoving} onClick={onConfirm}>Remove</Button>
                </>
            )}
        >
            <p className="text-ui text-soft">
                They lose access to {teamName || "this Team Space"} and its projects, unless they were added to a project directly. You can add them back later.
            </p>
            {error && <p role="alert" className="mt-3 text-small text-danger">{error}</p>}
        </Dialog>
    )
}
