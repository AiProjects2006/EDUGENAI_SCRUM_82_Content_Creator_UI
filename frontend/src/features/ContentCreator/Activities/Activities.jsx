import BackofficeLayout from "../../../components/layout/BackofficeLayout.jsx";
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, AlertCircle, Compass, Trophy } from "lucide-react";

import SourceMaterials from "./components/SourceMaterials.jsx";
import ActivityConfiguration from "./components/ActivityConfiguration.jsx";
import ActivityPreview from "./components/ActivityPreview.jsx";

import {
    activityTypes,
    activityMapStages,
    defaultGeneratorSettings
} from "./data/ActivityData.js";

import "./Activities.css";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar.jsx";

import { getActivities, createActivity } from "../../../services/activityApi";
import { fetchCoursesFromBackoffice, getStoredLocalCourses } from "../../../services/backofficeService";
import { fetchAllModules, getStoredModules } from "../../../services/moduleService";

const normalizeGradeLevel = (rawGrade) => {
    if (!rawGrade) return "GRADE_3";
    const str = String(rawGrade).trim().toUpperCase().replace(/[\s-]+/g, "_");
    if (/^GRADE_\d+$/.test(str)) return str;
    const match = str.match(/(\d+)/);
    if (match) {
        const num = Math.max(1, Math.min(11, Number(match[1])));
        return `GRADE_${num}`;
    }
    return "GRADE_3";
};

const normalizeCourseList = (rawList = []) => {
    if (!Array.isArray(rawList)) return [];
    return rawList
        .map((c) => {
            const id = c?.courseId ?? c?.id;
            const name = (c?.title || c?.name || "").trim();
            if (!id || !name) return null;
            return {
                id: String(id),
                courseId: Number(id),
                name,
                gradeLevel: c.gradeLevel || c.grade || null
            };
        })
        .filter(Boolean);
};

const normalizeModuleList = (rawList = []) => {
    if (!Array.isArray(rawList)) return [];
    return rawList
        .map((m) => {
            const id = m?.moduleId ?? m?.id;
            const courseId = m?.courseId;
            const name = (m?.title || m?.name || "").trim();
            if (!id || !name) return null;
            return {
                id: String(id),
                moduleId: Number(id),
                courseId: courseId !== undefined && courseId !== null ? String(courseId) : "",
                name
            };
        })
        .filter(Boolean);
};

