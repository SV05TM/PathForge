import express from 'express';
import cors from 'cors';
import pool from './server.js';
import {
    readTranscript,
    parseTranscriptText,
    getCompletedCourses
} from './transcriptParser.js';

const app = express();
app.use(cors());
app.use(express.json())

app.get('/api/courses', async(req, res) => {
        const [courses] = await pool.query (
            "SELECT code, cs_core, senior_cs, mathematics, stats, cs_related, natural_science, additional_mason_core FROM computer_science ORDER BY code"
        );
        res.json(courses);
    })

app.post("/api/ai", async (req, res) => {

    const url =
        process.env.PATRIOT_AI_API_URL +
        "openai/deployments/" +
        process.env.PATRIOT_AI_MODEL +
        "/chat/completions?api-version=" +
        process.env.PATRIOT_AI_API_VERSION;

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-key": process.env.PATRIOT_AI_API_KEY
        },
        body: JSON.stringify({
            messages: [
                {
                    role: "system",
                    content: "You are an assistant for undergraduate GMU Computer Science students. Keep responses around under 150 words. Only recommend undergraduate courses."
                },
                {
                    role: "user",
                    content: req.body.prompt
                }
            ]
        })
    });

    const data = await response.json();

    if (!response.ok) {
        return res.status(502).json({
            error: "Patriot AI request failed."
        });
    }

    res.json({
        answer: data.choices[0].message.content
    });
});
    
 async function calculateDegreeProgress(courses) {

    const [course_list] = await pool.query(
        "SELECT * FROM computer_science WHERE code IN (?)",
        [courses]
    );

    const matchedCodes = new Set(
        course_list.map(course => course.code)
    );

    const unknownCourses = courses.filter(
        code => !matchedCodes.has(code)
    );
    let creds = 0;

    let categories = {
        cs_core: 0,
        senior_cs: 0,
        mathematics: 0,
        stats: 0,
        cs_related: 0,
        natural_science: 0,
        additional_mason_core: 0
    }

    let masonCore = new Set([
        "ARAB", "CHIN", "CLAS", "ELED", "ENGH", "COMM", "FREN", "FRLN", "GERM", 
        "INTS", "ITAL", "JAPA", "KORE", "PHIL", "RELI", "RUSS", "SEED", "SPAN",
        "ARTH", "AVT", "DANC", "DSGN", "ENGH", "FAVS", "GAME", "MUSI", "THR",
        "ANTH", "BUS", "CEIE", "CONF", "CRIM", "CULT", "EVPP", "FAVS", "FOLK", "GERM", "GLOA", "GOVT", "HIST", "SOCI",
        "AFAM", "EDEM", "ECON",
        "GCH", "GEOC", "GGS", "INYO", "PSYC", "SPMT",
    ])


    for (let i = 0; i < course_list.length; i++) {
        let course = course_list[i];
        console.log(course.code, course.natural_science, course.credits);
        let credits = Number(course.credits);
        creds += credits; 
        for (let j in categories) {
            if (course[j] == 1) {
                categories[j] += credits;
            }
        }
    }
    for (let i = 0; i < courses.length; i++) {
        let code = courses[i].split(" ")[0];
        let course = course_list.find(c => c.code === courses[i]);
        if (!course && masonCore.has(code)) {
            categories.additional_mason_core += 3;
        }
    
    }


        return {
        message: "updated degree progress",
        progress: categories,
        matchedCourses: [...matchedCodes],
        unknownCourses: unknownCourses
    };
}

app.post('/api/profile', async (req, res) => {
    const input = req.body?.courses;

    const courses = typeof input === "string"
        ? [...new Set(input.split(",")
            .map(course => course.trim().toUpperCase().replace(/\s+/g, " "))
            .filter(Boolean))]
        : [];

    if (courses.length === 0) {
        return res.status(400).json({
            error: "Enter at least one completed course, such as CS 112."
        });
    }

    const result = await calculateDegreeProgress(courses);

    if (result.matchedCourses.length === 0) {
        return res.status(422).json({
            error: `No courses matched the PathForge catalog. Check: ${result.unknownCourses.join(", ")}.`
        });
    }

    return res.json(result);
});

app.post(
    '/api/transcripts',
    express.raw({ type: 'application/pdf', limit: '10mb' }),
    async (req, res) => {
        const pdf = req.body;

        if (!Buffer.isBuffer(pdf) ||
            pdf.subarray(0, 5).toString('ascii') !== '%PDF-') {
            return res.status(400).json({
                error: 'Select a PDF file.'
            });
        }

        try {
            // Read the PDF
            const text = await readTranscript(pdf);

            // Extract courses and grades
            const courses = parseTranscriptText(text);

            // Get completed courses
            const completedCourses = getCompletedCourses(courses);

            if (completedCourses.length === 0) {
                return res.status(422).json({
                    error: 'No completed courses were found in the transcript.'
                });
            }

            // Connect completed courses to the database
            const result = await calculateDegreeProgress(completedCourses);

            if (result.matchedCourses.length === 0) {
                return res.status(422).json({
                    error: 'No completed courses matched the PathForge catalog.'
                });
            }

            return res.json({
    message: 'Transcript processed successfully.',
    courses: courses.map(course => ({
        code: course.code,
        grade: course.grade,
        credits: course.credits,
        status: course.status,
        section: course.section
    })),
    completedCourses: completedCourses,
    matchedCourses: result.matchedCourses,
    unknownCourses: result.unknownCourses,
    progress: result.progress
});

        } catch (error) {
            console.error('Transcript processing failed:', error.message);

            return res.status(500).json({
                error: 'Could not process the transcript.'
            });
        }
    }
);


app.listen(3000, () => {
    console.log("Server running on port 3000");
})
