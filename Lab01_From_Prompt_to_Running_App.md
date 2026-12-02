# Lab 01 – From Prompt to Running App

| | |
|---|---|
| **Session** | 1 / 10 |
| **Time** | 70 minutes in class + team kick-off after class |
| **Work mode** | Pairs in class; team of 4–5 for M0 |
| **LOs** | LO1 (AI coding fundamentals), LO10 (reflection) |
| **You will submit** | Pair lab notes (in class) · **M0 – Team kick-off** (before Session 2) |

## Learning goals
By the end of this lab you can:
1. Start Claude Code in a project folder and approve or deny its actions.
2. Build and run a small web app by giving the agent instructions in plain English.
3. Explain why a **structured prompt** produces better code than a vague one.
4. Recognise at least one **hallucination** or wrong assumption made by the agent.

## Before you start (10 minutes – pre-flight check)
Run these commands and show the output to your neighbour:
```bash
git --version
node -v
claude --version
```
Nothing works? Raise your hand and follow `Setup_Guide.md` section 5.

---

## Part A – Your first app with an agent (25 minutes)

You will build a **Team Board**: a single-page web app where a team can add tasks and move them between *To do*, *Doing* and *Done*.

1. Create a folder and start the agent:
   ```bash
   mkdir team-board-vague && cd team-board-vague
   git init
   claude
   ```
2. Give this **vague prompt** exactly as written:
   ```
   make me a team task board app
   ```
3. Let the agent work. Approve file creation. When it wants to run commands, **read the command before you approve it**.
4. Run the app the way the agent suggests, then open it in the browser.
5. In your notes (`lab01-notes.md`), write down:
   - Which technologies it chose (did you ask for them?)
   - How many files it created
   - What works, what doesn't
   - Any command it tried to run that you did not expect

> Tip: Press `Esc` to interrupt the agent if it goes in the wrong direction. Type `/exit` to quit.

---

## Part B – Same task, structured prompt (25 minutes)

1. Create a second folder and commit an empty repo:
   ```bash
   cd ..
   mkdir team-board-structured && cd team-board-structured
   git init
   claude
   ```
2. Use the **5 rules of a good prompt** from the lecture (Goal · Context · Constraints · Examples · Steps). Start from this prompt and **improve it** before you send it:

   ```
   Goal: Build a "Team Board" web app to track a small team's tasks.

   Context: This is a learning exercise. Users are 4-5 students. No login needed.

   Constraints:
   - React + Vite + TypeScript, no backend yet. Store data in localStorage.
   - Three columns: To do, Doing, Done.
   - Each task has: title (required, max 80 chars), assignee (optional), created date.
   - Keep it to at most 5 source files. No UI library; use plain CSS.

   Example of a task: { "title": "Write PRD draft", "assignee": "Lan", "status": "todo" }

   Steps:
   1. First show me a short plan (files + responsibilities). Wait for my OK.
   2. Then create the project and implement it.
   3. Tell me the exact commands to run it.
   4. List 3 edge cases you handled.
   ```
3. Approve the plan only when it matches what you want. If it doesn't, tell the agent what to change.
4. Run the app. Try the edge cases: an empty title, an 81-character title, a page reload.
5. Commit your work:
   ```bash
   git add -A
   git commit -m "Team board – structured prompt version"
   ```

---

## Part C – Compare and spot the hallucination (10 minutes)

Fill in this table in `lab01-notes.md`:

| Question | Vague prompt | Structured prompt |
|----------|-------------|-------------------|
| Stack chosen | | |
| Files created | | |
| Requirements met (out of 5) | | |
| Bugs you found | | |
| Fixes you had to ask for | | |

Then ask the agent in the structured project:
```
Which version of React did you use, and which React APIs in this code are deprecated?
```
Check its answer against `package.json` and the official React docs. Did it say anything **confident but wrong**? That is a hallucination. Write it down.

---

## Part D – Team kick-off: M0 (after class, before Session 2)

1. Form a team of **4–5 students**. Give the team a name.
2. Pick a problem to solve (see *Project Brief* in the syllabus). Ideas are approved in Session 1 or 2.
3. Assign starting roles: Product/Spec owner, Tech lead, QA/Test lead, Security & DevOps lead, Reviewer. Roles rotate at Session 6.
4. The Tech lead creates **one GitHub repository** for the team:
   - Add all members and the instructor as collaborators.
   - Protect the `main` branch: require a pull request before merging.
5. Write `docs/problem-statement.md` using `Templates/Problem_Statement_template.md` and push it.

## Deliverables

| Item | Where | Due |
|------|-------|-----|
| `lab01-notes.md` (Parts A–C) | shown to instructor at end of class | end of Session 1 |
| Team repo with `docs/problem-statement.md` | GitHub; link submitted on LMS | before Session 2 |

## Grading (in-class lab: complete / partly complete / not complete)
- **Complete:** both apps run; the comparison table is filled in; at least one hallucination or wrong assumption is documented with evidence.
- **M0 (team increment, 0/1/2):** repo created with protected main, all members added, and a problem statement that names a specific user and pain.

## Exit ticket (last 10 minutes of class)
Answer on the LMS:
1. Name one thing the agent did that you did not ask for.
2. Which of the 5 prompt rules made the biggest difference today?
