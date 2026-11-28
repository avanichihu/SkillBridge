
let selectedCategory = "all";

function filterCourses(category, button) {
    selectedCategory = category;

    // Update active category button
    document.querySelectorAll(".filter-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");

    searchCourses();
}

function searchCourses() {
    const searchInput = document.getElementById("searchInput");
    const searchText = searchInput.value.toLowerCase().trim();

    const cards = document.querySelectorAll(".course-card");
    let visibleCount = 0;

    cards.forEach(card => {
        const category = card.dataset.category;
        const text = card.innerText.toLowerCase();

        const matchesCategory =
            selectedCategory === "all" || category === selectedCategory;

        const matchesSearch = text.includes(searchText);

        if (matchesCategory && matchesSearch) {
            card.style.display = "";
            visibleCount++;
        } else {
            card.style.display = "none";
        }
    });

    // Hide category sections with no matching course and update their counts
    document.querySelectorAll(".category-section").forEach(section => {
        const shown = Array.from(section.querySelectorAll(".course-card"))
            .filter(card => card.style.display !== "none").length;
        section.style.display = shown ? "" : "none";
        section.querySelector(".category-count").textContent =
            shown + (shown === 1 ? " course" : " courses");
    });

    document.getElementById("noCourses").style.display =
        visibleCount === 0 ? "block" : "none";
}

// Group course cards into category sections
const COURSE_CATEGORIES = [
    { id: "programming", icon: "💻", title: "Programming", text: "Learn core languages and problem solving." },
    { id: "web", icon: "🌐", title: "Web Development", text: "Build websites and web apps." },
    { id: "ai", icon: "🤖", title: "AI & Machine Learning", text: "Explore models and intelligent systems." },
    { id: "data", icon: "📊", title: "Data Science", text: "Analyse data and find insights." },
    { id: "design", icon: "🎨", title: "UI/UX Design", text: "Design interfaces people enjoy using." }
];

function groupCoursesByCategory() {
    const container = document.getElementById("coursesGrid");
    if (!container) return;

    const cards = Array.from(container.querySelectorAll(".course-card"));

    COURSE_CATEGORIES.forEach(cat => {
        const items = cards.filter(card => card.dataset.category === cat.id);
        if (!items.length) return;

        const section = document.createElement("section");
        section.className = "category-section";
        section.id = "category-" + cat.id;
        section.innerHTML =
            '<div class="category-section-head">' +
                '<div><h3>' + cat.icon + ' ' + cat.title + '</h3><p>' + cat.text + '</p></div>' +
                '<span class="category-count"></span>' +
            '</div><div class="courses-grid"></div>';

        const grid = section.querySelector(".courses-grid");
        items.forEach(card => grid.appendChild(card));
        container.appendChild(section);
    });

    searchCourses();
}

document.addEventListener("DOMContentLoaded", groupCoursesByCategory);

// Search while typing
document.addEventListener("DOMContentLoaded", function () {
    const searchInput = document.getElementById("searchInput");

    if (searchInput) {
        searchInput.addEventListener("input", searchCourses);

        searchInput.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                searchCourses();
            }
        });
    }
});


/* COURSE DETAILS DATA */

