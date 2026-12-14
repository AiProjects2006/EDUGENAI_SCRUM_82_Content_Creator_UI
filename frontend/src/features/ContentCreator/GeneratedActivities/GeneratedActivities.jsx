import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    X,
    Save,
    Send,
    CheckCircle2,
    Compass,
    Trophy,
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    Crosshair
} from "lucide-react";

import BackofficeLayout from "../../../components/layout/BackofficeLayout";

import ActivityHeader from "./components/ActivityHeader.jsx";
import QuestionCard from "./components/QuestionCard.jsx";

import "./GeneratedActivities.css";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar.jsx";

import {
    getActivities,
    getActivityById,
    updateActivity,
    deleteActivity
} from "../../../services/activityApi";
import {
    fetchCoursesFromBackoffice,
    getStoredLocalCourses
} from "../../../services/backofficeService";
import {
    fetchAllModules,
    getStoredModules
} from "../../../services/moduleService";
import {
    OCEAN_MAP_STAGES,
    extractStageNumber,
    getStageMeta,
    stripStageTag
} from "../Activities/data/ActivityData.js";

const broadcastActivityUpdate = (moduleId = null, stageNumber = null) => {
    try {
        if (typeof BroadcastChannel !== "undefined") {
            const ch = new BroadcastChannel("edugenai_channel");
            ch.postMessage({ type: "ACTIVITY_PUBLISHED", moduleId, stageNumber });
            ch.close();
        }
    } catch (err) {
        console.debug("BroadcastChannel notification skipped:", err?.message);
    }
};

