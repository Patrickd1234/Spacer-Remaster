import { EmptyState } from "../../components/ui"
import RecordsTab from "./RecordsTab"
import { WorkspaceOverview, WorkspaceReports } from "./WorkspaceSummaryTabs"
import { RecordStatsRow, WorkspaceBudgetTab, WorkspacePerformanceTab } from "./WorkspaceCampaignTabs"
import KpiManagement from "../bi/KpiManagement"
import BiOverview from "../bi/BiOverview"
import PerformanceAnalysis from "../bi/PerformanceAnalysis"
import DepartmentPerformance from "../bi/DepartmentPerformance"
import PerformanceByPeriod from "../bi/PerformanceByPeriod"
import BiReports from "../bi/BiReports"
import QaOverview from "../qa/QaOverview"

/**
 * The content of one of a template's own tabs on the project page (the
 * "tasks" tab is the project's board and isn't drawn here). `tab` comes from
 * workspaceTabs(): { id, kind, recordType, label }. onOpenTab(id) switches to
 * another of the workspace's tabs (the Overview's "All test cases").
 */
export default function WorkspaceTabContent({ tab, definition, projectId, people, currentUserId, canEdit, canManage, tasks, onTaskCreated, onOpenTab = null }) {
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
        case "biKpis":
            return <KpiManagement projectId={projectId} definition={definition} people={people} currentUserId={currentUserId} canEdit={canEdit} canManage={canManage} />
        case "biOverview":
            return <BiOverview projectId={projectId} definition={definition} canEdit={canEdit} />
        case "biAnalysis":
            return <PerformanceAnalysis projectId={projectId} definition={definition} />
        case "biDepartments":
            return <DepartmentPerformance projectId={projectId} definition={definition} />
        case "biPeriods":
            return <PerformanceByPeriod projectId={projectId} />
        case "qaOverview":
            return <QaOverview projectId={projectId} definition={definition} people={people} canEdit={canEdit} onOpenTab={onOpenTab} />
        case "biReports":
            return <BiReports projectId={projectId} definition={definition} people={people} canEdit={canEdit} />
        default:
            return <EmptyState isFramed icon="help" title={`This template's "${tab.label}" tab isn't supported by this version of Spacer.`} />
    }
}
