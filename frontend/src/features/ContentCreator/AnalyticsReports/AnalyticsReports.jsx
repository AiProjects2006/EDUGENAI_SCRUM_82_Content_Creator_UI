import { useCallback, useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import {
    AlertCircle,
    Award,
    BookOpen,
    Calculator,
    CheckCircle2,
    Clock3,
    Cpu,
    Download,
    FileSpreadsheet,
    FileText,
    Leaf,
    RefreshCw,
    Sparkles,
    Target,
    TrendingUp,
    Users
} from "lucide-react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";

import BackofficeLayout from "../../../components/layout/BackofficeLayout";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar";
import { useCreatorAuth } from "../../../context/CreatorAuthContext";
import {
    downloadCreatorReportCsvFromBackoffice,
    fetchCreatorAnalyticsReportsFromBackoffice
} from "../../../services/backofficeService";

import "./AnalyticsReports.css";

const EMPTY_CREATOR_DATA = {
    generatedAt: null,
    scope: "creator",
    subjectFilter: "All Subjects",
    connectedServices: {
        courseService: false,
        enrollmentService: false,
        activityService: false,
        progressService: false,
        connectedCount: 0,
        totalServices: 4
    },
    summary: {
        myCourses: 0,
        publishedCourses: 0,
        draftCourses: 0,
        enrolledLearners: 0,
        activeLearners: 0,
        completedLearners: 0,
        pendingRequests: 0,
        totalActivities: 0,
        averageScore: 0,
        medianScore: 0,
        completionRate: 0,
        badgesIssued: 0,
        activeLearningMinutes: 0,
        weeklyEngagementHours: 0,
        engagementGrowthPercentage: 0,
        retentionRiskCount: 0,
        masteryLabel: "Ready"
    },
    subjectMastery: [],
    weeklyRhythm: [],
    gradeSpread: {
        medianScore: 0,
        buckets: []
    },
    lessonHealth: [],
    topCourses: [],
    insights: {
        headline: "Waiting for live performance data from Backoffice API.",
        bestSubject: "",
        bestSubjectScore: 0
    }
};

const SUBJECT_FILTERS = ["All Subjects", "Mathematics", "Environmental Studies", "ICT"];

const SUBJECT_META = {
    "Environmental Studies": { color: "#7C3AED", soft: "#F3E8FF", Icon: Leaf },
    Mathematics: { color: "#EC4899", soft: "#FCE7F3", Icon: Calculator },
    ICT: { color: "#0EA5E9", soft: "#E0F2FE", Icon: Cpu }
};

const GRADE_COLORS = {
    F: "#FB7185",
    D: "#F59E0B",
    C: "#A78BFA",
    B: "#7C3AED",
    A: "#10B981"
};

const REPORT_TYPES = [
    { id: "summary", label: "Full Summary", desc: "KPIs + lesson health" },
    { id: "subjects", label: "Subject Mastery", desc: "Scores vs goals" },
    { id: "courses", label: "My Courses", desc: "Enrollments & status" }
];

const num = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const fmt = (value) => Math.round(num(value)).toLocaleString();

function MasteryRing({ score, label }) {
    const safeScore = Math.max(0, Math.min(100, Math.round(num(score))));
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (safeScore / 100) * circumference;

    return (
        <div className="cr-ring" aria-label={`Average student mastery ${safeScore}%`}>
            <svg viewBox="0 0 128 128" className="cr-ring-svg">
                <defs>
                    <linearGradient id="creatorMasteryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#34D399" />
                        <stop offset="55%" stopColor="#C4B5FD" />
                        <stop offset="100%" stopColor="#F472B6" />
                    </linearGradient>
                </defs>
                <circle className="cr-ring-track" cx="64" cy="64" r={radius} />
                <circle
                    className="cr-ring-fill"
                    cx="64"
                    cy="64"
                    r={radius}
                    stroke="url(#creatorMasteryGrad)"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                />
            </svg>
            <div className="cr-ring-center">
                <strong>{safeScore}%</strong>
                <span>mastery</span>
            </div>
            <div className="cr-ring-tag">{label || "Ready"}</div>
        </div>
    );
}

function AnalyticsReports() {
    const { user } = useCreatorAuth();
    const [payload, setPayload] = useState(EMPTY_CREATOR_DATA);
    const [source, setSource] = useState("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [subjectFilter, setSubjectFilter] = useState("All Subjects");
    const [chartTab, setChartTab] = useState("rhythm");
    const [reportType, setReportType] = useState("summary");
    const [isLoading, setIsLoading] = useState(true);
    const [isExporting, setIsExporting] = useState(false);
    const [toast, setToast] = useState("");

    const creatorName = useMemo(() => {
        return (
            user?.fullName ||
            [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
            user?.username ||
            ""
        );
    }, [user]);

    const showToast = useCallback((message) => {
        setToast(message);
        window.setTimeout(() => setToast(""), 2800);
    }, []);

    const loadData = useCallback(
        async (selectedSubject = subjectFilter) => {
            setIsLoading(true);
            try {
                const data = await fetchCreatorAnalyticsReportsFromBackoffice({
                    creatorId: user?.id || null,
                    creatorEmail: user?.email || "",
                    creatorName,
                    subject: selectedSubject
                });
                if (data && typeof data === "object" && data.summary) {
                    setPayload(data);
                    setSource("live");
                    setErrorMessage("");
                    return;
                }
                setPayload(EMPTY_CREATOR_DATA);
                setSource("offline");
                setErrorMessage("Backoffice API returned an empty analytics response.");
            } catch (err) {
                setPayload(EMPTY_CREATOR_DATA);
                setSource("offline");
                setErrorMessage(
                    err.message ||
                        "Could not connect to Backoffice API. Start backend services and click Refresh."
                );
            } finally {
                setIsLoading(false);
            }
        },
        [user, creatorName, subjectFilter]
    );

    useEffect(() => {
        const timer = window.setTimeout(() => {
            loadData(subjectFilter);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [loadData, subjectFilter]);

    const summary = payload.summary || EMPTY_CREATOR_DATA.summary;
    const connected = payload.connectedServices || EMPTY_CREATOR_DATA.connectedServices;
    const insights = payload.insights || EMPTY_CREATOR_DATA.insights;

    const subjectMastery = useMemo(() => {
        const base = Array.isArray(payload.subjectMastery) ? payload.subjectMastery : [];
        if (subjectFilter === "All Subjects") return base;
        return base.filter((s) => (s.subject || "").toLowerCase() === subjectFilter.toLowerCase());
    }, [payload.subjectMastery, subjectFilter]);

    const weeklyRhythm = useMemo(
        () => (Array.isArray(payload.weeklyRhythm) ? payload.weeklyRhythm : []),
        [payload.weeklyRhythm]
    );

    const hasWeeklyMinutes = useMemo(
        () => weeklyRhythm.some((d) => num(d.minutes) > 0),
        [weeklyRhythm]
    );

    const gradeBuckets = useMemo(
        () => (Array.isArray(payload.gradeSpread?.buckets) ? payload.gradeSpread.buckets : []),
        [payload.gradeSpread]
    );

    const hasGradeCounts = useMemo(
        () => gradeBuckets.some((b) => num(b.count) > 0),
        [gradeBuckets]
    );

    const lessonHealth = useMemo(
        () => (Array.isArray(payload.lessonHealth) ? payload.lessonHealth : []),
        [payload.lessonHealth]
    );

    const topCourses = useMemo(
        () => (Array.isArray(payload.topCourses) ? payload.topCourses : []),
        [payload.topCourses]
    );

    const peakDay = useMemo(() => {
        if (!hasWeeklyMinutes) return null;
        return weeklyRhythm.reduce(
            (best, day) => (num(day.minutes) > num(best.minutes) ? day : best),
            weeklyRhythm[0]
        );
    }, [weeklyRhythm, hasWeeklyMinutes]);

    const reportHighlights = useMemo(() => {
        if (reportType === "subjects") {
            const hasBest = num(insights.bestSubjectScore) > 0 && insights.bestSubject;
            return [
                { label: "Subjects Tracked", value: String(subjectMastery.length) },
                { label: "Lead Subject", value: hasBest ? insights.bestSubject : "—" },
                { label: "Top Mastery", value: `${num(insights.bestSubjectScore).toFixed(0)}%` }
            ];
        }
        if (reportType === "courses") {
            return [
                { label: "Total Courses", value: fmt(summary.myCourses) },
                { label: "Published", value: fmt(summary.publishedCourses) },
                { label: "Learners", value: fmt(summary.enrolledLearners) }
            ];
        }
        return [
            { label: "Average Score", value: `${num(summary.averageScore).toFixed(1)}%` },
            { label: "Completion", value: `${num(summary.completionRate).toFixed(0)}%` },
            { label: "Badges Issued", value: fmt(summary.badgesIssued) }
        ];
    }, [reportType, subjectMastery, summary, insights]);

    const handleDownloadCsv = async () => {
        setIsExporting(true);
        try {
            let csvText = await downloadCreatorReportCsvFromBackoffice({
                type: reportType,
                creatorId: user?.id || null,
                creatorEmail: user?.email || "",
                creatorName,
                subject: subjectFilter
            });

            if (!csvText || !csvText.trim()) {
                const escapeCell = (val) => `"${String(val ?? "").replaceAll('"', '""')}"`;
                let rows;
                if (reportType === "subjects") {
                    rows = [
                        ["Subject", "Mastery (%)", "Target (%)", "Courses", "Enrollments"],
                        ...subjectMastery.map((s) => [s.subject, s.masteredPercentage, s.targetPercentage, s.courses, s.enrollments])
                    ];
                } else if (reportType === "courses") {
                    rows = [
                        ["Course", "Subject", "Grade", "Status", "Enrollments"],
                        ...topCourses.map((c) => [c.title, c.subject, c.grade, c.status, c.enrollments])
                    ];
                } else {
                    rows = [
                        ["Metric", "Value"],
                        ["My Courses", summary.myCourses],
                        ["Enrolled Learners", summary.enrolledLearners],
                        ["Average Score (%)", summary.averageScore],
                        ["Completion Rate (%)", summary.completionRate],
                        ["Badges Issued", summary.badgesIssued],
                        ["Active Learning Minutes", summary.activeLearningMinutes]
                    ];
                }
                csvText = rows.map((r) => r.map(escapeCell).join(",")).join("\n");
            }

            const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `edugenai-creator-${reportType}-report.csv`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            showToast("CSV report downloaded.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadPdf = () => {
        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
        const selectedMeta = REPORT_TYPES.find((r) => r.id === reportType) || REPORT_TYPES[0];
        const dateText = payload.generatedAt
            ? new Date(payload.generatedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric"
              })
            : "Live Snapshot";

        doc.setFillColor(27, 16, 48);
        doc.rect(0, 0, 595, 92, "F");
        doc.setTextColor(196, 181, 253);
        doc.setFontSize(10);
        doc.text("EDUGEN AI · CONTENT CREATOR REPORT", 40, 34);
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(20);
        doc.text(`Analytics & Reports — ${selectedMeta.label}`, 40, 62);
        doc.setFontSize(10);
        doc.setTextColor(221, 214, 254);
        doc.text(`${subjectFilter}  |  Generated ${dateText}`, 40, 80);

        doc.setFillColor(245, 243, 255);
        doc.roundedRect(40, 112, 515, 42, 8, 8, "F");
        doc.setTextColor(45, 20, 92);
        doc.setFontSize(11);
        doc.text(doc.splitTextToSize(insights.headline || "Creator performance overview.", 485), 54, 136);

        const kpis = [
            ["My Courses", fmt(summary.myCourses)],
            ["Enrolled Learners", fmt(summary.enrolledLearners)],
            ["Average Score", `${num(summary.averageScore).toFixed(1)}%`],
            ["Completion Rate", `${num(summary.completionRate).toFixed(1)}%`]
        ];
        kpis.forEach(([label, value], idx) => {
            const x = 40 + idx * 132;
            doc.setDrawColor(233, 213, 255);
            doc.roundedRect(x, 172, 120, 58, 8, 8, "S");
            doc.setTextColor(118, 101, 139);
            doc.setFontSize(9);
            doc.text(label, x + 12, 193);
            doc.setTextColor(27, 16, 48);
            doc.setFontSize(17);
            doc.text(value, x + 12, 217);
        });

        let y = 262;
        doc.setTextColor(109, 40, 217);
        doc.setFontSize(11);
        doc.text("SUBJECT MASTERY VS GOAL", 40, y);
        y += 20;

        if (subjectMastery.length === 0) {
            doc.setTextColor(107, 92, 130);
            doc.setFontSize(10.5);
            doc.text("No subject mastery data recorded yet.", 40, y);
            y += 22;
        } else {
            subjectMastery.forEach((s) => {
                doc.setTextColor(27, 16, 48);
                doc.setFontSize(11);
                doc.text(s.subject, 40, y);
                doc.setTextColor(109, 40, 217);
                doc.text(`${num(s.masteredPercentage).toFixed(0)}%  (Goal ${num(s.targetPercentage).toFixed(0)}%)`, 390, y);
                y += 22;
            });
        }

        y += 18;
        doc.setTextColor(109, 40, 217);
        doc.setFontSize(11);
        doc.text("LESSON HEALTH CHECK", 40, y);
        y += 20;

        if (lessonHealth.length === 0) {
            doc.setTextColor(107, 92, 130);
            doc.setFontSize(10.5);
            doc.text("No module score records available yet.", 40, y);
        } else {
            lessonHealth.slice(0, 5).forEach((l) => {
                doc.setTextColor(27, 16, 48);
                doc.setFontSize(10.5);
                doc.text(String(l.name || "Lesson"), 40, y);
                doc.setTextColor(107, 92, 130);
                doc.text(`${num(l.score).toFixed(0)}%  ·  ${l.statusLabel || "On Track"}`, 400, y);
                y += 20;
            });
        }

        doc.save(`edugenai-creator-${reportType}-report.pdf`);
        showToast("PDF report downloaded.");
    };

    const liveLabel =
        source === "loading"
            ? "Connecting..."
            : source === "live"
            ? `Live · ${num(connected.connectedCount)}/${num(connected.totalServices, 4)} services`
            : "Backend offline";

    const serviceList = [
        { key: "courseService", label: "Courses" },
        { key: "enrollmentService", label: "Enrollments" },
        { key: "activityService", label: "Activities" },
        { key: "progressService", label: "Progress" }
    ];

    const growthVal = num(summary.engagementGrowthPercentage);
    const growthDisplay = growthVal > 0 ? `+${growthVal.toFixed(0)}%` : `${growthVal.toFixed(0)}%`;

    return (
        <BackofficeLayout sidebar={<CreatorSidebar />}>
            <section className="cr-page">
                <header className="cr-header">
                    <div>
                        <span className="cr-eyebrow">CREATOR STUDIO</span>
                        <h1>Analytics &amp; Reports</h1>
                        <p>Live picture of learner performance across your courses, with one-click report exports.</p>
                    </div>

                    <div className="cr-header-actions">
                        <span
                            className={`cr-live-pill ${source !== "live" ? "is-offline" : ""}`}
                            title="Connected via API Gateway → Backoffice API → Course, Enrollment, Activity & Progress Services"
                        >
                            <span className="cr-live-dot" />
                            {liveLabel}
                        </span>

                        <button
                            type="button"
                            className="cr-icon-btn"
                            onClick={() => loadData(subjectFilter)}
                            disabled={isLoading}
                            title="Refresh live data"
                        >
                            <RefreshCw size={15} className={isLoading ? "cr-spin" : ""} />
                        </button>

                        <button
                            type="button"
                            className="cr-primary-btn"
                            onClick={handleDownloadPdf}
                            disabled={source !== "live"}
                        >
                            <Download size={15} />
                            Export PDF
                        </button>
                    </div>
                </header>

                {/* Subject Filter Chips */}
                <div className="cr-filter-row" role="tablist" aria-label="Filter by subject">
                    {SUBJECT_FILTERS.map((subj) => (
                        <button
                            key={subj}
                            type="button"
                            className={`cr-filter-pill ${subjectFilter === subj ? "is-active" : ""}`}
                            onClick={() => setSubjectFilter(subj)}
                        >
                            {subj}
                        </button>
                    ))}
                </div>

                {errorMessage && (
                    <div className="cr-offline-banner" role="alert">
                        <AlertCircle size={16} />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {toast && (
                    <div className="cr-toast" role="status">
                        <CheckCircle2 size={15} />
                        <span>{toast}</span>
                    </div>
                )}

                {/* Creative Hero: Creator Impact Story */}
                <div className="cr-hero">
                    <div className="cr-hero-copy">
                        <span className="cr-hero-kicker">
                            <Sparkles size={13} /> CREATOR PULSE
                        </span>
                        <h2>{insights.headline}</h2>

                        <div className="cr-hero-chips">
                            <span className="cr-chip">
                                <TrendingUp size={14} />
                                <strong>{growthDisplay}</strong> weekly growth
                            </span>
                            <span className="cr-chip">
                                <Award size={14} />
                                <strong>{fmt(summary.badgesIssued)}</strong> badges earned
                            </span>
                            <span className="cr-chip">
                                <Clock3 size={14} />
                                <strong>{num(summary.weeklyEngagementHours).toFixed(1)}h</strong> study / learner
                            </span>
                        </div>

                        <div className="cr-arch-strip" aria-label="Connected backend services">
                            {serviceList.map((svc) => (
                                <span
                                    key={svc.key}
                                    className={`cr-svc-dot ${connected[svc.key] ? "is-on" : ""}`}
                                >
                                    <i />
                                    {svc.label}
                                </span>
                            ))}
                        </div>
                    </div>

                    <MasteryRing score={summary.averageScore} label={summary.masteryLabel} />
                </div>

                {/* 4 Simple, High-Clarity KPI Cards */}
                <div className="cr-kpi-grid">
                    <article className="cr-kpi-card">
                        <div className="cr-kpi-icon violet"><BookOpen size={19} /></div>
                        <div className="cr-kpi-body">
                            <span>My Courses</span>
                            <strong>{fmt(summary.myCourses)}</strong>
                            <small>{fmt(summary.publishedCourses)} published · {fmt(summary.draftCourses)} draft</small>
                        </div>
                    </article>

                    <article className="cr-kpi-card">
                        <div className="cr-kpi-icon blue"><Users size={19} /></div>
                        <div className="cr-kpi-body">
                            <span>Enrolled Learners</span>
                            <strong>{fmt(summary.enrolledLearners)}</strong>
                            <small>
                                {num(summary.pendingRequests) > 0
                                    ? `${fmt(summary.pendingRequests)} pending requests`
                                    : `${fmt(summary.activeLearners)} active learners`}
                            </small>
                        </div>
                    </article>

                    <article className="cr-kpi-card">
                        <div className="cr-kpi-icon pink"><Target size={19} /></div>
                        <div className="cr-kpi-body">
                            <span>Average Score</span>
                            <strong>{num(summary.averageScore).toFixed(1)}%</strong>
                            <small>Median {num(summary.medianScore).toFixed(0)}% across activities</small>
                        </div>
                    </article>

                    <article className="cr-kpi-card">
                        <div className="cr-kpi-icon green"><CheckCircle2 size={19} /></div>
                        <div className="cr-kpi-body">
                            <span>Completion Rate</span>
                            <strong>{num(summary.completionRate).toFixed(0)}%</strong>
                            <small>{fmt(summary.activeLearningMinutes)} learning mins</small>
                        </div>
                    </article>
                </div>

                {/* 2 Creative Side-by-Side Visual Story Cards */}
                <div className="cr-visual-grid">
                    {/* Left: Weekly Rhythm / Grade Spread Switchable Chart */}
                    <article className="cr-card">
                        <div className="cr-card-head">
                            <div>
                                <span className="cr-eyebrow">
                                    {chartTab === "rhythm" ? "LEARNING RHYTHM" : "SCORE SPREAD"}
                                </span>
                                <h2>
                                    {chartTab === "rhythm"
                                        ? "When learners study most"
                                        : "How learner grades look"}
                                </h2>
                            </div>

                            <div className="cr-seg-control" role="tablist" aria-label="Chart view">
                                <button
                                    type="button"
                                    className={chartTab === "rhythm" ? "is-active" : ""}
                                    onClick={() => setChartTab("rhythm")}
                                >
                                    Weekly
                                </button>
                                <button
                                    type="button"
                                    className={chartTab === "grades" ? "is-active" : ""}
                                    onClick={() => setChartTab("grades")}
                                >
                                    Grades
                                </button>
                            </div>
                        </div>

                        <div className="cr-chart-box">
                            {isLoading ? (
                                <div className="cr-empty-box">Loading live chart metrics...</div>
                            ) : chartTab === "rhythm" ? (
                                hasWeeklyMinutes ? (
                                    <ResponsiveContainer width="100%" height={206}>
                                        <BarChart data={weeklyRhythm} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECFF" />
                                            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#8A7A9F", fontSize: 11, fontWeight: 600 }} />
                                            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#A596B8", fontSize: 10 }} />
                                            <Tooltip
                                                cursor={{ fill: "#F8F5FF" }}
                                                formatter={(value) => [`${fmt(value)} mins`, "Study Time"]}
                                                contentStyle={{ borderRadius: "10px", border: "1px solid #EDE9FE", fontSize: "12px" }}
                                            />
                                            <Bar dataKey="minutes" radius={[8, 8, 4, 4]} maxBarSize={32}>
                                                {weeklyRhythm.map((entry) => (
                                                    <Cell
                                                        key={entry.day}
                                                        fill={peakDay && entry.day === peakDay.day ? "#EC4899" : "#7C3AED"}
                                                    />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="cr-empty-box">
                                        No weekly study minutes logged yet. Daily learning rhythm will appear here automatically.
                                    </div>
                                )
                            ) : hasGradeCounts ? (
                                <ResponsiveContainer width="100%" height={206}>
                                    <BarChart data={gradeBuckets} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECFF" />
                                        <XAxis dataKey="grade" axisLine={false} tickLine={false} tick={{ fill: "#8A7A9F", fontSize: 12, fontWeight: 700 }} />
                                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#A596B8", fontSize: 10 }} />
                                        <Tooltip
                                            cursor={{ fill: "#F8F5FF" }}
                                            formatter={(value, _name, item) => [`${fmt(value)} learners (${item?.payload?.range || ""})`, "Count"]}
                                            contentStyle={{ borderRadius: "10px", border: "1px solid #EDE9FE", fontSize: "12px" }}
                                        />
                                        <Bar dataKey="count" radius={[8, 8, 4, 4]} maxBarSize={36}>
                                            {gradeBuckets.map((entry) => (
                                                <Cell key={entry.grade} fill={GRADE_COLORS[entry.grade] || "#7C3AED"} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="cr-empty-box">
                                    No graded learner submissions recorded yet. Grade distribution will update once activities are scored.
                                </div>
                            )}
                        </div>

                        <div className="cr-chart-foot">
                            {chartTab === "rhythm" ? (
                                <span>
                                    Peak study day:{" "}
                                    <strong>{peakDay ? `${peakDay.day} (${fmt(peakDay.minutes)} mins)` : "—"}</strong>
                                </span>
                            ) : (
                                <span>
                                    Median class score:{" "}
                                    <strong>
                                        {hasGradeCounts
                                            ? `${num(payload.gradeSpread?.medianScore, summary.medianScore).toFixed(0)}%`
                                            : "—"}
                                    </strong>
                                </span>
                            )}
                        </div>
                    </article>

                    {/* Right: Subject Mastery vs Goal */}
                    <article className="cr-card">
                        <div className="cr-card-head">
                            <div>
                                <span className="cr-eyebrow">MASTERY VS GOAL</span>
                                <h2>How subjects compare</h2>
                            </div>
                            <span className="cr-goal-legend"><i /> Goal marker</span>
                        </div>

                        {subjectMastery.length === 0 ? (
                            <div className="cr-empty-box">
                                No subject mastery records available yet.
                            </div>
                        ) : (
                            <div className="cr-mastery-list">
                                {subjectMastery.map((item) => {
                                    const meta = SUBJECT_META[item.subject] || {
                                        color: "#7C3AED",
                                        soft: "#F3E8FF",
                                        Icon: BookOpen
                                    };
                                    const Icon = meta.Icon;
                                    const mastered = Math.min(100, Math.max(0, num(item.masteredPercentage)));
                                    const target = Math.min(100, Math.max(0, num(item.targetPercentage, 85)));
                                    const diff = Math.round(mastered - target);

                                    return (
                                        <div className="cr-mastery-item" key={item.subject}>
                                            <div className="cr-mastery-top">
                                                <div className="cr-mastery-name">
                                                    <span
                                                        className="cr-subject-badge"
                                                        style={{ background: meta.soft, color: meta.color }}
                                                    >
                                                        <Icon size={15} />
                                                    </span>
                                                    <div>
                                                        <strong>{item.subject}</strong>
                                                        <small>
                                                            {fmt(item.courses)} courses · {fmt(item.enrollments)} enrollments · Goal {target.toFixed(0)}%
                                                        </small>
                                                    </div>
                                                </div>

                                                <div className="cr-mastery-right">
                                                    <strong>{mastered.toFixed(0)}%</strong>
                                                    <span className={`cr-delta ${diff >= 0 && mastered > 0 ? "is-good" : ""}`}>
                                                        {mastered === 0
                                                            ? "No scores yet"
                                                            : diff >= 0
                                                            ? "On goal"
                                                            : `${Math.abs(diff)}% to goal`}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="cr-goal-track">
                                                <span
                                                    className="cr-goal-fill"
                                                    style={{
                                                        width: `${mastered > 0 ? Math.max(mastered, 4) : 0}%`,
                                                        background: meta.color
                                                    }}
                                                />
                                                <i
                                                    className="cr-goal-pin"
                                                    style={{ left: `${target}%` }}
                                                    title={`Target: ${target}%`}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </article>
                </div>

                {/* Bottom Row: Simple Lesson Health + Integrated Instant Reports */}
                <div className="cr-bottom-grid">
                    {/* Left: Concise Lesson Health Check */}
                    <article className="cr-card">
                        <div className="cr-card-head">
                            <div>
                                <span className="cr-eyebrow">LESSON HEALTH</span>
                                <h2>What to celebrate &amp; refine</h2>
                            </div>
                            <span className="cr-pill-muted">{lessonHealth.slice(0, 4).length} modules</span>
                        </div>

                        {lessonHealth.length === 0 ? (
                            <div className="cr-empty-box">
                                No module effectiveness scores recorded yet. Completed learner quizzes will appear here automatically.
                            </div>
                        ) : (
                            <div className="cr-health-list">
                                {lessonHealth.slice(0, 4).map((item, idx) => {
                                    const statusKey = String(item.status || "MONITOR").toLowerCase();
                                    const pillClass =
                                        statusKey === "on_track"
                                            ? "is-good"
                                            : statusKey === "needs_revision"
                                            ? "is-alert"
                                            : "is-watch";

                                    return (
                                        <div className="cr-health-row" key={item.id || `${item.name}-${idx}`}>
                                            <div className="cr-health-title">
                                                <strong>{item.name}</strong>
                                                {num(item.grade) > 0 && <small>Grade {item.grade}</small>}
                                            </div>
                                            <span className="cr-health-score">{num(item.score).toFixed(0)}%</span>
                                            <span className={`cr-status-pill ${pillClass}`}>
                                                {item.statusLabel || "Watch"}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </article>

                    {/* Right: Integrated Instant Report Exporter */}
                    <article className="cr-card cr-report-card">
                        <div className="cr-card-head">
                            <div>
                                <span className="cr-eyebrow">QUICK REPORTS</span>
                                <h2>Share or download a report</h2>
                            </div>
                            <FileText size={18} className="cr-card-accent-icon" />
                        </div>

                        <div className="cr-report-chips">
                            {REPORT_TYPES.map((rt) => (
                                <button
                                    key={rt.id}
                                    type="button"
                                    className={`cr-report-chip ${reportType === rt.id ? "is-selected" : ""}`}
                                    onClick={() => setReportType(rt.id)}
                                >
                                    <strong>{rt.label}</strong>
                                    <small>{rt.desc}</small>
                                </button>
                            ))}
                        </div>

                        <div className="cr-report-preview">
                            {reportHighlights.map((item) => (
                                <div key={item.label}>
                                    <span>{item.label}</span>
                                    <strong>{item.value}</strong>
                                </div>
                            ))}
                        </div>

                        <div className="cr-report-actions">
                            <button
                                type="button"
                                className="cr-secondary-btn"
                                onClick={handleDownloadCsv}
                                disabled={isExporting || source !== "live"}
                            >
                                <FileSpreadsheet size={15} />
                                {isExporting ? "Preparing..." : "Download CSV"}
                            </button>
                            <button
                                type="button"
                                className="cr-primary-btn"
                                onClick={handleDownloadPdf}
                                disabled={source !== "live"}
                            >
                                <Download size={15} />
                                Download PDF
                            </button>
                        </div>
                    </article>
                </div>
            </section>
        </BackofficeLayout>
    );
}

export default AnalyticsReports;
