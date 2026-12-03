let keywords = [];
let courses = [];

const results = document.getElementById("result");
const input = document.getElementById("input-box");
const courses1 = document.getElementById("courses");
const completed = document.getElementById("completedCourses");
const search = document.getElementById("search-button");
const results1 = document.getElementById("course-results");
const Code = document.getElementById("course-code");
const category = document.getElementById("course-category");

fetch("http://localhost:3000/api/courses")
    .then(response => response.json())
    .then(data => {
        keywords = data;
        console.log("Loaded courses:", keywords);
    })
    .catch(error => console.error("Fetch error:", error));

input.addEventListener("input", function() {
    let searchText = input.value.trim().toUpperCase();
    results.innerHTML = "";
    if (searchText.length == 0) {
        return;
    }
    let matches = keywords.filter(course => {
        let code = typeof course == "string" ? course : course.code;
        return code.toUpperCase().includes(searchText);
    });

    matches.forEach(course => {
        let code = typeof course == "string" ? course : course.code;
        let item = document.createElement("div");
        item.textContent = code;
        item.addEventListener("click", function() {
            input.value = code;
            results.innerHTML = "";
            addCourse(code);
            input.value = "";
        });
        results.appendChild(item);
    });
});


function addCourse(course) {
    if (!courses.includes(course)) {
        courses.push(course);
        updateCourses();
    }
}

function updateCourses() {
    courses1.innerHTML = "";

    courses.forEach(course => {
        let item = document.createElement("div");

        item.textContent = course;

        let remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.addEventListener("click", async function() {
            courses = courses.filter(c => c !== course);
            updateCourses();

            let profile = JSON.parse(localStorage.getItem("studentProfile"));
            profile.courses = courses.join(",");

            localStorage.setItem("studentProfile", JSON.stringify(profile));

            try {
                let response = await fetch("http://localhost:3000/api/profile", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(profile)
                });
                let data = await response.json();

                
                localStorage.setItem("progressData", JSON.stringify(data));

            } catch (error) {
                alert("Could not update: " + error.message)
            }
        });
        item.appendChild(remove);
        courses1.appendChild(item);
    });
    completed.value = courses.join(",");
}

document.addEventListener("DOMContentLoaded", function() {
    let profile = JSON.parse(localStorage.getItem("studentProfile"));
    if (profile && profile.courses) {
        courses = profile.courses.split(",");
        updateCourses();
    }
})

if (search) {
    search.addEventListener("click", function() {
        let searchText = input.value.trim().toUpperCase();
        results1.innerHTML= "";
        results.innerHTML = "";
        let code = Code ? Code.value: 'all';
        let categoryValue = category ? category.value : 'all';
        let filtered = keywords.filter(course => {
            let course1 = typeof course == "string" ? course : course.code;
            let results = course1.toUpperCase().includes(searchText);
            let number = course1.match(/\d+/)
            let match = code == "all" || (number && number[0].startsWith(code));
            let match2 = categoryValue == "all" || course[categoryValue] == 1;
            return results && match && match2;
        });

        filtered.forEach(course => {
            let courseCode = typeof course == "string"
            ? course
            : course.code;
            let item = document.createElement("div");
            item.classList.add("card");
            let code = document.createElement("span");
            code.textContent = courseCode;
            let add = document.createElement("button");
            add.textContent = "Add to Schedule";
            add.type = "button";
            add.addEventListener("click", async function() {
                let profile = JSON.parse(localStorage.getItem("studentProfile"));
                let courses = profile.courses ? profile.courses.split(",") : [];
                courses.push(courseCode);
                profile.courses = courses.join(",");
                try {
                    let response = await fetch("http://localhost:3000/api/profile", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body : JSON.stringify(profile)
                    });
                    
                    let data = await response.json();

                    localStorage.setItem("studentProfile", JSON.stringify(profile));
                    localStorage.setItem("progressData", JSON.stringify(data));
                    window.location.href = "progress.html";
                } catch (error) {
                    alert("Couldn't update: " + error.message);
                }
            });
            item.appendChild(code);
            item.appendChild(add);
            results1.appendChild(item);
            
        });
    });
}
