export const courses = [
    {
        id: "quantum-mechanics",
        name: "Introduction to Quantum Mechanics",
        lessons: [
            "Schrödinger's Wave Equation",
            "Quantum Superposition",
            "Wave-Particle Duality",
            "Heisenberg Uncertainty Principle"
        ]
    },
    {
        id: "advanced-mathematics",
        name: "Advanced Mathematics",
        lessons: [
            "Differential Equations",
            "Linear Algebra",
            "Complex Numbers",
            "Fourier Analysis"
        ]
    },
    {
        id: "physics",
        name: "Physics Fundamentals",
        lessons: [
            "Newton's Laws",
            "Energy and Momentum",
            "Electricity and Magnetism",
            "Thermodynamics"
        ]
    }
];

export const activityTypes = [
    {
        id: "mcq",
        label: "MCQs",
        shortLabel: "MCQ",
        icon: "circle",
        color: "#6366F1"
    },
    {
        id: "fill-blanks",
        label: "Fill Blanks",
        shortLabel: "Fill Blank",
        icon: "lines",
        color: "#F59E0B"
    },
    {
        id: "true-false",
        label: "True / False",
        shortLabel: "True / False",
        icon: "trueFalse",
        color: "#10B981"
    },
    {
        id: "matching",
        label: "Matching",
        shortLabel: "Matching",
        icon: "cards",
        color: "#EC4899"
    },
    {
        id: "sorting",
        label: "Sorting",
        shortLabel: "Sorting",
        icon: "sorting",
        color: "#14B8A6"
    },
    {
        id: "drag-drop",
        label: "Drag & Drop",
        shortLabel: "Drag & Drop",
        icon: "dragDrop",
        color: "#F97316"
    },
    {
        id: "poll",
        label: "Poll",
        shortLabel: "Poll",
        icon: "poll",
        color: "#06B6D4"
    },
    {
        id: "short-answer",
        label: "Short Answer",
        shortLabel: "Short Answer",
        icon: "shortAnswer",
        color: "#EAB308"
    },
    {
        id: "hotspot",
        label: "Hotspot",
        shortLabel: "Hotspot",
        icon: "hotspot",
        color: "#EF4444"
    },
    {
        id: "problem-solving",
        label: "Problem Solving",
        shortLabel: "Problem Solving",
        icon: "problemSolving",
        color: "#8B5CF6"
    },
    {
        id: "application-based",
        label: "Application",
        shortLabel: "Application",
        icon: "applicationBased",
        color: "#22C55E"
    }
];

export const difficultyLevels = [
    "Easy",
    "Medium",
    "Hard"
];

export const OCEAN_MAP_STAGES = [
    {
        id: "1",
        stageNumber: 1,
        label: "Stage 1 – Start Stage (Beginner → Ocean Explorer)",
        title: "Stage 1 – Start Stage",
        shortTitle: "Start Stage",
        difficultyLabel: "Beginner",
        mappedDifficulty: "Easy",
        rewardName: "Ocean Explorer",
        accentColor: "#0EA5E9",
        description: "Warm up learners with foundational module concepts."
    },
    {
        id: "2",
        stageNumber: 2,
        label: "Stage 2 – Easy Stage (Easy → Coral Explorer)",
        title: "Stage 2 – Easy Stage",
        shortTitle: "Easy Stage",
        difficultyLabel: "Easy",
        mappedDifficulty: "Easy",
        rewardName: "Coral Explorer",
        accentColor: "#10B981",
        description: "Test basic knowledge and understanding."
    },
    {
        id: "3",
        stageNumber: 3,
        label: "Stage 3 – Medium Stage (Intermediate → Pearl Guardian)",
        title: "Stage 3 – Medium Stage",
        shortTitle: "Medium Stage",
        difficultyLabel: "Intermediate",
        mappedDifficulty: "Medium",
        rewardName: "Pearl Guardian",
        accentColor: "#06B6D4",
        description: "Test conceptual understanding and application."
    },
    {
        id: "4",
        stageNumber: 4,
        label: "Stage 4 – Hard Stage (Advanced → Deep Sea Master)",
        title: "Stage 4 – Hard Stage",
        shortTitle: "Hard Stage",
        difficultyLabel: "Advanced",
        mappedDifficulty: "Hard",
        rewardName: "Deep Sea Master",
        accentColor: "#7C3AED",
        description: "Test deeper knowledge, reasoning and problem-solving."
    },
    {
        id: "5",
        stageNumber: 5,
        label: "Stage 5 – Final Stage (Final Challenge → Ocean Champion)",
        title: "Stage 5 – Final Stage",
        shortTitle: "Final Stage",
        difficultyLabel: "Final Challenge",
        mappedDifficulty: "Hard",
        rewardName: "Ocean Champion",
        accentColor: "#D97706",
        description: "Comprehensive assessment covering the entire module."
    }
];

export const activityMapStages = [
    ...OCEAN_MAP_STAGES,
    {
        id: "auto",
        stageNumber: null,
        label: "Auto (Assign by Difficulty & Order)",
        title: "Auto Stage Placement",
        shortTitle: "Auto",
        difficultyLabel: "Flexible",
        mappedDifficulty: null,
        rewardName: "Dynamic Stage",
        accentColor: "#6D28D9",
        description: "Automatically placed on the Ocean Map by difficulty and order."
    }
];

export const extractStageNumber = (activityOrValue) => {
    if (activityOrValue === null || activityOrValue === undefined) return null;
    if (typeof activityOrValue === "number" || /^[1-5]$/.test(String(activityOrValue))) {
        const num = Number(activityOrValue);
        return num >= 1 && num <= 5 ? num : null;
    }
    if (typeof activityOrValue === "object") {
        const explicit = Number(activityOrValue.stageNumber);
        if (explicit >= 1 && explicit <= 5) return explicit;
        const combined = `${activityOrValue.title || ""} ${activityOrValue.description || ""}`;
        const match = combined.match(/\[?\s*stage\s*([1-5])\s*\]?/i);
        if (match) return Number(match[1]);
    }
    return null;
};

export const getStageMeta = (activityOrStage) => {
    const stageNum = extractStageNumber(activityOrStage);
    if (!stageNum) return null;
    return OCEAN_MAP_STAGES.find((stage) => stage.stageNumber === stageNum) || null;
};

export const stripStageTag = (text = "") =>
    String(text || "").replace(/^\s*\[stage\s*[1-5]\]\s*/i, "").trim();

export const defaultGeneratorSettings = {
    activityType: "mcq",
    difficulty: "Easy",
    mapStage: "1",
    title: "",
    description: ""
};