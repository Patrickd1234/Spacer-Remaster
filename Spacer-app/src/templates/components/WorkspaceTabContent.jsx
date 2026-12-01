import { EmptyState } from "../../components/ui"
import RecordsTab from "./RecordsTab"
import { WorkspaceOverview, WorkspaceReports } from "./WorkspaceSummaryTabs"

/**
 * The content of one of a template's own tabs on the project page (the
 * "tasks" tab is the project's board and isn't drawn here). `tab` comes from
 * workspaceTabs(): { id, kind, recordType, label }.
 */
export default function WorkspaceTabContent({ tab, definition, projectId, people, currentUserId, canEdit, canManage, tasks, onTaskCreated }) {
    switch (tab.kind) {
        case "overview": {
            const tasksLabel = definition.tabs.find((t) => t.kind === "tasks")?.label ?? "Tasks"
            return <WorkspaceOverview projectId={projectId} definition={definition} tasks={tasks} tasksLabel={tasksLabel} />
        }
        case "records":
            return (
                <RecordsTab
                    key={tab.recordType}
                    projectId={projectId}
                    definition={definition}
                    recordTypeKey={tab.recordType}
                    people={people}
                    currentUserId={currentUserId}
                    canEdit={canEdit}
                    canManage={canManage}
                    tasks={tasks}
                    onTaskCreated={onTaskCreated}
                />
            )
        case "reports":
            return <WorkspaceReports projectId={projectId} definition={definition} />
        default:
            return <EmptyState isFramed icon="help" title={`This template's "${tab.label}" tab isn't supported by this version of Spacer.`} />
    }
}
