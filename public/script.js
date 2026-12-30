const authSection = document.getElementById("auth-section");
const dashboardSection = document.getElementById("dashboard-section");

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");
const authMessage = document.getElementById("auth-message");
const switchText = document.getElementById("switch-text");
const switchAuth = document.getElementById("switch-auth");

const taskForm = document.getElementById("task-form");
const taskList = document.getElementById("task-list");
const taskMessage = document.getElementById("task-message");
const taskFilter = document.getElementById("task-filter");

const taskTitleInput = document.getElementById("task-title");
const taskDescriptionInput = document.getElementById("task-description");
const taskPriorityInput = document.getElementById("task-priority");
const taskDueDateInput = document.getElementById("task-due-date");

const VALID_PRIORITIES = ["high", "medium", "low"];

let currentUser = null;
let tasks = [];
let showingRegister = false;

// API REQUEST
async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

// MESSAGE DISPLAY
function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

// DATE HELPERS

// Get today's date in local YYYY-MM-DD format
function getLocalToday() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Normalize database date into YYYY-MM-DD
function normalizeDueDate(dateValue) {
  if (!dateValue) return null;

  // Handle ISO date strings and timestamps
  if (typeof dateValue === "string") {
    const match = dateValue.match(/^(\d{4}-\d{2}-\d{2})/);

    if (match) {
      return match[1];
    }
  }

  // Handle JavaScript Date objects
  if (dateValue instanceof Date && !Number.isNaN(dateValue.getTime())) {
    const year = dateValue.getUTCFullYear();
    const month = String(dateValue.getUTCMonth() + 1).padStart(2, "0");
    const day = String(dateValue.getUTCDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  return null;
}

// Format date for display
function formatDueDate(dateValue) {
  const normalizedDate = normalizeDueDate(dateValue);

  if (!normalizedDate) return "";

  const [year, month, day] = normalizedDate.split("-").map(Number);

  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Determine deadline status
function getDeadlineStatus(task) {
  if (!task.due_date || task.completed) {
    return null;
  }

  const dueDate = normalizeDueDate(task.due_date);
  const today = getLocalToday();

  if (!dueDate) {
    return null;
  }

  // Compare date strings instead of timestamps
  if (dueDate < today) {
    return "overdue";
  }

  if (dueDate === today) {
    return "today";
  }

  return "upcoming";
}

// AUTHENTICATION
function showAuth() {
  currentUser = null;
  authSection.classList.remove("hidden");
  dashboardSection.classList.add("hidden");
}

function showDashboard(user) {
  currentUser = user;
  document.getElementById("user-name").textContent = user.name;

  authSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");

  loadTasks();
}

function setAuthMode(registerMode) {
  showingRegister = registerMode;

  loginForm.classList.toggle("hidden", registerMode);
  registerForm.classList.toggle("hidden", !registerMode);

  authTitle.textContent = registerMode
    ? "Create your account"
    : "Welcome back";

  authSubtitle.textContent = registerMode
    ? "Set up your personal workspace."
    : "Sign in to continue to your workspace.";

  switchText.textContent = registerMode
    ? "Already have an account?"
    : "New to VAYNEX?";

  switchAuth.textContent = registerMode
    ? "Sign in"
    : "Create an account";

  showMessage(authMessage, "");
}

switchAuth.addEventListener("click", () => {
  setAuthMode(!showingRegister);
});

// LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const button = loginForm.querySelector("button");
  button.disabled = true;
  button.textContent = "Signing in...";

  try {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    loginForm.reset();
    showDashboard(data.user);
  } catch (error) {
    showMessage(authMessage, error.message, true);
  } finally {
    button.disabled = false;
    button.innerHTML = 'Sign in <span>→</span>';
  }
});

// REGISTER
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;

  const button = registerForm.querySelector("button");
  button.disabled = true;
  button.textContent = "Creating account...";

  try {
    const data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });

    registerForm.reset();
    showDashboard(data.user);
  } catch (error) {
    showMessage(authMessage, error.message, true);
  } finally {
    button.disabled = false;
    button.innerHTML = 'Create account <span>→</span>';
  }
});

// LOAD TASKS
async function loadTasks() {
  try {
    const data = await apiRequest("/api/tasks");

    tasks = Array.isArray(data.tasks) ? data.tasks : [];

    renderTasks();
    updateStats();
  } catch (error) {
    showMessage(taskMessage, error.message, true);

    if (error.message.toLowerCase().includes("log in")) {
      showAuth();
    }
  }
}

