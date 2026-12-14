import { Sparkles } from "lucide-react";
import { getStageMeta } from "../../Activities/data/ActivityData.js";

function GenerationDetails({ activity, moduleInfo }) {
    const stageMeta = getStageMeta(activity);

    return (
        <section className="generation-details-card">

            <div className="details-card-title">
                <Sparkles size={10} />
                Activity & Stage Details
            </div>

            <div className="details-section">
                <span className="details-label">
                    COURSE / MODULE
                </span>

                <strong>
                    {moduleInfo?.courseName
                        ? `${moduleInfo.courseName} · ${moduleInfo.moduleName}`
                        : `Module #${activity?.moduleId || "N/A"}`}
                </strong>
            </div>

            <div className="details-section">
                <span className="details-label">
                    OCEAN ACTIVITY MAP STAGE
                </span>

                <strong>
                    {stageMeta
                        ? `${stageMeta.title} (${stageMeta.rewardName})`
                        : "Auto (By Difficulty & Order)"}
                </strong>
            </div>

            <div className="details-section">
                <span className="details-label">
                    ACTIVITY TYPE
                </span>

                <strong>
                    {activity?.activityType || "N/A"}
                </strong>
            </div>

            <div className="details-section">
                <span className="details-label">
                    DIFFICULTY LEVEL
                </span>

                <strong>
                    {activity?.difficulty || "N/A"}
                </strong>
            </div>

            <div className="details-section">
                <span className="details-label">
                    QUESTIONS & TOTAL MARKS
                </span>

                <strong>
                    {activity?.questions?.length || 0} Questions · {activity?.totalMarks || 0} Marks
                </strong>
            </div>

            <div className="details-section">
                <span className="details-label">
                    ACTIVITY STATUS
                </span>

                <strong>
                    {activity?.status || "N/A"}
                </strong>
            </div>

        </section>
    );
}

export default GenerationDetails;