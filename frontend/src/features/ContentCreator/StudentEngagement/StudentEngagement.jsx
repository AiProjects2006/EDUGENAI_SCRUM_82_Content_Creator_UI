import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertCircle,
    BellRing,
    Check,
    CheckCircle2,
    Clock3,
    Download,
    Flame,
    HeartHandshake,
    RefreshCw,
    Send,
    Sparkles,
    Star,
    TrendingUp,
    Users
} from "lucide-react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";

import BackofficeLayout from "../../../components/layout/BackofficeLayout";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar";
import { useCreatorAuth } from "../../../context/CreatorAuthContext";
import {
    downloadCreatorEngagementCsvFromBackoffice,
    fetchCreatorStudentEngagementFromBackoffice,
    sendStudentEngagementNudge
} from "../../../services/backofficeService";

import "./StudentEngagement.css";

const EMPTY_ENGAGEMENT_DATA = {
    generatedAt: null,
    range: "30d",
    subjectFilter: "All Subjects",
    scope: "creator",
    connectedServices: {
        userService: false,
        courseService: false,
        enrollmentService: false,
        progressService: false,
        connectedCount: 0,
        totalServices: 4
    },
    summary: {
        activeLearners: 0,
        weeklyHours: 0,
        completionRate: 0,
        growthPercentage: 0,
        checkInCount: 0,
        engagementScore: 0,
        pulseLabel: "Ready"
    },
    insights: {
        headline: "Waiting for live student engagement data from Backoffice API.",
        topLesson: ""
    },
    activityTrend: [],
    subjectTimeMix: [],
    topLessons: [],
    topLearners: [],
    needsCheckIn: []
};

const RANGE_OPTIONS = [
    { id: "7d", label: "7 Days" },
    { id: "30d", label: "30 Days" },
    { id: "90d", label: "90 Days" }
];

const SUBJECT_FILTERS = ["All Subjects", "Mathematics", "Environmental Studies", "ICT"];

const SUBJECT_COLORS = {
    "Environmental Studies": "#7C3AED",
    Mathematics: "#EC4899",
    ICT: "#0EA5E9"
};

const num = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const fmt = (value) => Math.round(num(value)).toLocaleString();

const getSubjectColor = (subject) => SUBJECT_COLORS[subject] || "#7C3AED";

function SparkMeter({ score, label }) {
    const safeScore = Math.max(0, Math.min(100, Math.round(num(score))));
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (safeScore / 100) * circumference;

    return (
        <div className="se-ring" aria-label={`Engagement pulse score ${safeScore} out of 100`}>
            <svg viewBox="0 0 128 128" className="se-ring-svg">
                <defs>
                    <linearGradient id="sePulseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#38BDF8" />
                        <stop offset="52%" stopColor="#C4B5FD" />
                        <stop offset="100%" stopColor="#F472B6" />
                    </linearGradient>
                </defs>
                <circle className="se-ring-track" cx="64" cy="64" r={radius} />
                <circle
                    className="se-ring-fill"
                    cx="64"
                    cy="64"
                    r={radius}
                    stroke="url(#sePulseGrad)"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                />
            </svg>
            <div className="se-ring-center">
                <strong>{safeScore}</strong>
                <span>pulse</span>
            </div>
            <div className="se-ring-tag">{label || "Ready"}</div>
        </div>
    );
}