// CREATE TASK CARD
function createTaskElement(task) {
  const article = document.createElement("article");

  article.className = `task-item${task.completed ? " completed" : ""}`;
  article.dataset.id = task.id;

  // CHECKBOX
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = Boolean(task.completed);
  checkbox.setAttribute("aria-label", "Mark task completed");

  // TASK CONTENT
  const content = document.createElement("div");
  content.className = "task-content";

  const title = document.createElement("h4");
  title.textContent = task.title;

  const description = document.createElement("p");
  description.textContent = task.description || "No description added.";

  // PRIORITY BADGE
  const priority = VALID_PRIORITIES.includes(
    String(task.priority || "").toLowerCase()
  )
    ? String(task.priority).toLowerCase()
    : "medium";

  const priorityBadge = document.createElement("span");
  priorityBadge.className = `priority-badge priority-${priority}`;
  priorityBadge.textContent =
    priority.charAt(0).toUpperCase() + priority.slice(1);

  content.append(title, description, priorityBadge);

  // DUE DATE
  if (task.due_date) {
    const deadlineStatus = getDeadlineStatus(task);

    const deadline = document.createElement("span");
    deadline.className = "task-deadline";

    if (deadlineStatus === "overdue") {
      deadline.classList.add("deadline-overdue");
      deadline.textContent = `Overdue · ${formatDueDate(task.due_date)}`;
    } else if (deadlineStatus === "today") {
      deadline.classList.add("deadline-today");
      deadline.textContent = `Due today · ${formatDueDate(task.due_date)}`;
    } else if (deadlineStatus === "upcoming") {
      deadline.classList.add("deadline-upcoming");
      deadline.textContent = `Due ${formatDueDate(task.due_date)}`;
    } else {
      deadline.textContent = `Due ${formatDueDate(task.due_date)}`;
    }

    content.appendChild(deadline);
  } else {
    const noDeadline = document.createElement("span");
    noDeadline.className = "task-deadline deadline-none";
    noDeadline.textContent = "No due date";
    content.appendChild(noDeadline);
  }

  // ACTION BUTTONS
  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.dataset.action = "edit";
  editButton.textContent = "Edit";

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.className = "delete-button";
  deleteButton.textContent = "Delete";

  actions.append(editButton, deleteButton);

  article.append(checkbox, content, actions);

  return article;
}

// RENDER TASKS
function renderTasks() {
  taskList.replaceChildren();

  const filter = taskFilter.value;

  // FILTER TASKS
  const filteredTasks = tasks.filter((task) => {
    if (filter === "pending") return !task.completed;
    if (filter === "completed") return task.completed;
    return true;
  });

  // SORT BY PRIORITY: HIGH → MEDIUM → LOW
  const priorityOrder = {
    high: 1,
    medium: 2,
    low: 3,
  };

  filteredTasks.sort((a, b) => {
    const priorityA =
      priorityOrder[String(a.priority || "medium").toLowerCase()] || 2;

    const priorityB =
      priorityOrder[String(b.priority || "medium").toLowerCase()] || 2;

    return priorityA - priorityB;
  });

  // UPDATE TASK COUNT
  document.getElementById("task-count-label").textContent =
    `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`;

  // EMPTY STATE
  if (filteredTasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    empty.textContent = tasks.length === 0
      ? "Your workspace is ready. Add your first task above."
      : "No tasks found in this filter.";

    taskList.append(empty);
    return;
  }

  // DISPLAY SORTED TASKS
  filteredTasks.forEach((task) => {
    taskList.append(createTaskElement(task));
  });
}

// DASHBOARD STATISTICS
function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const pending = total - completed;

  const percentage = total === 0
    ? 0
    : Math.round((completed / total) * 100);

  document.getElementById("total-count").textContent = total;
  document.getElementById("completed-count").textContent = completed;
  document.getElementById("pending-count").textContent = pending;

  document.getElementById("progress-percent").textContent =
    `${percentage}%`;

  document.getElementById("progress-ring").style.background =
    `conic-gradient(var(--accent) ${percentage * 3.6}deg, #30384d 0deg)`;

  document.getElementById("progress-caption").textContent =
    total === 0
      ? "Add a task to start tracking your progress."
      : `${completed} of ${total} tasks completed. Keep moving forward.`;
}

