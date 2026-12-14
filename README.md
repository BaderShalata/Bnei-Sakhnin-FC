# Bnei Sakhnin FC — club website and mobile app

This repository holds both of the club's software projects:

| Where         | What                                                                              |
| ------------- | --------------------------------------------------------------------------------- |
| the root      | The club website (sakhninfc.com): Next.js, its own admin, Prisma, PostgreSQL      |
| `mobile-app/` | The mobile platform: API, admin dashboard, Flutter apps — see its own `README.md` |

`mobile-app/` came from TarekZSh/Bnei-Sakhnin-App on 2026-12-13 with its full history. Its
API takes match data from the website's database, read-only (ADR-017 in
`mobile-app/docs/ARCHITECTURE.md`), and the website tells it when that data changed
(`src/custom_services/appSignal.ts`, ADR-018). Its checks run in the **Mobile app CI** and
**Mobile app security** workflows, only when something under `mobile-app/` changes; the
website deploy below never uploads anything from it.

## The website

Source of the club website (sakhninfc.com): a Next.js App Router site with its own admin
dashboard, Prisma, and PostgreSQL.

This repository mirrors the folders that can be edited on the production server over SFTP.
The paths here are the paths on the server.

| Folder     | What it holds                                                       |
| ---------- | ------------------------------------------------------------------- |
| `src/`     | The app: pages (`app/[lng]`), API routes (`app/api`), admin, i18n   |
| `prisma/`  | `schema.prisma`, migrations, seeders                                |
| `public/`  | Static assets, brand images, financial report PDFs                  |
| `storage/` | On the server only: uploaded match photos. Not tracked in git       |

**Not included:** the project root on the server (`package.json`, `next.config.*`, `.env`,
lockfile) is outside the SFTP folders, so it isn't here. You can't build this repository on
its own until those files are added.

### Deploying

GitHub is the source of truth. Every push to `main` that touches `src/`, `public/` or
`prisma/` is uploaded to the live server by the **Deploy** workflow
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)):

- The `live` tag marks the commit the server holds. A deploy uploads only the files changed
  since then, deletes the files removed, and moves the tag.
- It never touches `storage/`, the photos uploaded through the website.
- **It refuses, and uploads nothing, if any of those files was edited on the server** since
  the last deploy, so a change made there is never overwritten unseen.
- Run it by hand from the Actions tab with *dry run* to see what it would do.

**When visitors see a change:** files in `public/` are served as soon as they are uploaded.
Changes to `src/` and `prisma/` appear when the server rebuilds the site (`next build` and
a restart). The SFTP account cannot run commands, so that step belongs to whoever runs the
server until it is automated there.

**Don't edit files on the server directly.** Once a day, the **Check the server** workflow
compares the server with the `live` tag. If anything was changed there, it commits the
server's version to the `server-changes` branch and the run fails (GitHub emails the repo
owner). Merge or discard that branch, then deploy again.

Both workflows need four repository secrets: `SFTP_HOST`, `SFTP_PORT`, `SFTP_USER` and
`SFTP_PASSWORD`. The server's SSH host key is pinned in
[`deploy/known_hosts`](deploy/known_hosts), so the upload refuses an impostor server.

### Connecting

Ask the club for the host, port, user and password. Never commit them.

- **Files:** SFTP to the server (SFTP only, no shell).
- **Database:** PostgreSQL `sakhninfc`, reachable only through an SSH tunnel. Keep this
  running in a terminal:

  ```bash
  ssh -N -p <port> -L 127.0.0.1:15432:127.0.0.1:5432 <user>@<host>
  ```

  Then connect DBeaver or pgAdmin to `127.0.0.1:15432`.

This is the live website's data. The account can read and write every table, so test
changes on a copy first.

### Environment variables the code reads

`DATABASE_URL`, `JWT_SECRET`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS`,
`JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_BASE_BACKEND_API`, `NEXT_PUBLIC_SOCKET_IO_URL`, `BAMBOO_API_IID`,
`BAMBOO_STAGE`, `BAMBOO_TOURNAMENT_ID`, `FAV_TEAM_ID`, `SEASON_START_MONTH`,
`MATCH_PHOTOS_DIR`, `LOG_LEVEL`, `CRON_SECRET`.

`CRON_SECRET` guards the sync URLs `/api/cron/bamboo/{rounds,standings,stats}` and
`/api/manual/bamboo/stats`: a caller must send `Authorization: Bearer <CRON_SECRET>`, and
without the variable they answer 503. The site keeps itself up to date without them: the
timer-based sync in `src/custom_services/bambooAutoSync.ts` does not use these URLs.