const courseData = {
    python: {
        title: "Python Programming",
        category: "PROGRAMMING",
        description: "Learn Python from scratch, understand programming fundamentals and build your own mini projects.",
        level: "Beginner",
        duration: "6 Weeks",
        lessons: "12 Lessons",
        outcomes: [
            "Understand Python syntax and fundamentals",
            "Work with variables and data types",
            "Use loops and conditional statements",
            "Create functions in Python",
            "Build simple Python projects"
        ],
        modules: [
            ["Module 1: Introduction to Python", "Installing Python and getting started"],
            ["Module 2: Variables & Data Types", "Numbers, strings and variables"],
            ["Module 3: Conditional Statements", "If, else and elif"],
            ["Module 4: Loops", "For loops and while loops"],
            ["Module 5: Functions", "Creating and calling functions"],
            ["Module 6: Mini Project", "Build a beginner Python application"]
        ]
    },

    web: {
        title: "Web Development",
        category: "WEB DEVELOPMENT",
        description: "Learn to create attractive and responsive websites using HTML, CSS and JavaScript.",
        level: "Beginner",
        duration: "8 Weeks",
        lessons: "16 Lessons",
        outcomes: [
            "Build webpages using HTML",
            "Style websites with CSS",
            "Understand responsive design",
            "Add interactions with JavaScript",
            "Create a personal website"
        ],
        modules: [
            ["Module 1: HTML Basics", "Structure of web pages"],
            ["Module 2: HTML Forms", "Inputs and forms"],
            ["Module 3: CSS Styling", "Colors, fonts and layouts"],
            ["Module 4: Flexbox & Grid", "Responsive page layouts"],
            ["Module 5: JavaScript Basics", "Variables and functions"],
            ["Module 6: Website Project", "Build a complete website"]
        ]
    },

    java: {
        title: "Java Programming",
        category: "PROGRAMMING",
        description: "Learn Java programming and understand object-oriented concepts through practical coding.",
        level: "Intermediate",
        duration: "7 Weeks",
        lessons: "14 Lessons",
        outcomes: [
            "Understand Java syntax",
            "Use classes and objects",
            "Learn object-oriented programming",
            "Understand inheritance and polymorphism",
            "Develop simple Java applications"
        ],
        modules: [
            ["Module 1: Java Introduction", "Setup and first Java program"],
            ["Module 2: Variables & Operators", "Data types and expressions"],
            ["Module 3: Control Statements", "Conditions and loops"],
            ["Module 4: Classes & Objects", "OOP fundamentals"],
            ["Module 5: Inheritance", "Inheritance and polymorphism"],
            ["Module 6: Mini Project", "Build a Java application"]
        ]
    },

    ml: {
        title: "Machine Learning",
        category: "AI & MACHINE LEARNING",
        description: "Explore machine learning fundamentals, data preparation and introductory ML models.",
        level: "Intermediate",
        duration: "10 Weeks",
        lessons: "18 Lessons",
        outcomes: [
            "Understand AI and ML fundamentals",
            "Explore data preparation",
            "Understand supervised learning",
            "Learn introductory ML algorithms",
            "Explore a simple ML project"
        ],
        modules: [
            ["Module 1: Introduction to AI & ML", "Core concepts"],
            ["Module 2: Data Preparation", "Understanding datasets"],
            ["Module 3: Supervised Learning", "Learning from labelled data"],
            ["Module 4: Regression", "Predicting numerical values"],
            ["Module 5: Classification", "Predicting categories"],
            ["Module 6: ML Mini Project", "Simple model demonstration"]
        ]
    },

    data: {
        title: "Data Science Basics",
        category: "DATA SCIENCE",
        description: "Learn the fundamentals of data, data analysis, visualization and interpreting insights.",
        level: "Beginner",
        duration: "5 Weeks",
        lessons: "10 Lessons",
        outcomes: [
            "Understand data science fundamentals",
            "Explore datasets",
            "Learn basic data analysis",
            "Understand data visualization",
            "Interpret simple data insights"
        ],
        modules: [
            ["Module 1: Data Science Introduction", "What is data science?"],
            ["Module 2: Data Types", "Understanding different data"],
            ["Module 3: Data Analysis", "Basic analysis methods"],
            ["Module 4: Visualization", "Charts and graphs"],
            ["Module 5: Data Mini Project", "Analyze a sample dataset"]
        ]
    },

    uiux: {
        title: "UI/UX Design Basics",
        category: "UI/UX DESIGN",
        description: "Discover user interface and user experience principles to design simple, attractive and user-friendly digital products.",
        level: "Beginner",
        duration: "4 Weeks",
        lessons: "8 Lessons",
        outcomes: [
            "Understand UI and UX concepts",
            "Learn basic design principles",
            "Explore colors and typography",
            "Understand wireframes",
            "Design a simple app screen"
        ],
        modules: [
            ["Module 1: UI & UX Introduction", "Understanding UI and UX"],
            ["Module 2: Design Principles", "Visual hierarchy and layout"],
            ["Module 3: Colors & Typography", "Designing with color and text"],
            ["Module 4: Wireframes", "Planning screen layouts"],
            ["Module 5: Mini Design Project", "Create a sample app screen"]
        ]
    }
};

