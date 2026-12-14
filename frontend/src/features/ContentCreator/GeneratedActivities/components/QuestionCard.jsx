import {
    Pencil,
    Trash2,
    Check,
    CheckCircle2
} from "lucide-react";

function QuestionCard({
                          question,
                          activityType,
                          selectedAnswer,
                          onAnswerSelect,
                          onEdit,
                          onDelete
                      }) {
    return (
        <section className="generated-question-card">

            <div className="generated-question-header">

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span>
                        {question.number}
                    </span>
                    <span className="generated-question-points-badge">
                        {question.points || 1} {Number(question.points || 1) === 1 ? "pt" : "pts"}
                    </span>
                </div>

                <div className="generated-question-actions">

                    <button
                        type="button"
                        onClick={() =>
                            onEdit(question.id)
                        }
                        aria-label="Edit question"
                    >
                        <Pencil size={9} />
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            onDelete(question.id)
                        }
                        aria-label="Delete question"
                    >
                        <Trash2 size={9} />
                    </button>

                </div>

            </div>

            <div className="generated-question-body">

                <p className="generated-question-text">
                    {question.question}
                </p>

                {activityType === "FILL_BLANK" ? (
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            marginTop: "14px"
                        }}
                    >
                        <strong style={{ fontSize: "13px" }}>
                            Correct Answer:
                        </strong>

                        {(question.fillBlanks || []).map((blank, index) => (
                            <span
                                key={blank.blankIndex ?? index}
                                style={{
                                    backgroundColor: "#DCFCE7",
                                    color: "#15803D",
                                    padding: "6px 12px",
                                    borderRadius: "6px",
                                    fontSize: "13px",
                                    fontWeight: 600
                                }}
                            >
                                {blank.correctAnswer}
                            </span>
                        ))}
                    </div>
                ) : ["SHORT_ANSWER", "PROBLEM_SOLVING", "APPLICATION_BASED"].includes(activityType) ? (
                    <div
                        style={{
                            marginTop: "16px",
                            padding: "16px",
                            backgroundColor: "#FAF8FF",
                            border: "1px solid #EDE9FE",
                            borderRadius: "8px",
                            display: "grid",
                            gap: "12px"
                        }}
                    >
                        {[
                            [
                                "Minimum Word Count",
                                question.essay?.minWordCount ?? "Not specified"
                            ],
                            [
                                "Maximum Word Count",
                                question.essay?.maxWordCount ?? "Not specified"
                            ],
                            [
                                "Expected Answer / Grading Rubric",
                                question.essay?.gradingRubric || "Not specified"
                            ]
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "170px minmax(0, 1fr)",
                                    gap: "14px",
                                    alignItems: "start",
                                    fontSize: "13px"
                                }}
                            >
                                <strong style={{ color: "#1B1030" }}>
                                    {label}
                                </strong>

                                <span
                                    style={{
                                        color: "#5B4B73",
                                        overflowWrap: "anywhere"
                                    }}
                                >
                                    {value}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : activityType === "MATCHING" ? (
                    <div style={{ marginTop: "14px" }}>
                        <strong>MATCHING PAIRS</strong>

                        {(question.matchingPairs || []).map((pair, index) => (
                            <div
                                key={pair.id}
                                style={{
                                    display: "flex",
                                    gap: "12px",
                                    marginTop: "10px",
                                    alignItems: "center"
                                }}
                            >
                                <span>{index + 1}.</span>

                                <span style={{ flex: 1 }}>
                    {pair.leftItem}
                </span>

                                <span>→</span>

                                <span style={{ flex: 1 }}>
                    {pair.rightItem}
                </span>
                            </div>
                        ))}
                    </div>
                ) : activityType === "SORTING" ? (
                    <div style={{ marginTop: "14px" }}>
                        <strong>CORRECT SORTING ORDER</strong>

                        {(question.sortingItems || []).map((item) => (
                            <div
                                key={item.id}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "12px",
                                    marginTop: "10px"
                                }}
                            >
                <span style={{ fontWeight: 600 }}>
                    {item.correctOrder}.
                </span>

                                <span>{item.itemText}</span>
                            </div>
                        ))}
                    </div>
                ) : activityType === "DRAG_DROP" ? (
                    <div style={{ marginTop: "14px" }}>
                        <strong>DRAG ITEMS & DROP ZONES</strong>

                        {(question.dragMappings || []).map((mapping, index) => {
                            const dragItem =
                                question.dragItems?.[mapping.dragItemIndex - 1];

                            const dropZone =
                                question.dropZones?.[mapping.dropZoneIndex - 1];

                            return (
                                <div
                                    key={index}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "12px",
                                        marginTop: "12px"
                                    }}
                                >
                    <span style={{ flex: 1 }}>
                        {dragItem?.itemText || "Unknown Item"}
                    </span>

                                    <span>→</span>

                                    <span style={{ flex: 1 }}>
                        {dropZone?.zoneLabel || "Unknown Zone"}
                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : activityType === "HOTSPOT" ? (
                    <div style={{ marginTop: "14px" }}>
                        <strong>HOTSPOT DETAILS</strong>

                        {question.imageUrl && (
                            <p style={{ marginTop: "10px" }}>
                                <strong>Image URL: </strong>
                                {question.imageUrl}
                            </p>
                        )}

                        {(question.hotspotRegions || []).map((region, index) => (
                            <div
                                key={region.id ?? index}
                                style={{
                                    marginTop: "12px",
                                    padding: "12px",
                                    border: "1px solid #DDD6FE",
                                    borderRadius: "6px"
                                }}
                            >
                                <strong>Region {index + 1}</strong>

                                <p>X Coordinate: {region.xCoordinate}</p>
                                <p>Y Coordinate: {region.yCoordinate}</p>
                                <p>Width: {region.width}</p>
                                <p>Height: {region.height}</p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="generated-options">
                        {(question.options || []).map((option) => {
                            const selected = selectedAnswer === option.id;
                            const isSavedCorrect = Boolean(option.correct) && activityType !== "POLL";

                            return (
                                <button
                                    type="button"
                                    key={option.id}
                                    className={`generated-option ${
                                        selected ? "selected" : ""
                                    } ${isSavedCorrect ? "saved-correct" : ""}`}
                                    disabled={activityType === "POLL"}
                                    onClick={() =>
                                        onAnswerSelect(question.id, option.id)
                                    }
                                >
                    <span className="generated-option-letter">
                        {option.id}
                    </span>

                                    <span className="generated-option-text">
                        {option.text}
                    </span>

                                    {isSavedCorrect && (
                                        <span className="generated-option-answer-pill">
                                            <CheckCircle2 size={11} />
                                            Correct Answer
                                        </span>
                                    )}

                                    {selected && !isSavedCorrect && (
                                        <span className="generated-option-check">
                            <Check size={8} />
                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}

            </div>

        </section>
    );
}

export default QuestionCard;