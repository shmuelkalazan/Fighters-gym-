# Fighters – Gym Lessons Management

[![CI](https://github.com/shmuelkalazan/Michlala-leminhal-finel-project/actions/workflows/ci.yml/badge.svg)](https://github.com/shmuelkalazan/Michlala-leminhal-finel-project/actions/workflows/ci.yml)

A full-stack web app for a chain of martial-arts / fitness gyms ("Fighters").
Members browse and register for lessons, trainers manage their own lessons, and admins manage users, branches and payments.
The interface is available in 5 languages (English, Hebrew, Arabic, French, Spanish), including right-to-left layout.

## Features

| Role | What they can do |
|---|---|
| **Guest** | Home page with a local weather widget, About page, Contact page with all branches on a map, browse upcoming lessons, sign up / log in |
| **User** (member) | Register for and cancel upcoming lessons (respecting each lesson's capacity), see upcoming and past lessons with a monthly progress chart, edit their own profile and see their membership (paid / not paid) |
| **Trainer** | Create, edit and delete their own lessons (title, date, time, type, branch, max participants), see who is registered and a class-occupancy chart |
| **Admin** | Dashboard with totals and occupancy per branch, trainer and user; manage users (create, edit, delete, change role, **mark as paid / not paid**); manage branches (create, edit, delete, map location) |

Every logged-in user can change their name, email and password on the **Profile** page, and the chosen interface language is saved to their account.

## Technical highlights

**Security and permissions**

- **The role is checked against the database on every request.** The JWT says who the user is, but their current role comes from the database ([auth.ts](server/src/middlewares/auth.ts)). If an admin demotes or deletes someone, that person loses access on their next request, without waiting for the token to expire.
- **No mass assignment.** A trainer's lesson request goes through an allow-list of fields, so the coach and the registered students can never be set from the request body ([lessonController.ts](server/src/controllers/lessonController.ts)). Signup always creates a regular user, whatever role is sent.
- **Student privacy.** Lessons are public, but students' names and emails go only to trainers and admins. Everyone else gets ids only: enough to show the participant count and "am I registered".
- **No data leaks in responses.** Password hashes are never loaded unless needed (`select: false`) and are stripped from JSON. A single error helper maps validation, bad-id and duplicate-email errors to 400 / 409 and hides internal details behind a generic 500 ([appError.ts](server/src/utils/appError.ts)).

**Data correctness**

- **Race-safe lesson registration.** The capacity check and the registration are one atomic MongoDB update, so two users registering at the same moment can never both take the last place ([userService.ts](server/src/services/userService.ts)).
- **Cascading deletes.** Deleting a user, lesson or branch also removes every reference to it (students, coaches, branch lesson lists), so the data never points to records that no longer exist.

**Engineering**

- **Layered server:** routes → controllers → services → models, with input validation in one place.
- **Testable by design:** the authentication middleware takes its role lookup as a parameter, so the tests run against a fake database. The tests cover authentication, authorization, validation, error handling and lesson privacy.
- **CI:** every push and pull request runs the server build and tests and the client lint and build on GitHub Actions.
- **Internationalization:** 5 languages with right-to-left layout for Hebrew and Arabic. The chosen language is saved to the account and restored at login.
- **One server in production:** the Express server also serves the built React app. Page loads (which ask for HTML) get the app, and API calls on the same paths reach the API.
- **Seed data for every situation:** one command creates demo data plus one account per edge case (full lesson, empty trainer, only past lessons, each language), so every screen can be checked quickly.

## Tech stack

- **Client:** React 18, TypeScript, Vite, React Router, Jotai (state), react-i18next (translations), OpenLayers (map), SCSS modules
- **Server:** Node.js, Express 5, TypeScript, MongoDB with Mongoose, JWT authentication, bcrypt password hashing
- **External API:** OpenWeatherMap (weather widget)

## Project structure

```
├── .env.example        # all environment variables (copy to .env)
├── package.json        # root scripts: dev, build, start, seed, test, lint
├── client/             # React app
│   ├── public/img/     # logos and icons
│   └── src/
│       ├── api/        # fetch helpers for the server API
│       ├── components/ # header, navbar, language selector, map, weather widget, ...
│       ├── locales/    # translation files (en, he, ar, fr, es)
│       ├── pages/      # home, about, contact, auth (login/signup), lessons, profile, trainer, admin, notFound
│       ├── state/      # Jotai atoms (logged-in user, language)
│       └── types/      # shared TypeScript types
└── server/             # Express API
    └── src/
        ├── config/     # .env loading and MongoDB connection
        ├── controllers/# request handling per resource
        ├── middlewares/# authentication (JWT) and role authorization
        ├── models/     # Mongoose models: User, Lesson, Branch
        ├── routes/     # URL → controller mapping
        ├── services/   # business logic and database access
        ├── tests/      # unit tests (node:test)
        ├── utils/      # errors and input validation
        └── seed.ts     # fills the database with demo data
```

## Setup

### 1. Requirements

- Node.js 20 or newer
- A MongoDB database (local, or a free MongoDB Atlas cluster)
- An OpenWeatherMap API key (free) – only needed for the weather widget

### 2. Environment (one place)

All environment variables live in **one file at the project root**: `.env`

- Copy `.env.example` to `.env` and fill in your values.
- Do not commit `.env` (it is in `.gitignore`).
- The `dev` and `build` commands copy `.env` to the client so Vite can read it; the server reads the root `.env` directly.

| Variable | Used by | Description |
|---|---|---|
| `MONGO_URI` | server | MongoDB connection string |
| `PORT` | server | API port (default `3000`) |
| `JWT_SECRET` | server | Secret used to sign login tokens – use a long random value |
| `JWT_EXPIRES_IN` | server | How long a login stays valid (default `7d`) |
| `CLIENT_URL` | server | Client address(es) allowed to call the API, comma-separated (default `http://localhost:5173`) |
| `VITE_API_URL` | client | API address. Leave empty when the server also serves the client (`npm start`) |
| `VITE_WEATHER_API_KEY` | client | OpenWeatherMap API key |

### 3. Install

```bash
npm run install-all
```

### 4. Fill the database (seed)

Make sure `MONGO_URI` in `.env` points to your database, then:

```bash
npm run seed
```

**Warning:** this deletes all existing users, branches and lessons, then creates 12 branches, 5 admins, 18 trainers, 39 users and 314 lessons.
Lesson dates are relative to the moment you run the seed (5 months back to 5 months ahead), so run it again before a demo to refresh them. The data is the same on every run.
All seeded accounts use the password `123456`.

**Bulk demo data**

| Role | Emails |
|---|---|
| Admin | `admin1@gym.com` – `admin5@gym.com` |
| Trainer | `trainer1@gym.com` – `trainer15@gym.com` |
| User | `user1@gym.com` – `user30@gym.com` (odd numbers paid, even numbers not paid) |

**One account for each situation**

| Email | Role | What it shows |
|---|---|---|
| `trainer-demo@gym.com` | trainer | Every kind of lesson: full, 1 place left, empty, no participant limit, only the required details, later today, started 2 hours ago, at a branch without a map location |
| `trainer-past@gym.com` | trainer | Only past lessons (no upcoming) |
| `trainer-new@gym.com` | trainer | No lessons at all (empty trainer page) |
| `user-new@gym.com` | user | Just signed up: not paid, no lessons (empty lists and chart) |
| `user-past@gym.com` | user | Not paid, only past lessons, one per month (progress chart) |
| `user-upcoming@gym.com` | user | Paid, only upcoming lessons (one has 1 place left) |
| `user-full@gym.com` | user | Registered for a full lesson (can still cancel it), plus a lesson later today |
| `user-en@gym.com`, `user-he@gym.com`, `user-ar@gym.com`, `user-fr@gym.com`, `user-es@gym.com` | user | The interface opens in that language after login (Hebrew and Arabic right-to-left) |

Branches: 10 regular branches, **Eilat** without a map location (not shown on the map), and **Modiin** with no lessons.

## Run

### Development

```bash
npm run dev
```

Starts the API on http://localhost:3000 and the client on http://localhost:5173, both with auto-reload.

### Production

```bash
npm start
```

Builds the server and the client, then starts the server, which also serves the built client on the same address (http://localhost:3000).
When deploying to a host, set `CLIENT_URL` to the public address of the site and either set `VITE_API_URL` to the same address or leave it empty.

### Tests and lint

```bash
npm test        # server unit tests (validation, authentication, authorization, error handling, lesson privacy)
npm run lint    # ESLint on the client
```

## API reference

All request and response bodies are JSON. Protected routes need the header `Authorization: Bearer <token>`, which is returned by signup and login.

### Users – `/users`

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/users/signup` | public | Create an account (`name`, `email`, `password` – at least 6 characters). Always creates a regular user |
| POST | `/users/login` | public | Log in with `email` and `password`; returns `{ user, token }` |
| GET | `/users/me` | logged in | The current user |
| PUT | `/users/me` | logged in | Update own `name` / `email`; to change the password send `currentPassword` and `newPassword` |
| GET | `/users` | admin | All users with their lessons |
| GET | `/users/:id` | self or admin | One user with their lessons |
| POST | `/users/add-lesson` | user | Register for an upcoming lesson (`lessonId`); fails if it has started or is full |
| POST | `/users/remove-lesson` | logged in | Cancel a registration (`lessonId`) |
| PUT | `/users/:id/language` | self or admin | Save the preferred language (`en`, `he`, `ar`, `fr`, `es`) |
| PUT | `/users/:id` | admin | Update a user's `name`, `email`, `password` |
| PUT | `/users/:id/role` | admin | Change role (`user`, `trainer`, `admin`) |
| PUT | `/users/:id/paid` | admin | Mark as paid or not paid (`isPaid: true / false`) |
| DELETE | `/users/:id` | admin | Delete a user, their registrations, and any lessons they coach |

### Lessons – `/lessons`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/lessons` | public | All lessons with coach and branch. Student names and emails are included only for trainers and admins |
| GET | `/lessons/:id` | public | One lesson (same rule for student details) |
| POST | `/lessons` | trainer | Create a lesson; the trainer is always the coach |
| PUT | `/lessons/:id` | trainer (own lessons) | Update a lesson |
| DELETE | `/lessons/:id` | trainer (own lessons) | Delete a lesson and its registrations |

### Branches – `/branches`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/branches/public` | public | All branches (used by the map, contact page and lesson form) |
| GET | `/branches`, `/branches/:id` | admin | Branches with their lessons |
| POST | `/branches` | admin | Create a branch (`name`, `address`, `phone`, optional `latitude` / `longitude`) |
| PUT | `/branches/:id` | admin | Update a branch |
| DELETE | `/branches/:id` | admin | Delete a branch and all its lessons |

### Admin – `/admin`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/admin/dashboard` | admin | Totals and occupancy per branch, trainer and user |