/* LOAD COURSE DETAILS */

function loadCourseDetails() {
    const titleElement = document.getElementById("courseTitle");

    // Run only on course-details page
    if (!titleElement) return;

    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("course");
    const course = courseData[courseId];

    if (!course) {
        titleElement.textContent = "Course Not Found";
        document.getElementById("courseDescription").textContent =
            "Please return to the marketplace and select a course.";
        return;
    }

    document.title = "SkillBridge | " + course.title;

    document.getElementById("courseCategory").textContent = course.category;
    titleElement.textContent = course.title;
    document.getElementById("courseDescription").textContent = course.description;
    document.getElementById("courseLevel").textContent = course.level;
    document.getElementById("courseDuration").textContent = course.duration;
    document.getElementById("courseLessons").textContent = course.lessons;

    // Learning outcomes
    const outcomesList = document.getElementById("outcomesList");
    outcomesList.innerHTML = "";

    course.outcomes.forEach(function(outcome) {
        const li = document.createElement("li");
        li.textContent = outcome;
        outcomesList.appendChild(li);
    });

    // Modules
    const modulesList = document.getElementById("modulesList");
    modulesList.innerHTML = "";

    course.modules.forEach(function(module, index) {
        const card = document.createElement("div");
        card.className = "module-card";

        card.innerHTML = `
            <h3>${index + 1}. ${module[0]}</h3>
            <p>${module[1]}</p>
        `;

        modulesList.appendChild(card);
    });
}

/* ENROLL IN COURSE */

function enrollCourse() {
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("course");
    const course = courseData[courseId];

    if (!course) return;

    let enrolled = JSON.parse(localStorage.getItem("skillbridgeCourses") || "[]");

    const alreadyEnrolled = enrolled.some(function(item) {
        return item.id === courseId;
    });

    if (alreadyEnrolled) {
        alert("You are already enrolled in " + course.title + "!");
        return;
    }

    enrolled.push({
        id: courseId,
        title: course.title,
        progress: 0
    });

    localStorage.setItem("skillbridgeCourses", JSON.stringify(enrolled));

    alert("Successfully enrolled in " + course.title + "! 🎉");
}

/* START COURSE DETAILS */

document.addEventListener("DOMContentLoaded", loadCourseDetails);



/* =========================
   MY LEARNING DASHBOARD
========================= */

function loadDashboard() {
    const grid = document.getElementById("myCoursesGrid");

    // Run only on dashboard page
    if (!grid) return;

    const enrolled = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const emptyState = document.getElementById("emptyState");

    // Empty dashboard
    if (enrolled.length === 0) {
        grid.innerHTML = "";
        emptyState.style.display = "block";
    } else {
        emptyState.style.display = "none";
    }

    let totalProgress = 0;
    let completed = 0;

    grid.innerHTML = "";

    enrolled.forEach(function(course, index) {
        const progress = Number(course.progress) || 0;

        totalProgress += progress;

        if (progress >= 100) {
            completed++;
        }

        const card = document.createElement("div");
        card.className = "my-course-card";

        card.innerHTML = `
            <span class="my-course-label">📚 Enrolled Course</span>

            <h3>${course.title}</h3>

            <p>Continue learning and improve your skills step by step.</p>

            <div class="my-progress-info">
                <span>Course Progress</span>
                <span>${progress}%</span>
            </div>

            <div class="my-progress-bar">
                <div class="my-progress-fill" style="width:${progress}%"></div>
            </div>

            <button class="continue-btn" onclick="continueCourse('${course.id}')">
                ${progress >= 100 ? "Completed ✓" : "Continue Learning →"}
            </button>
            ${progress >= 100 ? `
            <button class="certificate-btn" data-interview="${course.id}" onclick="window.location.href='interview.html?course=${course.id}'">
                 🎤 Take AI Interview
            </button>
            ` : ""}
            <button class="remove-course-btn" onclick="removeCourse(${index})">
                Remove Course
            </button>
        `;

        grid.appendChild(card);
    });

    const average = enrolled.length > 0
        ? Math.round(totalProgress / enrolled.length)
        : 0;

    document.getElementById("totalCourses").textContent = enrolled.length;
    document.getElementById("averageProgress").textContent = average + "%";
    document.getElementById("completedCourses").textContent = completed;
}
// Continue Learning - open lesson page
function continueCourse(courseId) {
    let enrolled = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const course = enrolled.find(function(item) {
        return item.id === courseId;
    });

    if (!course) return;

    window.location.href = "learning.html?course=" + courseId;
}

