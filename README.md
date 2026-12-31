# Sahajometer

A live self-reflection quiz for a full hall. People answer on their phones, the big
screen shows the hall's percentages at the end, and each phone shows that person's
own result. There is no score and no ranking. Built with Express, Prisma/PostgreSQL,
React and Socket.IO.

## Running the show

Before the day:

1. Create the event and add the questions. A letter means the same state in every
   question: A red, B green, C yellow, D orange.
2. If a question says its photo is heavy, choose the photo again. The form makes it small.
3. Rehearse with a few phones, then press **Clear people and answers**.

On the day, open the event ten minutes early (a server that went to sleep needs a
minute to wake up), press **Open the big screen** and let people scan the code.
A presenter clicker runs everything else:

| Key | What it does |
| --- | --- |
| Page Down, right arrow, space | The next step: start, lock the answers, next question, the hall's result |
| Page Up, left arrow | Back to the previous question, still locked |
| F | Full screen |
| R | Loads the final result again if the internet dropped |

- A question with a timer locks itself at zero.
- No result is on the big screen or on a phone before the end. How many have answered
  stands next to the controls while a question is open. The controls fade when the mouse
  rests, and a clicker never brings them back.
- The event page can be open on a second device. Its big screen follows the first one
  and can drive the show too.
- **Download report** holds every person's answers with their name, so do not tell the
  hall that nobody can see them.

An admin adds hosts on the **Hosts** page and can deactivate one there. That host is signed
out at once and cannot sign in. Their events stay, and the admin can run them.

## Setup

### Server

```bash
cd server
cp .env.example .env
# Fill DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, FRONTEND_URL
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Server defaults to `http://localhost:5000`.

On first boot, if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set and that user does not exist, an ADMIN account is created. Without them a development server creates `admin@admin.com` with `password123`. A server with `NODE_ENV=production` never does, so set both there.

### Client

```bash
cd client
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

Client defaults to Vite `http://localhost:5173` and talks to `http://localhost:5000`.

## Environment

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | server | PostgreSQL connection string |
| `JWT_SECRET` | server | Required in production |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | server | Bootstrap the first admin |
| `FRONTEND_URL` | server | CORS origin (default `http://localhost:5173`) |
| `PORT` | server | API port (default `5000`) |
| `NODE_ENV` | server | Set to `production` on a deployed server |
| `TRUST_PROXY` | server | Proxy hops to trust; only set when behind a reverse proxy |
| `JOIN_RATE_LIMIT_PER_MINUTE` | server | Per-IP cap on joins (default 5000, because a hall shares one address) |
| `DB_POOL_MAX` | server | Postgres pool size (default 20) |
| `REDIS_URL` | server | Required to run more than one instance |
| `VITE_API_URL` | client | API + Socket.IO base URL |

Do not run `prisma db push --accept-data-loss` in production. Use `npm run db:migrate` after generating migrations.

## Operational notes

### Live state

The `Event` row is the only record of what is on: which question, since when, and
whether its answers are locked (no start time). A restart or a crash changes nothing,
and phones and host screens come back by themselves.

### Redis and running more than one instance

`REDIS_URL` decides how many instances you can run:

- **Set**: Socket.IO uses the Redis adapter, so a message from one instance reaches the
  phones on another, and the rate limiter is shared. Several instances are safe.
- **Unset**: run **exactly one instance** and do not deploy while an event is live,
  because a rolling deploy briefly runs two. One instance is enough for a hall of 1000.

Deploy the server and the client together. They speak the same version of the live messages.

### Shutdown

Answers wait in memory for up to a second while a show is on. The server writes them on
`SIGTERM`/`SIGINT`, so give it a few seconds to exit rather than killing it outright.

### Participant names

Two people can have the same name. A person is a `joinToken` in their browser, so joining
again from the same browser brings back the same person and their answers.
