import { useState } from "react";
import {
    Plus,
    Trash2,
    CheckCircle2,
    Save,
    Send,
    GripVertical,
    ArrowUp,
    ArrowDown,
    Crosshair
} from "lucide-react";
import {
    activityMapStages,
    activityTypes
} from "../data/ActivityData.js";

function ActivityPreview({
                             course,
                             lesson,
                             settings,
                             questions,
                             isSaving = false,
                             onAddQuestion,
                             onUpdateQuestion,
                             onUpdateOption,
                             onSetCorrectAnswer,
                             onDeleteQuestion,
                             onSaveActivity
                         }) {
    const [activeHotspotRegionByQ, setActiveHotspotRegionByQ] = useState({});
    const [brokenHotspotImg, setBrokenHotspotImg] = useState({});

    const typeMeta = activityTypes.find((t) => t.id === settings.activityType);
    const stageMeta =
        activityMapStages.find((s) => s.id === (settings.mapStage || "1")) ||
        activityMapStages[0];
    const totalPoints = questions.reduce(
        (sum, q) => sum + Math.max(1, Number(q.points) || 1),
        0
    );

    const handleAddOption = (question) => {
        const currentOptions = question.options || [];
        if (currentOptions.length >= 6) return;
        const nextId =
            currentOptions.reduce((max, o) => Math.max(max, Number(o.id) || 0), 0) + 1;
        onUpdateQuestion(question.id, "options", [
            ...currentOptions,
            { id: nextId, text: "", correct: false }
        ]);
    };

    const handleRemoveOption = (question, optionId) => {
        const currentOptions = question.options || [];
        if (currentOptions.length <= 2) return;
        let nextOptions = currentOptions.filter((o) => o.id !== optionId);
        if (
            settings.activityType !== "poll" &&
            !nextOptions.some((o) => o.correct)
        ) {
            nextOptions = nextOptions.map((o, idx) => ({ ...o, correct: idx === 0 }));
        }
        onUpdateQuestion(question.id, "options", nextOptions);
    };

    const handleAddMatchingPair = (question) => {
        const currentPairs = question.matchingPairs || [];
        const nextId =
            currentPairs.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
        onUpdateQuestion(question.id, "matchingPairs", [
            ...currentPairs,
            { id: nextId, leftItem: "", rightItem: "" }
        ]);
    };

    const handleRemoveMatchingPair = (question, pairId) => {
        const currentPairs = question.matchingPairs || [];
        if (currentPairs.length <= 2) return;
        onUpdateQuestion(
            question.id,
            "matchingPairs",
            currentPairs.filter((p) => p.id !== pairId)
        );
    };

    const handleAddSortingItem = (question) => {
        const currentItems = question.sortingItems || [];
        const nextId =
            currentItems.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
        onUpdateQuestion(question.id, "sortingItems", [
            ...currentItems,
            { id: nextId, itemText: "", correctOrder: currentItems.length + 1 }
        ]);
    };

    const handleRemoveSortingItem = (question, itemId) => {
        const currentItems = question.sortingItems || [];
        if (currentItems.length <= 2) return;
        const nextItems = currentItems
            .filter((item) => item.id !== itemId)
            .map((item, idx) => ({ ...item, correctOrder: idx + 1 }));
        onUpdateQuestion(question.id, "sortingItems", nextItems);
    };

    const handleMoveSortingItem = (question, index, direction) => {
        const currentItems = [...(question.sortingItems || [])];
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= currentItems.length) return;
        [currentItems[index], currentItems[targetIndex]] = [
            currentItems[targetIndex],
            currentItems[index]
        ];
        onUpdateQuestion(
            question.id,
            "sortingItems",
            currentItems.map((item, idx) => ({ ...item, correctOrder: idx + 1 }))
        );
    };

    const handleAddDragDropPair = (question) => {
        const dragItems = question.dragItems || [];
        const dropZones = question.dropZones || [];
        const nextId =
            dragItems.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0) + 1;
        const nextItems = [...dragItems, { id: nextId, itemText: "", imageUrl: null }];
        const nextZones = [...dropZones, { id: nextId, zoneLabel: "" }];
        onUpdateQuestion(question.id, "dragItems", nextItems);
        onUpdateQuestion(question.id, "dropZones", nextZones);
        onUpdateQuestion(
            question.id,
            "dragMappings",
            nextItems.map((_, idx) => ({ dragItemIndex: idx + 1, dropZoneIndex: idx + 1 }))
        );
    };

    const handleRemoveDragDropPair = (question, index) => {
        const dragItems = question.dragItems || [];
        const dropZones = question.dropZones || [];
        if (dragItems.length <= 2) return;
        const nextItems = dragItems.filter((_, idx) => idx !== index);
        const nextZones = dropZones.filter((_, idx) => idx !== index);
        onUpdateQuestion(question.id, "dragItems", nextItems);
        onUpdateQuestion(question.id, "dropZones", nextZones);
        onUpdateQuestion(
            question.id,
            "dragMappings",
            nextItems.map((_, idx) => ({ dragItemIndex: idx + 1, dropZoneIndex: idx + 1 }))
        );
    };

    const handleAddHotspotRegion = (question) => {
        const currentRegions = question.hotspotRegions || [];
        const nextId =
            currentRegions.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
        const nextIndex = currentRegions.length;
        onUpdateQuestion(question.id, "hotspotRegions", [
            ...currentRegions,
            { id: nextId, xCoordinate: 35, yCoordinate: 35, width: 25, height: 25 }
        ]);
        setActiveHotspotRegionByQ((prev) => ({ ...prev, [question.id]: nextIndex }));
    };

    const handleRemoveHotspotRegion = (question, index) => {
        const currentRegions = question.hotspotRegions || [];
        if (currentRegions.length <= 1) return;
        onUpdateQuestion(
            question.id,
            "hotspotRegions",
            currentRegions.filter((_, idx) => idx !== index)
        );
        setActiveHotspotRegionByQ((prev) => ({ ...prev, [question.id]: 0 }));
    };

    const handleHotspotImageClick = (event, question) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const clickXPct = Math.round(((event.clientX - rect.left) / rect.width) * 100);
        const clickYPct = Math.round(((event.clientY - rect.top) / rect.height) * 100);
        const activeIdx = Math.min(
            activeHotspotRegionByQ[question.id] ?? 0,
            Math.max(0, (question.hotspotRegions?.length || 1) - 1)
        );

        const updatedRegions = (question.hotspotRegions || []).map((region, idx) => {
            if (idx !== activeIdx) return region;
            const w = Math.max(5, Math.min(100, Number(region.width) || 25));
            const h = Math.max(5, Math.min(100, Number(region.height) || 25));
            const xCoordinate = Math.max(0, Math.min(100 - w, Math.round(clickXPct - w / 2)));
            const yCoordinate = Math.max(0, Math.min(100 - h, Math.round(clickYPct - h / 2)));
            return { ...region, xCoordinate, yCoordinate, width: w, height: h };
        });

        onUpdateQuestion(question.id, "hotspotRegions", updatedRegions);
    };

    return (
        <div className="activity-editor creative-editor-shell">

            <div className="activity-editor-header creative-editor-top">

                <div>
                    <div className="creative-meta-chips">
                        <span
                            className="creative-chip chip-type"
                            style={{ "--chip-color": typeMeta?.color || "#6D28D9" }}
                        >
                            {typeMeta?.label || settings.activityType}
                        </span>
                        <span
                            className="creative-chip chip-stage"
                            style={{ "--chip-color": stageMeta?.accentColor || "#0EA5E9" }}
                        >
                            {stageMeta?.stageNumber
                                ? `Stage ${stageMeta.stageNumber} · ${stageMeta.rewardName}`
                                : "Auto Stage"}
                        </span>
                        <span className={`creative-chip chip-diff diff-${settings.difficulty.toLowerCase()}`}>
                            {settings.difficulty}
                        </span>
                        <span className="creative-chip chip-count">
                            {questions.length}Q · {totalPoints} pts
                        </span>
                    </div>

                    <p className="creative-course-line">
                        {course} → <strong>{lesson}</strong>
                    </p>
                </div>

                <div className="activity-editor-actions">

                    <button
                        type="button"
                        className="activity-add-question"
                        onClick={onAddQuestion}
                    >
                        <Plus size={14} />
                        Add Q
                    </button>

                    <button
                        type="button"
                        className="activity-draft-button"
                        onClick={() => onSaveActivity("DRAFT")}
                        disabled={!questions.length || isSaving}
                    >
                        <Save size={14} />
                        {isSaving ? "..." : "Draft"}
                    </button>

                    <button
                        type="button"
                        className="activity-save-button creative-publish-cta"
                        onClick={() => onSaveActivity("PUBLISHED")}
                        disabled={!questions.length || isSaving}
                    >
                        <Send size={14} />
                        {stageMeta?.stageNumber
                            ? `Publish Stage ${stageMeta.stageNumber}`
                            : "Publish"}
                    </button>

                </div>

            </div>

            {questions.length === 0 ? (
                <div className="activity-empty-editor creative-empty-canvas">

                    <div className="activity-empty-icon">
                        <Plus size={28} />
                    </div>

                    <h3>
                        Ready for Question #1
                    </h3>

                    <p>
                        {typeMeta?.label || settings.activityType} ·{" "}
                        {stageMeta?.stageNumber
                            ? `Stage ${stageMeta.stageNumber} (${stageMeta.rewardName})`
                            : "Auto Stage"}
                    </p>

                    <button
                        type="button"
                        onClick={onAddQuestion}
                    >
                        <Plus size={15} />
                        Add First Question
                    </button>

                </div>
            ) : (
                <div className="activity-question-list">

                    {questions.map(
                        (question, questionIndex) => (
                            <article
                                className="activity-question-card"
                                key={question.id}
                            >

                                <div className="activity-question-header">

                                    <div className="activity-question-number">
                                        <GripVertical size={13} />
                                        <span>
                                            Question {questionIndex + 1}
                                        </span>
                                    </div>

                                    <div className="activity-question-header-right">
                                        <label
                                            htmlFor={`q-points-${question.id}`}
                                            className="activity-points-label"
                                        >
                                            Points
                                            <input
                                                id={`q-points-${question.id}`}
                                                type="number"
                                                min="1"
                                                max="20"
                                                value={question.points ?? 2}
                                                onChange={(event) =>
                                                    onUpdateQuestion(
                                                        question.id,
                                                        "points",
                                                        Math.max(1, Number(event.target.value) || 1)
                                                    )
                                                }
                                            />
                                        </label>

                                        <button
                                            type="button"
                                            className="activity-question-delete-btn"
                                            onClick={() =>
                                                onDeleteQuestion(
                                                    question.id
                                                )
                                            }
                                            aria-label="Delete question"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>

                                </div>

                                <div className="activity-question-body">

                                    <label>
                                        QUESTION
                                    </label>

                                    <textarea
                                        value={
                                            question.question
                                        }
                                        onChange={(event) =>
                                            onUpdateQuestion(
                                                question.id,
                                                "question",
                                                event.target.value
                                            )
                                        }
                                        placeholder={
                                            settings.activityType === "fill-blanks"
                                                ? "Write your question using ______ for the blank space..."
                                                : "Write your question here..."
                                        }
                                    />

                                    {["mcq", "true-false", "poll"].includes(settings.activityType) ? (
                                        <>
                                            <div className="activity-options-heading">
                                                <span>ANSWER OPTIONS</span>
                                                <small>
                                                    {settings.activityType === "poll"
                                                        ? "Students can vote for any option"
                                                        : "Click a letter button to mark the correct answer"}
                                                </small>
                                            </div>

                                            <div className="activity-options">
                                                {(question.options || []).map((option, optionIndex) => (
                                                    <div
                                                        className={`activity-option ${
                                                            option.correct ? "correct" : ""
                                                        }`}
                                                        key={option.id}
                                                    >
                                                        {settings.activityType === "poll" ? (
                                                            <span className="activity-correct-button">
                                                                {String.fromCharCode(65 + optionIndex)}
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="activity-correct-button"
                                                                onClick={() =>
                                                                    onSetCorrectAnswer(question.id, option.id)
                                                                }
                                                                title="Mark as correct answer"
                                                            >
                                                                {option.correct ? (
                                                                    <CheckCircle2 size={16} />
                                                                ) : (
                                                                    String.fromCharCode(65 + optionIndex)
                                                                )}
                                                            </button>
                                                        )}

                                                        <input
                                                            type="text"
                                                            value={option.text}
                                                            readOnly={settings.activityType === "true-false"}
                                                            onChange={(event) =>
                                                                onUpdateOption(
                                                                    question.id,
                                                                    option.id,
                                                                    event.target.value
                                                                )
                                                            }
                                                            placeholder={`Answer option ${optionIndex + 1}`}
                                                        />

                                                        {["mcq", "poll"].includes(settings.activityType) &&
                                                            (question.options || []).length > 2 && (
                                                                <button
                                                                    type="button"
                                                                    className="activity-inline-remove-btn"
                                                                    onClick={() =>
                                                                        handleRemoveOption(question, option.id)
                                                                    }
                                                                    title="Remove option"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            )}
                                                    </div>
                                                ))}

                                                {["mcq", "poll"].includes(settings.activityType) &&
                                                    (question.options || []).length < 6 && (
                                                        <button
                                                            type="button"
                                                            className="activity-inline-add-btn"
                                                            onClick={() => handleAddOption(question)}
                                                        >
                                                            <Plus size={13} /> Add Option
                                                        </button>
                                                    )}
                                            </div>
                                        </>
                                    ) : settings.activityType === "fill-blanks" ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>
                                            <label>CORRECT ANSWER (FILL IN THE BLANK)</label>

                                            <input
                                                type="text"
                                                value={question.fillBlanks?.[0]?.correctAnswer || ""}
                                                onChange={(event) =>
                                                    onUpdateQuestion(
                                                        question.id,
                                                        "fillBlanks",
                                                        [{ correctAnswer: event.target.value }]
                                                    )
                                                }
                                                placeholder="Enter the exact word or phrase for the blank"
                                            />
                                        </div>
                                    ) : ["short-answer", "problem-solving", "application-based"].includes(settings.activityType) ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>

                                            <label>EXPECTED ANSWER / MODEL SOLUTION & RUBRIC *</label>
                                            <textarea
                                                maxLength={1000}
                                                value={question.essay?.gradingRubric ?? ""}
                                                onChange={(event) =>
                                                    onUpdateQuestion(question.id, "essay", {
                                                        ...question.essay,
                                                        gradingRubric: event.target.value
                                                    })
                                                }
                                                placeholder="Write the expected answer, key concepts, and grading criteria..."
                                            />

                                            <div className="activity-word-count-grid">
                                                <div>
                                                    <label>MINIMUM WORD COUNT</label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={question.essay?.minWordCount ?? ""}
                                                        onChange={(event) =>
                                                            onUpdateQuestion(question.id, "essay", {
                                                                ...question.essay,
                                                                minWordCount: event.target.value === ""
                                                                    ? null
                                                                    : Number(event.target.value)
                                                            })
                                                        }
                                                        placeholder="Minimum words"
                                                    />
                                                </div>

                                                <div>
                                                    <label>MAXIMUM WORD COUNT</label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={question.essay?.maxWordCount ?? ""}
                                                        onChange={(event) =>
                                                            onUpdateQuestion(question.id, "essay", {
                                                                ...question.essay,
                                                                maxWordCount: event.target.value === ""
                                                                    ? null
                                                                    : Number(event.target.value)
                                                            })
                                                        }
                                                        placeholder="Maximum words"
                                                    />
                                                </div>
                                            </div>

                                        </div>
                                    ) : settings.activityType === "matching" ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>
                                            <div className="activity-options-heading" style={{ marginTop: 0 }}>
                                                <span>MATCHING PAIRS (PROMPT ↔ CORRECT MATCH)</span>
                                                <small>Add at least 2 matching pairs</small>
                                            </div>

                                            {(question.matchingPairs || []).map((pair, pairIndex) => (
                                                <div
                                                    key={pair.id}
                                                    className="activity-pair-row"
                                                >
                                                    <input
                                                        type="text"
                                                        value={pair.leftItem}
                                                        placeholder={`Left Prompt ${pairIndex + 1}`}
                                                        onChange={(event) => {
                                                            const updatedPairs = question.matchingPairs.map((item) =>
                                                                item.id === pair.id
                                                                    ? { ...item, leftItem: event.target.value }
                                                                    : item
                                                            );

                                                            onUpdateQuestion(
                                                                question.id,
                                                                "matchingPairs",
                                                                updatedPairs
                                                            );
                                                        }}
                                                    />

                                                    <span className="pair-arrow">↔</span>

                                                    <input
                                                        type="text"
                                                        value={pair.rightItem}
                                                        placeholder={`Matching Answer ${pairIndex + 1}`}
                                                        onChange={(event) => {
                                                            const updatedPairs = question.matchingPairs.map((item) =>
                                                                item.id === pair.id
                                                                    ? { ...item, rightItem: event.target.value }
                                                                    : item
                                                            );

                                                            onUpdateQuestion(
                                                                question.id,
                                                                "matchingPairs",
                                                                updatedPairs
                                                            );
                                                        }}
                                                    />

                                                    {(question.matchingPairs || []).length > 2 && (
                                                        <button
                                                            type="button"
                                                            className="activity-inline-remove-btn"
                                                            onClick={() => handleRemoveMatchingPair(question, pair.id)}
                                                            title="Remove pair"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}

                                            <button
                                                type="button"
                                                className="activity-inline-add-btn"
                                                onClick={() => handleAddMatchingPair(question)}
                                            >
                                                <Plus size={13} /> Add Matching Pair
                                            </button>
                                        </div>
                                    ) : settings.activityType === "sorting" ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>
                                            <div className="activity-options-heading" style={{ marginTop: 0 }}>
                                                <span>CORRECT SEQUENCE ORDER (FIRST → LAST)</span>
                                                <small>Enter items in their exact correct order</small>
                                            </div>

                                            {(question.sortingItems || []).map((item, index) => (
                                                <div
                                                    key={item.id}
                                                    className="activity-sorting-row"
                                                >
                                                    <span className="sorting-order-badge">
                                                        #{item.correctOrder}
                                                    </span>

                                                    <input
                                                        type="text"
                                                        value={item.itemText}
                                                        placeholder={`Step ${index + 1}`}
                                                        onChange={(event) => {
                                                            const updatedItems = question.sortingItems.map(
                                                                (currentItem) =>
                                                                    currentItem.id === item.id
                                                                        ? {
                                                                            ...currentItem,
                                                                            itemText: event.target.value
                                                                        }
                                                                        : currentItem
                                                            );

                                                            onUpdateQuestion(
                                                                question.id,
                                                                "sortingItems",
                                                                updatedItems
                                                            );
                                                        }}
                                                    />

                                                    <div className="sorting-move-btns">
                                                        <button
                                                            type="button"
                                                            className="activity-inline-remove-btn"
                                                            disabled={index === 0}
                                                            onClick={() => handleMoveSortingItem(question, index, -1)}
                                                            title="Move Up"
                                                        >
                                                            <ArrowUp size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="activity-inline-remove-btn"
                                                            disabled={index === question.sortingItems.length - 1}
                                                            onClick={() => handleMoveSortingItem(question, index, 1)}
                                                            title="Move Down"
                                                        >
                                                            <ArrowDown size={13} />
                                                        </button>
                                                        {(question.sortingItems || []).length > 2 && (
                                                            <button
                                                                type="button"
                                                                className="activity-inline-remove-btn"
                                                                onClick={() => handleRemoveSortingItem(question, item.id)}
                                                                title="Remove item"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}

                                            <button
                                                type="button"
                                                className="activity-inline-add-btn"
                                                onClick={() => handleAddSortingItem(question)}
                                            >
                                                <Plus size={13} /> Add Sequence Step
                                            </button>
                                        </div>
                                    ) : settings.activityType === "drag-drop" ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>
                                            <div className="activity-options-heading" style={{ marginTop: 0 }}>
                                                <span>DRAG ITEMS & TARGET DROP ZONES</span>
                                                <small>Each draggable item maps to its correct drop zone</small>
                                            </div>

                                            {(question.dragItems || []).map((item, index) => (
                                                <div
                                                    key={item.id}
                                                    className="activity-pair-row"
                                                >
                                                    <input
                                                        type="text"
                                                        value={item.itemText}
                                                        placeholder={`Drag Item ${index + 1}`}
                                                        onChange={(event) => {
                                                            const updatedItems = question.dragItems.map(
                                                                (currentItem, itemIndex) =>
                                                                    itemIndex === index
                                                                        ? { ...currentItem, itemText: event.target.value }
                                                                        : currentItem
                                                            );

                                                            onUpdateQuestion(question.id, "dragItems", updatedItems);
                                                        }}
                                                    />

                                                    <span className="pair-arrow">→</span>

                                                    <input
                                                        type="text"
                                                        value={question.dropZones?.[index]?.zoneLabel ?? ""}
                                                        placeholder={`Drop Zone ${index + 1}`}
                                                        onChange={(event) => {
                                                            const updatedZones = question.dropZones.map(
                                                                (zone, zoneIndex) =>
                                                                    zoneIndex === index
                                                                        ? { ...zone, zoneLabel: event.target.value }
                                                                        : zone
                                                            );

                                                            onUpdateQuestion(question.id, "dropZones", updatedZones);
                                                        }}
                                                    />

                                                    {(question.dragItems || []).length > 2 && (
                                                        <button
                                                            type="button"
                                                            className="activity-inline-remove-btn"
                                                            onClick={() => handleRemoveDragDropPair(question, index)}
                                                            title="Remove drag item"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}

                                            <button
                                                type="button"
                                                className="activity-inline-add-btn"
                                                onClick={() => handleAddDragDropPair(question)}
                                            >
                                                <Plus size={13} /> Add Drag Item & Zone
                                            </button>
                                        </div>
                                    ) : settings.activityType === "hotspot" ? (
                                        <div className="activity-options" style={{ marginTop: "16px" }}>
                                            <label>DIAGRAM IMAGE URL *</label>

                                            <input
                                                type="text"
                                                value={question.imageUrl || ""}
                                                placeholder="Paste image URL (https://...)"
                                                onChange={(event) => {
                                                    setBrokenHotspotImg((prev) => ({
                                                        ...prev,
                                                        [question.id]: false
                                                    }));
                                                    onUpdateQuestion(
                                                        question.id,
                                                        "imageUrl",
                                                        event.target.value
                                                    );
                                                }}
                                            />

                                            {question.imageUrl?.trim() && !brokenHotspotImg[question.id] && (
                                                <div className="hotspot-picker-preview-wrap">
                                                    <div className="hotspot-picker-hint">
                                                        <Crosshair size={13} />
                                                        <span>
                                                            Click anywhere on the image below to place Region{" "}
                                                            {(activeHotspotRegionByQ[question.id] ?? 0) + 1} (answer zone):
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="hotspot-picker-canvas"
                                                        onClick={(e) => handleHotspotImageClick(e, question)}
                                                    >
                                                        <img
                                                            src={question.imageUrl.trim()}
                                                            alt="Hotspot preview"
                                                            onError={() =>
                                                                setBrokenHotspotImg((prev) => ({
                                                                    ...prev,
                                                                    [question.id]: true
                                                                }))
                                                            }
                                                        />
                                                        {(question.hotspotRegions || []).map((region, rIdx) => {
                                                            const isSelected =
                                                                (activeHotspotRegionByQ[question.id] ?? 0) === rIdx;
                                                            return (
                                                                <div
                                                                    key={region.id ?? rIdx}
                                                                    className={`hotspot-preview-box ${isSelected ? "selected" : ""}`}
                                                                    style={{
                                                                        left: `${Number(region.xCoordinate) || 0}%`,
                                                                        top: `${Number(region.yCoordinate) || 0}%`,
                                                                        width: `${Math.max(5, Number(region.width) || 20)}%`,
                                                                        height: `${Math.max(5, Number(region.height) || 20)}%`
                                                                    }}
                                                                >
                                                                    <span>Target {rIdx + 1}</span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="activity-options-heading" style={{ marginTop: "10px" }}>
                                                <span>HOTSPOT TARGET REGIONS (% COORDINATES 0–100)</span>
                                                <small>Click a region or adjust % values</small>
                                            </div>

                                            {(question.hotspotRegions || []).map((region, index) => (
                                                <div
                                                    key={region.id ?? index}
                                                    className={`hotspot-region-card ${
                                                        (activeHotspotRegionByQ[question.id] ?? 0) === index ? "active" : ""
                                                    }`}
                                                    onClick={() =>
                                                        setActiveHotspotRegionByQ((prev) => ({
                                                            ...prev,
                                                            [question.id]: index
                                                        }))
                                                    }
                                                >
                                                    <div className="hotspot-region-card-top">
                                                        <strong>Answer Region {index + 1}</strong>
                                                        {(question.hotspotRegions || []).length > 1 && (
                                                            <button
                                                                type="button"
                                                                className="activity-inline-remove-btn"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleRemoveHotspotRegion(question, index);
                                                                }}
                                                                title="Remove region"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        )}
                                                    </div>

                                                    <div className="hotspot-coords-grid">
                                                        {[
                                                            ["xCoordinate", "X (%)"],
                                                            ["yCoordinate", "Y (%)"],
                                                            ["width", "Width (%)"],
                                                            ["height", "Height (%)"]
                                                        ].map(([field, label]) => (
                                                            <div key={field} className="hotspot-coord-field">
                                                                <label>{label}</label>
                                                                <input
                                                                    type="number"
                                                                    min={field === "width" || field === "height" ? 5 : 0}
                                                                    max="100"
                                                                    step="1"
                                                                    value={region[field] ?? ""}
                                                                    onChange={(event) => {
                                                                        const updatedRegions =
                                                                            question.hotspotRegions.map(
                                                                                (item, itemIndex) =>
                                                                                    itemIndex === index
                                                                                        ? {
                                                                                            ...item,
                                                                                            [field]:
                                                                                                event.target.value === ""
                                                                                                    ? 0
                                                                                                    : Math.max(0, Math.min(100, Number(event.target.value)))
                                                                                        }
                                                                                        : item
                                                                            );

                                                                        onUpdateQuestion(
                                                                            question.id,
                                                                            "hotspotRegions",
                                                                            updatedRegions
                                                                        );
                                                                    }}
                                                                />
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}

                                            <button
                                                type="button"
                                                className="activity-inline-add-btn"
                                                onClick={() => handleAddHotspotRegion(question)}
                                            >
                                                <Plus size={13} /> Add Answer Region
                                            </button>
                                        </div>
                                    ) : null}

                                </div>

                            </article>
                        )
                    )}

                </div>
            )}

        </div>
    );
}

export default ActivityPreview;