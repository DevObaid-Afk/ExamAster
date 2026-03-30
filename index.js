"use strict";

const DB = {
  data: {},
  useServer: true,

  async load() {
    try {
      const res = await fetch("/api/db");
      if (!res.ok) throw new Error("Database request failed");
      this.data = await res.json();
      this.useServer = true;
    } catch (error) {
      console.warn(
        "Server database not reachable. Falling back to localStorage.",
        error
      );
      this.useServer = false;
      this.data = {
        admins: this.readLocal("admins") || [],
        teachers: this.readLocal("teachers") || [],
        students: this.readLocal("students") || [],
        exams: this.readLocal("exams") || [],
        questions: this.readLocal("questions") || {},
        submissions: this.readLocal("submissions") || [],
        session: this.readLocal("session") || null,
      };
    }
  },

  readLocal(key) {
    try {
      return JSON.parse(localStorage.getItem("examforge_" + key));
    } catch {
      return null;
    }
  },

  writeLocal(key, val) {
    localStorage.setItem("examforge_" + key, JSON.stringify(val));
  },

  removeLocal(key) {
    localStorage.removeItem("examforge_" + key);
  },

  get(key) {
    return this.data[key] ?? null;
  },

  set(key, val) {
    this.data[key] = val;
    this.writeLocal(key, val);

    if (this.useServer) {
      fetch(`/api/db/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(val),
      }).catch((error) => {
        console.error(`Failed to save ${key} on server`, error);
      });
    }
  },

  remove(key) {
    delete this.data[key];
    this.removeLocal(key);

    if (this.useServer) {
      fetch(`/api/db/${key}`, { method: "DELETE" }).catch((error) => {
        console.error(`Failed to remove ${key} on server`, error);
      });
    }
  },
};

function seedData() {
  if (!DB.get("admins") || DB.get("admins").length === 0) {
    DB.set("admins", [
      {
        id: "ADM001",
        username: "admin",
        name: "Administrator",
        password: "admin123",
      },
    ]);
  }

  if (!DB.get("teachers") || DB.get("teachers").length === 0) {
    DB.set("teachers", [
      { id: "TCH001", name: "Riya Sharma", subject: "Mathematics" },
      { id: "TCH002", name: "Arjun Mehta", subject: "Science" },
    ]);
  }

  if (!DB.get("students") || DB.get("students").length === 0) {
    DB.set("students", [
      { id: "STU001", name: "Alice Johnson", password: "test123" },
      { id: "STU002", name: "Bob Singh", password: "test123" },
      { id: "STU003", name: "Priya Patel", password: "test123" },
    ]);
  }

  if (!DB.get("exams") || DB.get("exams").length === 0) {
    DB.set("exams", [
      {
        id: "exam_1",
        title: "Mathematics — Algebra Basics",
        code: "MATH101",
        duration: 10,
        shuffle: true,
        createdAt: Date.now(),
      },
      {
        id: "exam_2",
        title: "General Science — Chapter 3",
        code: "SCI201",
        duration: 8,
        shuffle: false,
        createdAt: Date.now(),
      },
    ]);
  }

  if (!DB.get("questions") || Object.keys(DB.get("questions")).length === 0) {
    DB.set("questions", {
      exam_1: [
        {
          id: "q1",
          type: "mcq",
          text: "What is the value of x if 2x + 4 = 10?",
          options: ["2", "3", "4", "5"],
          correct: 1,
        },
        {
          id: "q2",
          type: "mcq",
          text: "Simplify: 3(2x - 4) + 6",
          options: ["6x - 6", "6x + 6", "6x - 18", "6x"],
          correct: 0,
        },
        {
          id: "q3",
          type: "mcq",
          text: "Which of the following is a perfect square?",
          options: ["18", "24", "49", "52"],
          correct: 2,
        },
        {
          id: "q4",
          type: "mcq",
          text: "If a = 3 and b = 4, what is √(a² + b²)?",
          options: ["5", "6", "7", "8"],
          correct: 0,
        },
        {
          id: "q5",
          type: "mcq",
          text: "Solve for y: 5y - 15 = 0",
          options: ["0", "1", "2", "3"],
          correct: 3,
        },
      ],
      exam_2: [
        {
          id: "q1",
          type: "mcq",
          text: "What is the chemical formula of water?",
          options: ["H2O2", "HO", "H2O", "H3O"],
          correct: 2,
        },
        {
          id: "q2",
          type: "mcq",
          text: "Which planet is closest to the Sun?",
          options: ["Venus", "Earth", "Mars", "Mercury"],
          correct: 3,
        },
        {
          id: "q3",
          type: "mcq",
          text: "What is the speed of light (approx.)?",
          options: ["3×10⁸ m/s", "3×10⁶ m/s", "3×10⁴ m/s", "3×10¹⁰ m/s"],
          correct: 0,
        },
        {
          id: "q4",
          type: "mcq",
          text: "The powerhouse of the cell is the:",
          options: ["Nucleus", "Ribosome", "Mitochondria", "Golgi body"],
          correct: 2,
        },
      ],
    });
  }

  if (!DB.get("submissions")) DB.set("submissions", []);
}

const state = {
  currentUser: null,
  activeExam: null,
  examQuestions: [],
  answers: {},
  currentQ: 0,
  timerInterval: null,
  timeLeft: 0,
  examSubmitted: false,
};

window.addEventListener("DOMContentLoaded", async () => {
  await DB.load();
  seedData();

  const session = DB.get("session");
  if (session) {
    state.currentUser = session;
    if (session.type === "admin") showAdminDashboard();
    else showStudentDashboard();
  } else {
    showScreen("screen-landing");
  }

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.style.cssText = "position:absolute;width:0;height:0";
  svg.innerHTML = `<defs>
    <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#6c63ff"/>
      <stop offset="100%" stop-color="#a78bfa"/>
    </linearGradient>
  </defs>`;
  document.body.prepend(svg);
});

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => {
    s.classList.remove("active");
    s.style.display = "";
  });
  const screen = document.getElementById(id);
  if (screen) {
    screen.style.display = "flex";
    screen.classList.add("active");
  }
}

function showStudentLogin() {
  showScreen("screen-student-login");
}

function showAdminLogin() {
  showScreen("screen-admin-login");
}

function studentLogin() {
  const id = document.getElementById("student-id").value.trim();
  const pass = document.getElementById("student-password").value.trim();
  const errEl = document.getElementById("student-login-error");

  const students = DB.get("students") || [];
  const student = students.find((s) => s.id === id && s.password === pass);

  if (!student) {
    showError(errEl, "Invalid Student ID or password.");
    return;
  }

  hideError(errEl);
  state.currentUser = { type: "student", id: student.id, name: student.name };
  DB.set("session", state.currentUser);
  showStudentDashboard();
}

function adminLogin() {
  const user = document.getElementById("admin-username").value.trim();
  const pass = document.getElementById("admin-password").value.trim();
  const errEl = document.getElementById("admin-login-error");

  const admins = DB.get("admins") || [];
  const admin = admins.find((a) => a.username === user && a.password === pass);

  if (!admin) {
    showError(errEl, "Invalid admin credentials.");
    return;
  }

  hideError(errEl);
  state.currentUser = {
    type: "admin",
    id: admin.id,
    name: admin.name || "Administrator",
  };
  DB.set("session", state.currentUser);
  showAdminDashboard();
}

function logout() {
  DB.remove("session");
  state.currentUser = null;
  stopTimer();
  document.body.classList.remove("no-select");
  showScreen("screen-landing");

  [
    "student-id",
    "student-password",
    "admin-username",
    "admin-password",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

function showStudentDashboard() {
  showScreen("screen-student-dashboard");
  document.getElementById("student-display-name").textContent =
    state.currentUser.name;
  document.getElementById("student-avatar").textContent = state.currentUser.name
    .charAt(0)
    .toUpperCase();
  studentNavTo("available");
  renderStudentExams();
}

function studentNavTo(panel) {
  document
    .querySelectorAll("#screen-student-dashboard .nav-item")
    .forEach((n) => n.classList.remove("active"));
  document
    .querySelectorAll(".student-panel")
    .forEach((p) => p.classList.remove("active"));

  const idx = ["available", "results"].indexOf(panel);
  if (idx >= 0) {
    document
      .querySelectorAll("#screen-student-dashboard .nav-item")
      [idx].classList.add("active");
  }

  const panelEl = document.getElementById("student-panel-" + panel);
  if (panelEl) panelEl.classList.add("active");

  if (panel === "results") renderStudentResults();
}

function renderStudentExams() {
  const exams = DB.get("exams") || [];
  const submissions = DB.get("submissions") || [];
  const studentId = state.currentUser.id;
  const container = document.getElementById("student-exam-list");

  if (exams.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>No exams available yet.</p></div>`;
    return;
  }

  container.innerHTML = exams
    .map((exam) => {
      const sub = submissions.find(
        (s) => s.studentId === studentId && s.examId === exam.id
      );
      const questions = (DB.get("questions") || {})[exam.id] || [];
      const status = sub ? "completed" : "not-started";
      const statusLabel = sub ? "Completed" : "Not Started";

      let resultInfo = "";
      if (sub) {
        const gradedTotal = sub.autoGradedTotal ?? sub.total;
        const pct =
          gradedTotal > 0 ? Math.round((sub.score / gradedTotal) * 100) : 0;

        resultInfo = `
          <div style="margin-top:0.75rem;color:var(--green);font-size:0.85rem;">
            ✅ Score: ${sub.score}/${gradedTotal} (${pct}%)
            ${
              sub.pendingReview
                ? `<div style="margin-top:0.35rem;color:var(--yellow);">📝 ${sub.pendingReview} descriptive answer(s) pending review</div>`
                : ""
            }
          </div>
        `;
      }

      return `
        <div class="exam-card ${sub ? "completed" : ""}">
          <div class="exam-card-title">${escHtml(exam.title)}</div>
          <div class="exam-card-meta">
            <span class="meta-chip">⏱ ${exam.duration} min</span>
            <span class="meta-chip">❓ ${questions.length} Qs</span>
            <span class="meta-chip">🔑 ${exam.code}</span>
          </div>
          <span class="status-badge ${status}">${statusLabel}</span>
          ${
            !sub
              ? `<button class="take-exam-btn" onclick="openExamInstructions('${exam.id}')">Take Exam →</button>`
              : ""
          }
          ${resultInfo}
        </div>
      `;
    })
    .join("");
}

function renderStudentResults() {
  const submissions = DB.get("submissions") || [];
  const exams = DB.get("exams") || [];
  const myResults = submissions.filter(
    (s) => s.studentId === state.currentUser.id
  );
  const container = document.getElementById("student-results-list");

  if (myResults.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><p>You haven't taken any exams yet.</p></div>`;
    return;
  }

  container.innerHTML = myResults
    .map((sub) => {
      const exam = exams.find((e) => e.id === sub.examId);
      const gradedTotal = sub.autoGradedTotal ?? sub.total;
      const pct =
        gradedTotal > 0 ? Math.round((sub.score / gradedTotal) * 100) : 0;
      const color =
        pct >= 75 ? "var(--green)" : pct >= 50 ? "var(--yellow)" : "var(--red)";

      return `
        <div class="result-item">
          <div>
            <div class="result-item-title">${
              exam ? escHtml(exam.title) : "Unknown Exam"
            }</div>
            <div class="result-item-meta">
              📅 ${new Date(sub.submittedAt).toLocaleString()}
              &nbsp;|&nbsp;
              ${sub.correct} correct, ${sub.wrong} wrong, ${sub.skipped} skipped
              ${
                sub.pendingReview
                  ? `&nbsp;|&nbsp; ${sub.pendingReview} pending review`
                  : ""
              }
            </div>
          </div>
          <div class="result-score-badge" style="color:${color}">${pct}%</div>
        </div>
      `;
    })
    .join("");
}

function joinExamByCode() {
  const code = document
    .getElementById("exam-code-input")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("exam-code-error");
  const exams = DB.get("exams") || [];
  const exam = exams.find((e) => e.code.toUpperCase() === code);

  if (!exam) {
    showError(errEl, "Exam code not found. Please check and try again.");
    return;
  }

  const submissions = DB.get("submissions") || [];
  const alreadyDone = submissions.find(
    (s) => s.studentId === state.currentUser.id && s.examId === exam.id
  );
  if (alreadyDone) {
    showError(errEl, "You have already completed this exam.");
    return;
  }

  hideError(errEl);
  openExamInstructions(exam.id);
}

function openExamInstructions(examId) {
  const exams = DB.get("exams") || [];
  const exam = exams.find((e) => e.id === examId);
  if (!exam) return;

  const questions = (DB.get("questions") || {})[examId] || [];
  state.activeExam = exam;

  document.getElementById("instr-exam-title").textContent = exam.title;
  document.getElementById("instr-duration").textContent = exam.duration;
  document.getElementById("instr-q-count").textContent = questions.length;
  document.getElementById("instr-exam-code").textContent = exam.code;

  showScreen("screen-exam-instructions");
}

function startExam() {
  const exam = state.activeExam;
  if (!exam) return;

  const allQuestions = (DB.get("questions") || {})[exam.id] || [];
  if (allQuestions.length === 0) {
    alert("This exam has no questions yet.");
    return;
  }

  let questions = JSON.parse(JSON.stringify(allQuestions));

  if (exam.shuffle) {
    questions = shuffle(questions);
    questions = questions.map((q) => {
      if ((q.type || "mcq") !== "mcq") return q;
      const correctText = q.options[q.correct];
      q.options = shuffle(q.options);
      q.correct = q.options.indexOf(correctText);
      return q;
    });
  }

  state.examQuestions = questions;
  state.answers = {};
  state.currentQ = 0;
  state.examSubmitted = false;
  state.timeLeft = exam.duration * 60;

  document.getElementById("exam-title-display").textContent = exam.title;
  document.getElementById("q-total-num").textContent = questions.length;

  renderQNavigator();
  renderQuestion();
  startTimer();

  document.body.classList.add("no-select");
  document.addEventListener("copy", preventCopy);
  document.addEventListener("paste", preventCopy);
  document.addEventListener("cut", preventCopy);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  const el = document.getElementById("screen-exam");
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});

  showScreen("screen-exam");
}

