import "./ContentCreatorDashboard.css";
import BackofficeLayout from "../../../components/layout/BackofficeLayout.jsx";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar.jsx";
import CreatorStats from "./components/CreatorStats/CreatorStats.jsx";
import CreatorAnalytics from "./components/CreatorAnalytics/CreatorAnalytics.jsx";
import EngagementInsights from "./components/EngagementInsights/EngagementInsights.jsx";
import MyCourses from "./components/MyCourses/MyCourses.jsx";
import { Plus, BookOpen, Clock, Users, Award, UserCheck, CheckCircle2, ArrowRight } from "lucide-react";
import { useState, useEffect, useCallback, useMemo } from "react";
import CreateCourseModal from "./components/CreateCourseModal/CreateCourseModal";
import CourseDetailsModal from "./components/CourseDetailsModal/CourseDetailsModal.jsx";
import { useNavigate } from "react-router-dom";
import { useCreatorAuth } from "../../../context/CreatorAuthContext";
import {
    fetchCoursesFromBackoffice,
    createCourseInBackoffice,
    updateCourseInBackoffice,
    fetchBackofficeOverview,
    fetchCreatorEnrollmentRequests,
    respondToEnrollmentRequest,
    fetchCreatorAnalyticsReportsFromBackoffice,
    deduplicateCourses
} from "../../../services/backofficeService";

const formatDashboardCourse = (c) => ({
    id: c.id,
    title: c.title || c.name || "Untitled Course",
    category: c.subject || "General",
    grade: c.grade || c.gradeLevel || "Grade 3-5",
    description: c.description || "",
    image:
        c.thumbnailUrl ||
        c.thumbnail ||
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80",
    rating: 4.8,
    students: Number(c.enrollments) || 0,
    lessons: Number(c.lessons) || 0,
    progress: parseInt(c.completion || "0", 10) || 0,
    status: c.status || "Published"
});

