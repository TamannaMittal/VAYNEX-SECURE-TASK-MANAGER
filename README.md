# VAYNEX – Secure Task Manager

A full-stack task management application with secure user authentication, private user-specific data and PostgreSQL persistence.

## Features

- User registration and login
- Password hashing with bcrypt
- Session-based authentication
- Protected API routes
- User-specific task management
- Create, read, update and delete tasks
- Mark tasks as completed or pending
- Dashboard with task statistics
- Responsive interface
- PostgreSQL database persistence

## Tech Stack

- HTML5
- CSS3
- JavaScript
- Node.js
- Express.js
- PostgreSQL
- bcrypt
- express-session
- connect-pg-simple

## Project Structure

```text
VAYNEX-SECURE-TASK-MANAGER/
├── middleware/
│   └── auth.js
├── public/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── database.js
├── server.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Live Demo

**Live Application:** https://vaynex-secure-task-manager.onrender.com

**GitHub Repository:** https://github.com/TamannaMittal/VAYNEX-SECURE-TASK-MANAGER

## Installation and Setup

### Prerequisites

- Node.js
- npm
- PostgreSQL database

### 1. Clone the repository

```bash
git clone https://github.com/TamannaMittal/VAYNEX-SECURE-TASK-MANAGER.git
cd VAYNEX-SECURE-TASK-MANAGER
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root directory.

Add the following variables:

DATABASE_URL=your_neon_postgresql_connection_string
SESSION_SECRET=your_secure_random_secret
NODE_ENV=development

Replace the placeholder values with your own credentials.

### 4. Start the Application

```bash
npm start
```

Open your browser and visit:

```text
http://localhost:3000
```

## Security

- Passwords are hashed using bcrypt.
- Authentication is managed through server-side sessions.
- Protected API routes require authentication.
- Each user can access only their own tasks.
- PostgreSQL stores application data persistently.
- Sensitive environment variables are excluded from version control.

## Deployment

The application is deployed on Render with a PostgreSQL database hosted on Neon.

**Live URL:** https://vaynex-secure-task-manager.onrender.com

## Author

Developed as part of the **UpStartInterns Full Stack Development Internship**.
