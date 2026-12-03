import { readFile } from "node:fs/promises";

import {
    readTranscript,
    parseTranscriptText,
    getCompletedCourses
} from "./transcriptParser.js";

const pdfBuffer = await readFile(process.argv[2]);

const text = await readTranscript(pdfBuffer);

const courses = parseTranscriptText(text);

const completedCourses = getCompletedCourses(courses);

console.table(courses.map(course => ({
    code: course.code,
    grade: course.grade,
    credits: course.credits,
    status: course.status
})));

console.log("\nCompleted courses:");
console.log(completedCourses);

console.log("\nTotal entries:", courses.length);
console.log("Completed course codes:", completedCourses.length);