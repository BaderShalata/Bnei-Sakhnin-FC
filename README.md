# Bnei Sakhnin FC — club website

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

## Connecting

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

## Environment variables the code reads

`DATABASE_URL`, `JWT_SECRET`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS`,
`JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_BASE_BACKEND_API`, `NEXT_PUBLIC_SOCKET_IO_URL`, `BAMBOO_API_IID`,
`BAMBOO_STAGE`, `BAMBOO_TOURNAMENT_ID`, `FAV_TEAM_ID`, `SEASON_START_MONTH`,
`MATCH_PHOTOS_DIR`, `LOG_LEVEL`.
