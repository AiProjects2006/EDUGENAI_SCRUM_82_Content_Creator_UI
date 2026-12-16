import "./MyCourses.css";
import { useNavigate } from "react-router-dom";
import CourseCard from "../CourseCard/CourseCard.jsx";

function MyCourses({ courses = [], onEdit, onView }) {
    const navigate = useNavigate();

    return (
        <section className="my-courses">
            <div className="section-header">
                <h2>My Courses</h2>

                <a
                    href="/course-management"
                    onClick={(e) => {
                        e.preventDefault();
                        navigate("/course-management");
                    }}
                >
                    View All Courses →
                </a>
            </div>

            {courses.length === 0 ? (
                <div
                    style={{
                        background: "#FFFFFF",
                        border: "1px dashed #DDD6FE",
                        borderRadius: "16px",
                        padding: "36px 24px",
                        textAlign: "center",
                        color: "#6E5D88"
                    }}
                >
                    <p style={{ margin: "0 0 14px", fontSize: "15px" }}>
                        You haven&apos;t created any courses yet.
                    </p>
                    <button
                        type="button"
                        className="create-course-btn"
                        style={{ margin: "0 auto" }}
                        onClick={() => navigate("/create-course")}
                    >
                        Create Your First Course
                    </button>
                </div>
            ) : (
                <div className="courses-grid">
                    {courses.map((course) => (
                        <CourseCard
                            key={course.id}
                            course={course}
                            onEdit={onEdit}
                            onView={onView}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

export default MyCourses;