// Remove course from dashboard
function removeCourse(index) {
    if (!confirm("Are you sure you want to remove this course?")) {
        return;
    }

    let enrolled = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    enrolled.splice(index, 1);

    localStorage.setItem("skillbridgeCourses", JSON.stringify(enrolled));

    loadDashboard();
}

// Load dashboard when page opens
document.addEventListener("DOMContentLoaded", loadDashboard);



const lessonData = {
    python: [
        {
            title: "Introduction to Python",
            description: "Learn what Python is, where it is used, and how to write your first Python program.",
            video: "https://www.youtube.com/embed/kqtD5dpn9C8"
        },
        {
            title: "Python Variables and Data Types",
            description: "Understand variables, numbers, strings, and basic data types in Python.",
            video: "https://www.youtube.com/embed/fWjsdhR3z3c"
        },
        {
            title: "Python Conditions and Loops",
            description: "Learn how to use if statements, for loops, and while loops.",
            video: "https://www.youtube.com/embed/6iF8Xb7Z3wQ"
        }
    ],

    web: [
        {
            title: "Introduction to Web Development",
            description: "Understand how websites work and learn the basics of HTML, CSS, and JavaScript.",
            video: "https://www.youtube.com/embed/W6NZfCO5SIk"
        },
        {
            title: "HTML Basics",
            description: "Learn headings, paragraphs, links, images, and HTML page structure.",
            video: "https://www.youtube.com/embed/UB1O30fR-EE"
        },
        {
            title: "CSS Styling",
            description: "Learn how to add colors, layouts, spacing, and styles to websites.",
            video: "https://www.youtube.com/embed/yfoY53QXEnI"
        }
    ],

    java: [
        {
            title: "Introduction to Java",
            description: "Learn the fundamentals of Java programming and its features.",
            video: "https://www.youtube.com/embed/eIrMbAQSU34"
        },
        {
            title: "Java Variables and Data Types",
            description: "Understand variables, data types, and operators in Java.",
            video: "https://www.youtube.com/embed/GoXwIVyNvX0"
        },
        {
            title: "Java Control Statements",
            description: "Learn conditions, loops, and decision-making in Java.",
            video: "https://www.youtube.com/embed/A74TOX803D0"
        }
    ],

    ml: [
        {
            title: "Introduction to Machine Learning",
            description: "Understand AI, Machine Learning, and real-world applications.",
            video: "https://www.youtube.com/embed/GwIo3gDZCVQ"
        },
        {
            title: "Types of Machine Learning",
            description: "Explore supervised, unsupervised, and reinforcement learning.",
            video: "https://www.youtube.com/embed/ukzFI9rgwfU"
        },
        {
            title: "Machine Learning Applications",
            description: "Discover how machine learning is used in real-world systems.",
            video: "https://www.youtube.com/embed/1FZ0A1Q2X7Y"
        }
    ],

    data: [
        {
            title: "Introduction to Data Science",
            description: "Discover data science and how data helps in decision-making.",
            video: "https://www.youtube.com/embed/X3paOmcrTjQ"
        },
        {
            title: "Data Analysis Basics",
            description: "Learn how data is collected, cleaned, and analyzed.",
            video: "https://www.youtube.com/embed/r-uOLxNrNk8"
        },
        {
            title: "Data Visualization",
            description: "Understand how charts and graphs help represent information.",
            video: "https://www.youtube.com/embed/GPVsHOlRBBI"
        }
    ],

    uiux: [
        {
            title: "Introduction to UI/UX Design",
            description: "Understand the difference between User Interface and User Experience.",
            video: "https://www.youtube.com/embed/c9Wg6Cb_YlU"
        },
        {
            title: "Design Principles",
            description: "Learn colors, typography, spacing, and visual hierarchy.",
            video: "https://www.youtube.com/embed/3Y1e9G5q5x0"
        },
        {
            title: "Wireframing and Prototyping",
            description: "Learn how to plan and design a website or app interface.",
            video: "https://www.youtube.com/embed/4W4LvQ5x5x0"
        }
    ]
};

