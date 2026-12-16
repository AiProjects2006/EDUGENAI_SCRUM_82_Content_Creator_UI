import "./EngagementInsights.css";

function EngagementInsights({ courses = [], analytics = null, loading = false }) {
    const summary = analytics?.summary || {};
    const enrolledLearners = Number(summary.enrolledLearners ?? 0);
    const completionRate = Number(summary.completionRate ?? 0);
    const averageScore = Number(summary.averageScore ?? 0);
    const totalActivities = Number(summary.totalActivities ?? 0);
    const publishedCount = courses.filter((c) => {
        const st = String(c.status || "").toLowerCase();
        return st === "published" || st === "approved";
    }).length;

    return (
        <div className="engagement-card">
            <h3>Engagement Insights</h3>

            <div className="insight">
                <span>Enrolled Learners</span>
                <strong>{loading ? "—" : enrolledLearners.toLocaleString()}</strong>
            </div>

            <div className="insight">
                <span>Completion Rate</span>
                <strong>{loading ? "—" : `${Math.round(completionRate)}%`}</strong>
            </div>

            <div className="insight">
                <span>Average Learner Score</span>
                <strong>
                    {loading ? "—" : averageScore > 0 ? `${Math.round(averageScore)}%` : "—"}
                </strong>
            </div>

            <div className="insight">
                <span>AI &amp; Learning Activities</span>
                <strong>{loading ? "—" : totalActivities.toLocaleString()}</strong>
            </div>

            <div className="insight">
                <span>Published Courses</span>
                <strong>{loading ? "—" : publishedCount}</strong>
            </div>
        </div>
    );
}

export default EngagementInsights;
