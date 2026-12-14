import { useState } from "react";
import {
    Sparkles,
    CircleHelp,
    AlignLeft,
    Layers3,
    CheckCheck,
    ArrowDownUp,
    MousePointer2,
    ChartColumn,
    TextCursorInput,
    ScanSearch,
    BrainCircuit,
    BriefcaseBusiness,
    ChevronDown
} from "lucide-react";

import {
    activityTypes,
    difficultyLevels
} from "../data/ActivityData.js";

const icons = {
    circle: CircleHelp,
    lines: AlignLeft,
    cards: Layers3,
    trueFalse: CheckCheck,
    sorting: ArrowDownUp,
    dragDrop: MousePointer2,
    poll: ChartColumn,
    shortAnswer: TextCursorInput,
    hotspot: ScanSearch,
    problemSolving: BrainCircuit,
    applicationBased: BriefcaseBusiness,
};

function ActivityConfiguration({
                                   settings,
                                   onSettingChange
                               }) {
    const [showCustomDetails, setShowCustomDetails] = useState(
        Boolean(settings.title || settings.description)
    );

    return (
        <section className="activity-configuration-card creative-card">

            <div className="activity-config-group" style={{ marginBottom: "18px" }}>
                <span className="activity-config-label">
                    <Sparkles size={12} style={{ verticalAlign: "middle", marginRight: "5px", color: "#7C3AED" }} />
                    QUESTION TYPE
                </span>

                <div className="activity-types creative-type-grid">
                    {activityTypes.map((type) => {
                        const Icon = icons[type.icon];
                        const active = settings.activityType === type.id;

                        return (
                            <button
                                type="button"
                                key={type.id}
                                className={`activity-type creative-type-tile ${active ? "active" : ""}`}
                                style={{ "--type-color": type.color || "#6D28D9" }}
                                onClick={() => onSettingChange("activityType", type.id)}
                            >
                                <span className="creative-type-icon-wrap">
                                    <Icon size={16} />
                                </span>
                                <span>{type.shortLabel || type.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="activity-config-group" style={{ marginBottom: "14px" }}>
                <span className="activity-config-label">
                    DIFFICULTY
                </span>

                <div className="difficulty-pill-group">
                    {difficultyLevels.map((level) => {
                        const active = settings.difficulty === level;
                        return (
                            <button
                                type="button"
                                key={level}
                                className={`difficulty-pill diff-${level.toLowerCase()} ${active ? "active" : ""}`}
                                onClick={() => onSettingChange("difficulty", level)}
                            >
                                {level}
                            </button>
                        );
                    })}
                </div>
            </div>

            <button
                type="button"
                className="creative-collapse-toggle"
                onClick={() => setShowCustomDetails((v) => !v)}
            >
                <span>Custom Title & Note (Optional)</span>
                <ChevronDown
                    size={14}
                    style={{
                        transform: showCustomDetails ? "rotate(180deg)" : "none",
                        transition: "transform 0.15s ease"
                    }}
                />
            </button>

            {showCustomDetails && (
                <div className="creative-collapse-body">
                    <input
                        id="activity-custom-title"
                        type="text"
                        maxLength={150}
                        className="activity-config-input"
                        value={settings.title || ""}
                        onChange={(event) => onSettingChange("title", event.target.value)}
                        placeholder="Custom activity title..."
                    />
                    <textarea
                        id="activity-custom-description"
                        rows={2}
                        maxLength={900}
                        className="activity-config-textarea"
                        value={settings.description || ""}
                        onChange={(event) => onSettingChange("description", event.target.value)}
                        placeholder="Optional instruction note..."
                    />
                </div>
            )}

        </section>
    );
}

export default ActivityConfiguration;
