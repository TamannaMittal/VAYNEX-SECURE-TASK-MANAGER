# VAYNEX – Secure Task Manager

A full-stack task management application with secure user authentication,
private user-specific data and PostgreSQL persistence.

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