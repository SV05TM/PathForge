// Get the AI assistant elements
const aiPopup = document.getElementById("aiPopup");
const openAI = document.getElementById("openAI");
const closeAI = document.getElementById("closeAI");

// Open the popup when the button is clicked
openAI.addEventListener("click", function() {
    aiPopup.showModal();
});

// Close the popup when the button is clicked
closeAI.addEventListener("click", function() {
    aiPopup.close();
});

const aiQuestion = document.getElementById("aiQuestion");
const courseInput = document.getElementById("courseInput");

// Show the course input when a course-related question is selected
aiQuestion.addEventListener("change", function() {
    if (aiQuestion.value == "electives") {
        courseInput.hidden = true;
    } else {
        courseInput.hidden = false;
    }
});

const askAI = document.getElementById("askAI");
const aiResponse = document.getElementById("aiResponse");
const aiCourse = document.getElementById("aiCourse");

// Handle the selected AI question
askAI.addEventListener("click", async function() {
    let prompt = "";

    // Get the career interest
    const career = document.getElementById("career");

    // Get course number
    const course = aiCourse.value.trim();

    // Question 1: Elective
    if (aiQuestion.value == "electives") {
        if (career.value == "") {
            aiResponse.textContent = "Please select a career interest first.";
            return;
        }

        const careerInterest = career.options[career.selectedIndex].text;

        prompt = "What electives should a GMU Computer Science student take based on their career interest in " + careerInterest + "?";
    }

    // Question 2: Difficulty
    else if (aiQuestion.value == "workload") {
        if (course == "") {
            aiResponse.textContent = "Please select a course number.";
            return;
        }

        prompt = "What is the typical difficulty and expected workload of " + course + " at GMU?";
    }

    // Question 1: Course prerequisites
    else if (aiQuestion.value == "prerequisites") {
        if (course == "") {
            aiResponse.textContent = "Please select a course number.";
            return;
        }

        prompt = "What are the prerequisites for " + course + " at George Mason University?";
    }

    // Display a message while waiting for Patriot AI
    aiResponse.textContent = "Generating response...";

    try {
        // Send the question to the backend
        const response = await fetch("http://localhost:3000/api/ai", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ prompt: prompt })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error);
        }

        // Display the AI-generated answer
        aiResponse.textContent = data.answer;

    } catch (error) {
        aiResponse.textContent = error.message;
        console.log(error);
    }
});