function Activities() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initialCourseParam = searchParams.get("courseId") || "";
    const initialModuleParam = searchParams.get("moduleId") || "";
    const initialStageParam = searchParams.get("stage") || "";

    const [courses, setCourses] = useState(() => normalizeCourseList(getStoredLocalCourses()));
    const [allModules, setAllModules] = useState(() => normalizeModuleList(getStoredModules()));
    const [selectedCourseId, setSelectedCourseId] = useState(initialCourseParam);
    const [selectedModuleId, setSelectedModuleId] = useState(initialModuleParam);

    const [settings, setSettings] = useState(() => {
        if (/^[1-5]$/.test(initialStageParam)) {
            const foundStage = activityMapStages.find((s) => s.id === initialStageParam);
            return {
                ...defaultGeneratorSettings,
                mapStage: initialStageParam,
                difficulty: foundStage?.mappedDifficulty || defaultGeneratorSettings.difficulty
            };
        }
        return defaultGeneratorSettings;
    });
    const [questions, setQuestions] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [feedbackBanner, setFeedbackBanner] = useState(null);

    useEffect(() => {
        let active = true;

        const syncCatalog = async () => {
            try {
                const [fetchedCourses, fetchedModules] = await Promise.all([
                    fetchCoursesFromBackoffice().catch(() => getStoredLocalCourses()),
                    fetchAllModules().catch(() => getStoredModules())
                ]);
                if (!active) return;
                setCourses(normalizeCourseList(fetchedCourses));
                setAllModules(normalizeModuleList(fetchedModules));
            } catch (err) {
                console.warn("Could not refresh courses/modules:", err.message);
            }
        };

        void syncCatalog();

        const handleSync = () => {
            void syncCatalog();
        };
        window.addEventListener("focus", handleSync);
        window.addEventListener("storage", handleSync);

        let channel = null;
        try {
            if (typeof BroadcastChannel !== "undefined") {
                channel = new BroadcastChannel("edugenai_channel");
                channel.onmessage = (event) => {
                    if (
                        event.data?.type === "COURSES_UPDATED" ||
                        event.data?.type === "MODULES_UPDATED"
                    ) {
                        handleSync();
                    }
                };
            }
        } catch (err) {
            console.debug("BroadcastChannel unavailable:", err.message);
        }

        return () => {
            active = false;
            window.removeEventListener("focus", handleSync);
            window.removeEventListener("storage", handleSync);
            if (channel) channel.close();
        };
    }, []);

    const effectiveCourseId = useMemo(() => {
        if (courses.length === 0) return "";
        return courses.some((c) => c.id === selectedCourseId)
            ? selectedCourseId
            : courses[0].id;
    }, [courses, selectedCourseId]);

    const courseModules = useMemo(
        () => allModules.filter((m) => String(m.courseId) === String(effectiveCourseId)),
        [allModules, effectiveCourseId]
    );

    const effectiveModuleId = useMemo(() => {
        if (courseModules.length === 0) return "";
        return courseModules.some((m) => m.id === selectedModuleId)
            ? selectedModuleId
            : courseModules[0].id;
    }, [courseModules, selectedModuleId]);

    const selectedCourse = courses.find((course) => course.id === effectiveCourseId) || null;
    const selectedModule = courseModules.find((mod) => mod.id === effectiveModuleId) || null;

    const handleCourseChange = (event) => {
        const nextCourseId = event.target.value;
        setSelectedCourseId(nextCourseId);
        const firstMod = allModules.find((m) => String(m.courseId) === String(nextCourseId));
        setSelectedModuleId(firstMod ? firstMod.id : "");
    };

    const handleModuleChange = (event) => {
        setSelectedModuleId(event.target.value);
    };

    const handleSettingChange = (field, value) => {
        setSettings((previous) => ({
            ...previous,
            [field]: value
        }));
        if (field === "activityType" && value !== settings.activityType) {
            setQuestions((current) =>
                current.map((existingQ) =>
                    createQuestion(value, existingQ)
                )
            );
        }
    };

    const createQuestion = (activityType = "mcq", existing = null) => {
        const baseQuestion = {
            id: existing?.id ?? (Date.now() + Math.floor(Math.random() * 10000)),
            question: existing?.question || "",
            points: existing?.points ?? 2
        };

        if (activityType === "fill-blanks") {
            return {
                ...baseQuestion,
                fillBlanks: [
                    {
                        correctAnswer: existing?.fillBlanks?.[0]?.correctAnswer || ""
                    }
                ]
            };
        }

        if (activityType === "true-false") {
            return {
                ...baseQuestion,
                options: [
                    { id: 1, text: "True", correct: true },
                    { id: 2, text: "False", correct: false }
                ]
            };
        }

        if (["short-answer", "problem-solving", "application-based"].includes(activityType)) {
            return {
                ...baseQuestion,
                essay: {
                    minWordCount: activityType === "short-answer" ? 5 : 40,
                    maxWordCount: activityType === "short-answer" ? 100 : 400,
                    gradingRubric: existing?.essay?.gradingRubric || ""
                }
            };
        }

        if (activityType === "matching") {
            return {
                ...baseQuestion,
                matchingPairs: existing?.matchingPairs?.length >= 2
                    ? existing.matchingPairs
                    : [
                        { id: 1, leftItem: "", rightItem: "" },
                        { id: 2, leftItem: "", rightItem: "" }
                    ]
            };
        }

        if (activityType === "sorting") {
            return {
                ...baseQuestion,
                sortingItems: existing?.sortingItems?.length >= 2
                    ? existing.sortingItems
                    : [
                        { id: 1, itemText: "", correctOrder: 1 },
                        { id: 2, itemText: "", correctOrder: 2 }
                    ]
            };
        }

        if (activityType === "drag-drop") {
            return {
                ...baseQuestion,
                dragItems: [
                    { id: 1, itemText: "", imageUrl: null },
                    { id: 2, itemText: "", imageUrl: null }
                ],
                dropZones: [
                    { id: 1, zoneLabel: "" },
                    { id: 2, zoneLabel: "" }
                ],
                dragMappings: [
                    { dragItemIndex: 1, dropZoneIndex: 1 },
                    { dragItemIndex: 2, dropZoneIndex: 2 }
                ]
            };
        }

        if (activityType === "poll") {
            return {
                ...baseQuestion,
                options: [
                    { id: 1, text: "", correct: false },
                    { id: 2, text: "", correct: false }
                ]
            };
        }

        if (activityType === "hotspot") {
            return {
                ...baseQuestion,
                imageUrl: "",
                hotspotRegions: [
                    {
                        id: 1,
                        xCoordinate: 35,
                        yCoordinate: 35,
                        width: 30,
                        height: 30
                    }
                ]
            };
        }

        return {
            ...baseQuestion,
            options: [
                { id: 1, text: "", correct: true },
                { id: 2, text: "", correct: false },
                { id: 3, text: "", correct: false },
                { id: 4, text: "", correct: false }
            ]
        };
    };

    const handleAddQuestion = () => {
        if (!["mcq", "fill-blanks", "true-false", "matching", "sorting", "drag-drop", "poll", "short-answer", "hotspot", "problem-solving", "application-based"].includes(settings.activityType)) {
            alert("This activity type is not supported yet.");
            return;
        }

        setQuestions((current) => [
            ...current,
            createQuestion(settings.activityType)
        ]);
    };

    const handleUpdateQuestion = (
        questionId,
        field,
        value
    ) => {
        setQuestions((current) =>
            current.map((question) =>
                question.id === questionId
                    ? {
                        ...question,
                        [field]: value
                    }
                    : question
            )
        );
    };

    const handleUpdateOption = (
        questionId,
        optionId,
        value
    ) => {
        setQuestions((current) =>
            current.map((question) => {
                if (question.id !== questionId) {
                    return question;
                }

                return {
                    ...question,
                    options: question.options.map(
                        (option) =>
                            option.id === optionId
                                ? {
                                    ...option,
                                    text: value
                                }
                                : option
                    )
                };
            })
        );
    };

    const handleSetCorrectAnswer = (
        questionId,
        optionId
    ) => {
        setQuestions((current) =>
            current.map((question) => {
                if (question.id !== questionId) {
                    return question;
                }

                return {
                    ...question,
                    options: question.options.map(
                        (option) => ({
                            ...option,
                            correct:
                                option.id === optionId
                        })
                    )
                };
            })
        );
    };

    const handleDeleteQuestion = (questionId) => {
        setQuestions((current) =>
            current.filter(
                (question) =>
                    question.id !== questionId
            )
        );
    };

    const mapQuestionsForApi = (questionList, activityType) => {
        return questionList.map((question, index) => ({
            questionText: question.question.trim(),
            instructions: null,
            imageUrl: activityType === "hotspot"
                ? (question.imageUrl?.trim() || null)
                : null,
            points: Math.max(1, Number(question.points) || 1),
            displayOrder: index + 1,

            options: ["mcq", "true-false", "poll"].includes(activityType)
                ? (question.options || []).map((option, optionIndex) => ({
                    optionText: option.text.trim(),
                    correct: Boolean(option.correct),
                    displayOrder: optionIndex + 1
                }))
                : [],

            fillBlanks:
                activityType === "fill-blanks"
                    ? (question.fillBlanks || []).map((blank, blankIndex) => ({
                        correctAnswer: (blank.correctAnswer || "").trim(),
                        blankIndex: blankIndex
                    }))
                    : [],

            matchingPairs: activityType === "matching"
                ? (question.matchingPairs || []).map((pair, pairIdx) => ({
                    leftItem: (pair.leftItem || "").trim(),
                    rightItem: (pair.rightItem || "").trim(),
                    displayOrder: pairIdx + 1
                }))
                : [],

            sortingItems: activityType === "sorting"
                ? (question.sortingItems || []).map((item, itemIdx) => ({
                    itemText: (item.itemText || "").trim(),
                    correctOrder: itemIdx + 1
                }))
                : [],

            dragItems: activityType === "drag-drop"
                ? (question.dragItems || []).map((item) => ({
                    itemText: (item.itemText || "").trim(),
                    imageUrl: item.imageUrl || null
                }))
                : [],

            dropZones: activityType === "drag-drop"
                ? (question.dropZones || []).map((zone) => ({
                    zoneLabel: (zone.zoneLabel || "").trim()
                }))
                : [],

            dragMappings: activityType === "drag-drop"
                ? (question.dragItems || []).map((_, pairIdx) => ({
                    dragItemIndex: pairIdx + 1,
                    dropZoneIndex: pairIdx + 1
                }))
                : [],

            hotspotRegions: activityType === "hotspot"
                ? (question.hotspotRegions || []).map((region) => ({
                    xCoordinate: Number(region.xCoordinate ?? 0),
                    yCoordinate: Number(region.yCoordinate ?? 0),
                    width: Math.max(5, Number(region.width ?? 25)),
                    height: Math.max(5, Number(region.height ?? 25))
                }))
                : [],

            essay: ["short-answer", "problem-solving", "application-based"]
                .includes(activityType)
                ? {
                    minWordCount: question.essay?.minWordCount ?? null,
                    maxWordCount: question.essay?.maxWordCount ?? null,
                    gradingRubric: question.essay?.gradingRubric?.trim() || null
                }
                : null,
        }));
    };

    const activityTypeMap = {
        mcq: "MCQ",
        "fill-blanks": "FILL_BLANK",
        "true-false": "TRUE_FALSE",
        matching: "MATCHING",
        sorting: "SORTING",
        "drag-drop": "DRAG_DROP",
        poll: "POLL",
        "short-answer": "SHORT_ANSWER",
        hotspot: "HOTSPOT",
        "problem-solving": "PROBLEM_SOLVING",
        "application-based": "APPLICATION_BASED",
    };

    const validateQuestionsForSave = (questionList, activityType) => {
        for (let i = 0; i < questionList.length; i += 1) {
            const q = questionList[i];
            const label = `Question ${i + 1}`;
            if (!q.question?.trim()) {
                return `${label}: Please enter the question prompt.`;
            }

            if (activityType === "mcq") {
                const opts = q.options || [];
                if (opts.length < 2 || opts.some((o) => !o.text?.trim())) {
                    return `${label}: Please fill in all answer options (at least 2).`;
                }
                if (opts.filter((o) => o.correct).length < 1) {
                    return `${label}: Please click a letter button to select at least one correct answer.`;
                }
            } else if (activityType === "poll") {
                const opts = q.options || [];
                if (opts.length < 2 || opts.some((o) => !o.text?.trim())) {
                    return `${label}: Please fill in at least 2 poll options.`;
                }
            } else if (activityType === "true-false") {
                const opts = q.options || [];
                if (opts.length !== 2 || opts.filter((o) => o.correct).length !== 1) {
                    return `${label}: Please choose True or False as the correct answer.`;
                }
            } else if (activityType === "fill-blanks") {
                if (!q.fillBlanks?.[0]?.correctAnswer?.trim()) {
                    return `${label}: Please provide the correct fill-in-the-blank answer.`;
                }
            } else if (["short-answer", "problem-solving", "application-based"].includes(activityType)) {
                if (!q.essay?.gradingRubric?.trim()) {
                    return `${label}: Please enter the expected answer / grading rubric.`;
                }
                if (
                    q.essay?.minWordCount &&
                    q.essay?.maxWordCount &&
                    Number(q.essay.minWordCount) > Number(q.essay.maxWordCount)
                ) {
                    return `${label}: Minimum word count cannot exceed maximum word count.`;
                }
            } else if (activityType === "matching") {
                const pairs = q.matchingPairs || [];
                if (pairs.length < 2 || pairs.some((p) => !p.leftItem?.trim() || !p.rightItem?.trim())) {
                    return `${label}: Please fill in both sides for at least 2 matching pairs.`;
                }
            } else if (activityType === "sorting") {
                const items = q.sortingItems || [];
                if (items.length < 2 || items.some((it) => !it.itemText?.trim())) {
                    return `${label}: Please fill in at least 2 sequence steps in correct order.`;
                }
            } else if (activityType === "drag-drop") {
                const dragItems = q.dragItems || [];
                const dropZones = q.dropZones || [];
                if (
                    dragItems.length < 2 ||
                    dragItems.some((d, idx) => !d.itemText?.trim() || !dropZones[idx]?.zoneLabel?.trim())
                ) {
                    return `${label}: Please fill in at least 2 drag items and drop zones.`;
                }
            } else if (activityType === "hotspot") {
                const regions = q.hotspotRegions || [];
                if (!q.imageUrl?.trim()) {
                    return `${label}: Please enter a valid diagram image URL.`;
                }
                if (
                    regions.length === 0 ||
                    regions.some((r) => !(Number(r.width) > 0) || !(Number(r.height) > 0))
                ) {
                    return `${label}: Please define at least one hotspot answer region with positive width and height.`;
                }
            }
        }
        return null;
    };

    const handleSaveActivity = async (targetStatus = "PUBLISHED") => {
        if (isSaving) return;
        setFeedbackBanner(null);

        try {
            if (questions.length === 0) {
                setFeedbackBanner({
                    type: "error",
                    text: "Please add at least one question and answer before saving."
                });
                return;
            }

            const moduleId = Number(selectedModule?.moduleId || effectiveModuleId);

            if (!Number.isSafeInteger(moduleId) || moduleId <= 0) {
                setFeedbackBanner({
                    type: "error",
                    text: "Please select a valid Course and Module first."
                });
                return;
            }

            if (!activityTypeMap[settings.activityType]) {
                setFeedbackBanner({
                    type: "error",
                    text: "This activity type is not supported."
                });
                return;
            }

            const validationError = validateQuestionsForSave(questions, settings.activityType);
            if (validationError) {
                setFeedbackBanner({
                    type: "error",
                    text: validationError
                });
                return;
            }

            setIsSaving(true);

            // Compute next displayOrder automatically for this module
            let nextDisplayOrder = 1;
            try {
                const existingResp = await getActivities(moduleId);
                const existingList = Array.isArray(existingResp?.data) ? existingResp.data : [];
                const maxOrder = existingList.reduce(
                    (max, act) => Math.max(max, Number(act?.displayOrder || 0)),
                    0
                );
                nextDisplayOrder = maxOrder + 1;
            } catch (err) {
                console.debug("Could not determine existing displayOrder, defaulting to 1:", err.message);
                nextDisplayOrder = 1;
            }

            const chosenStage =
                settings.mapStage && settings.mapStage !== "auto"
                    ? Number(settings.mapStage)
                    : null;
            const selectedTypeMeta = activityTypes.find((t) => t.id === settings.activityType);
            const typeLabel = selectedTypeMeta?.label || settings.activityType.toUpperCase();
            const defaultTitle = chosenStage
                ? `${selectedModule?.name || "Module"} - Stage ${chosenStage}: ${typeLabel}`
                : `${selectedModule?.name || "Module"} - ${typeLabel}`;
            const finalTitle = (settings.title?.trim() || defaultTitle).slice(0, 150);

            const stagePrefix = chosenStage ? `[Stage ${chosenStage}] ` : "";
            const fullDescription = `${stagePrefix}${(settings.description || "").trim()}`.trim().slice(0, 1000);

            const payload = {
                moduleId: moduleId,
                gradeLevel: normalizeGradeLevel(selectedCourse?.gradeLevel || settings.gradeLevel),
                displayOrder: nextDisplayOrder,
                stageNumber: chosenStage,
                title: finalTitle,
                description: fullDescription,
                activityType: activityTypeMap[settings.activityType] || "MCQ",
                difficulty: settings.difficulty.toUpperCase(),
                timeLimitMinutes: null,
                status: targetStatus,
                questions: mapQuestionsForApi(questions, settings.activityType)
            };

            const response = await createActivity(payload);
            const savedId = response?.data?.activityId || null;

            try {
                if (typeof BroadcastChannel !== "undefined") {
                    const ch = new BroadcastChannel("edugenai_channel");
                    ch.postMessage({
                        type: "ACTIVITY_PUBLISHED",
                        moduleId,
                        stageNumber: chosenStage,
                        status: targetStatus
                    });
                    ch.close();
                }
            } catch (err) {
                console.debug("BroadcastChannel notification skipped:", err.message);
            }

            const stageText = chosenStage ? `Stage ${chosenStage}` : "Auto Stage";
            setFeedbackBanner({
                type: "success",
                activityId: savedId,
                text:
                    targetStatus === "PUBLISHED"
                        ? `"${finalTitle}" published to ${stageText} on the Student Ocean Activity Map!`
                        : `"${finalTitle}" saved as Draft (${stageText}). You can review and publish it anytime in Activity Manager.`
            });

            setQuestions([]);
            setSettings((prev) => ({
                ...prev,
                title: "",
                description: ""
            }));
        } catch (error) {
            console.error(
                "Failed to save activity:",
                error.response?.data || error.message
            );
            setFeedbackBanner({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "Failed to save activity. Please check the backend connection and try again."
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <BackofficeLayout
            sidebar={<CreatorSidebar />}
        >
            <div className="activity-generator-page creative-studio-page">

                <header className="studio-hero-banner">
                    <div className="studio-hero-left">
                        <span className="studio-hero-kicker">
                            <Compass size={13} /> ACTIVITY STUDIO
                        </span>
                        <h1>Create &amp; Publish Activity</h1>
                    </div>

                    <div className="studio-hero-right">
                        <SourceMaterials
                            courses={courses}
                            selectedCourseId={effectiveCourseId}
                            modules={courseModules}
                            selectedModuleId={effectiveModuleId}
                            onCourseChange={handleCourseChange}
                            onModuleChange={handleModuleChange}
                        />

                        <button
                            type="button"
                            className="activity-manage-link-btn studio-hero-cta"
                            onClick={() => navigate("/generated-activities")}
                        >
                            Activities Library
                            <ArrowRight size={14} />
                        </button>
                    </div>
                </header>

                <div className="studio-stage-ribbon" aria-label="Target Ocean Map Stage">
                    {activityMapStages.map((stage) => {
                        const isActive = (settings.mapStage || "1") === stage.id;
                        return (
                            <button
                                type="button"
                                key={stage.id}
                                className={`studio-stage-stone ${isActive ? "active" : ""}`}
                                style={{ "--stone-accent": stage.accentColor }}
                                onClick={() => {
                                    handleSettingChange("mapStage", stage.id);
                                    if (stage.mappedDifficulty) {
                                        handleSettingChange("difficulty", stage.mappedDifficulty);
                                    }
                                }}
                            >
                                <span className="stone-orb">
                                    {stage.stageNumber ? `S${stage.stageNumber}` : "✨"}
                                </span>
                                <span className="stone-text">
                                    <strong>{stage.stageNumber ? stage.shortTitle : "Auto Stage"}</strong>
                                    <small>
                                        <Trophy size={10} /> {stage.rewardName}
                                    </small>
                                </span>
                            </button>
                        );
                    })}
                </div>

                {feedbackBanner && (
                    <div
                        className={`activity-feedback-banner ${feedbackBanner.type}`}
                        role={feedbackBanner.type === "error" ? "alert" : "status"}
                    >
                        <div className="activity-feedback-left">
                            {feedbackBanner.type === "success" ? (
                                <CheckCircle2 size={18} />
                            ) : (
                                <AlertCircle size={18} />
                            )}
                            <span>{feedbackBanner.text}</span>
                        </div>
                        <div className="activity-feedback-actions">
                            {feedbackBanner.type === "success" && (
                                <button
                                    type="button"
                                    className="activity-feedback-nav-btn"
                                    onClick={() =>
                                        navigate(
                                            feedbackBanner.activityId
                                                ? `/generated-activities?activityId=${feedbackBanner.activityId}`
                                                : "/generated-activities"
                                        )
                                    }
                                >
                                    Open Library
                                </button>
                            )}
                            <button
                                type="button"
                                className="activity-feedback-close-btn"
                                onClick={() => setFeedbackBanner(null)}
                            >
                                ×
                            </button>
                        </div>
                    </div>
                )}

                <div className="activity-generator-layout creative-studio-grid">

                    <aside className="activity-generator-controls">

                        <ActivityConfiguration
                            settings={settings}
                            onSettingChange={handleSettingChange}
                        />

                    </aside>

                    <main className="activity-generator-preview">

                        <ActivityPreview
                            course={selectedCourse?.name || "Select Course"}
                            lesson={selectedModule?.name || "Select Module"}
                            settings={settings}
                            questions={questions}
                            isSaving={isSaving}
                            onAddQuestion={handleAddQuestion}
                            onUpdateQuestion={handleUpdateQuestion}
                            onUpdateOption={handleUpdateOption}
                            onSetCorrectAnswer={handleSetCorrectAnswer}
                            onDeleteQuestion={handleDeleteQuestion}
                            onSaveActivity={handleSaveActivity}
                        />

                    </main>

                </div>

            </div>
        </BackofficeLayout>
    );
}

export default Activities;