let currentLearningCourse = "";
let currentLessonIndex = 0;

function loadLearningPage() {
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("course");

    if (!courseId) return;

    let enrolledCourses = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const enrolledCourse = enrolledCourses.find(
        course => course.id === courseId
    );

    if (!enrolledCourse) {
        document.getElementById("learningTitle").textContent =
            "Course not enrolled";

        document.getElementById("learningSubtitle").textContent =
            "Please enroll in this course from the marketplace first.";

        return;
    }

    if (!lessonData[courseId]) return;

    currentLearningCourse = courseId;

    document.getElementById("learningTitle").textContent =
        enrolledCourse.title;

    document.getElementById("learningSubtitle").textContent =
        "Continue learning and complete your lessons.";

    currentLessonIndex = 0;
    openLesson(currentLessonIndex);
}

function renderLessonList() {
    const lessons = lessonData[currentLearningCourse];
    const list = document.getElementById("lessonList");

    if (!list) return;

    list.innerHTML = "";

    let enrolledCourses = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const course = enrolledCourses.find(
        item => item.id === currentLearningCourse
    );

    const completedLessons = course ? (course.completedLessons || []) : [];

    lessons.forEach((lesson, index) => {
        const item = document.createElement("div");

        item.className = "lesson-item";

        if (index === currentLessonIndex) {
            item.classList.add("active");
        }

        if (completedLessons.includes(index)) {
            item.classList.add("completed");
        }

        item.innerHTML = `
            <span>${completedLessons.includes(index) ? "✓" : index + 1}</span>
            <span>${lesson.title}</span>
        `;

        item.onclick = function() {
            openLesson(index);
        };

        list.appendChild(item);
    });
}

function openLesson(index) {
    const lessons = lessonData[currentLearningCourse];

    if (!lessons || !lessons[index]) return;

    currentLessonIndex = index;

    const lesson = lessons[index];

    document.getElementById("lessonTitle").textContent =
        lesson.title;

    document.getElementById("lessonDescription").textContent =
        lesson.description;

    document.getElementById("completeLessonBtn").disabled = false;


    document.getElementById("videoContainer").innerHTML = `
        <iframe
            src="${lesson.video}"
            width="100%"
            height="400"
            style="border:0; border-radius:12px;"
            allowfullscreen>
        </iframe>
    `;

    renderLessonList();
}

function completeCurrentLesson() {
    let enrolledCourses = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const courseIndex = enrolledCourses.findIndex(
        course => course.id === currentLearningCourse
    );

    if (courseIndex === -1) return;

    let course = enrolledCourses[courseIndex];

    if (!course.completedLessons) {
        course.completedLessons = [];
    }

    if (!course.completedLessons.includes(currentLessonIndex)) {
        course.completedLessons.push(currentLessonIndex);
    }

    const totalLessons = lessonData[currentLearningCourse].length;

    course.progress = Math.round(
        (course.completedLessons.length / totalLessons) * 100
    );

    localStorage.setItem(
        "skillbridgeCourses",
        JSON.stringify(enrolledCourses)
    );

    renderLessonList();

    if (currentLessonIndex < totalLessons - 1) {
        openLesson(currentLessonIndex + 1);
    } else {
        document.getElementById("lessonDescription").textContent =
            "🎉 Congratulations! You have completed all lessons in this course.";
    }
}

document.addEventListener("DOMContentLoaded", loadLearningPage);

// ==================================
// SKILLBRIDGE QUIZ FUNCTIONALITY
// ==================================

const skillBridgeQuizQuestions = [
    {
        question: "What is Python?",
        options: [
            "A programming language",
            "A web browser",
            "An operating system",
            "A database"
        ],
        correct: 0
    },
    {
        question: "Which symbol is used to assign a value to a variable in Python?",
        options: [
            "==",
            "=",
            ":",
            "->"
        ],
        correct: 1
    },
    {
        question: "Which data type is used to store True or False values?",
        options: [
            "String",
            "Integer",
            "Boolean",
            "Float"
        ],
        correct: 2
    },
    {
        question: "Which function is used to display output in Python?",
        options: [
            "input()",
            "show()",
            "print()",
            "displayText()"
        ],
        correct: 2
    },
    {
        question: "Which data type stores decimal numbers?",
        options: [
            "int",
            "float",
            "str",
            "bool"
        ],
        correct: 1
    }
];

