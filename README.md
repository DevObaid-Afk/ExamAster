# ExamForge database starter

This package turns your current ExamForge project into a very beginner-friendly app that stores data inside a real file called `database.json` instead of only using browser localStorage.

## Files in this folder
- `index.html` → your existing HTML
- `app.js` → updated JavaScript that reads/writes from the JSON database through a small API
- `server.js` → small Node.js backend
- `database.json` → your data file
- `package.json` → installs Express


## How to run
1. Open terminal in this folder
2. Run: `npm install`
3. Run: `npm start`
4. Open: `http://localhost:3000`

## Demo login
- Student: `STU001` / `test123`
- Admin: `admin` / `admin123`

## Where your data is stored
Everything is saved in `database.json`

That means when you:
- add an exam
- add questions
- submit an exam
- log in / log out

it gets written into that file.

## What you can edit later
Inside `database.json` you can manually add:
- more students
- teachers
- exams
- questions

## Very important
This is a beginner-friendly starter, not a secure production app.
Passwords are still plain text here because the goal is to help you understand the flow first.
Later you should move to:
- hashed passwords
- proper login routes
- MySQL or MongoDB
- role-based users