function GeneratedActivities() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initialActivityIdParam = searchParams.get("activityId") || "";
    const initialModuleIdParam = searchParams.get("moduleId") || "ALL";

    const [isSavingQuestion, setIsSavingQuestion] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const [courses, setCourses] = useState(() => getStoredLocalCourses());
    const [modules, setModules] = useState(() => getStoredModules());

    const mapApiQuestionsToUI = (apiQuestions = []) => {
        return [...apiQuestions]
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((question, index) => ({
                id: question.questionId,
                number: `Question ${index + 1}`,
                question: question.questionText,
                points: question.points,
                displayOrder: question.displayOrder,
                imageUrl: question.imageUrl || "",

                hotspotRegions: (question.hotspotRegions || []).map((region, index) => ({
                    id: region.regionId ?? index + 1,
                    xCoordinate: region.xCoordinate,
                    yCoordinate: region.yCoordinate,
                    width: region.width,
                    height: region.height
                })),

                options: [...(question.options || [])]
                    .sort((a, b) => a.displayOrder - b.displayOrder)
                    .map((option, optionIndex) => ({
                        id: optionIndex + 1,
                        apiOptionId: option.optionId,
                        text: option.optionText,
                        correct: option.correct
                    })),

                fillBlanks: [...(question.fillBlanks || [])]
                    .sort((a, b) => a.blankIndex - b.blankIndex)
                    .map((blank) => ({
                        blankIndex: blank.blankIndex,
                        correctAnswer: blank.correctAnswer
                    })),

                matchingPairs: [...(question.matchingPairs || [])]
                    .sort((a, b) => a.displayOrder - b.displayOrder)
                    .map((pair, index) => ({
                        id: pair.pairId ?? index + 1,
                        leftItem: pair.leftItem,
                        rightItem: pair.rightItem,
                        displayOrder: pair.displayOrder
                    })),

                sortingItems: [...(question.sortingItems || [])]
                    .sort((a, b) => a.correctOrder - b.correctOrder)
                    .map((item, index) => ({
                        id: item.itemId ?? index + 1,
                        itemText: item.itemText,
                        correctOrder: item.correctOrder
                    })),

                dragItems: (question.dragItems || []).map((item, index) => ({
                    id: item.itemId ?? index + 1,
                    itemText: item.itemText,
                    imageUrl: item.imageUrl
                })),

                dropZones: (question.dropZones || []).map((zone, index) => ({
                    id: zone.zoneId ?? index + 1,
                    zoneLabel: zone.zoneLabel
                })),

                dragMappings: (question.dragMappings || []).map((mapping) => ({
                    dragItemIndex:
                        (question.dragItems || []).findIndex(
                            (item) => item.itemId === mapping.dragItemId
                        ) + 1,

                    dropZoneIndex:
                        (question.dropZones || []).findIndex(
                            (zone) => zone.zoneId === mapping.dropZoneId
                        ) + 1
                })),

                essay: question.essay
                    ? {
                        minWordCount: question.essay.minWordCount,
                        maxWordCount: question.essay.maxWordCount,
                        gradingRubric: question.essay.gradingRubric
                    }
                    : null
            }));
    };

    const [questions, setQuestions] = useState([]);

    const [selectedAnswers, setSelectedAnswers] =
        useState({});

    const [showRemaining, setShowRemaining] =
        useState(false);

    const [message, setMessage] = useState("");

    const [messageType, setMessageType] = useState("success");

    const [editingQuestion, setEditingQuestion] =
        useState(null);

    const [publishOpen, setPublishOpen] =
        useState(false);

    const [published, setPublished] =
        useState(false);

    const [currentActivity, setCurrentActivity] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [activities, setActivities] = useState([]);
    const [selectedActivityId, setSelectedActivityId] = useState("");

    const [moduleFilter, setModuleFilter] = useState(initialModuleIdParam);
    const [stageFilter, setStageFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [difficultyFilter, setDifficultyFilter] = useState("ALL");

    const [deleteConfirmation, setDeleteConfirmation] = useState(null);

    const moduleLookup = useMemo(() => {
        const courseMap = {};
        (Array.isArray(courses) ? courses : []).forEach((c) => {
            const id = c?.courseId ?? c?.id;
            if (id) courseMap[String(id)] = c?.title || c?.name || `Course #${id}`;
        });
        const map = {};
        (Array.isArray(modules) ? modules : []).forEach((m) => {
            const mId = m?.moduleId ?? m?.id;
            if (!mId) return;
            const cId = m?.courseId;
            map[String(mId)] = {
                moduleId: Number(mId),
                moduleName: m?.title || m?.name || `Module #${mId}`,
                courseId: cId ? Number(cId) : null,
                courseName: cId ? (courseMap[String(cId)] || `Course #${cId}`) : ""
            };
        });
        return map;
    }, [courses, modules]);

    useEffect(() => {
        const loadActivities = async () => {
            try {
                setLoading(true);
                setLoadError("");

                const [listResponse, fetchedCourses, fetchedModules] = await Promise.all([
                    getActivities(),
                    fetchCoursesFromBackoffice().catch(() => getStoredLocalCourses()),
                    fetchAllModules().catch(() => getStoredModules())
                ]);

                if (Array.isArray(fetchedCourses)) setCourses(fetchedCourses);
                if (Array.isArray(fetchedModules)) setModules(fetchedModules);

                const activityList = Array.isArray(listResponse.data)
                    ? [...listResponse.data].sort(
                        (a, b) => b.activityId - a.activityId
                    )
                    : [];

                setActivities(activityList);

                if (activityList.length === 0) {
                    setSelectedActivityId("");
                    setCurrentActivity(null);
                    setQuestions([]);
                    setLoadError("No activities found. Create one in Activity Studio first.");
                    return;
                }

                const requestedMatch = initialActivityIdParam
                    ? activityList.find((a) => String(a.activityId) === String(initialActivityIdParam))
                    : null;
                const moduleMatch = !requestedMatch && initialModuleIdParam !== "ALL"
                    ? activityList.find((a) => String(a.moduleId) === String(initialModuleIdParam))
                    : null;
                const firstActivityId = (requestedMatch || moduleMatch || activityList[0]).activityId;

                const detailResponse = await getActivityById(firstActivityId);
                const activity = detailResponse.data;

                setSelectedActivityId(String(firstActivityId));
                setCurrentActivity(activity);
                setQuestions(mapApiQuestionsToUI(activity.questions));

            } catch (error) {
                console.error("Failed to load activities:", error);

                setActivities([]);
                setSelectedActivityId("");
                setCurrentActivity(null);
                setQuestions([]);

                if (!error.response) {
                    setLoadError(
                        "Unable to connect to the server. Please try again later."
                    );
                } else {
                    setLoadError(
                        "Failed to load activities. Please try again later."
                    );
                }
            } finally {
                setLoading(false);
            }
        };

        loadActivities();
    }, [initialActivityIdParam, initialModuleIdParam]);

    const handleActivityChange = async (event) => {
        const activityId = event.target.value;

        setSelectedActivityId(activityId);

        if (!activityId) return;

        try {
            setLoading(true);
            setLoadError("");

            const response = await getActivityById(activityId);
            const activity = response.data;

            setCurrentActivity(activity);
            setQuestions(mapApiQuestionsToUI(activity.questions));
            setSelectedAnswers({});
            setShowRemaining(false);
        } catch (error) {
            console.error("Failed to load selected activity:", error);
            setLoadError("Failed to load selected activity.");
        } finally {
            setLoading(false);
        }
    };

    const matchesAllFilters = (
        activity,
        { nextModule = moduleFilter, nextStage = stageFilter, nextStatus = statusFilter, nextType = typeFilter, nextDifficulty = difficultyFilter } = {}
    ) => {
        const actStage = extractStageNumber(activity);
        const matchesModule =
            nextModule === "ALL" || String(activity.moduleId) === String(nextModule);
        const matchesStage =
            nextStage === "ALL" ||
            (nextStage === "AUTO" ? actStage === null : String(actStage) === String(nextStage));
        const matchesStatus =
            nextStatus === "ALL" || activity.status?.toUpperCase() === nextStatus;
        const matchesType =
            nextType === "ALL" || activity.activityType?.toUpperCase() === nextType;
        const matchesDifficulty =
            nextDifficulty === "ALL" || activity.difficulty?.toUpperCase() === nextDifficulty;

        return matchesModule && matchesStage && matchesStatus && matchesType && matchesDifficulty;
    };

    const handleFilterChange = (filterName, value) => {
        const nextModule = filterName === "module" ? value : moduleFilter;
        const nextStage = filterName === "stage" ? value : stageFilter;
        const nextStatus = filterName === "status" ? value : statusFilter;
        const nextType = filterName === "type" ? value : typeFilter;
        const nextDifficulty = filterName === "difficulty" ? value : difficultyFilter;

        if (filterName === "module") setModuleFilter(value);
        if (filterName === "stage") setStageFilter(value);
        if (filterName === "status") setStatusFilter(value);
        if (filterName === "type") setTypeFilter(value);
        if (filterName === "difficulty") setDifficultyFilter(value);

        const matchingActivities = activities.filter((activity) =>
            matchesAllFilters(activity, {
                nextModule,
                nextStage,
                nextStatus,
                nextType,
                nextDifficulty
            })
        );

        const selectedStillMatches = matchingActivities.some(
            (activity) =>
                String(activity.activityId) === String(selectedActivityId)
        );

        if (selectedStillMatches) return;

        if (matchingActivities.length === 0) {
            setSelectedActivityId("");
            setCurrentActivity(null);
            setQuestions([]);
            setSelectedAnswers({});
            setShowRemaining(false);
            return;
        }

        handleActivityChange({
            target: {
                value: String(matchingActivities[0].activityId)
            }
        });
    };

    const visibleQuestions = showRemaining
        ? questions
        : questions.slice(0, 3);

    const filteredActivities = activities.filter((activity) =>
        matchesAllFilters(activity)
    );

    const stageCoverageCounts = useMemo(() => {
        const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, auto: 0 };
        activities
            .filter((a) => moduleFilter === "ALL" || String(a.moduleId) === String(moduleFilter))
            .filter((a) => String(a.status || "").toUpperCase() === "PUBLISHED")
            .forEach((act) => {
                const sNum = extractStageNumber(act);
                if (sNum) counts[sNum] += 1;
                else counts.auto += 1;
            });
        return counts;
    }, [activities, moduleFilter]);

    const showMessage = (text, type = "success") => {
        setMessage(text);
        setMessageType(type);

        window.setTimeout(() => {
            setMessage("");
        }, 3000);
    };

    const handleAnswerSelect = (
        questionId,
        optionId
    ) => {
        setSelectedAnswers((previous) => ({
            ...previous,
            [questionId]: optionId
        }));
    };

    const handleDelete = async (questionId, confirmed = false) => {
        if (isDeleting || !currentActivity) return;

        if (confirmed !== true) {
            setDeleteConfirmation({
                type: "question",
                questionId,
                activityId: currentActivity.activityId
            });
            return;
        }

        const remainingQuestions = questions.filter(
            (question) => question.id !== questionId
        );

        if (remainingQuestions.length === 0) {
            showMessage(
                "An activity must contain at least one question.",
                "warning"
            );
            return false;
        }

        const mappedQuestions = remainingQuestions.map(
            (question, index) => ({
                questionText: question.question,
                instructions: null,
                imageUrl: question.imageUrl || null,
                points: question.points || 1,
                displayOrder: index + 1,

                options: (question.options || []).map(
                    (option, optionIndex) => ({
                        optionText: option.text,
                        correct: option.correct,
                        displayOrder: optionIndex + 1
                    })
                ),

                fillBlanks: (question.fillBlanks || []).map(
                    (blank, blankIndex) => ({
                        correctAnswer: blank.correctAnswer,
                        blankIndex: blankIndex
                    })
                ),

                matchingPairs: (question.matchingPairs || []).map((pair, index) => ({
                    leftItem: pair.leftItem,
                    rightItem: pair.rightItem,
                    displayOrder: index + 1
                })),

                sortingItems: (question.sortingItems || []).map((item, index) => ({
                    itemText: item.itemText,
                    correctOrder: index + 1
                })),

                dragItems: (question.dragItems || []).map((item) => ({
                    itemText: item.itemText,
                    imageUrl: item.imageUrl || null
                })),

                dropZones: (question.dropZones || []).map((zone) => ({
                    zoneLabel: zone.zoneLabel
                })),

                dragMappings: (question.dragItems || []).map((_, pairIdx) => ({
                    dragItemIndex: pairIdx + 1,
                    dropZoneIndex: pairIdx + 1
                })),

                hotspotRegions: (question.hotspotRegions || []).map((region) => ({
                    xCoordinate: region.xCoordinate,
                    yCoordinate: region.yCoordinate,
                    width: region.width,
                    height: region.height
                })),

                essay: question.essay
                    ? {
                        minWordCount: question.essay.minWordCount,
                        maxWordCount: question.essay.maxWordCount,
                        gradingRubric: question.essay.gradingRubric
                    }
                    : null
            })
        );

        const payload = {
            moduleId: currentActivity.moduleId,
            gradeLevel: currentActivity.gradeLevel,
            displayOrder: currentActivity.displayOrder,
            stageNumber: extractStageNumber(currentActivity),
            title: currentActivity.title,
            description: currentActivity.description,
            activityType: currentActivity.activityType,
            difficulty: currentActivity.difficulty,
            timeLimitMinutes: currentActivity.timeLimitMinutes,
            status: currentActivity.status,
            questions: mappedQuestions
        };

        setIsDeleting(true);

        try {
            await updateActivity(
                currentActivity.activityId,
                payload
            );

            const response = await getActivityById(
                currentActivity.activityId
            );

            setCurrentActivity(response.data);
            setQuestions(
                mapApiQuestionsToUI(response.data.questions)
            );
            broadcastActivityUpdate(currentActivity.moduleId, extractStageNumber(response.data));

            showMessage("Question deleted successfully!");
            return true;

        } catch (error) {
            console.error(
                "Failed to delete question:",
                error.response?.data || error.message
            );

            showMessage("Failed to delete question.", "error");
            return false;
        } finally {
            setIsDeleting(false);
        }
    };

    const handleDeleteActivity = async (confirmed = false) => {
        if (!currentActivity) return;

        const activityId = currentActivity.activityId;

        if (confirmed !== true) {
            setDeleteConfirmation({
                type: "activity",
                activityId,
                title: currentActivity.title
            });
            return;
        }

        let activityDeleted = false;

        try {
            setIsDeleting(true);

            await deleteActivity(activityId);

            activityDeleted = true;

            const listResponse = await getActivities();

            const updatedActivities = Array.isArray(listResponse.data)
                ? [...listResponse.data].sort(
                    (a, b) => b.activityId - a.activityId
                )
                : [];

            setActivities(updatedActivities);

            if (updatedActivities.length > 0) {
                const nextActivityId = updatedActivities[0].activityId;

                const detailResponse = await getActivityById(nextActivityId);

                setSelectedActivityId(String(nextActivityId));
                setCurrentActivity(detailResponse.data);
                setQuestions(
                    mapApiQuestionsToUI(detailResponse.data.questions)
                );
            } else {
                setSelectedActivityId("");
                setCurrentActivity(null);
                setQuestions([]);
            }

            showMessage("Activity deleted successfully!");
            broadcastActivityUpdate(currentActivity.moduleId, null);
            return true;

        } catch (error) {
            console.error(
                "Failed to delete activity:",
                error.response?.data || error.message
            );

            setLoadError("Failed to refresh activities after delete. Please reload.");
            showMessage(
                "Delete or refresh failed. Please check the activity list.",
                "error"
            );
            return activityDeleted;

        } finally {
            setIsDeleting(false);
        }
    };

    const handleEdit = (questionId) => {
        const question = questions.find(
            (item) => item.id === questionId
        );

        if (!question) {
            return;
        }

        setEditingQuestion({
            ...question,
            options: question.options.map(
                (option) => ({
                    ...option
                })
            )
        });
    };

    const handleEditQuestionChange = (
        field,
        value
    ) => {
        setEditingQuestion((previous) => ({
            ...previous,
            [field]: value
        }));
    };

    const handleEditOptionChange = (
        optionId,
        value
    ) => {
        setEditingQuestion((previous) => ({
            ...previous,
            options: previous.options.map(
                (option) =>
                    option.id === optionId
                        ? {
                            ...option,
                            text: value
                        }
                        : option
            )
        }));
    };

    const handleEditCorrectAnswer = (
        optionId
    ) => {
        setEditingQuestion((previous) => ({
            ...previous,
            options: previous.options.map(
                (option) => ({
                    ...option,
                    correct:
                        option.id === optionId
                })
            )
        }));
    };

    const handleSaveQuestion = async () => {
        if (isSavingQuestion || !editingQuestion || !currentActivity) return;

        const updatedQuestions = questions.map((question) =>
            question.id === editingQuestion.id
                ? editingQuestion
                : question
        );

        const mappedQuestions = updatedQuestions.map((question, index) => ({
            questionText: question.question,
            instructions: null,
            imageUrl: question.imageUrl || null,
            points: question.points || 1,
            displayOrder: index + 1,

            options: (question.options || []).map((option, optionIndex) => ({
                optionText: option.text,
                correct: option.correct,
                displayOrder: optionIndex + 1
            })),

            fillBlanks: (question.fillBlanks || []).map((blank, blankIndex) => ({
                correctAnswer: blank.correctAnswer,
                blankIndex: blankIndex
            })),

            matchingPairs: (question.matchingPairs || []).map((pair, index) => ({
                leftItem: pair.leftItem,
                rightItem: pair.rightItem,
                displayOrder: index + 1
            })),

            sortingItems: (question.sortingItems || []).map((item, index) => ({
                itemText: item.itemText,
                correctOrder: index + 1
            })),

            dragItems: (question.dragItems || []).map((item) => ({
                itemText: item.itemText,
                imageUrl: item.imageUrl || null
            })),

            dropZones: (question.dropZones || []).map((zone) => ({
                zoneLabel: zone.zoneLabel
            })),

            dragMappings: (question.dragItems || []).map((_, pairIdx) => ({
                dragItemIndex: pairIdx + 1,
                dropZoneIndex: pairIdx + 1
            })),

            hotspotRegions: (question.hotspotRegions || []).map((region) => ({
                xCoordinate: region.xCoordinate,
                yCoordinate: region.yCoordinate,
                width: region.width,
                height: region.height
            })),

            essay: question.essay
                ? {
                    minWordCount: question.essay.minWordCount,
                    maxWordCount: question.essay.maxWordCount,
                    gradingRubric: question.essay.gradingRubric
                }
                : null
        }));

        const payload = {
            moduleId: currentActivity.moduleId,
            gradeLevel: currentActivity.gradeLevel,
            displayOrder: currentActivity.displayOrder,
            stageNumber: extractStageNumber(currentActivity),
            title: currentActivity.title,
            description: currentActivity.description,
            activityType: currentActivity.activityType,
            difficulty: currentActivity.difficulty,
            timeLimitMinutes: currentActivity.timeLimitMinutes,
            status: currentActivity.status,
            questions: mappedQuestions
        };

        setIsSavingQuestion(true);

        try {
            await updateActivity(
                currentActivity.activityId,
                payload
            );

            const detailResponse = await getActivityById(
                currentActivity.activityId
            );

            setCurrentActivity(detailResponse.data);
            setQuestions(
                mapApiQuestionsToUI(detailResponse.data.questions)
            );
            broadcastActivityUpdate(currentActivity.moduleId, extractStageNumber(detailResponse.data));

            setEditingQuestion(null);
            showMessage("Question updated successfully!");

        } catch (error) {
            console.error(
                "Failed to update question:",
                error.response?.data || error.message
            );

            showMessage("Failed to update question.", "error");
        } finally {
            setIsSavingQuestion(false);
        }
    };

    const handleCreateNewForModule = () => {
        const targetModId = currentActivity?.moduleId || (moduleFilter !== "ALL" ? moduleFilter : "");
        const targetModInfo = targetModId ? moduleLookup[String(targetModId)] : null;
        const params = new URLSearchParams();
        if (targetModInfo?.courseId) params.set("courseId", String(targetModInfo.courseId));
        if (targetModId) params.set("moduleId", String(targetModId));
        navigate(`/activities${params.toString() ? `?${params.toString()}` : ""}`);
    };

    const handlePublish = () => {
        setPublishOpen(true);
        setPublished(false);
    };

    const handleConfirmPublish = async ({ stageId, title, difficulty, status }) => {
        if (!currentActivity || isPublishing) {
            return;
        }

        const chosenStage =
            stageId && stageId !== "auto"
                ? Number(stageId)
                : null;
        const cleanedDescription = stripStageTag(currentActivity.description);
        const nextDescription = chosenStage
            ? `[Stage ${chosenStage}] ${cleanedDescription}`.trim().slice(0, 1000)
            : cleanedDescription;

        const payload = {
            moduleId: currentActivity.moduleId,
            gradeLevel: currentActivity.gradeLevel,
            displayOrder: currentActivity.displayOrder,
            stageNumber: chosenStage,
            title: (title || currentActivity.title || "Untitled Activity").trim().slice(0, 150),
            description: nextDescription,
            activityType: currentActivity.activityType,
            difficulty: (difficulty || currentActivity.difficulty || "MEDIUM").toUpperCase(),
            timeLimitMinutes: currentActivity.timeLimitMinutes,
            status: status || "PUBLISHED",

            questions: currentActivity.questions.map((question, index) => ({
                questionText: question.questionText,
                instructions: question.instructions,
                imageUrl: question.imageUrl,
                points: question.points,
                displayOrder: index + 1,

                options: (question.options || []).map((option, optionIndex) => ({
                    optionText: option.optionText,
                    correct: option.correct,
                    displayOrder: optionIndex + 1
                })),

                fillBlanks: question.fillBlanks || [],
                matchingPairs: question.matchingPairs || [],
                sortingItems: question.sortingItems || [],
                dragItems: question.dragItems || [],
                dropZones: question.dropZones || [],
                dragMappings: (question.dragItems || []).map((_, pairIdx) => ({
                    dragItemIndex: pairIdx + 1,
                    dropZoneIndex: pairIdx + 1
                })),
                hotspotRegions: question.hotspotRegions || [],
                essay: question.essay || null
            }))
        };

        try {
            setIsPublishing(true);
            await updateActivity(currentActivity.activityId, payload);

            const response = await getActivityById(currentActivity.activityId);

            setCurrentActivity(response.data);
            setQuestions(mapApiQuestionsToUI(response.data.questions));

            setActivities((previous) =>
                previous.map((activity) =>
                    String(activity.activityId) === String(response.data.activityId)
                        ? {
                            ...activity,
                            title: response.data.title,
                            description: response.data.description,
                            stageNumber: response.data.stageNumber ?? chosenStage,
                            difficulty: response.data.difficulty,
                            status: response.data.status
                        }
                        : activity
                )
            );

            if (statusFilter === "DRAFT" && payload.status === "PUBLISHED") {
                setStatusFilter("ALL");
            }

            broadcastActivityUpdate(currentActivity.moduleId, chosenStage);
            setPublished(true);
            window.setTimeout(() => {
                setPublishOpen(false);
                setPublished(false);
            }, 900);

            const stageText = chosenStage ? `Stage ${chosenStage}` : "Auto Stage";
            showMessage(
                payload.status === "PUBLISHED"
                    ? `Published "${response.data.title}" to ${stageText}!`
                    : `Updated "${response.data.title}" as Draft (${stageText}).`
            );

        } catch (error) {
            console.error(
                "Failed to publish activity:",
                error.response?.data || error.message
            );

            showMessage("Failed to publish activity to stage.", "error");
        } finally {
            setIsPublishing(false);
        }
    };

    const hasMatchingSelection =
        currentActivity !== null &&
        String(currentActivity.activityId) === String(selectedActivityId) &&
        filteredActivities.some(
            (activity) =>
                String(activity.activityId) === String(selectedActivityId)
        );

    const currentModuleInfo = currentActivity
        ? (moduleLookup[String(currentActivity.moduleId)] || null)
        : null;

    return (
        <BackofficeLayout sidebar={<CreatorSidebar />}>

            <div className="generated-activities-page creative-library-page">

                <header className="library-hero-bar">
                    <div className="library-hero-left">
                        <span className="library-hero-kicker">
                            <Trophy size={12} /> OCEAN MAP LIBRARY
                        </span>
                        <h1>Activities Library</h1>
                    </div>

                    <button
                        type="button"
                        className="library-create-cta"
                        onClick={handleCreateNewForModule}
                    >
                        <Plus size={15} />
                        New Activity
                    </button>
                </header>

                <div className="library-stage-track">
                    <button
                        type="button"
                        className={`library-stage-pill ${stageFilter === "ALL" ? "active" : ""}`}
                        style={{ "--stage-color": "#6D28D9" }}
                        onClick={() => handleFilterChange("stage", "ALL")}
                    >
                        <strong>All Stages</strong>
                        <span>{activities.filter((a) => moduleFilter === "ALL" || String(a.moduleId) === String(moduleFilter)).length}</span>
                    </button>

                    {OCEAN_MAP_STAGES.map((st) => {
                        const count = stageCoverageCounts[st.stageNumber] || 0;
                        const isSelected = String(stageFilter) === String(st.stageNumber);
                        return (
                            <button
                                type="button"
                                key={st.stageNumber}
                                className={`library-stage-pill ${isSelected ? "active" : ""}`}
                                style={{ "--stage-color": st.accentColor }}
                                onClick={() =>
                                    handleFilterChange(
                                        "stage",
                                        isSelected ? "ALL" : String(st.stageNumber)
                                    )
                                }
                            >
                                <strong>S{st.stageNumber} · {st.shortTitle}</strong>
                                <span className={count > 0 ? "has-live" : ""}>{count}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="library-filter-toolbar">
                    <div className="library-status-tabs" role="tablist" aria-label="Status Filter">
                        {[
                            ["ALL", "All"],
                            ["PUBLISHED", "Published"],
                            ["DRAFT", "Drafts"]
                        ].map(([val, lbl]) => (
                            <button
                                type="button"
                                key={val}
                                className={`library-status-tab ${statusFilter === val ? "active" : ""}`}
                                onClick={() => handleFilterChange("status", val)}
                            >
                                {lbl}
                            </button>
                        ))}
                    </div>

                    <div className="library-compact-selects">
                        <select
                            id="module-filter"
                            aria-label="Filter by Module"
                            value={moduleFilter}
                            onChange={(e) => handleFilterChange("module", e.target.value)}
                        >
                            <option value="ALL">All Modules</option>
                            {[...new Set(activities.map((a) => a.moduleId).filter(Boolean))]
                                .sort((a, b) => a - b)
                                .map((mId) => (
                                    <option key={mId} value={String(mId)}>
                                        {moduleLookup[String(mId)]?.moduleName || `Module #${mId}`}
                                    </option>
                                ))}
                        </select>

                        <select
                            id="type-filter"
                            aria-label="Filter by Type"
                            value={typeFilter}
                            onChange={(e) => handleFilterChange("type", e.target.value)}
                        >
                            <option value="ALL">All Types</option>
                            {[...new Set(
                                activities.map((a) => a.activityType).filter(Boolean)
                            )].sort().map((type) => (
                                <option key={type} value={type.toUpperCase()}>
                                    {type.replaceAll("_", " ")}
                                </option>
                            ))}
                        </select>

                        <select
                            id="difficulty-filter"
                            aria-label="Filter by Difficulty"
                            value={difficultyFilter}
                            onChange={(e) => handleFilterChange("difficulty", e.target.value)}
                        >
                            <option value="ALL">All Levels</option>
                            <option value="EASY">Easy</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HARD">Hard</option>
                        </select>
                    </div>
                </div>

                {message && (
                    <div
                        className={`generated-activity-toast toast-${messageType}`}
                        role={messageType === "error" ? "alert" : "status"}
                    >
                        <span className="toast-icon">
                            {messageType === "success" ? "✓" : "!"}
                        </span>

                        <div className="toast-content">
                            <strong>
                                {messageType === "error"
                                    ? "Error"
                                    : messageType === "warning"
                                        ? "Warning"
                                        : "Success"}
                            </strong>

                            <span>{message}</span>
                        </div>

                        <button
                            type="button"
                            className="toast-close"
                            onClick={() => setMessage("")}
                            aria-label="Close notification"
                        >
                            ×
                        </button>
                    </div>
                )}

                <div className="library-deck-workspace">

                    <aside className="library-cards-deck" aria-label="Activity List">
                        <div className="library-deck-heading">
                            <span>ACTIVITIES</span>
                            <strong>{filteredActivities.length}</strong>
                        </div>

                        {loading ? (
                            <div className="library-deck-empty">Loading...</div>
                        ) : filteredActivities.length === 0 ? (
                            <div className="library-deck-empty">
                                <p>{loadError || "No matching activities"}</p>
                                <button
                                    type="button"
                                    className="activity-secondary-button"
                                    onClick={handleCreateNewForModule}
                                >
                                    <Plus size={12} /> Create First
                                </button>
                            </div>
                        ) : (
                            <div className="library-card-list">
                                {filteredActivities.map((activity) => {
                                    const stageMeta = getStageMeta(activity);
                                    const isSelected = String(activity.activityId) === String(selectedActivityId);
                                    const modName = moduleLookup[String(activity.moduleId)]?.moduleName;
                                    const isPublished = String(activity.status || "").toUpperCase() === "PUBLISHED";

                                    return (
                                        <button
                                            type="button"
                                            key={activity.activityId}
                                            className={`library-activity-tile ${isSelected ? "active" : ""}`}
                                            style={{ "--tile-stage": stageMeta?.accentColor || "#6D28D9" }}
                                            onClick={() =>
                                                handleActivityChange({
                                                    target: { value: String(activity.activityId) }
                                                })
                                            }
                                        >
                                            <div className="library-tile-top">
                                                <span className="tile-stage-tag">
                                                    {stageMeta ? `S${stageMeta.stageNumber}` : "Auto"}
                                                </span>
                                                <span className={`tile-status-dot ${isPublished ? "live" : "draft"}`}>
                                                    {isPublished ? "Live" : "Draft"}
                                                </span>
                                            </div>

                                            <strong className="library-tile-title">
                                                {activity.title}
                                            </strong>

                                            <div className="library-tile-meta">
                                                <span>{String(activity.activityType || "").replaceAll("_", " ")}</span>
                                                <span>·</span>
                                                <span>{activity.difficulty || "MEDIUM"}</span>
                                                {modName && (
                                                    <>
                                                        <span>·</span>
                                                        <span>{modName}</span>
                                                    </>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </aside>

                    <main className="library-showcase-main">
                        {!loading && !hasMatchingSelection ? (
                            <div className="no-activities-message creative-empty-panel">
                                {loadError || "Pick an activity card or create a new Stage Quest."}
                            </div>
                        ) : hasMatchingSelection && currentActivity ? (
                            <>
                                <ActivityHeader
                                    activity={currentActivity}
                                    moduleInfo={currentModuleInfo}
                                    onPublish={handlePublish}
                                    onDeleteActivity={handleDeleteActivity}
                                    isDeleting={isDeleting}
                                />

                                <div className="generated-question-column">
                                    {visibleQuestions.map((question) => (
                                        <QuestionCard
                                            key={question.id}
                                            question={question}
                                            activityType={currentActivity.activityType}
                                            selectedAnswer={selectedAnswers[question.id]}
                                            onAnswerSelect={handleAnswerSelect}
                                            onEdit={handleEdit}
                                            onDelete={handleDelete}
                                        />
                                    ))}

                                    {questions.length > 3 && (
                                        <button
                                            type="button"
                                            className="remaining-questions-button"
                                            onClick={() =>
                                                setShowRemaining((value) => !value)
                                            }
                                        >
                                            <span>
                                                {showRemaining
                                                    ? "Show Fewer Questions"
                                                    : `Show All ${questions.length} Questions`}
                                            </span>

                                            <span>
                                                {showRemaining ? "⌃" : "⌄"}
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </>
                        ) : null}
                    </main>

                </div>

            </div>

            {editingQuestion && (
                <EditQuestionModal
                    question={editingQuestion}
                    activityType={currentActivity?.activityType}
                    onClose={() => setEditingQuestion(null)}
                    onChange={handleEditQuestionChange}
                    onOptionChange={handleEditOptionChange}
                    onCorrectChange={handleEditCorrectAnswer}
                    onSave={handleSaveQuestion}
                    isSaving={isSavingQuestion}
                />
            )}

            {publishOpen && (
                <PublishModal
                    activity={currentActivity}
                    moduleInfo={currentModuleInfo}
                    published={published}
                    isPublishing={isPublishing}
                    onClose={() => setPublishOpen(false)}
                    onPublish={handleConfirmPublish}
                />
            )}

            {deleteConfirmation && (
                <div className="generated-modal-overlay">
                    <div
                        className="delete-confirmation-modal"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-confirmation-title"
                    >
                        <div className="delete-confirmation-icon">
                            !
                        </div>

                        <h3 id="delete-confirmation-title">
                            {deleteConfirmation.type === "question"
                                ? "Delete Question?"
                                : "Delete Activity?"}
                        </h3>

                        <p>
                            {deleteConfirmation.type === "question"
                                ? "Are you sure you want to delete this question?"
                                : `Are you sure you want to permanently delete "${deleteConfirmation.title}"?`}
                        </p>

                        <p className="delete-confirmation-warning">
                            This action cannot be undone.
                        </p>

                        <div className="delete-confirmation-actions">
                            <button
                                type="button"
                                className="delete-confirmation-cancel"
                                onClick={() => setDeleteConfirmation(null)}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="delete-confirmation-confirm"
                                disabled={isDeleting}
                                onClick={async () => {
                                    const pending = deleteConfirmation;

                                    if (
                                        currentActivity?.activityId !== pending.activityId
                                    ) {
                                        setDeleteConfirmation(null);
                                        showMessage(
                                            "The selected activity has changed. Please try again.",
                                            "error"
                                        );
                                        return;
                                    }

                                    if (pending.type === "question") {
                                        const success = await handleDelete(
                                            pending.questionId,
                                            true
                                        );

                                        if (success) {
                                            setDeleteConfirmation(null);
                                        }
                                    } else {
                                        const success = await handleDeleteActivity(true);

                                        if (success) {
                                            setDeleteConfirmation(null);
                                        }
                                    }
                                }}
                            >
                                {isDeleting
                                    ? "Deleting..."
                                    : deleteConfirmation.type === "question"
                                        ? "Delete Question"
                                        : "Delete Activity"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </BackofficeLayout>
    );
}

function EditQuestionModal({
                               question,
                               activityType,
                               onClose,
                               onChange,
                               onOptionChange,
                               onCorrectChange,
                               onSave,
                               isSaving = false
                           }) {
    return (
        <div
            className="generated-modal-overlay"
            onMouseDown={(event) => {
                if (
                    event.target ===
                    event.currentTarget
                ) {
                    onClose();
                }
            }}
        >
            <div className="generated-modal edit-question-modal">

                <div className="generated-modal-header">

                    <div>
                        <span>
                            EDIT QUESTION
                        </span>

                        <h2>
                            {question.number}
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <X size={15} />
                    </button>

                </div>

                <div className="generated-modal-body">

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "12px", marginBottom: "14px" }}>
                        <div>
                            <label>QUESTION</label>
                            <textarea
                                value={question.question}
                                onChange={(event) =>
                                    onChange("question", event.target.value)
                                }
                            />
                        </div>
                        <div>
                            <label>POINTS</label>
                            <input
                                type="number"
                                min="1"
                                max="20"
                                value={question.points ?? 1}
                                onChange={(event) =>
                                    onChange("points", Math.max(1, Number(event.target.value) || 1))
                                }
                            />
                        </div>
                    </div>

                    {activityType === "FILL_BLANK" ? (
                        <>
                            <label htmlFor="edit-fill-blank-answer">
                                CORRECT ANSWER
                            </label>

                            <input
                                id="edit-fill-blank-answer"
                                type="text"
                                value={question.fillBlanks?.[0]?.correctAnswer || ""}
                                onChange={(event) =>
                                    onChange("fillBlanks", [
                                        {
                                            blankIndex: 0,
                                            correctAnswer: event.target.value
                                        }
                                    ])
                                }
                                placeholder="Enter the correct answer"
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    border: "1px solid #DDD6FE",
                                    borderRadius: "6px",
                                    boxSizing: "border-box"
                                }}
                            />
                        </>
                    ) : ["SHORT_ANSWER", "PROBLEM_SOLVING", "APPLICATION_BASED"].includes(activityType) ? (
                        <>
                            <label>EXPECTED ANSWER / MODEL SOLUTION & RUBRIC</label>
                            <textarea
                                maxLength={1000}
                                value={question.essay?.gradingRubric ?? ""}
                                onChange={(event) =>
                                    onChange("essay", {
                                        ...question.essay,
                                        gradingRubric: event.target.value
                                    })
                                }
                            />

                            <label>MINIMUM WORD COUNT</label>
                            <input
                                type="number"
                                min="1"
                                value={question.essay?.minWordCount ?? ""}
                                onChange={(event) =>
                                    onChange("essay", {
                                        ...question.essay,
                                        minWordCount: event.target.value === ""
                                            ? null
                                            : Number(event.target.value)
                                    })
                                }
                            />

                            <label>MAXIMUM WORD COUNT</label>
                            <input
                                type="number"
                                min="1"
                                value={question.essay?.maxWordCount ?? ""}
                                onChange={(event) =>
                                    onChange("essay", {
                                        ...question.essay,
                                        maxWordCount: event.target.value === ""
                                            ? null
                                            : Number(event.target.value)
                                    })
                                }
                            />
                        </>
                    ) : activityType === "MATCHING" ? (
                        <>
                            <label>MATCHING PAIRS</label>

                            {(question.matchingPairs || []).map((pair, index) => (

                                <div
                                    key={pair.id}
                                    className="matching-pair-row"
                                >

                                <input
                                        type="text"
                                        value={pair.leftItem}
                                        placeholder={`Left Item ${index + 1}`}
                                        onChange={(event) => {
                                            const updatedPairs = question.matchingPairs.map(
                                                (item, itemIndex) =>
                                                    itemIndex === index
                                                        ? { ...item, leftItem: event.target.value }
                                                        : item
                                            );

                                            onChange("matchingPairs", updatedPairs);
                                        }}
                                    />

                                    <input
                                        type="text"
                                        value={pair.rightItem}
                                        placeholder={`Right Item ${index + 1}`}
                                        onChange={(event) => {
                                            const updatedPairs = question.matchingPairs.map(
                                                (item, itemIndex) =>
                                                    itemIndex === index
                                                        ? { ...item, rightItem: event.target.value }
                                                        : item
                                            );

                                            onChange("matchingPairs", updatedPairs);
                                        }}
                                    />

                                    {(question.matchingPairs || []).length > 2 && (
                                        <button
                                            type="button"
                                            className="edit-inline-icon-btn"
                                            onClick={() =>
                                                onChange(
                                                    "matchingPairs",
                                                    question.matchingPairs.filter((_, i) => i !== index)
                                                )
                                            }
                                            title="Remove pair"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    )}
                                </div>
                            ))}

                            <button
                                type="button"
                                className="edit-inline-add-btn"
                                onClick={() =>
                                    onChange("matchingPairs", [
                                        ...(question.matchingPairs || []),
                                        { id: Date.now(), leftItem: "", rightItem: "" }
                                    ])
                                }
                            >
                                <Plus size={12} /> Add Pair
                            </button>
                        </>
                    ) : activityType === "SORTING" ? (
                        <>
                            <label>CORRECT SEQUENCE ORDER</label>

                            {(question.sortingItems || []).map((item, index) => (
                                <div
                                    key={item.id}
                                    style={{
                                        display: "flex",
                                        gap: "10px",
                                        marginBottom: "10px",
                                        alignItems: "center"
                                    }}
                                >
                                    <span style={{ fontWeight: 700, minWidth: "24px" }}>#{index + 1}</span>
                                    <input
                                        type="text"
                                        value={item.itemText}
                                        placeholder={`Item ${index + 1}`}
                                        onChange={(event) => {
                                            const updatedItems = question.sortingItems.map(
                                                (currentItem, itemIndex) =>
                                                    itemIndex === index
                                                        ? {
                                                            ...currentItem,
                                                            itemText: event.target.value
                                                        }
                                                        : currentItem
                                            );

                                            onChange("sortingItems", updatedItems);
                                        }}
                                    />

                                    <button
                                        type="button"
                                        className="edit-inline-icon-btn"
                                        disabled={index === 0}
                                        onClick={() => {
                                            const arr = [...question.sortingItems];
                                            [arr[index], arr[index - 1]] = [arr[index - 1], arr[index]];
                                            onChange(
                                                "sortingItems",
                                                arr.map((it, i) => ({ ...it, correctOrder: i + 1 }))
                                            );
                                        }}
                                        title="Move up"
                                    >
                                        <ArrowUp size={13} />
                                    </button>
                                    <button
                                        type="button"
                                        className="edit-inline-icon-btn"
                                        disabled={index === question.sortingItems.length - 1}
                                        onClick={() => {
                                            const arr = [...question.sortingItems];
                                            [arr[index], arr[index + 1]] = [arr[index + 1], arr[index]];
                                            onChange(
                                                "sortingItems",
                                                arr.map((it, i) => ({ ...it, correctOrder: i + 1 }))
                                            );
                                        }}
                                        title="Move down"
                                    >
                                        <ArrowDown size={13} />
                                    </button>
                                    {(question.sortingItems || []).length > 2 && (
                                        <button
                                            type="button"
                                            className="edit-inline-icon-btn"
                                            onClick={() =>
                                                onChange(
                                                    "sortingItems",
                                                    question.sortingItems
                                                        .filter((_, i) => i !== index)
                                                        .map((it, i) => ({ ...it, correctOrder: i + 1 }))
                                                )
                                            }
                                            title="Remove step"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    )}
                                </div>
                            ))}

                            <button
                                type="button"
                                className="edit-inline-add-btn"
                                onClick={() =>
                                    onChange("sortingItems", [
                                        ...(question.sortingItems || []),
                                        {
                                            id: Date.now(),
                                            itemText: "",
                                            correctOrder: (question.sortingItems?.length || 0) + 1
                                        }
                                    ])
                                }
                            >
                                <Plus size={12} /> Add Step
                            </button>
                        </>
                    ) : activityType === "DRAG_DROP" ? (
                        <>
                            <label>DRAG ITEMS & DROP ZONES</label>

                            {(question.dragItems || []).map((item, index) => (

                                <div
                                    key={item.id}
                                    className="drag-drop-edit-row"
                                >

                                <input
                                        type="text"
                                        value={item.itemText}
                                        placeholder={`Drag Item ${index + 1}`}
                                        onChange={(event) => {
                                            const updatedItems = question.dragItems.map(
                                                (currentItem, itemIndex) =>
                                                    itemIndex === index
                                                        ? {
                                                            ...currentItem,
                                                            itemText: event.target.value
                                                        }
                                                        : currentItem
                                            );

                                            onChange("dragItems", updatedItems);
                                        }}
                                    />

                                    <span>→</span>

                                    <input
                                        type="text"
                                        value={question.dropZones?.[index]?.zoneLabel ?? ""}
                                        placeholder={`Drop Zone ${index + 1}`}
                                        onChange={(event) => {
                                            const updatedZones = question.dropZones.map(
                                                (zone, zoneIndex) =>
                                                    zoneIndex === index
                                                        ? {
                                                            ...zone,
                                                            zoneLabel: event.target.value
                                                        }
                                                        : zone
                                            );

                                            onChange("dropZones", updatedZones);
                                        }}
                                    />

                                    {(question.dragItems || []).length > 2 && (
                                        <button
                                            type="button"
                                            className="edit-inline-icon-btn"
                                            onClick={() => {
                                                onChange(
                                                    "dragItems",
                                                    question.dragItems.filter((_, i) => i !== index)
                                                );
                                                onChange(
                                                    "dropZones",
                                                    question.dropZones.filter((_, i) => i !== index)
                                                );
                                            }}
                                            title="Remove row"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    )}
                                </div>
                            ))}

                            <button
                                type="button"
                                className="edit-inline-add-btn"
                                onClick={() => {
                                    const nextId = Date.now();
                                    onChange("dragItems", [
                                        ...(question.dragItems || []),
                                        { id: nextId, itemText: "", imageUrl: null }
                                    ]);
                                    onChange("dropZones", [
                                        ...(question.dropZones || []),
                                        { id: nextId, zoneLabel: "" }
                                    ]);
                                }}
                            >
                                <Plus size={12} /> Add Drag Item & Zone
                            </button>
                        </>
                    ) : activityType === "HOTSPOT" ? (
                        <>
                            <label>IMAGE URL</label>
                            <input
                                type="text"
                                value={question.imageUrl || ""}
                                placeholder="Enter image URL"
                                style={{
                                    display: "block",
                                    width: "100%",
                                    padding: "10px 12px",
                                    border: "1px solid #DDD6FE",
                                    borderRadius: "6px",
                                    boxSizing: "border-box",
                                    marginTop: "8px",
                                    marginBottom: "14px"
                                }}
                                onChange={(event) =>
                                    onChange("imageUrl", event.target.value)
                                }
                            />

                            {question.imageUrl?.trim() && (
                                <div style={{ marginBottom: "16px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: 600, color: "#5B21B6", marginBottom: "6px" }}>
                                        <Crosshair size={12} />
                                        <span>Click image to move Region 1 answer zone:</span>
                                    </div>
                                    <div
                                        style={{ position: "relative", width: "100%", borderRadius: "8px", overflow: "hidden", border: "1px solid #DDD6FE", cursor: "crosshair" }}
                                        onClick={(event) => {
                                            const rect = event.currentTarget.getBoundingClientRect();
                                            const clickX = Math.round(((event.clientX - rect.left) / rect.width) * 100);
                                            const clickY = Math.round(((event.clientY - rect.top) / rect.height) * 100);
                                            const nextRegions = (question.hotspotRegions || []).map((r, rIdx) => {
                                                if (rIdx !== 0) return r;
                                                const w = Math.max(5, Math.min(100, Number(r.width) || 25));
                                                const h = Math.max(5, Math.min(100, Number(r.height) || 25));
                                                return {
                                                    ...r,
                                                    xCoordinate: Math.max(0, Math.min(100 - w, Math.round(clickX - w / 2))),
                                                    yCoordinate: Math.max(0, Math.min(100 - h, Math.round(clickY - h / 2)))
                                                };
                                            });
                                            onChange("hotspotRegions", nextRegions);
                                        }}
                                    >
                                        <img
                                            src={question.imageUrl.trim()}
                                            alt="Hotspot region picker"
                                            style={{ display: "block", width: "100%", maxHeight: "240px", objectFit: "cover" }}
                                        />
                                        {(question.hotspotRegions || []).map((r, rIdx) => (
                                            <div
                                                key={r.id ?? rIdx}
                                                style={{
                                                    position: "absolute",
                                                    left: `${Number(r.xCoordinate) || 0}%`,
                                                    top: `${Number(r.yCoordinate) || 0}%`,
                                                    width: `${Math.max(5, Number(r.width) || 20)}%`,
                                                    height: `${Math.max(5, Number(r.height) || 20)}%`,
                                                    border: "2px dashed #7C3AED",
                                                    background: "rgba(124, 58, 237, 0.2)",
                                                    pointerEvents: "none"
                                                }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            <label>HOTSPOT REGION (% COORDINATES 0–100)</label>

                            {(question.hotspotRegions || []).map((region, index) => (
                                <div key={region.id ?? index}>
                                    {[
                                        ["xCoordinate", "X Coordinate (%)"],
                                        ["yCoordinate", "Y Coordinate (%)"],
                                        ["width", "Width (%)"],
                                        ["height", "Height (%)"]
                                    ].map(([field, label]) => (
                                        <div
                                            key={field}
                                            style={{
                                                display: "grid",
                                                gridTemplateColumns: "140px 1fr",
                                                alignItems: "center",
                                                gap: "16px",
                                                marginBottom: "14px"
                                            }}
                                        >
                                            <label>{label}</label>

                                            <input
                                                type="number"
                                                min={
                                                    field === "width" || field === "height"
                                                        ? 5
                                                        : 0
                                                }
                                                max="100"
                                                step="1"
                                                value={region[field] ?? ""}
                                                style={{
                                                    width: "100%",
                                                    padding: "10px 12px",
                                                    border: "1px solid #DDD6FE",
                                                    borderRadius: "6px",
                                                    boxSizing: "border-box",
                                                    fontSize: "13px"
                                                }}
                                                onChange={(event) => {
                                                    const updatedRegions =
                                                        question.hotspotRegions.map(
                                                            (item, itemIndex) =>
                                                                itemIndex === index
                                                                    ? {
                                                                        ...item,
                                                                        [field]:
                                                                            event.target.value === ""
                                                                                ? null
                                                                                : Number(event.target.value)
                                                                    }
                                                                    : item
                                                        );

                                                    onChange("hotspotRegions", updatedRegions);
                                                }}
                                            />
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </>
                    ) : (
                        <>
                            <label>ANSWER OPTIONS</label>

                            <div className="edit-options">
                                {(question.options || []).map((option, optionIdx) => (
                                    <div
                                        className={`edit-option ${
                                            option.correct ? "correct" : ""
                                        }`}
                                        key={option.id}
                                    >
                                        <button
                                            type="button"
                                            className="correct-answer-button"
                                            disabled={activityType === "POLL"}
                                            onClick={() => onCorrectChange(option.id)}
                                            title={
                                                activityType === "POLL"
                                                    ? "Polls do not have correct answers"
                                                    : "Set correct answer"
                                            }
                                        >
                                            {String.fromCharCode(65 + optionIdx)}
                                        </button>

                                        <input
                                            type="text"
                                            value={option.text}
                                            readOnly={activityType === "TRUE_FALSE"}
                                            onChange={(event) =>
                                                onOptionChange(
                                                    option.id,
                                                    event.target.value
                                                )
                                            }
                                        />

                                        {option.correct && activityType !== "POLL" && (
                                            <CheckCircle2 size={13} />
                                        )}

                                        {["MCQ", "POLL"].includes(activityType) &&
                                            (question.options || []).length > 2 && (
                                                <button
                                                    type="button"
                                                    className="edit-inline-icon-btn"
                                                    onClick={() => {
                                                        let next = question.options.filter((o) => o.id !== option.id);
                                                        if (activityType !== "POLL" && !next.some((o) => o.correct)) {
                                                            next = next.map((o, i) => ({ ...o, correct: i === 0 }));
                                                        }
                                                        onChange("options", next);
                                                    }}
                                                    title="Remove option"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            )}
                                    </div>
                                ))}

                                {["MCQ", "POLL"].includes(activityType) &&
                                    (question.options || []).length < 6 && (
                                        <button
                                            type="button"
                                            className="edit-inline-add-btn"
                                            onClick={() => {
                                                const nextId =
                                                    (question.options || []).reduce((m, o) => Math.max(m, Number(o.id) || 0), 0) + 1;
                                                onChange("options", [
                                                    ...(question.options || []),
                                                    { id: nextId, text: "", correct: false }
                                                ]);
                                            }}
                                        >
                                            <Plus size={12} /> Add Option
                                        </button>
                                    )}
                            </div>

                            {activityType !== "POLL" && (
                                <p className="edit-question-hint">
                                    Click an option letter to mark the correct answer.
                                </p>
                            )}
                        </>
                    )}

                </div>

                <div className="generated-modal-footer">

                    <button
                        type="button"
                        className="generated-modal-cancel"
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="generated-modal-save"
                        onClick={onSave}
                        disabled={isSaving}
                    >
                        <Save size={11} />
                        {isSaving ? "Saving..." : "Save Changes"}
                    </button>

                </div>

            </div>
        </div>
    );
}

function PublishModal({
                          activity,
                          moduleInfo,
                          published,
                          isPublishing = false,
                          onClose,
                          onPublish
                      }) {
    const initialStageNum = extractStageNumber(activity);
    const [selectedStageId, setSelectedStageId] = useState(
        initialStageNum ? String(initialStageNum) : "1"
    );
    const [title, setTitle] = useState(activity?.title || "");
    const [difficulty, setDifficulty] = useState(
        String(activity?.difficulty || "MEDIUM").toUpperCase()
    );

    const chosenStageMeta = OCEAN_MAP_STAGES.find(
        (st) => String(st.stageNumber) === String(selectedStageId)
    );

    return (
        <div className="generated-modal-overlay">

            <div className="generated-modal publish-modal publish-stage-modal">

                {published ? (
                    <div className="publish-success">

                        <div className="publish-success-icon">
                            <CheckCircle2 size={24} />
                        </div>

                        <h2>
                            Published to Ocean Activity Map
                        </h2>

                        <p>
                            {chosenStageMeta
                                ? `Students can now play this activity in ${chosenStageMeta.title} to earn ${chosenStageMeta.rewardName}.`
                                : "Students can now play this activity on the Ocean Activity Map."}
                        </p>

                    </div>
                ) : (
                    <>
                        <div className="generated-modal-header">

                            <div>
                                <span>
                                    STAGE-BASED PUBLISHING
                                </span>

                                <h2>
                                    Publish to Ocean Activity Map
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={onClose}
                            >
                                <X size={15} />
                            </button>

                        </div>

                        <div className="generated-modal-body">

                            <div className="publish-info">
                                <div className="publish-info-icon">
                                    <Compass size={14} />
                                </div>

                                <div>
                                    <strong>
                                        {moduleInfo?.courseName
                                            ? `${moduleInfo.courseName} · ${moduleInfo.moduleName}`
                                            : `Module #${activity?.moduleId || "N/A"}`}
                                    </strong>

                                    <span>
                                        {activity?.questions?.length || 0}{" "}
                                        {activity?.questions?.length === 1 ? "question" : "questions"} ·{" "}
                                        {activity?.activityType || "Activity"}
                                    </span>
                                </div>
                            </div>

                            <label htmlFor="publish-activity-title">ACTIVITY TITLE</label>
                            <input
                                id="publish-activity-title"
                                type="text"
                                maxLength={150}
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                style={{ marginBottom: "14px" }}
                            />

                            <label>SELECT TARGET STAGE ON STUDENT OCEAN ACTIVITY MAP</label>
                            <div className="publish-stage-grid">
                                {OCEAN_MAP_STAGES.map((stage) => {
                                    const active = String(selectedStageId) === String(stage.stageNumber);
                                    return (
                                        <button
                                            type="button"
                                            key={stage.stageNumber}
                                            className={`publish-stage-card ${active ? "active" : ""}`}
                                            style={{ "--stage-accent": stage.accentColor }}
                                            onClick={() => {
                                                setSelectedStageId(String(stage.stageNumber));
                                                setDifficulty(stage.mappedDifficulty.toUpperCase());
                                            }}
                                        >
                                            <div className="publish-stage-card-top">
                                                <strong>{stage.title}</strong>
                                                <span>{stage.difficultyLabel}</span>
                                            </div>
                                            <div className="publish-stage-card-reward">
                                                <Trophy size={12} />
                                                <span>Reward: {stage.rewardName}</span>
                                            </div>
                                        </button>
                                    );
                                })}

                                <button
                                    type="button"
                                    className={`publish-stage-card ${selectedStageId === "auto" ? "active" : ""}`}
                                    style={{ "--stage-accent": "#6D28D9" }}
                                    onClick={() => setSelectedStageId("auto")}
                                >
                                    <div className="publish-stage-card-top">
                                        <strong>Auto Stage Placement</strong>
                                        <span>Dynamic</span>
                                    </div>
                                    <div className="publish-stage-card-reward">
                                        <Compass size={12} />
                                        <span>Auto-assigned by Difficulty & Order</span>
                                    </div>
                                </button>
                            </div>

                            <label htmlFor="publish-difficulty" style={{ marginTop: "14px" }}>
                                DIFFICULTY LEVEL
                            </label>
                            <select
                                id="publish-difficulty"
                                value={difficulty}
                                onChange={(e) => setDifficulty(e.target.value)}
                                style={{
                                    width: "100%",
                                    height: "40px",
                                    padding: "0 12px",
                                    border: "1px solid #DDD6FE",
                                    borderRadius: "6px",
                                    background: "#FFFFFF",
                                    color: "#24143D"
                                }}
                            >
                                <option value="EASY">EASY</option>
                                <option value="MEDIUM">MEDIUM</option>
                                <option value="HARD">HARD</option>
                            </select>

                        </div>

                        <div className="generated-modal-footer">

                            <button
                                type="button"
                                className="generated-modal-cancel"
                                onClick={onClose}
                                disabled={isPublishing}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="activity-secondary-button"
                                disabled={isPublishing}
                                onClick={() =>
                                    onPublish({
                                        stageId: selectedStageId,
                                        title,
                                        difficulty,
                                        status: "DRAFT"
                                    })
                                }
                            >
                                <Save size={11} />
                                Save as Draft
                            </button>

                            <button
                                type="button"
                                className="generated-modal-save"
                                disabled={isPublishing}
                                onClick={() =>
                                    onPublish({
                                        stageId: selectedStageId,
                                        title,
                                        difficulty,
                                        status: "PUBLISHED"
                                    })
                                }
                            >
                                <Send size={11} />
                                {isPublishing
                                    ? "Publishing..."
                                    : chosenStageMeta
                                        ? `Publish to Stage ${chosenStageMeta.stageNumber}`
                                        : "Publish Activity"}
                            </button>

                        </div>
                    </>
                )}

            </div>

        </div>
    );
}

export default GeneratedActivities;