let quizCurrentIndex = 0;
let quizScore = 0;
let quizSelectedOption = null;
let quizAnswered = false;


// Start the quiz
function beginQuiz() {

    quizCurrentIndex = 0;
    quizScore = 0;

    document.getElementById("quizStartScreen").style.display = "none";
    document.getElementById("quizQuestionScreen").style.display = "block";
    document.getElementById("quizResultScreen").style.display = "none";

    displayQuizQuestion();
}


// Display question and options
function displayQuizQuestion() {

    quizSelectedOption = null;
    quizAnswered = false;

    const question = skillBridgeQuizQuestions[quizCurrentIndex];

    document.getElementById("questionCounter").textContent =
        `Question ${quizCurrentIndex + 1} of ${skillBridgeQuizQuestions.length}`;

    document.getElementById("questionText").textContent = question.question;

    document.getElementById("answerFeedback").textContent = "";

    document.getElementById("nextQuestionBtn").style.display = "none";

    document.getElementById("submitAnswerBtn").style.display = "inline-block";
    document.getElementById("submitAnswerBtn").disabled = false;

    const progress =
        (quizCurrentIndex / skillBridgeQuizQuestions.length) * 100;

    document.getElementById("quizProgressFill").style.width =
        progress + "%";

    const answerContainer = document.getElementById("answerOptions");

    answerContainer.innerHTML = "";

    question.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "quiz-option";
        button.textContent = option;

        button.onclick = function () {

            if (quizAnswered) return;

            quizSelectedOption = index;

            document.querySelectorAll(".quiz-option").forEach(btn => {
                btn.classList.remove("selected");
            });

            button.classList.add("selected");
        };

        answerContainer.appendChild(button);
    });
}


// Check selected answer
function checkQuizAnswer() {

    if (quizSelectedOption === null) {
        document.getElementById("answerFeedback").textContent =
            "Please select an answer first!";
        return;
    }

    quizAnswered = true;

    const question = skillBridgeQuizQuestions[quizCurrentIndex];

    const optionButtons = document.querySelectorAll(".quiz-option");

    optionButtons.forEach((button, index) => {

        button.disabled = true;

        if (index === question.correct) {
            button.classList.add("correct");
        }

        if (index === quizSelectedOption &&
            index !== question.correct) {
            button.classList.add("incorrect");
        }
    });

    if (quizSelectedOption === question.correct) {

        quizScore++;

        document.getElementById("answerFeedback").textContent =
            "Correct! Great job 🎉";

    } else {

        document.getElementById("answerFeedback").textContent =
            "Incorrect! The correct answer is: " +
            question.options[question.correct];
    }

    document.getElementById("submitAnswerBtn").style.display = "none";

    document.getElementById("nextQuestionBtn").style.display =
        "inline-block";
}


// Move to next question
function goToNextQuestion() {

    quizCurrentIndex++;

    if (quizCurrentIndex < skillBridgeQuizQuestions.length) {

        displayQuizQuestion();

    } else {

        showQuizResult();
    }
}


// Display final result
function showQuizResult() {

    document.getElementById("quizQuestionScreen").style.display = "none";
    document.getElementById("quizResultScreen").style.display = "block";

    document.getElementById("questionCounter").textContent =
        "Quiz Completed";

    document.getElementById("quizProgressFill").style.width = "100%";

    const percentage =
        (quizScore / skillBridgeQuizQuestions.length) * 100;

    document.getElementById("finalScore").textContent =
        percentage + "%";

    document.getElementById("scoreDetails").textContent =
        "You answered " + quizScore + " out of " +
        skillBridgeQuizQuestions.length + " questions correctly.";

    if (percentage >= 60) {

        document.getElementById("resultTitle").textContent =
            "Congratulations! 🎉";

        document.getElementById("resultMessage").textContent =
            "You passed the quiz. Keep learning and improving!";

    } else {

        document.getElementById("resultTitle").textContent =
            "Keep Practicing! 💪";

        document.getElementById("resultMessage").textContent =
            "Don't give up! Review your lessons and try again.";
    }
}


