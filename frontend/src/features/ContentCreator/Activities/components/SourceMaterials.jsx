import { BookOpen, Layers, ChevronDown } from "lucide-react";

function SourceMaterials({
                             courses = [],
                             selectedCourseId,
                             modules = [],
                             selectedModuleId,
                             onCourseChange,
                             onModuleChange
                         }) {
    return (
        <section className="activity-source-compact">
            <div className="activity-field-inline">
                <label htmlFor="activity-course">
                    <BookOpen size={12} />
                    Course
                </label>
                <div className="activity-select-wrapper">
                    <select
                        id="activity-course"
                        value={selectedCourseId}
                        onChange={onCourseChange}
                        disabled={courses.length === 0}
                    >
                        {courses.length === 0 ? (
                            <option value="">No courses</option>
                        ) : (
                            courses.map((course) => (
                                <option key={course.id} value={course.id}>
                                    {course.name}
                                </option>
                            ))
                        )}
                    </select>
                    <ChevronDown size={13} />
                </div>
            </div>

            <div className="activity-field-inline">
                <label htmlFor="activity-module">
                    <Layers size={12} />
                    Module
                </label>
                <div className="activity-select-wrapper">
                    <select
                        id="activity-module"
                        value={selectedModuleId}
                        onChange={onModuleChange}
                        disabled={modules.length === 0}
                    >
                        {modules.length === 0 ? (
                            <option value="">No modules</option>
                        ) : (
                            modules.map((mod) => (
                                <option key={mod.id} value={mod.id}>
                                    {mod.name}
                                </option>
                            ))
                        )}
                    </select>
                    <ChevronDown size={13} />
                </div>
            </div>
        </section>
    );
}

export default SourceMaterials;
