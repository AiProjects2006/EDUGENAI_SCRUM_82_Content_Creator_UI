import {
    Compass,
    Send,
    Trophy,
    Trash2
} from "lucide-react";
import { getStageMeta, stripStageTag } from "../../Activities/data/ActivityData.js";

function ActivityHeader({
                            activity,
                            moduleInfo,
                            onPublish,
                            onDeleteActivity,
                            isDeleting = false
                        }) {
    const stageMeta = getStageMeta(activity);
    const cleanDesc = stripStageTag(activity?.description);
    const statusLower = String(activity?.status || "DRAFT").toLowerCase();

    return (
        <header className="generated-activity-header creative-showcase-header">

            <div className="generated-activity-title-area">

                <div className="generated-header-badges" style={{ marginTop: 0, marginBottom: "8px" }}>
                    <span className={`generated-status-badge status-${statusLower}`}>
                        {activity.status || "DRAFT"}
                    </span>

                    <span
                        className="generated-stage-badge"
                        style={
                            stageMeta
                                ? { "--stage-accent": stageMeta.accentColor }
                                : undefined
                        }
                    >
                        <Compass size={12} />
                        {stageMeta
                            ? `Stage ${stageMeta.stageNumber} · ${stageMeta.shortTitle}`
                            : "Auto Stage"}
                    </span>

                    {stageMeta && (
                        <span className="generated-reward-chip">
                            <Trophy size={11} />
                            {stageMeta.rewardName}
                        </span>
                    )}

                    <span className="creative-type-chip-mini">
                        {String(activity?.activityType || "").replaceAll("_", " ")}
                    </span>

                    <span className="creative-type-chip-mini">
                        {activity?.difficulty || "MEDIUM"} · {activity?.totalMarks || 0} pts
                    </span>
                </div>

                <h2>
                    {activity.title}
                </h2>

                <div className="creative-showcase-subrow">
                    <span>
                        {moduleInfo?.courseName
                            ? `${moduleInfo.courseName} → ${moduleInfo.moduleName}`
                            : `Module #${activity.moduleId}`}
                    </span>
                    {cleanDesc && (
                        <span className="creative-showcase-note">· {cleanDesc}</span>
                    )}
                </div>

            </div>

            <div className="generated-activity-actions">

                <button
                    type="button"
                    className="activity-publish-button creative-stage-cta"
                    onClick={onPublish}
                    disabled={activity.status === "ARCHIVED"}
                >
                    <Send size={13} />
                    {activity.status === "PUBLISHED"
                        ? stageMeta
                            ? `Stage ${stageMeta.stageNumber}`
                            : "Set Stage"
                        : stageMeta
                            ? `Publish Stage ${stageMeta.stageNumber}`
                            : "Publish"}
                </button>

                {onDeleteActivity && (
                    <button
                        type="button"
                        className="creative-delete-icon-btn"
                        onClick={onDeleteActivity}
                        disabled={isDeleting}
                        title="Delete Activity"
                        aria-label="Delete Activity"
                    >
                        <Trash2 size={15} />
                    </button>
                )}

            </div>

        </header>
    );
}

export default ActivityHeader;