function preventCopy(e) {
  e.preventDefault();
}

function handleVisibilityChange() {
  if (document.hidden && !state.examSubmitted) {
    submitExam(true);
  }
}

function startTimer() {
  stopTimer();
  updateTimerDisplay();
  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateTimerDisplay();
      submitExam(true);
    } else {
      updateTimerDisplay();
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function updateTimerDisplay() {
  const el = document.getElementById("exam-timer");
  if (!el) return;
  const m = String(Math.floor(state.timeLeft / 60)).padStart(2, "0");
  const s = String(state.timeLeft % 60).padStart(2, "0");
  el.textContent = `${m}:${s}`;
  el.classList.remove("warning", "danger");
  if (state.timeLeft <= 60) el.classList.add("danger");
  else if (state.timeLeft <= 300) el.classList.add("warning");
}

function renderQuestion() {
  const q = state.examQuestions[state.currentQ];
  const idx = state.currentQ;
  const total = state.examQuestions.length;

  document.getElementById("q-current-num").textContent = idx + 1;
  document.getElementById("q-text").textContent = q.text;

  const fill = document.getElementById("q-progress-fill");
  fill.style.width = ((idx + 1) / total) * 100 + "%";

  const optContainer = document.getElementById("q-options");

  if ((q.type || "mcq") === "descriptive") {
    const currentAnswer = state.answers[idx] || "";
    optContainer.innerHTML = `
      <div class="descriptive-answer-wrap">
        <label class="descriptive-answer-label">Write your answer below:</label>
        <textarea
          class="descriptive-answer-input"
          placeholder="Type your detailed answer here..."
          oninput="updateDescriptiveAnswer(this.value)"
        >${escHtml(currentAnswer)}</textarea>
        <div class="descriptive-answer-hint">
          Your answer will be saved and checked later by the admin.
        </div>
      </div>
    `;
  } else {
    const labels = ["A", "B", "C", "D"];
    optContainer.innerHTML = (q.options || [])
      .map((opt, i) => {
        const selected = state.answers[idx] === i ? "selected" : "";
        return `
          <div class="q-option ${selected}" onclick="selectOption(${i})">
            <div class="option-letter">${labels[i]}</div>
            <span>${escHtml(opt)}</span>
          </div>
        `;
      })
      .join("");
  }

  document.getElementById("btn-prev").disabled = idx === 0;
  document.getElementById("btn-next").style.display =
    idx === total - 1 ? "none" : "";

  renderQNavigator();
}

function selectOption(optIdx) {
  state.answers[state.currentQ] = optIdx;
  renderQuestion();
}

function updateDescriptiveAnswer(value) {
  state.answers[state.currentQ] = value;
  renderQNavigator();
}

function nextQuestion() {
  if (state.currentQ < state.examQuestions.length - 1) {
    state.currentQ++;
    renderQuestion();
  }
}

function prevQuestion() {
  if (state.currentQ > 0) {
    state.currentQ--;
    renderQuestion();
  }
}

function renderQNavigator() {
  const grid = document.getElementById("q-nav-grid");
  if (!grid) return;

  grid.innerHTML = state.examQuestions
    .map((q, i) => {
      let cls = "q-nav-btn";
      if (i === state.currentQ) cls += " current";
      else {
        const answer = state.answers[i];
        if (
          answer != null &&
          !(
            (q.type || "mcq") === "descriptive" &&
            String(answer).trim() === ""
          )
        ) {
          cls += " answered";
        }
      }
      return `<button class="${cls}" onclick="goToQ(${i})">${i + 1}</button>`;
    })
    .join("");
}

function goToQ(idx) {
  state.currentQ = idx;
  renderQuestion();
}

function confirmSubmitExam() {
  const answered = state.examQuestions.filter((q, i) => {
    const answer = state.answers[i];
    if ((q.type || "mcq") === "descriptive") {
      return answer != null && String(answer).trim() !== "";
    }
    return answer != null;
  }).length;

  const total = state.examQuestions.length;
  const skipped = total - answered;
  let msg = `You have answered ${answered} out of ${total} questions.`;
  if (skipped > 0) msg += ` ${skipped} question(s) are unanswered.`;
  msg += " Are you sure you want to submit?";
  document.getElementById("confirm-submit-msg").textContent = msg;
  openModal("modal-confirm-submit");
}

function submitExam(autoSubmit = false) {
  if (state.examSubmitted) return;
  state.examSubmitted = true;
  closeModal("modal-confirm-submit");
  stopTimer();

  document.body.classList.remove("no-select");
  document.removeEventListener("copy", preventCopy);
  document.removeEventListener("paste", preventCopy);
  document.removeEventListener("cut", preventCopy);
  document.removeEventListener("visibilitychange", handleVisibilityChange);

  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  let pendingReview = 0;
  let autoGradedTotal = 0;

  state.examQuestions.forEach((q, i) => {
    const type = q.type || "mcq";
    const answer = state.answers[i];

    if (type === "descriptive") {
      if (answer == null || String(answer).trim() === "") skipped++;
      else pendingReview++;
      return;
    }

    autoGradedTotal++;

    if (answer == null) skipped++;
    else if (answer === q.correct) correct++;
    else wrong++;
  });

  const total = state.examQuestions.length;

  const submission = {
    id: "sub_" + Date.now(),
    studentId: state.currentUser.id,
    studentName: state.currentUser.name,
    examId: state.activeExam.id,
    examTitle: state.activeExam.title,
    score: correct,
    total,
    autoGradedTotal,
    correct,
    wrong,
    skipped,
    pendingReview,
    answers: { ...state.answers },
    submittedAt: Date.now(),
    autoSubmit,
  };

  const submissions = DB.get("submissions") || [];
  submissions.push(submission);
  DB.set("submissions", submissions);

  showResult(submission);
}

function showResult(submission) {
  const gradedTotal = submission.autoGradedTotal ?? submission.total;
  const pct = gradedTotal > 0 ? Math.round((submission.correct / gradedTotal) * 100) : 0;

  document.getElementById("result-score-pct").textContent = pct + "%";
  document.getElementById("res-correct").textContent = submission.correct;
  document.getElementById("res-wrong").textContent = submission.wrong;
  document.getElementById("res-skipped").textContent = submission.skipped;

  let emoji;
  let title;
  let msg;

  if (submission.pendingReview > 0) {
    emoji = "📝";
    title = "Submitted Successfully!";
    msg = `${submission.pendingReview} descriptive answer(s) are pending admin review.`;
  } else if (pct >= 85) {
    emoji = "🏆";
    title = "Excellent!";
    msg = "Outstanding performance! You aced this exam.";
  } else if (pct >= 70) {
    emoji = "🎉";
    title = "Well Done!";
    msg = "Great result! Keep up the good work.";
  } else if (pct >= 50) {
    emoji = "👍";
    title = "Good Try!";
    msg = "You passed! Review the topics you missed.";
  } else {
    emoji = "📚";
    title = "Keep Practicing!";
    msg = "Don't give up. Review the material and try again.";
  }

  document.getElementById("result-emoji").textContent = emoji;
  document.getElementById("result-title").textContent = title;
  document.getElementById("result-msg").textContent = msg;

  showScreen("screen-result");

  setTimeout(() => {
    const ring = document.getElementById("score-ring-fill");
    const dashOffset = 314 - (314 * pct) / 100;
    ring.style.strokeDashoffset = dashOffset;
    ring.style.stroke = "url(#ring-gradient)";
    const pctEl = document.getElementById("result-score-pct");
    if (pct >= 70) pctEl.style.color = "var(--green)";
    else if (pct >= 50) pctEl.style.color = "var(--yellow)";
    else pctEl.style.color = "var(--red)";
  }, 100);
}

function goToDashboard() {
  showStudentDashboard();
  studentNavTo("results");
}

function showAdminDashboard() {
  showScreen("screen-admin-dashboard");

  const nameEl = document.querySelector("#screen-admin-dashboard .user-name");
  if (nameEl && state.currentUser?.name) {
    nameEl.textContent = state.currentUser.name;
  }

  adminNavTo("exams");
}

function adminNavTo(panel) {
  document
    .querySelectorAll("#screen-admin-dashboard .nav-item")
    .forEach((n) => n.classList.remove("active"));
  document
    .querySelectorAll(".admin-panel")
    .forEach((p) => p.classList.remove("active"));

  const idx = ["exams", "results", "students"].indexOf(panel);
  if (idx >= 0) {
    document
      .querySelectorAll("#screen-admin-dashboard .nav-item")
      [idx].classList.add("active");
  }

  const panelEl = document.getElementById("admin-panel-" + panel);
  if (panelEl) panelEl.classList.add("active");

  if (panel === "exams") renderAdminExams();
  if (panel === "results") renderAdminResults();
  if (panel === "students") renderAdminStudents();
}

function renderAdminExams() {
  const exams = DB.get("exams") || [];
  const allQuestions = DB.get("questions") || {};
  const submissions = DB.get("submissions") || [];
  const container = document.getElementById("admin-exam-list");

  if (exams.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>No exams created yet. Click "Create Exam" to get started.</p></div>`;
    return;
  }

  container.innerHTML = exams
    .map((exam) => {
      const qCount = (allQuestions[exam.id] || []).length;
      const attCnt = submissions.filter((s) => s.examId === exam.id).length;
      return `
        <div class="admin-exam-item">
          <div class="admin-exam-item-left">
            <h3>${escHtml(exam.title)}</h3>
            <div class="exam-card-meta">
              <span class="meta-chip">🔑 ${exam.code}</span>
              <span class="meta-chip">⏱ ${exam.duration} min</span>
              <span class="meta-chip">❓ ${qCount} questions</span>
              <span class="meta-chip">👥 ${attCnt} attempts</span>
              ${
                exam.shuffle
                  ? '<span class="meta-chip" style="color:var(--accent2)">🔀 Shuffle ON</span>'
                  : ""
              }
            </div>
          </div>
          <div class="admin-exam-actions">
            <button class="btn-icon" onclick="openManageQuestions('${exam.id}')">✏️ Questions</button>
            <button class="btn-icon" onclick="openEditExam('${exam.id}')">⚙️ Edit</button>
            <button class="btn-icon" onclick="openExamResultsModal('${exam.id}')">📊 Results</button>
            <button class="btn-icon danger" onclick="deleteExam('${exam.id}')">🗑 Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

let _editingExamId = null;

function openCreateExamModal() {
  _editingExamId = null;
  document.getElementById("modal-exam-title").textContent = "Create New Exam";
  document.getElementById("exam-title-input").value = "";
  document.getElementById("exam-code-field").value = "";
  document.getElementById("exam-duration-input").value = "";
  document.getElementById("exam-shuffle").checked = false;
  hideError(document.getElementById("modal-exam-error"));
  openModal("modal-exam");
}

function openEditExam(examId) {
  const exams = DB.get("exams") || [];
  const exam = exams.find((e) => e.id === examId);
  if (!exam) return;

  _editingExamId = examId;
  document.getElementById("modal-exam-title").textContent = "Edit Exam";
  document.getElementById("exam-title-input").value = exam.title;
  document.getElementById("exam-code-field").value = exam.code;
  document.getElementById("exam-duration-input").value = exam.duration;
  document.getElementById("exam-shuffle").checked = exam.shuffle;
  hideError(document.getElementById("modal-exam-error"));
  openModal("modal-exam");
}

function saveExam() {
  const title = document.getElementById("exam-title-input").value.trim();
  const code = document
    .getElementById("exam-code-field")
    .value.trim()
    .toUpperCase();
  const duration = parseInt(
    document.getElementById("exam-duration-input").value,
    10
  );
  const shuffle = document.getElementById("exam-shuffle").checked;
  const errEl = document.getElementById("modal-exam-error");

  if (!title || !code || !duration || duration < 1) {
    showError(errEl, "Please fill in all fields correctly.");
    return;
  }

  const exams = DB.get("exams") || [];

  if (_editingExamId) {
    const idx = exams.findIndex((e) => e.id === _editingExamId);
    if (idx >= 0) {
      if (exams.some((e, i) => e.code === code && i !== idx)) {
        showError(errEl, "Exam code already in use.");
        return;
      }
      exams[idx] = { ...exams[idx], title, code, duration, shuffle };
    }
  } else {
    if (exams.some((e) => e.code === code)) {
      showError(errEl, "Exam code already in use.");
      return;
    }

    exams.push({
      id: "exam_" + Date.now(),
      title,
      code,
      duration,
      shuffle,
      createdAt: Date.now(),
    });
  }

  DB.set("exams", exams);
  closeModal("modal-exam");
  renderAdminExams();
}

function deleteExam(examId) {
  if (!confirm("Delete this exam? All questions and results will be lost.")) {
    return;
  }

  const exams = DB.get("exams") || [];
  DB.set(
    "exams",
    exams.filter((e) => e.id !== examId)
  );

  const questions = DB.get("questions") || {};
  delete questions[examId];
  DB.set("questions", questions);

  const subs = DB.get("submissions") || [];
  DB.set(
    "submissions",
    subs.filter((s) => s.examId !== examId)
  );

  renderAdminExams();
}

let _currentExamId = null;
let _editingQIdx = null;

function openManageQuestions(examId) {
  const exams = DB.get("exams") || [];
  const exam = exams.find((e) => e.id === examId);
  if (!exam) return;

  _currentExamId = examId;
  _editingQIdx = null;

  document.getElementById("modal-q-exam-title").textContent = exam.title;
  document.getElementById("add-q-heading").textContent = "Add Question";
  document.getElementById("btn-save-q").textContent = "Add Question";
  document.getElementById("btn-cancel-edit").style.display = "none";

  clearQForm();
  handleQuestionTypeChange();
  hideError(document.getElementById("q-form-error"));
  renderQuestionsList();
  openModal("modal-questions");
}

function renderQuestionsList() {
  const allQuestions = DB.get("questions") || {};
  const questions = allQuestions[_currentExamId] || [];
  const container = document.getElementById("questions-list");
  const labels = ["A", "B", "C", "D"];

  if (questions.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">❓</div><p>No questions added yet.</p></div>`;
    return;
  }

  container.innerHTML = questions
    .map((q, i) => {
      const type = q.type || "mcq";

      if (type === "descriptive") {
        return `
          <div class="q-item">
            <div class="q-item-header">
              <div class="q-item-text-wrap">
                <div class="q-item-text">${i + 1}. ${escHtml(q.text)}</div>
                <span class="q-type-pill descriptive">Descriptive</span>
              </div>
              <div class="q-item-actions">
                <button class="btn-icon" onclick="editQuestion(${i})">✏️</button>
                <button class="btn-icon danger" onclick="deleteQuestion(${i})">🗑</button>
              </div>
            </div>
            <div class="descriptive-preview">
              <strong>Marking Guide / Expected Answer</strong>
              <p>${escHtml(q.guideline || "No guideline added.")}</p>
            </div>
          </div>
        `;
      }

      return `
        <div class="q-item">
          <div class="q-item-header">
            <div class="q-item-text-wrap">
              <div class="q-item-text">${i + 1}. ${escHtml(q.text)}</div>
              <span class="q-type-pill mcq">MCQ</span>
            </div>
            <div class="q-item-actions">
              <button class="btn-icon" onclick="editQuestion(${i})">✏️</button>
              <button class="btn-icon danger" onclick="deleteQuestion(${i})">🗑</button>
            </div>
          </div>
          <div class="q-item-options">
            ${(q.options || [])
              .map(
                (opt, oi) => `
                  <span class="q-option-chip ${oi === q.correct ? "correct" : ""}">
                    ${labels[oi]}: ${escHtml(opt)}
                  </span>
                `
              )
              .join("")}
          </div>
        </div>
      `;
    })
    .join("");
}

function editQuestion(idx) {
  const allQuestions = DB.get("questions") || {};
  const questions = allQuestions[_currentExamId] || [];
  const q = questions[idx];
  if (!q) return;

  _editingQIdx = idx;

  document.getElementById("q-text-input").value = q.text || "";
  document.getElementById("question-type").value = q.type || "mcq";

  if ((q.type || "mcq") === "descriptive") {
    document.getElementById("descriptive-guideline").value = q.guideline || "";
    document.getElementById("opt-a").value = "";
    document.getElementById("opt-b").value = "";
    document.getElementById("opt-c").value = "";
    document.getElementById("opt-d").value = "";
    document.getElementById("correct-ans").value = "0";
  } else {
    document.getElementById("opt-a").value = q.options?.[0] || "";
    document.getElementById("opt-b").value = q.options?.[1] || "";
    document.getElementById("opt-c").value = q.options?.[2] || "";
    document.getElementById("opt-d").value = q.options?.[3] || "";
    document.getElementById("correct-ans").value = String(q.correct ?? 0);
    document.getElementById("descriptive-guideline").value = q.guideline || "";
  }

  handleQuestionTypeChange();

  document.getElementById("add-q-heading").textContent = "Edit Question";
  document.getElementById("btn-save-q").textContent = "Update Question";
  document.getElementById("btn-cancel-edit").style.display = "";

  document.getElementById("add-q-form").scrollIntoView({ behavior: "smooth" });
}

function cancelEditQuestion() {
  _editingQIdx = null;
  clearQForm();
  document.getElementById("add-q-heading").textContent = "Add Question";
  document.getElementById("btn-save-q").textContent = "Add Question";
  document.getElementById("btn-cancel-edit").style.display = "none";
}

function saveQuestion() {
  const type = document.getElementById("question-type").value;
  const text = document.getElementById("q-text-input").value.trim();
  const errEl = document.getElementById("q-form-error");

  if (!text) {
    showError(errEl, "Please enter the question text.");
    return;
  }

  const allQuestions = DB.get("questions") || {};
  if (!allQuestions[_currentExamId]) allQuestions[_currentExamId] = [];

  let qData;

  if (type === "descriptive") {
    const guideline = document
      .getElementById("descriptive-guideline")
      .value.trim();

    qData = {
      id:
        _editingQIdx !== null
          ? allQuestions[_currentExamId][_editingQIdx].id
          : "q_" + Date.now(),
      type: "descriptive",
      text,
      guideline,
    };
  } else {
    const optA = document.getElementById("opt-a").value.trim();
    const optB = document.getElementById("opt-b").value.trim();
    const optC = document.getElementById("opt-c").value.trim();
    const optD = document.getElementById("opt-d").value.trim();
    const correct = parseInt(document.getElementById("correct-ans").value, 10);

    if (!optA || !optB || !optC || !optD) {
      showError(errEl, "Please fill in all 4 options for the MCQ.");
      return;
    }

    qData = {
      id:
        _editingQIdx !== null
          ? allQuestions[_currentExamId][_editingQIdx].id
          : "q_" + Date.now(),
      type: "mcq",
      text,
      options: [optA, optB, optC, optD],
      correct,
    };
  }

  hideError(errEl);

  if (_editingQIdx !== null) {
    allQuestions[_currentExamId][_editingQIdx] = qData;
  } else {
    allQuestions[_currentExamId].push(qData);
  }

  DB.set("questions", allQuestions);
  cancelEditQuestion();
  renderQuestionsList();
  renderAdminExams();
}

function deleteQuestion(idx) {
  if (!confirm("Delete this question?")) return;
  const allQuestions = DB.get("questions") || {};
  allQuestions[_currentExamId].splice(idx, 1);
  DB.set("questions", allQuestions);
  renderQuestionsList();
  renderAdminExams();
}

function clearQForm() {
  [
    "q-text-input",
    "opt-a",
    "opt-b",
    "opt-c",
    "opt-d",
    "descriptive-guideline",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });

  document.getElementById("question-type").value = "mcq";
  document.getElementById("correct-ans").value = "0";
  handleQuestionTypeChange();
}

function renderAdminResults() {
  const submissions = DB.get("submissions") || [];
  const exams = DB.get("exams") || [];
  const students = DB.get("students") || [];

  const avgPct = submissions.length
    ? Math.round(
        (submissions.reduce((a, s) => {
          const base = s.autoGradedTotal ?? s.total;
          return a + (base > 0 ? s.score / base : 0);
        }, 0) / submissions.length) * 100
      )
    : 0;

  document.getElementById("admin-stats-row").innerHTML = `
    <div class="admin-stat-card">
      <div class="stat-num" style="color:var(--accent2)">${exams.length}</div>
      <div class="stat-nm">Total Exams</div>
    </div>
    <div class="admin-stat-card">
      <div class="stat-num" style="color:var(--green)">${students.length}</div>
      <div class="stat-nm">Students</div>
    </div>
    <div class="admin-stat-card">
      <div class="stat-num" style="color:var(--yellow)">${submissions.length}</div>
      <div class="stat-nm">Attempts</div>
    </div>
    <div class="admin-stat-card">
      <div class="stat-num" style="color:var(--accent)">${avgPct}%</div>
      <div class="stat-nm">Avg Score</div>
    </div>
  `;

  const wrap = document.getElementById("admin-results-table-wrap");
  if (submissions.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><p>No submissions yet.</p></div>`;
    return;
  }

  const rows = submissions
    .map((sub) => {
      const gradedTotal = sub.autoGradedTotal ?? sub.total;
      const pct =
        gradedTotal > 0 ? Math.round((sub.score / gradedTotal) * 100) : 0;
      const color =
        pct >= 75 ? "var(--green)" : pct >= 50 ? "var(--yellow)" : "var(--red)";

      return `
        <tr>
          <td>${escHtml(sub.studentName)}</td>
          <td>${escHtml(sub.examTitle)}</td>
          <td style="color:${color};font-weight:700">${sub.score}/${gradedTotal} (${pct}%)</td>
          <td>
            ${sub.correct} ✅ / ${sub.wrong} ❌ / ${sub.skipped} ⏭
            ${sub.pendingReview ? ` / ${sub.pendingReview} 📝` : ""}
          </td>
          <td>${new Date(sub.submittedAt).toLocaleDateString()}</td>
        </tr>
      `;
    })
    .join("");

  wrap.innerHTML = `
    <div class="table-wrap">
      <table class="results-table">
        <thead>
          <tr>
            <th>Student</th>
            <th>Exam</th>
            <th>Score</th>
            <th>Breakdown</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderAdminStudents() {
  const submissions = DB.get("submissions") || [];
  const students = DB.get("students") || [];
  const container = document.getElementById("admin-attempts-list");

  if (students.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">👥</div><p>No students registered.</p></div>`;
    return;
  }

  container.innerHTML = students
    .map((student) => {
      const mySubs = submissions.filter((s) => s.studentId === student.id);
      return `
        <div class="admin-exam-item" style="flex-direction:column;align-items:flex-start;gap:0.75rem">
          <div style="display:flex;align-items:center;gap:0.75rem;width:100%">
            <div class="user-avatar">${student.name.charAt(0)}</div>
            <div>
              <div style="font-weight:700">${escHtml(student.name)}</div>
              <div style="color:var(--text2);font-size:0.85rem">ID: ${student.id} &nbsp;|&nbsp; ${mySubs.length} exam(s) taken</div>
            </div>
          </div>
          ${
            mySubs.length > 0
              ? `
            <div style="width:100%">
              ${mySubs
                .map((sub) => {
                  const gradedTotal = sub.autoGradedTotal ?? sub.total;
                  const pct =
                    gradedTotal > 0
                      ? Math.round((sub.score / gradedTotal) * 100)
                      : 0;
                  const color =
                    pct >= 75
                      ? "var(--green)"
                      : pct >= 50
                      ? "var(--yellow)"
                      : "var(--red)";
                  return `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:0.5rem 0;border-bottom:1px solid var(--border);font-size:0.88rem">
                      <span>${escHtml(sub.examTitle)}</span>
                      <span style="color:${color};font-weight:700">${pct}%</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
              : `<div style="color:var(--text3);font-size:0.85rem">No exams taken yet.</div>`
          }
        </div>
      `;
    })
    .join("");
}

function openExamResultsModal(examId) {
  const exams = DB.get("exams") || [];
  const exam = exams.find((e) => e.id === examId);
  if (!exam) return;

  const submissions = DB.get("submissions") || [];
  const examSubs = submissions.filter((s) => s.examId === examId);

  document.getElementById("modal-res-exam-title").textContent = exam.title;

  const content = document.getElementById("modal-res-content");
  if (examSubs.length === 0) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><p>No attempts for this exam yet.</p></div>`;
  } else {
    const rows = examSubs
      .map((sub) => {
        const gradedTotal = sub.autoGradedTotal ?? sub.total;
        const pct =
          gradedTotal > 0 ? Math.round((sub.score / gradedTotal) * 100) : 0;
        const c =
          pct >= 75 ? "var(--green)" : pct >= 50 ? "var(--yellow)" : "var(--red)";

        return `
          <tr>
            <td>${escHtml(sub.studentName)}</td>
            <td style="color:${c};font-weight:700">${sub.score}/${gradedTotal} (${pct}%)</td>
            <td>
              ${sub.correct}✅ / ${sub.wrong}❌ / ${sub.skipped}⏭
              ${sub.pendingReview ? ` / ${sub.pendingReview}📝` : ""}
            </td>
            <td>${new Date(sub.submittedAt).toLocaleString()}</td>
            ${sub.autoSubmit ? '<td style="color:var(--yellow)">Auto</td>' : "<td>Manual</td>"}
          </tr>
        `;
      })
      .join("");

    content.innerHTML = `
      <div class="table-wrap">
        <table class="results-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Score</th>
              <th>Breakdown</th>
              <th>Submitted</th>
              <th>Type</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  openModal("modal-exam-results");
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

document.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal-overlay")) {
    e.target.classList.add("hidden");
  }
});

function showError(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
}

function hideError(el) {
  if (!el) return;
  el.textContent = "";
  el.classList.add("hidden");
}

function escHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function handleQuestionTypeChange() {
  const type = document.getElementById("question-type").value;
  const mcqFields = document.getElementById("mcq-fields");
  const descriptiveFields = document.getElementById("descriptive-fields");

  if (!mcqFields || !descriptiveFields) return;

  if (type === "descriptive") {
    mcqFields.style.display = "none";
    descriptiveFields.style.display = "block";
  } else {
    mcqFields.style.display = "block";
    descriptiveFields.style.display = "none";
  }
}