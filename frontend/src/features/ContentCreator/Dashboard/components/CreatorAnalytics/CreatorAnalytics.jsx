import "./CreatorAnalytics.css";
import { useMemo, useState } from "react";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from "recharts";

const shorten = (text = "", max = 14) =>
    text.length > max ? `${text.slice(0, max - 1)}…` : text;

function CreatorAnalytics({ courses = [], analytics = null, loading = false }) {
    const [chartMode, setChartMode] = useState("courses");

    const courseChartData = useMemo(() => {
        const topCourses = Array.isArray(analytics?.topCourses) && analytics.topCourses.length > 0
            ? analytics.topCourses
            : courses;

        return topCourses.slice(0, 6).map((c) => ({
            name: shorten(c.title || "Course", 16),
            fullTitle: c.title || "Course",
            Enrollments: Number(c.enrollments ?? c.students ?? 0),
            Lessons: Number(c.lessons ?? 0)
        }));
    }, [courses, analytics]);

    const weeklyChartData = useMemo(() => {
        const rhythm = Array.isArray(analytics?.weeklyRhythm) ? analytics.weeklyRhythm : [];
        return rhythm.map((row) => ({
            day: row.day || "Day",
            Minutes: Number(row.minutes || 0)
        }));
    }, [analytics]);

    const subjectChartData = useMemo(() => {
        const mastery = Array.isArray(analytics?.subjectMastery) ? analytics.subjectMastery : [];
        return mastery.map((row) => ({
            subject: shorten(row.subject || "Subject", 16),
            fullSubject: row.subject || "Subject",
            Mastery: Number(row.masteredPercentage || 0),
            Enrollments: Number(row.enrollments || 0),
            Courses: Number(row.courses || 0)
        }));
    }, [analytics]);

    const hasCourseData = courseChartData.length > 0;
    const hasWeeklyData = weeklyChartData.some((d) => d.Minutes > 0);
    const hasSubjectData = subjectChartData.some(
        (s) => s.Mastery > 0 || s.Enrollments > 0 || s.Courses > 0
    );

    return (
        <div className="creator-analytics">
            <div className="creator-analytics-head">
                <div>
                    <h3>Content Performance</h3>
                    <p className="creator-analytics-sub">
                        {chartMode === "courses"
                            ? "Live enrollments and lessons per course"
                            : chartMode === "weekly"
                            ? "Active learning minutes across the week"
                            : "Mastery percentage and reach by subject"}
                    </p>
                </div>

                <div className="creator-chart-tabs" role="tablist" aria-label="Chart metric view">
                    <button
                        type="button"
                        className={chartMode === "courses" ? "is-active" : ""}
                        onClick={() => setChartMode("courses")}
                    >
                        Courses
                    </button>
                    <button
                        type="button"
                        className={chartMode === "subjects" ? "is-active" : ""}
                        onClick={() => setChartMode("subjects")}
                    >
                        Subjects
                    </button>
                    <button
                        type="button"
                        className={chartMode === "weekly" ? "is-active" : ""}
                        onClick={() => setChartMode("weekly")}
                    >
                        Weekly
                    </button>
                </div>
            </div>

            <div className="chart-container">
                {loading ? (
                    <div className="creator-chart-empty">Loading live performance chart...</div>
                ) : chartMode === "courses" ? (
                    hasCourseData ? (
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={courseChartData} barGap={6}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" vertical={false} />
                                <XAxis
                                    dataKey="name"
                                    stroke="#7B6C92"
                                    tick={{ fontSize: 12 }}
                                    tickLine={false}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    stroke="#7B6C92"
                                    tick={{ fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    labelFormatter={(_, payload) =>
                                        payload?.[0]?.payload?.fullTitle || ""
                                    }
                                    contentStyle={{
                                        borderRadius: "10px",
                                        border: "1px solid #DDD6FE",
                                        boxShadow: "0 8px 20px rgba(36, 20, 61, 0.1)"
                                    }}
                                />
                                <Legend wrapperStyle={{ fontSize: "12px" }} />
                                <Bar dataKey="Enrollments" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                                <Bar dataKey="Lessons" fill="#A78BFA" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="creator-chart-empty">
                            Create your first course to see live course enrollment and lesson performance here.
                        </div>
                    )
                ) : chartMode === "subjects" ? (
                    hasSubjectData ? (
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={subjectChartData} barGap={6}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" vertical={false} />
                                <XAxis
                                    dataKey="subject"
                                    stroke="#7B6C92"
                                    tick={{ fontSize: 12 }}
                                    tickLine={false}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    stroke="#7B6C92"
                                    tick={{ fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    labelFormatter={(_, payload) =>
                                        payload?.[0]?.payload?.fullSubject || ""
                                    }
                                    contentStyle={{
                                        borderRadius: "10px",
                                        border: "1px solid #DDD6FE",
                                        boxShadow: "0 8px 20px rgba(36, 20, 61, 0.1)"
                                    }}
                                />
                                <Legend wrapperStyle={{ fontSize: "12px" }} />
                                <Bar dataKey="Mastery" name="Mastery (%)" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                                <Bar dataKey="Enrollments" fill="#10B981" radius={[6, 6, 0, 0]} />
                                <Bar dataKey="Courses" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="creator-chart-empty">
                            No subject performance recorded yet. Publish courses and enroll learners to populate this view.
                        </div>
                    )
                ) : hasWeeklyData ? (
                    <ResponsiveContainer width="100%" height={280}>
                        <AreaChart data={weeklyChartData}>
                            <defs>
                                <linearGradient id="creatorMinutesGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EDE9FE" vertical={false} />
                            <XAxis dataKey="day" stroke="#7B6C92" tick={{ fontSize: 12 }} tickLine={false} />
                            <YAxis allowDecimals={false} stroke="#7B6C92" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                            <Tooltip
                                formatter={(val) => [`${val} min`, "Active Learning"]}
                                contentStyle={{
                                    borderRadius: "10px",
                                    border: "1px solid #DDD6FE",
                                    boxShadow: "0 8px 20px rgba(36, 20, 61, 0.1)"
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey="Minutes"
                                stroke="#6D28D9"
                                strokeWidth={2.5}
                                fill="url(#creatorMinutesGrad)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="creator-chart-empty">
                        No weekly student activity logged yet. Learning minutes will stream in automatically from Progress Tracking Service.
                    </div>
                )}
            </div>
        </div>
    );
}

export default CreatorAnalytics;