function StudentEngagement() {
    const { user } = useCreatorAuth();
    const [payload, setPayload] = useState(EMPTY_ENGAGEMENT_DATA);
    const [source, setSource] = useState("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [range, setRange] = useState("30d");
    const [subjectFilter, setSubjectFilter] = useState("All Subjects");
    const [rightTab, setRightTab] = useState("lessons");
    const [isLoading, setIsLoading] = useState(true);
    const [isExporting, setIsExporting] = useState(false);
    const [sendingNudgeKey, setSendingNudgeKey] = useState("");
    const [localNudgedKeys, setLocalNudgedKeys] = useState({});
    const [toast, setToast] = useState(null);

    const creatorName = useMemo(() => {
        return (
            user?.fullName ||
            [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
            user?.username ||
            "Content Creator"
        );
    }, [user]);

    const showToast = useCallback((message, type = "success") => {
        setToast({ message, type });
        window.setTimeout(() => {
            setToast((current) => (current?.message === message ? null : current));
        }, 3200);
    }, []);

    const loadEngagement = useCallback(
        async (selectedRange = range, selectedSubject = subjectFilter) => {
            setIsLoading(true);
            try {
                const data = await fetchCreatorStudentEngagementFromBackoffice({
                    creatorId: user?.id || null,
                    creatorEmail: user?.email || "",
                    creatorName,
                    range: selectedRange,
                    subject: selectedSubject
                });
                if (data && typeof data === "object" && data.summary) {
                    setPayload(data);
                    setSource("live");
                    setErrorMessage("");
                    return;
                }
                setPayload(EMPTY_ENGAGEMENT_DATA);
                setSource("offline");
                setErrorMessage("Backoffice API returned an empty engagement payload.");
            } catch (err) {
                setPayload(EMPTY_ENGAGEMENT_DATA);
                setSource("offline");
                setErrorMessage(
                    err.message ||
                        "Could not connect to Backoffice API. Start backend services and click Refresh."
                );
            } finally {
                setIsLoading(false);
            }
        },
        [user, creatorName, range, subjectFilter]
    );

    useEffect(() => {
        const timer = window.setTimeout(() => {
            loadEngagement(range, subjectFilter);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [loadEngagement, range, subjectFilter]);

    const summary = payload.summary || EMPTY_ENGAGEMENT_DATA.summary;
    const insights = payload.insights || EMPTY_ENGAGEMENT_DATA.insights;
    const connected = payload.connectedServices || EMPTY_ENGAGEMENT_DATA.connectedServices;

    const activityTrend = useMemo(
        () => (Array.isArray(payload.activityTrend) ? payload.activityTrend : []),
        [payload.activityTrend]
    );

    const hasActivityWave = useMemo(
        () =>
            activityTrend.some(
                (pt) =>
                    num(pt.environmental) > 0 ||
                    num(pt.mathematics) > 0 ||
                    num(pt.ict) > 0 ||
                    num(pt.total) > 0
            ),
        [activityTrend]
    );

    const subjectTimeMix = useMemo(() => {
        const base = Array.isArray(payload.subjectTimeMix) ? payload.subjectTimeMix : [];
        const filtered =
            subjectFilter === "All Subjects"
                ? base
                : base.filter((s) => (s.subject || "").toLowerCase() === subjectFilter.toLowerCase());
        return filtered.map((item) => ({
            ...item,
            color: getSubjectColor(item.subject),
            percentage: num(item.percentage)
        }));
    }, [payload.subjectTimeMix, subjectFilter]);

    const topLessons = useMemo(() => {
        const base = Array.isArray(payload.topLessons) ? payload.topLessons : [];
        const filtered =
            subjectFilter === "All Subjects"
                ? base
                : base.filter((l) => (l.subject || "").toLowerCase() === subjectFilter.toLowerCase());
        return filtered.slice(0, 4);
    }, [payload.topLessons, subjectFilter]);

    const topLearners = useMemo(
        () => (Array.isArray(payload.topLearners) ? payload.topLearners.slice(0, 4) : []),
        [payload.topLearners]
    );

    const needsCheckIn = useMemo(() => {
        const base = Array.isArray(payload.needsCheckIn) ? payload.needsCheckIn : [];
        const filtered =
            subjectFilter === "All Subjects"
                ? base
                : base.filter((item) => (item.subject || "").toLowerCase() === subjectFilter.toLowerCase());
        return filtered.slice(0, 4).map((item) => {
            const key = String(item.studentId || item.name);
            return {
                ...item,
                nudgeKey: key,
                isNudged: Boolean(item.nudged || localNudgedKeys[key])
            };
        });
    }, [payload.needsCheckIn, subjectFilter, localNudgedKeys]);

    const pendingCheckIns = needsCheckIn.filter((item) => !item.isNudged);

    const handleNudgeOne = async (learner) => {
        setSendingNudgeKey(learner.nudgeKey);
        try {
            const res = await sendStudentEngagementNudge({
                studentId: learner.studentId,
                name: learner.name,
                subject: learner.subject,
                courseTitle: learner.course,
                sentBy: creatorName
            });
            setLocalNudgedKeys((prev) => ({ ...prev, [learner.nudgeKey]: true }));
            showToast(res?.message || `Friendly check-in sent to ${learner.name}.`);
        } catch (err) {
            showToast(
                err.message || `Could not send check-in to ${learner.name}. Check backend connection.`,
                "error"
            );
        } finally {
            setSendingNudgeKey("");
        }
    };

    const handleNudgeAll = async () => {
        if (pendingCheckIns.length === 0) {
            showToast("Everyone on your watch list has already been nudged!");
            return;
        }
        setSendingNudgeKey("ALL");
        try {
            const res = await sendStudentEngagementNudge({
                students: pendingCheckIns.map((item) => ({
                    studentId: item.studentId,
                    name: item.name,
                    subject: item.subject,
                    courseTitle: item.course
                })),
                sentBy: creatorName
            });
            const updates = {};
            pendingCheckIns.forEach((item) => {
                updates[item.nudgeKey] = true;
            });
            setLocalNudgedKeys((prev) => ({ ...prev, ...updates }));
            showToast(res?.message || `Friendly check-ins sent to ${pendingCheckIns.length} learners.`);
        } catch (err) {
            showToast(
                err.message || "Could not send check-ins right now. Check backend connection.",
                "error"
            );
        } finally {
            setSendingNudgeKey("");
        }
    };

    const handleExportCsv = async () => {
        setIsExporting(true);
        try {
            let csv = await downloadCreatorEngagementCsvFromBackoffice({
                creatorId: user?.id || null,
                creatorEmail: user?.email || "",
                creatorName,
                range,
                subject: subjectFilter
            });

            if (!csv || !csv.trim()) {
                const escapeCell = (val) => `"${String(val ?? "").replaceAll('"', '""')}"`;
                const rows = [
                    ["EduGen AI Student Engagement", range, subjectFilter],
                    ["Active Learners", summary.activeLearners],
                    ["Weekly Study Hours", summary.weeklyHours],
                    ["Completion Rate (%)", summary.completionRate],
                    ["Need Check-In", needsCheckIn.length],
                    [],
                    ["Top Learner", "Course", "Weekly Hours", "Completion (%)"],
                    ...topLearners.map((l) => [l.name, l.course, l.weeklyHours, l.completion])
                ];
                csv = rows.map((r) => r.map(escapeCell).join(",")).join("\n");
            }

            const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `edugenai-student-engagement-${range}.csv`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            showToast("Engagement snapshot exported.");
        } finally {
            setIsExporting(false);
        }
    };

    const showEnvSeries = subjectFilter === "All Subjects" || subjectFilter === "Environmental Studies";
    const showMathSeries = subjectFilter === "All Subjects" || subjectFilter === "Mathematics";
    const showIctSeries = subjectFilter === "All Subjects" || subjectFilter === "ICT";

    const liveLabel =
        source === "loading"
            ? "Connecting..."
            : source === "live"
            ? `Live · ${num(connected.connectedCount)}/${num(connected.totalServices, 4)} services`
            : "Backend offline";

    const serviceList = [
        { key: "userService", label: "Users" },
        { key: "courseService", label: "Courses" },
        { key: "enrollmentService", label: "Enrollments" },
        { key: "progressService", label: "Progress" }
    ];

    const growthValue = num(summary.growthPercentage);
    const growthDisplay = growthValue > 0 ? `+${growthValue.toFixed(0)}%` : `${growthValue.toFixed(0)}%`;

    return (
        <BackofficeLayout sidebar={<CreatorSidebar />}>
            <section className="se-page">
                <header className="se-header">
                    <div>
                        <span className="se-eyebrow">CREATOR STUDIO</span>
                        <h1>Student Engagement</h1>
                        <p>Live view of who&apos;s active, which lessons resonate, and who needs a quick check-in.</p>
                    </div>

                    <div className="se-header-actions">
                        <div className="se-range-pills" role="tablist" aria-label="Time window">
                            {RANGE_OPTIONS.map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    className={range === opt.id ? "is-active" : ""}
                                    onClick={() => setRange(opt.id)}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <span
                            className={`se-live-pill ${source !== "live" ? "is-offline" : ""}`}
                            title="Connected via API Gateway → Backoffice API → Users, Courses, Enrollments & Progress"
                        >
                            <span className="se-live-dot" />
                            {liveLabel}
                        </span>

                        <button
                            type="button"
                            className="se-icon-btn"
                            onClick={() => loadEngagement(range, subjectFilter)}
                            disabled={isLoading}
                            title="Refresh live engagement"
                        >
                            <RefreshCw size={15} className={isLoading ? "se-spin" : ""} />
                        </button>

                        <button
                            type="button"
                            className="se-primary-btn"
                            onClick={handleExportCsv}
                            disabled={isExporting || source !== "live"}
                        >
                            <Download size={15} />
                            {isExporting ? "Exporting..." : "Export CSV"}
                        </button>
                    </div>
                </header>

                {/* Subject Filter Chips */}
                <div className="se-filter-row" role="tablist" aria-label="Filter by subject">
                    {SUBJECT_FILTERS.map((subj) => (
                        <button
                            key={subj}
                            type="button"
                            className={`se-filter-pill ${subjectFilter === subj ? "is-active" : ""}`}
                            onClick={() => setSubjectFilter(subj)}
                        >
                            {subj}
                        </button>
                    ))}
                </div>

                {errorMessage && (
                    <div className="se-offline-banner" role="alert">
                        <AlertCircle size={16} />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {toast && (
                    <div
                        className={`se-toast ${toast.type === "error" ? "is-error" : ""}`}
                        role="status"
                    >
                        {toast.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                        <span>{toast.message}</span>
                    </div>
                )}

                {/* Creative Hero: Engagement Pulse */}
                <div className="se-hero">
                    <div className="se-hero-copy">
                        <span className="se-hero-kicker">
                            <Sparkles size={13} /> ENGAGEMENT PULSE
                        </span>
                        <h2>{insights.headline}</h2>

                        <div className="se-hero-chips">
                            <span className="se-chip">
                                <Flame size={14} />
                                Top lesson: <strong>{insights.topLesson || "—"}</strong>
                            </span>
                            <span className="se-chip">
                                <TrendingUp size={14} />
                                <strong>{growthDisplay}</strong> weekly momentum
                            </span>
                            <span className="se-chip">
                                <HeartHandshake size={14} />
                                <strong>{needsCheckIn.length}</strong> check-in{needsCheckIn.length === 1 ? "" : "s"}
                            </span>
                        </div>

                        <div className="se-arch-strip" aria-label="Connected backend services">
                            {serviceList.map((svc) => (
                                <span
                                    key={svc.key}
                                    className={`se-svc-dot ${connected[svc.key] ? "is-on" : ""}`}
                                >
                                    <i />
                                    {svc.label}
                                </span>
                            ))}
                        </div>
                    </div>

                    <SparkMeter score={summary.engagementScore} label={summary.pulseLabel} />
                </div>

                {/* 4 Simple, High-Clarity KPI Cards */}
                <div className="se-kpi-grid">
                    <article className="se-kpi-card">
                        <div className="se-kpi-icon violet"><Users size={19} /></div>
                        <div className="se-kpi-body">
                            <span>Active Learners</span>
                            <strong>{fmt(summary.activeLearners)}</strong>
                            <small>learning in last {range.replace("d", " days")}</small>
                        </div>
                    </article>

                    <article className="se-kpi-card">
                        <div className="se-kpi-icon blue"><Clock3 size={19} /></div>
                        <div className="se-kpi-body">
                            <span>Weekly Study</span>
                            <strong>{num(summary.weeklyHours).toFixed(1)}h</strong>
                            <small>average per learner</small>
                        </div>
                    </article>

                    <article className="se-kpi-card">
                        <div className="se-kpi-icon green"><CheckCircle2 size={19} /></div>
                        <div className="se-kpi-body">
                            <span>Completion Rate</span>
                            <strong>{num(summary.completionRate).toFixed(0)}%</strong>
                            <small>across active courses</small>
                        </div>
                    </article>

                    <article className="se-kpi-card">
                        <div className={`se-kpi-icon ${needsCheckIn.length > 0 ? "rose" : "green"}`}>
                            <BellRing size={19} />
                        </div>
                        <div className="se-kpi-body">
                            <span>Need Check-In</span>
                            <strong>{needsCheckIn.length}</strong>
                            <small>{needsCheckIn.length > 0 ? "idle 3+ days" : "no idle alerts"}</small>
                        </div>
                    </article>
                </div>

                {/* 2 Creative Side-by-Side Visual Story Cards */}
                <div className="se-visual-grid">
                    {/* Left: Activity Wave */}
                    <article className="se-card">
                        <div className="se-card-head">
                            <div>
                                <span className="se-eyebrow">ACTIVITY WAVE</span>
                                <h2>When learners show up</h2>
                            </div>

                            <div className="se-mini-legend">
                                {showEnvSeries && <span><i style={{ background: "#7C3AED" }} />Env</span>}
                                {showMathSeries && <span><i style={{ background: "#EC4899" }} />Math</span>}
                                {showIctSeries && <span><i style={{ background: "#0EA5E9" }} />ICT</span>}
                            </div>
                        </div>

                        <div className="se-chart-box">
                            {isLoading ? (
                                <div className="se-empty-box">Loading live learner activity wave...</div>
                            ) : hasActivityWave ? (
                                <ResponsiveContainer width="100%" height={214}>
                                    <AreaChart data={activityTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="seEnvFill" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.32} />
                                                <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                                            </linearGradient>
                                            <linearGradient id="seMathFill" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#EC4899" stopOpacity={0.28} />
                                                <stop offset="95%" stopColor="#EC4899" stopOpacity={0.02} />
                                            </linearGradient>
                                            <linearGradient id="seIctFill" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.28} />
                                                <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.02} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECFF" />
                                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#8A7A9F", fontSize: 11, fontWeight: 600 }} />
                                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#A596B8", fontSize: 10 }} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: "10px", border: "1px solid #EDE9FE", fontSize: "12px" }}
                                        />
                                        {showEnvSeries && (
                                            <Area
                                                type="monotone"
                                                dataKey="environmental"
                                                name="Environmental Studies"
                                                stroke="#7C3AED"
                                                strokeWidth={2.5}
                                                fill="url(#seEnvFill)"
                                            />
                                        )}
                                        {showMathSeries && (
                                            <Area
                                                type="monotone"
                                                dataKey="mathematics"
                                                name="Mathematics"
                                                stroke="#EC4899"
                                                strokeWidth={2.5}
                                                fill="url(#seMathFill)"
                                            />
                                        )}
                                        {showIctSeries && (
                                            <Area
                                                type="monotone"
                                                dataKey="ict"
                                                name="ICT"
                                                stroke="#0EA5E9"
                                                strokeWidth={2.5}
                                                fill="url(#seIctFill)"
                                            />
                                        )}
                                    </AreaChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="se-empty-box">
                                    No daily activity records logged yet. Once learners complete lessons or AI practice, the wave chart will update automatically.
                                </div>
                            )}
                        </div>
                    </article>

                    {/* Right: Switchable Top Lessons / Time Mix */}
                    <article className="se-card">
                        <div className="se-card-head">
                            <div>
                                <span className="se-eyebrow">
                                    {rightTab === "lessons" ? "MOST LOVED" : "TIME SHARE"}
                                </span>
                                <h2>
                                    {rightTab === "lessons" ? "Lessons sparking joy" : "Where study time goes"}
                                </h2>
                            </div>

                            <div className="se-seg-control" role="tablist" aria-label="Spotlight view">
                                <button
                                    type="button"
                                    className={rightTab === "lessons" ? "is-active" : ""}
                                    onClick={() => setRightTab("lessons")}
                                >
                                    Lessons
                                </button>
                                <button
                                    type="button"
                                    className={rightTab === "time" ? "is-active" : ""}
                                    onClick={() => setRightTab("time")}
                                >
                                    Time Mix
                                </button>
                            </div>
                        </div>

                        {rightTab === "lessons" ? (
                            topLessons.length > 0 ? (
                                <div className="se-lesson-list">
                                    {topLessons.map((lesson, idx) => {
                                        const color = getSubjectColor(lesson.subject);
                                        const pct = Math.min(100, Math.max(0, num(lesson.engagementRate)));
                                        return (
                                            <div className="se-lesson-item" key={`${lesson.title}-${idx}`}>
                                                <div className="se-lesson-top">
                                                    <span className="se-lesson-rank">0{idx + 1}</span>
                                                    <div className="se-lesson-copy">
                                                        <strong>{lesson.title}</strong>
                                                        <small>
                                                            {lesson.subject}{num(lesson.grade) > 0 ? ` · Grade ${lesson.grade}` : ""}
                                                        </small>
                                                    </div>
                                                    <b style={{ color }}>{pct.toFixed(0)}%</b>
                                                </div>
                                                <div className="se-bar-track">
                                                    <span style={{ width: `${pct > 0 ? Math.max(pct, 4) : 0}%`, background: color }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="se-empty-box">
                                    No lesson engagement data yet. Top-performing modules will appear once students start completing lessons.
                                </div>
                            )
                        ) : subjectTimeMix.length > 0 ? (
                            <div className="se-donut-layout">
                                <div className="se-donut-box">
                                    <ResponsiveContainer width="100%" height={184}>
                                        <PieChart>
                                            <Pie
                                                data={subjectTimeMix}
                                                dataKey="percentage"
                                                nameKey="subject"
                                                innerRadius={54}
                                                outerRadius={76}
                                                paddingAngle={4}
                                                stroke="none"
                                            >
                                                {subjectTimeMix.map((entry) => (
                                                    <Cell key={entry.subject} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(value, name) => [`${num(value).toFixed(0)}%`, name]}
                                                contentStyle={{ borderRadius: "10px", border: "1px solid #EDE9FE", fontSize: "12px" }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="se-donut-center">
                                        <strong>{num(summary.weeklyHours).toFixed(1)}h</strong>
                                        <span>per week</span>
                                    </div>
                                </div>

                                <div className="se-donut-legend">
                                    {subjectTimeMix.map((item) => (
                                        <div className="se-legend-row" key={item.subject}>
                                            <span className="se-legend-label">
                                                <i style={{ background: item.color }} />
                                                {item.subject}
                                            </span>
                                            <strong>{item.percentage.toFixed(0)}%</strong>
                                            <small>{num(item.avgHours).toFixed(1)}h</small>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="se-empty-box">
                                No study time recorded across subjects yet.
                            </div>
                        )}
                    </article>
                </div>

                {/* Bottom 2-Column People-First Section */}
                <div className="se-bottom-grid">
                    {/* Left: Learner Spotlight */}
                    <article className="se-card">
                        <div className="se-card-head">
                            <div>
                                <span className="se-eyebrow">LEARNER SPOTLIGHT</span>
                                <h2>Most consistent learners</h2>
                            </div>
                            <span className="se-pill-muted">
                                {topLearners.length > 0 ? `Top ${topLearners.length}` : "0 learners"}
                            </span>
                        </div>

                        {topLearners.length > 0 ? (
                            <div className="se-learner-list">
                                {topLearners.map((student, idx) => (
                                    <div className="se-learner-row" key={student.studentId || `${student.name}-${idx}`}>
                                        <div className={`se-avatar tone-${idx % 4}`}>
                                            {(student.name || "L").slice(0, 1).toUpperCase()}
                                        </div>
                                        <div className="se-learner-info">
                                            <strong>
                                                {student.name}
                                                {idx === 0 && <Star size={13} className="se-star" />}
                                            </strong>
                                            <small>{student.course}</small>
                                        </div>
                                        <span className="se-hrs-pill">{num(student.weeklyHours).toFixed(1)}h/wk</span>
                                        <span className="se-comp-pill">{num(student.completion).toFixed(0)}%</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="se-empty-box">
                                No active learners enrolled yet. Active students in your courses will appear here automatically.
                            </div>
                        )}
                    </article>

                    {/* Right: Gentle Check-In (Retention Watch with Real Backend Nudges) */}
                    <article className="se-card se-checkin-card">
                        <div className="se-card-head">
                            <div>
                                <span className="se-eyebrow se-eyebrow-warm">GENTLE CHECK-IN</span>
                                <h2>Learners who went quiet</h2>
                            </div>

                            {needsCheckIn.length > 0 && (
                                <button
                                    type="button"
                                    className="se-nudge-all-btn"
                                    onClick={handleNudgeAll}
                                    disabled={sendingNudgeKey === "ALL" || pendingCheckIns.length === 0}
                                >
                                    <Send size={13} />
                                    {sendingNudgeKey === "ALL"
                                        ? "Sending..."
                                        : pendingCheckIns.length === 0
                                        ? "All Nudged"
                                        : `Nudge All (${pendingCheckIns.length})`}
                                </button>
                            )}
                        </div>

                        {needsCheckIn.length > 0 ? (
                            <div className="se-risk-list">
                                {needsCheckIn.map((learner) => (
                                    <div className="se-risk-row" key={learner.nudgeKey}>
                                        <span className={`se-risk-dot ${learner.isNudged ? "is-done" : ""}`} />
                                        <div className="se-risk-copy">
                                            <strong>{learner.name}</strong>
                                            <small>{learner.subject} · {learner.daysIdle}d idle</small>
                                        </div>

                                        {learner.isNudged ? (
                                            <span className="se-sent-pill">
                                                <Check size={12} /> Sent
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                className="se-nudge-btn"
                                                onClick={() => handleNudgeOne(learner)}
                                                disabled={sendingNudgeKey === learner.nudgeKey}
                                            >
                                                <Send size={12} />
                                                {sendingNudgeKey === learner.nudgeKey ? "..." : "Nudge"}
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="se-empty-good">
                                <CheckCircle2 size={22} />
                                <div>
                                    <strong>Everyone is on track!</strong>
                                    <p>No enrolled learners have been idle for 3+ days in this view.</p>
                                </div>
                            </div>
                        )}
                    </article>
                </div>
            </section>
        </BackofficeLayout>
    );
}

export default StudentEngagement;