function ContentCreatorDashboard() {
    const [showCourseModal, setShowCourseModal] = useState(false);
    const [rawCourses, setRawCourses] = useState([]);
    const [overviewEnrollments, setOverviewEnrollments] = useState(0);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editingCourse, setEditingCourse] = useState(null);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const navigate = useNavigate();
    const { user } = useCreatorAuth();

    const creatorFullName =
        user?.fullName ||
        [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
        user?.username ||
        "Creator";
    const creatorFirstName = creatorFullName.split(/\s+/)[0] || "Creator";

    const loadDashboardData = useCallback(async () => {
        try {
            const [data, overview, creatorReqs, analyticsData] = await Promise.all([
                fetchCoursesFromBackoffice().catch(() => []),
                fetchBackofficeOverview().catch(() => null),
                fetchCreatorEnrollmentRequests({
                    creatorId: user?.id,
                    creatorEmail: user?.email,
                    creatorName: creatorFullName,
                    status: "PENDING"
                }).catch(() => []),
                fetchCreatorAnalyticsReportsFromBackoffice({
                    creatorId: user?.id,
                    creatorEmail: user?.email,
                    creatorName: creatorFullName
                }).catch(() => null)
            ]);

            if (Array.isArray(data)) {
                setRawCourses(data);
            }
            if (Array.isArray(creatorReqs)) {
                setPendingRequests(
                    creatorReqs.filter((r) => String(r.status || "").toUpperCase() === "PENDING")
                );
            }
            if (analyticsData && typeof analyticsData === "object") {
                setAnalytics(analyticsData);
            }
            if (overview && Number(overview.totalEnrollments) > 0) {
                setOverviewEnrollments(Number(overview.totalEnrollments));
            } else if (overview && Number(overview.totalStudents) > 0) {
                setOverviewEnrollments(Number(overview.totalStudents));
            } else {
                setOverviewEnrollments(0);
            }
        } catch (e) {
            console.error("Failed loading creator dashboard:", e);
        } finally {
            setLoading(false);
        }
    }, [user, creatorFullName]);

    useEffect(() => {
        const initTimer = window.setTimeout(() => {
            loadDashboardData();
        }, 0);
        window.addEventListener("focus", loadDashboardData);
        const interval = window.setInterval(loadDashboardData, 20000);
        return () => {
            window.clearTimeout(initTimer);
            window.removeEventListener("focus", loadDashboardData);
            window.clearInterval(interval);
        };
    }, [loadDashboardData]);

    const uniqueCourses = useMemo(() => deduplicateCourses(rawCourses), [rawCourses]);
    const courses = useMemo(() => uniqueCourses.map(formatDashboardCourse), [uniqueCourses]);

    const totalCourses = uniqueCourses.length;
    const publishedCourses = uniqueCourses.filter((c) => {
        const st = String(c.status || "").toLowerCase();
        return st === "published" || st === "approved";
    }).length;
    const draftCourses = uniqueCourses.filter((c) => {
        const st = String(c.status || "").toLowerCase();
        return st === "draft" || st === "pending";
    }).length;
    const courseEnrollmentSum = uniqueCourses.reduce(
        (sum, c) => sum + (Number(c.enrollments) || 0),
        0
    );
    const analyticsLearners = Number(analytics?.summary?.enrolledLearners) || 0;
    const totalStudents = Math.max(courseEnrollmentSum, analyticsLearners, overviewEnrollments);

    const stats = [
        {
            title: "Total Courses",
            value: loading ? "—" : String(totalCourses),
            icon: BookOpen
        },
        {
            title: "Active Courses",
            value: loading ? "—" : String(publishedCourses),
            icon: Award
        },
        {
            title: "Draft Courses",
            value: loading ? "—" : String(draftCourses),
            icon: Clock
        },
        {
            title: "Total Students",
            value: loading ? "—" : totalStudents.toLocaleString(),
            icon: Users
        }
    ];

    const handleUpdateCourse = async (updatedCourse) => {
        await updateCourseInBackoffice(updatedCourse.id, {
            title: updatedCourse.title,
            name: updatedCourse.title,
            subject: updatedCourse.category,
            gradeLevel: updatedCourse.grade,
            description: updatedCourse.description,
            author: creatorFullName,
            creator: creatorFullName,
            creatorId: user?.id || null,
            creatorEmail: user?.email || null,
            creatorAvatar: user?.avatarUrl || null
        });
        await loadDashboardData();
        setEditingCourse(null);
        setShowCourseModal(false);
    };

    const handleAddCourse = async (course) => {
        await createCourseInBackoffice({
            title: course.title,
            name: course.title,
            subject: course.category || "Mathematics",
            gradeLevel: course.grade || "Grade 3-5",
            description: course.description || "",
            author: creatorFullName,
            creator: creatorFullName,
            creatorId: user?.id || null,
            creatorEmail: user?.email || null,
            creatorAvatar: user?.avatarUrl || null,
            status: "Draft"
        });
        await loadDashboardData();
        setShowCourseModal(false);
    };

    const handleQuickAcceptEnrollment = async (reqItem) => {
        await respondToEnrollmentRequest(reqItem.enrollmentId, {
            status: "ACTIVE",
            changedBy: creatorFullName
        });
        await loadDashboardData();
    };

    return (
        <BackofficeLayout sidebar={<CreatorSidebar />}>
            <div className="creator-page">
                <div className="creator-header">
                    <div>
                        <h1 className="creator-title">Content Creator Dashboard</h1>
                        <p className="creator-subtitle">
                            Create engaging educational content across all grades and subjects.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="create-course-btn"
                        onClick={() => navigate("/create-course")}
                    >
                        <Plus size={20} />
                        Create New Course
                    </button>
                </div>

                <div className="welcome-content">
                    <h2>Welcome Back, {creatorFirstName}!</h2>
                    <p>
                        Your creativity is inspiring learners every day.
                        {totalCourses > 0 && ` You currently have ${totalCourses} course${totalCourses === 1 ? "" : "s"} in the curriculum.`}
                    </p>
                </div>

                {pendingRequests.length > 0 && (
                    <div className="dashboard-enrollment-alert">
                        <div className="dashboard-enrollment-alert-head">
                            <div className="alert-title-wrap">
                                <span className="alert-icon-badge">
                                    <UserCheck size={20} />
                                </span>
                                <div>
                                    <h3>
                                        {pendingRequests.length} Pending Student Enrollment{" "}
                                        {pendingRequests.length === 1 ? "Request" : "Requests"}
                                    </h3>
                                    <p>
                                        Students have requested to join your courses and are waiting for your approval.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="view-all-requests-btn"
                                onClick={() => navigate("/enrollment-requests")}
                            >
                                <span>Manage All Requests</span>
                                <ArrowRight size={16} />
                            </button>
                        </div>

                        <div className="dashboard-pending-list">
                            {pendingRequests.slice(0, 3).map((req) => (
                                <div key={req.enrollmentId} className="dashboard-pending-item">
                                    <div className="pending-student-info">
                                        <strong>{req.studentName || `Student #${req.userId}`}</strong>
                                        <span>
                                            wants to enroll in <b>{req.courseTitle || `Course #${req.courseId}`}</b>
                                            {req.studentGrade ? ` (${req.studentGrade})` : ""}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        className="quick-accept-btn"
                                        onClick={() => handleQuickAcceptEnrollment(req)}
                                    >
                                        <CheckCircle2 size={15} />
                                        <span>Accept</span>
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="creator-stats">
                    {stats.map((stat) => (
                        <CreatorStats
                            key={stat.title}
                            title={stat.title}
                            value={stat.value}
                            icon={stat.icon}
                        />
                    ))}
                </div>

                <div className="analytics-section">
                    <CreatorAnalytics
                        courses={courses}
                        analytics={analytics}
                        loading={loading}
                    />
                    <EngagementInsights
                        courses={courses}
                        analytics={analytics}
                        loading={loading}
                    />
                </div>

                <MyCourses
                    courses={courses}
                    onEdit={(course) => {
                        setEditingCourse(course);
                        setShowCourseModal(true);
                    }}
                    onView={setSelectedCourse}
                />
            </div>

            {showCourseModal && (
                <CreateCourseModal
                    editingCourse={editingCourse}
                    onClose={() => {
                        setShowCourseModal(false);
                        setEditingCourse(null);
                    }}
                    onSave={editingCourse ? handleUpdateCourse : handleAddCourse}
                />
            )}

            {selectedCourse && (
                <CourseDetailsModal
                    course={selectedCourse}
                    onClose={() => setSelectedCourse(null)}
                />
            )}
        </BackofficeLayout>
    );
}

export default ContentCreatorDashboard;
