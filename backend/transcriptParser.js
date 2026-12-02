import { PDFParse } from "pdf-parse";

// Extract text from the uploaded PDF
export async function readTranscript(pdfBuffer) {
    const parser = new PDFParse({ data: pdfBuffer });

    try {
        const result = await parser.getText();
        return result.text;
    } finally {
        await parser.destroy();
    }
}

// Extract courses, grades, and completion status
export function parseTranscriptText(text) {
    const lines = text.split("\n");
    const courses = [];

    let section = "";
    let currentCourse = null;

    const passingGrades = [
        "A+", "A", "A-",
        "B+", "B", "B-",
        "C+", "C"
    ];

    function saveCourse() {
        if (currentCourse === null) {
            return;
        }

        const course = currentCourse;

        if (course.section === "inProgress") {
            course.status = "In progress";

            const creditMatch = course.text.match(
                /(\d+\.\d{3})$/
            );

            if (creditMatch) {
                course.credits = Number(creditMatch[1]);
            }
        } else {
            const gradeMatch = course.text.match(
                /(?:^|\s|\))([A-Z][A-Z+-]{0,3})\s+(\d+\.\d{3})\s+\d+\.\d{2}(?:\s+([IE]))?$/
            );

            if (gradeMatch) {
                course.grade = gradeMatch[1];
                course.credits = Number(gradeMatch[2]);
                course.repeat = gradeMatch[3] || "";
            }

            if (course.repeat === "E") {
                course.status = "Excluded";
            } else if (
                course.section === "transfer" &&
                course.grade === "T"
            ) {
                course.status = "Completed";
            } else if (passingGrades.includes(course.grade)) {
                course.status = "Completed";
            } else if (
                course.grade === "F" ||
                course.grade === "W"
            ) {
                course.status = "Not passed";
            } else {
                course.status = "Needs review";
            }
        }

        courses.push(course);
        currentCourse = null;
    }

    for (let line of lines) {
        line = line.trim();

        // Identify transfer credits
        if (line === "TRANSFER CREDIT ACCEPTED BY INSTITUTION") {
            saveCourse();
            section = "transfer";
            continue;
        }

        // Identify courses taken at GMU
        if (line === "INSTITUTION CREDIT") {
            saveCourse();
            section = "institution";
            continue;
        }

        // Identify unfinished courses
        if (line === "COURSE(S) IN PROGRESS") {
            saveCourse();
            section = "inProgress";
            continue;
        }

        if (line === "TRANSCRIPT TOTALS") {
            saveCourse();
            section = "";
            continue;
        }

        if (!section || !line) {
            continue;
        }

        // Detect a course code
        const match = line.match(
            /^([A-Z]{2,5})\s+(\d{3}|----)\s+(.+)$/
        );

        if (match) {
            saveCourse();

            currentCourse = {
                code: match[1] + " " + match[2],
                section: section,
                grade: null,
                credits: null,
                repeat: "",
                text: line
            };
        } else if (currentCourse !== null) {

            // Stop reading when a heading or summary appears
            if (
                /^(Period|Term:|Attempt Hours|Current Period|Cumulative|Subject|Transcript Totals|TRANSCRIPT TOTALS|--)/.test(line)
            ) {
                saveCourse();
            } else {

                // Combine course information split across lines
                currentCourse.text += " " + line;
            }
        }
    }

    saveCourse();

    return courses;
}

// Return unique completed course codes for the database
export function getCompletedCourses(courses) {
    const completedCourses = new Set();

    for (const course of courses) {
        if (
            course.status === "Completed" &&
            !course.code.includes("----")
        ) {
            completedCourses.add(course.code);
        }
    }

    return [...completedCourses];
}