// ADD TASK
taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const priority = String(taskPriorityInput.value).trim().toLowerCase();

  const dueDate = taskDueDateInput
    ? taskDueDateInput.value || null
    : null;

  if (!title) {
    showMessage(taskMessage, "Please enter a task title.", true);
    return;
  }

  if (!VALID_PRIORITIES.includes(priority)) {
    showMessage(taskMessage, "Please select a valid priority.", true);
    return;
  }

  const button = taskForm.querySelector("button[type='submit']");
  button.disabled = true;

  try {
    const data = await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title,
        description,
        priority,
        dueDate,
      }),
    });

    const savedPriority = String(
      data.task?.priority || data.priority || ""
    ).toLowerCase();

    if (savedPriority && savedPriority !== priority) {
      showMessage(
        taskMessage,
        `Selected ${priority}, but server saved ${savedPriority}.`,
        true
      );
    } else {
      showMessage(taskMessage, "Task added successfully.");
    }

    taskForm.reset();

    await loadTasks();
  } catch (error) {
    showMessage(taskMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

// FILTER TASKS
taskFilter.addEventListener("change", renderTasks);

// COMPLETE TASK
taskList.addEventListener("change", async (event) => {
  if (!event.target.classList.contains("task-check")) return;

  const article = event.target.closest(".task-item");
  const id = article.dataset.id;

  try {
    await apiRequest(`/api/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        completed: event.target.checked,
      }),
    });

    await loadTasks();
  } catch (error) {
    showMessage(taskMessage, error.message, true);
    await loadTasks();
  }
});

// EDIT AND DELETE TASKS
taskList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");

  if (!button) return;

  const article = button.closest(".task-item");
  const id = article.dataset.id;

  const task = tasks.find((item) => String(item.id) === id);

  if (!task) return;

  // EDIT TASK
  if (button.dataset.action === "edit") {
    const newTitle = prompt("Update task title:", task.title);

    if (newTitle === null) return;

    const title = newTitle.trim();

    if (!title) {
      showMessage(taskMessage, "Task title cannot be empty.", true);
      return;
    }

    const newDescription = prompt(
      "Update description:",
      task.description || ""
    );

    if (newDescription === null) return;

    const newPriority = prompt(
      "Update priority (high, medium, low):",
      task.priority || "medium"
    );

    if (newPriority === null) return;

    const priority = newPriority.trim().toLowerCase();

    if (!VALID_PRIORITIES.includes(priority)) {
      showMessage(
        taskMessage,
        "Invalid priority. Enter high, medium or low.",
        true
      );
      return;
    }

    const newDueDate = prompt(
      "Update due date (YYYY-MM-DD), or leave empty for no deadline:",
      normalizeDueDate(task.due_date) || ""
    );

    if (newDueDate === null) return;

    const dueDate = newDueDate.trim() || null;

    if (dueDate) {
      const match = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);

      if (!match) {
        showMessage(
          taskMessage,
          "Enter the date in YYYY-MM-DD format.",
          true
        );
        return;
      }

      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);

      const daysInMonth = new Date(
        Date.UTC(year, month, 0)
      ).getUTCDate();

      if (
        year < 1 ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > daysInMonth
      ) {
        showMessage(taskMessage, "Enter a valid calendar date.", true);
        return;
      }
    }

    try {
      await apiRequest(`/api/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          title,
          description: newDescription.trim(),
          priority,
          dueDate,
        }),
      });

      showMessage(taskMessage, "Task updated successfully.");
      await loadTasks();
    } catch (error) {
      showMessage(taskMessage, error.message, true);
    }
  }

  // DELETE TASK
  if (button.dataset.action === "delete") {
    const confirmed = confirm(`Delete "${task.title}"?`);

    if (!confirmed) return;

    try {
      await apiRequest(`/api/tasks/${id}`, {
        method: "DELETE",
      });

      showMessage(taskMessage, "Task deleted successfully.");
      await loadTasks();
    } catch (error) {
      showMessage(taskMessage, error.message, true);
    }
  }
});

// LOGOUT
document.getElementById("logout-button").addEventListener("click", async () => {
  try {
    await apiRequest("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({}),
    });

    tasks = [];

    showAuth();
    setAuthMode(false);

    showMessage(authMessage, "You have been logged out.");
  } catch (error) {
    showMessage(taskMessage, error.message, true);
  }
});

// CHECK EXISTING SESSION
async function initializeApp() {
  try {
    const data = await apiRequest("/api/auth/me");

    if (data.authenticated && data.user) {
      showDashboard(data.user);
    } else {
      showAuth();
      setAuthMode(false);
    }
  } catch (error) {
    showAuth();

    showMessage(
      authMessage,
      "Unable to connect. Please try again.",
      true
    );
  }
}

initializeApp();