# Michlala Leminhal

## Environment (one place)

All environment variables live in **one file at the project root**: `.env`

- Copy `.env.example` to `.env` and fill in your values.
- Do not commit `.env` (it is in `.gitignore`).
- The `dev` command copies `.env` to the client so Vite can read it; the server reads from the root `.env` directly.

## Run the project

From the project root:

```bash
# Install dependencies (first time only)
npm install
npm install --prefix client
npm install --prefix server

# Run both client and server (one command)
npm run dev
```

This will start the API server and the Vite dev client. Use `npm run build` to build for production.

## Fill the database (seed)

Make sure MongoDB is running and `MONGO_URI` in `.env` points to it, then from the project root:

```bash
npm run seed
```

**Warning:** this deletes all existing users, branches and lessons, then creates 10 branches, 5 admins, 15 trainers, 30 users and 300 lessons.
All seeded accounts use the password `123456`: `admin1@gym.com`–`admin5@gym.com`, `trainer1@gym.com`–`trainer15@gym.com`, `user1@gym.com`–`user30@gym.com`.