// Retake quiz
function restartQuiz() {

    quizCurrentIndex = 0;
    quizScore = 0;
    quizSelectedOption = null;
    quizAnswered = false;

    document.getElementById("quizResultScreen").style.display = "none";
    document.getElementById("quizStartScreen").style.display = "block";

    document.getElementById("questionCounter").textContent =
        "Question 1 of " + skillBridgeQuizQuestions.length;

    document.getElementById("quizProgressFill").style.width = "0%";
}


// Return to learning page
function goBackToLearning() {
    window.location.href = "learning.html";
}


/* =========================
   SKILLBRIDGE CERTIFICATE
========================= */

async function loadCertificate() {
    const courseParam = new URLSearchParams(window.location.search).get("course");
    let status = { passed: false };
    try {
        const r = await fetch("/api/interview/status/" + encodeURIComponent(courseParam || ""));
        status = await r.json();
    } catch (e) { /* server not running */ }
    if (!status.passed) {
        alert("Pass the AI interview to receive your certificate.");
        window.location.href = "interview.html?course=" + encodeURIComponent(courseParam || "");
        return;
    }
    renderCertificate(status);
}

function renderCertificate(status) {
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("course");

    const enrolled = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    const course = enrolled.find(function(item) {
        return item.id === courseId;
    });

    if (!course) {
        alert("Course not found! Please return to your Dashboard.");
        window.location.href = "dashboard.html";
        return;
    }

    // Check course completion
    if (Number(course.progress) < 100) {
        alert("Complete the course before receiving your certificate!");
        window.location.href = "learning.html?course=" + courseId;
        return;
    }

    // Student name
  const studentName = localStorage.getItem("skillbridgeStudentName")
    || "SkillBridge Student";
    
    document.getElementById("certificateStudentName").textContent =
        studentName;

    // Course name
    document.getElementById("certificateCourseName").textContent =
        course.title;

    // Completion date
    const today = new Date();

    document.getElementById("certificateDate").textContent =
        today.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    // Certificate ID
    const certificateId = "SB-" + course.id.toUpperCase() + "-" +
        today.getTime().toString().slice(-6);

    document.getElementById("certificateID").textContent =
        status.certId || certificateId;

    if (status.date) {
        document.getElementById("certificateDate").textContent =
            new Date(status.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    }
}

// Run only on certificate page
document.addEventListener("DOMContentLoaded", function() {
    if (document.getElementById("certificate")) {
        loadCertificate();
    }
});



/* ==============================
   SKILLBRIDGE STUDENT PROFILE
============================== */

function loadProfile() {
    const profile = JSON.parse(
        localStorage.getItem("skillBridgeProfile") || "{}"
    );

    const name = profile.name || "Student Name";
    const email = profile.email || "";
    const branch = profile.branch || "";

    // Update profile display
    document.getElementById("profileDisplayName").textContent = name;
    document.getElementById("displayFullName").textContent =
        profile.name || "Not set";
    document.getElementById("displayEmail").textContent =
        email || "Not set";
    document.getElementById("displayBranch").textContent =
        branch || "Not set";

    // Update avatar initial
    document.getElementById("profileAvatar").textContent =
        profile.name ? profile.name.charAt(0).toUpperCase() : "S";

    // Fill edit form
    document.getElementById("studentName").value = name === "Student Name" ? "" : name;
    document.getElementById("studentEmail").value = email;
    document.getElementById("studentBranch").value = branch;
}

function toggleProfileForm() {
    const form = document.getElementById("profileForm");

    if (form.style.display === "none") {
        form.style.display = "block";
    } else {
        form.style.display = "none";
    }
}

function saveProfile() {
    const name = document.getElementById("studentName").value.trim();
    const email = document.getElementById("studentEmail").value.trim();
    const branch = document.getElementById("studentBranch").value.trim();

    if (name === "") {
        alert("Please enter your full name!");
        return;
    }

    const profile = {
        name: name,
        email: email,
        branch: branch
    };

    // Save profile details
    localStorage.setItem("skillBridgeProfile", JSON.stringify(profile));

    // Save name for certificate feature
    localStorage.setItem("skillbridgeStudentName", name);
    alert("Profile saved successfully! 🎉");

    loadProfile();

    document.getElementById("profileForm").style.display = "none";
}

// Load profile only on Profile page
document.addEventListener("DOMContentLoaded", function() {
    if (document.getElementById("profileAvatar")) {
        loadProfile();
    }
});

/* ==============================
   SKILLBRIDGE INSTRUCTOR DASHBOARD
============================== */

function loadInstructorDashboard() {

    // Get all available courses
    const allCourses = Object.keys(courseData);

    // Get enrolled courses from localStorage
    const enrolled = JSON.parse(
        localStorage.getItem("skillbridgeCourses") || "[]"
    );

    // Get student profile
    const profile = JSON.parse(
        localStorage.getItem("skillBridgeProfile") || "{}"
    );

    const studentName = profile.name || "SkillBridge Student";

    // Calculate statistics
    const totalCourses = allCourses.length;
    const totalStudents = enrolled.length;

    const completedCourses = enrolled.filter(function(course) {
        return Number(course.progress) >= 100;
    }).length;

    const totalProgress = enrolled.reduce(function(sum, course) {
        return sum + (Number(course.progress) || 0);
    }, 0);

    const averageProgress = enrolled.length > 0
        ? Math.round(totalProgress / enrolled.length)
        : 0;

    // Display statistics
    document.getElementById("instructorTotalCourses").textContent =
        totalCourses;

    document.getElementById("instructorTotalStudents").textContent =
        totalStudents;

    document.getElementById("instructorCompletedCourses").textContent =
        completedCourses;

    document.getElementById("instructorAverageProgress").textContent =
        averageProgress + "%";

    // Display course overview
    const courseList = document.getElementById("instructorCourseList");
    courseList.innerHTML = "";

    allCourses.forEach(function(courseId) {

        const courseInfo = courseData[courseId];

        const enrolledCourse = enrolled.find(function(item) {
            return item.id === courseId;
        });

        const progress = enrolledCourse
            ? Number(enrolledCourse.progress) || 0
            : 0;

        const studentCount = enrolledCourse ? 1 : 0;

        const card = document.createElement("div");
        card.className = "instructor-course-card";

        card.innerHTML = `
            <h3>${courseInfo.title}</h3>
            <p>Enrolled students: ${studentCount}</p>

            <div class="instructor-progress-info">
                <span>Course Progress</span>
                <span>${progress}%</span>
            </div>

            <div class="instructor-progress-bar">
                <div class="instructor-progress-fill"
                     style="width: ${progress}%"></div>
            </div>
        `;

        courseList.appendChild(card);
    });

    // Display student enrollment table
    const studentTable = document.getElementById("instructorStudentTable");
    studentTable.innerHTML = "";

    if (enrolled.length === 0) {
        studentTable.innerHTML = `
            <tr>
                <td colspan="4">No students enrolled yet.</td>
            </tr>
        `;
        return;
    }

    enrolled.forEach(function(course) {

        const progress = Number(course.progress) || 0;
        const status = progress >= 100 ? "Completed" : "In Progress";
        const statusClass = progress >= 100
            ? "completed"
            : "in-progress";

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${studentName}</td>
            <td>${course.title}</td>
            <td>${progress}%</td>
            <td>
                <span class="instructor-status ${statusClass}">
                    ${status}
                </span>
            </td>
        `;

        studentTable.appendChild(row);
    });
}

// Run only on Instructor Dashboard
document.addEventListener("DOMContentLoaded", function() {
    if (document.getElementById("instructorCourseList")) {
        loadInstructorDashboard();
    }
});


/* =========================
   INTERVIEW STATUS ON DASHBOARD
========================= */
document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-interview]").forEach(async function (btn) {
        const id = btn.getAttribute("data-interview");
        try {
            const status = await (await fetch("/api/interview/status/" + encodeURIComponent(id))).json();
            if (status.passed) {
                btn.textContent = "🏆 Get Certificate";
                btn.onclick = function () { window.location.href = "certificate.html?course=" + id; };
            }
        } catch (e) { /* keep the interview button */ }
    });
});
