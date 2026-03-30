const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, "database.json");

app.use(express.json({ limit: "2mb" }));
app.use(express.static(__dirname));

function createDefaultDatabase() {
  return {
    admins: [
      { id: "ADM001", username: "admin", name: "Administrator", password: "admin123" }
    ],
    teachers: [
      { id: "TCH001", name: "Riya Sharma", subject: "Mathematics" },
      { id: "TCH002", name: "Arjun Mehta", subject: "Science" }
    ],
    students: [
      { id: "STU001", name: "Alice Johnson", password: "test123" },
      { id: "STU002", name: "Bob Singh", password: "test123" },
      { id: "STU003", name: "Priya Patel", password: "test123" }
    ],
    exams: [
      {
        id: "exam_1",
        title: "Mathematics — Algebra Basics",
        code: "MATH101",
        duration: 10,
        shuffle: true,
        createdAt: Date.now()
      },
      {
        id: "exam_2",
        title: "General Science — Chapter 3",
        code: "SCI201",
        duration: 8,
        shuffle: false,
        createdAt: Date.now()
      }
    ],
    questions: {
      exam_1: [
        { id: "q1", text: "What is the value of x if 2x + 4 = 10?", options: ["2", "3", "4", "5"], correct: 1 },
        { id: "q2", text: "Simplify: 3(2x - 4) + 6", options: ["6x - 6", "6x + 6", "6x - 18", "6x"], correct: 0 },
        { id: "q3", text: "Which of the following is a perfect square?", options: ["18", "24", "49", "52"], correct: 2 },
        { id: "q4", text: "If a = 3 and b = 4, what is √(a² + b²)?", options: ["5", "6", "7", "8"], correct: 0 },
        { id: "q5", text: "Solve for y: 5y - 15 = 0", options: ["0", "1", "2", "3"], correct: 3 }
      ],
      exam_2: [
        { id: "q1", text: "What is the chemical formula of water?", options: ["H2O2", "HO", "H2O", "H3O"], correct: 2 },
        { id: "q2", text: "Which planet is closest to the Sun?", options: ["Venus", "Earth", "Mars", "Mercury"], correct: 3 },
        { id: "q3", text: "What is the speed of light (approx.)?", options: ["3×10⁸ m/s", "3×10⁶ m/s", "3×10⁴ m/s", "3×10¹⁰ m/s"], correct: 0 },
        { id: "q4", text: "The powerhouse of the cell is the:", options: ["Nucleus", "Ribosome", "Mitochondria", "Golgi body"], correct: 2 }
      ]
    },
    submissions: [],
    session: null
  };
}

function ensureDatabaseFile() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(createDefaultDatabase(), null, 2));
  }
}

function readDatabase() {
  ensureDatabaseFile();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDatabase(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

app.get("/api/db", (req, res) => {
  res.json(readDatabase());
});

app.put("/api/db/:key", (req, res) => {
  const data = readDatabase();
  data[req.params.key] = req.body;
  writeDatabase(data);
  res.json({ ok: true, key: req.params.key });
});

app.delete("/api/db/:key", (req, res) => {
  const data = readDatabase();
  delete data[req.params.key];
  writeDatabase(data);
  res.json({ ok: true, key: req.params.key });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

ensureDatabaseFile();
app.listen(PORT, () => {
  console.log(`ExamForge is running on http://localhost:${PORT}`);
  console.log(`Database file: ${DB_FILE}`);
});
