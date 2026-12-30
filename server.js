
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");
const bcrypt = require("bcrypt");

const { pool, initializeDatabase } = require("./database");
const requireAuth = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.DATABASE_URL || !process.env.SESSION_SECRET) {
  throw new Error("DATABASE_URL and SESSION_SECRET must be configured.");
}

const PgSession = connectPgSimple(session);

app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "user_sessions",
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.use(express.static("public"));

const VALID_PRIORITIES = ["high", "medium", "low"];

// VALIDATION FUNCTIONS

function validateEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 255 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function validatePassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 72
  );
}

function cleanText(value, maxLength) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function validatePriority(priority) {
  return VALID_PRIORITIES.includes(priority);
}

function validateDueDate(date) {
  if (date === null) return true;
  if (typeof date !== "string") return false;

  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }

  const daysInMonth = new Date(
    Date.UTC(year, month, 0)
  ).getUTCDate();

  return day <= daysInMonth;
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

// REGISTER

app.post("/api/auth/register", async (req, res) => {
  try {
    const name = cleanText(req.body.name, 80);
    const email = cleanText(req.body.email, 255).toLowerCase();
    const password = req.body.password;

    if (!name || !validateEmail(email) || !validatePassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid name, email and password (8–72 characters).",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email, passwordHash]
    );

    await regenerateSession(req);
    req.session.user = result.rows[0];
    await saveSession(req);

    res.status(201).json({
      success: true,
      user: req.session.user,
      message: "Account created successfully.",
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    console.error("Registration error:", error);

    res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
});

// LOGIN

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = cleanText(req.body.email, 255).toLowerCase();
    const password = req.body.password;

    if (!validateEmail(email) || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email and password.",
      });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    await regenerateSession(req);

    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
    };

    await saveSession(req);

    res.json({
      success: true,
      user: req.session.user,
      message: "Login successful.",
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
});

// CURRENT USER

app.get("/api/auth/me", (req, res) => {
  res.json({
    authenticated: Boolean(req.session.user),
    user: req.session.user || null,
  });
});

// LOGOUT

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        success: false,
        message: "Could not log out.",
      });
    }

    res.clearCookie("connect.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    res.json({
      success: true,
      message: "Logged out successfully.",
    });
  });
});

// GET TASKS

app.get("/api/tasks", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         title,
         description,
         completed,
         priority,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         created_at
       FROM tasks
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.session.user.id]
    );

    res.json({
      success: true,
      tasks: result.rows,
    });
  } catch (error) {
    console.error("Get tasks error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load tasks.",
    });
  }
});

// CREATE TASK

app.post("/api/tasks", requireAuth, async (req, res) => {
  try {
    const title = cleanText(req.body.title, 120);
    const description = cleanText(req.body.description, 1000);
    const priority = req.body.priority || "medium";
    const dueDate = req.body.dueDate || null;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "Task title is required.",
      });
    }

    if (!validatePriority(priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be high, medium or low.",
      });
    }

    if (!validateDueDate(dueDate)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid due date.",
      });
    }

    const result = await pool.query(
      `INSERT INTO tasks
       (user_id, title, description, priority, due_date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         title,
         description,
         completed,
         priority,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         created_at`,
      [
        req.session.user.id,
        title,
        description,
        priority,
        dueDate,
      ]
    );

    res.status(201).json({
      success: true,
      task: result.rows[0],
    });
  } catch (error) {
    console.error("Create task error:", error);

    res.status(500).json({
      success: false,
      message: "Could not create task.",
    });
  }
});

// UPDATE TASK

app.put("/api/tasks/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const title = cleanText(req.body.title, 120);
    const description = cleanText(req.body.description, 1000);

    if (!Number.isSafeInteger(id) || id <= 0 || !title) {
      return res.status(400).json({
        success: false,
        message: "A valid task ID and title are required.",
      });
    }

    const existing = await pool.query(
      `SELECT
         priority,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date
       FROM tasks
       WHERE id = $1 AND user_id = $2`,
      [id, req.session.user.id]
    );

    if (!existing.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const priority = req.body.priority === undefined
      ? existing.rows[0].priority
      : req.body.priority;

    const dueDate = req.body.dueDate === undefined
      ? existing.rows[0].due_date
      : req.body.dueDate || null;

    if (!validatePriority(priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be high, medium or low.",
      });
    }

    if (!validateDueDate(dueDate)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid due date.",
      });
    }

    const result = await pool.query(
      `UPDATE tasks
       SET title = $1,
           description = $2,
           priority = $3,
           due_date = $4
       WHERE id = $5 AND user_id = $6
       RETURNING
         id,
         title,
         description,
         completed,
         priority,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         created_at`,
      [
        title,
        description,
        priority,
        dueDate,
        id,
        req.session.user.id,
      ]
    );

    res.json({
      success: true,
      task: result.rows[0],
    });
  } catch (error) {
    console.error("Update task error:", error);

    res.status(500).json({
      success: false,
      message: "Could not update task.",
    });
  }
});

// TOGGLE COMPLETION OR UPDATE PRIORITY

app.patch("/api/tasks/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const hasCompleted = Object.hasOwn(req.body, "completed");
    const hasPriority = Object.hasOwn(req.body, "priority");

    if (!hasCompleted && !hasPriority) {
      return res.status(400).json({
        success: false,
        message: "Provide a completion status or priority.",
      });
    }

    if (hasCompleted && typeof req.body.completed !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Completion status must be true or false.",
      });
    }

    if (hasPriority && !validatePriority(req.body.priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be high, medium or low.",
      });
    }

    const result = await pool.query(
      `UPDATE tasks
       SET completed = CASE WHEN $1 THEN $2 ELSE completed END,
           priority = CASE WHEN $3 THEN $4 ELSE priority END
       WHERE id = $5 AND user_id = $6
       RETURNING
         id,
         title,
         description,
         completed,
         priority,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         created_at`,
      [
        hasCompleted,
        req.body.completed,
        hasPriority,
        req.body.priority,
        id,
        req.session.user.id,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    res.json({
      success: true,
      task: result.rows[0],
    });
  } catch (error) {
    console.error("Patch task error:", error);

    res.status(500).json({
      success: false,
      message: "Could not update task.",
    });
  }
});

// DELETE TASK

app.delete("/api/tasks/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const result = await pool.query(
      `DELETE FROM tasks
       WHERE id = $1 AND user_id = $2`,
      [id, req.session.user.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    res.json({
      success: true,
      message: "Task deleted.",
    });
  } catch (error) {
    console.error("Delete task error:", error);

    res.status(500).json({
      success: false,
      message: "Could not delete task.",
    });
  }
});

// START SERVER

async function startServer() {
  try {
    await initializeDatabase();

    app.listen(PORT, () => {
      console.log(`VAYNEX Secure Task Manager running on port ${PORT}`);
      console.log("Database connected and initialized.");
    });
  } catch (error) {
    console.error("Application startup failed:", error);
    process.exit(1);
  }
}

startServer();
