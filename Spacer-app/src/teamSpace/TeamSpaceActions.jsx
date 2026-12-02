import { Button, Menu } from "../components/ui"

/**
 * The Team Space header's buttons: Templates and Add member, Add Team Space as
 * the one main action, and Delete in the ⋯ menu (out of the way, like Jira).
 * Each shows only for people who may use it.
 */
export default function TeamSpaceActions({ canUseTemplates, templatesHref, canAddMembers, canCreateDepartment, canDelete, isDeleting, onAddMember, onCreateDepartment, onDelete }) {
    const menuItems = canDelete
        ? [{ label: "Delete Team Space", icon: "delete", isDanger: true, disabled: isDeleting, onClick: onDelete }]
        : []
    if (!canUseTemplates && !canAddMembers && !canCreateDepartment && menuItems.length === 0) return null
    return (
        <>
            {canUseTemplates && <Button icon="dashboard_customize" to={templatesHref}>Templates</Button>}
            {canAddMembers && <Button icon="person_add" onClick={onAddMember}>Add member</Button>}
            {canCreateDepartment && <Button variant="primary" icon="add" onClick={onCreateDepartment}>Add Team Space</Button>}
            {menuItems.length > 0 && <Menu label="More Team Space options" items={menuItems} />}
        </>
    )
}
