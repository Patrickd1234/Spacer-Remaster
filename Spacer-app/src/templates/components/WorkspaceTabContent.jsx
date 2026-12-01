import { EmptyState } from "../../components/ui"
import RecordsTab from "./RecordsTab"
import { WorkspaceOverview, WorkspaceReports } from "./WorkspaceSummaryTabs"
import { RecordStatsRow, WorkspaceBudgetTab, WorkspacePerformanceTab } from "./WorkspaceCampaignTabs"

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
                <div className="space-y-4">
                {tab.stats && <RecordStatsRow projectId={projectId} recordTypeKey={tab.recordType} stats={tab.stats} />}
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
                </div>
            )
        case "reports":
            return <WorkspaceReports projectId={projectId} definition={definition} />
        case "budget":
            return <WorkspaceBudgetTab projectId={projectId} definition={definition} />
        case "performance":
            return <WorkspacePerformanceTab projectId={projectId} />
        default:
            return <EmptyState isFramed icon="help" title={`This template's "${tab.label}" tab isn't supported by this version of Spacer.`} />
    }
}
