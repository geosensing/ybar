# ybar: post field visits, let workers claim them, collect notes and photos

[![CI](https://github.com/geosensing/ybar/actions/workflows/ci.yml/badge.svg)](https://github.com/geosensing/ybar/actions/workflows/ci.yml)
[![Docs](https://github.com/geosensing/ybar/actions/workflows/docs.yml/badge.svg)](https://geosensing.github.io/ybar/)

ybar helps a research team collect observations at the places it has chosen to study. An administrator posts a list of field visits. Workers claim visits on their phones, follow the instructions, and submit notes, photos, or video. The administrator can see which sites still need a visit, inspect each submission, and record what each worker is owed.

Suppose you want to estimate the share of people on Delhi streets who are women. If volunteers photograph streets on their usual routes, some neighborhoods or times of day may barely appear in the data. You can sample streets and times in advance, give workers the same instructions about where to stand and which direction to face, and use ybar to track what comes back. Your choice of sites and how you handle missed visits determine what you can infer about Delhi. People or software can code the photos afterward. [Delhi study](https://github.com/geosensing/mw_survey_delhi) · [Street sampling](https://github.com/geosensing/geo-sampling) · [Route planning](https://github.com/geosensing/allocator)

The same workflow supports road-condition photos at sampled intersections, bird counts on repeat visits, or readings from an external air-quality meter. Give each site and observation time its own task.

[Field and deployment guide](https://geosensing.github.io/ybar/) · [Source code](https://github.com/geosensing/ybar)

## Run a field study

Create a job in **Jobs → Create Job** and set its dates, pay per visit, and maximum visits per worker. Open the job and select **Upload CSV**. Each row is one visit. To observe the same location twice, give it two rows. For example:

```csv
title,latitude,longitude,location_name,date,start_time,end_time,description
Stop 1,28.60000,77.21000,North entrance,2027-01-12,09:00,09:15,Record the meter reading in dBA and photograph the display. Use Delhi local time.
Stop 2,28.60001,77.21000,South entrance,2027-01-12,09:15,09:30,Record the meter reading in dBA and photograph the display. Use Delhi local time.
```

Latitude and longitude are required. Give times in the study’s local time and include the time zone in the instructions. Check how many visits the importer created. If it skipped invalid rows, correct and upload only those rows. Uploading the entire file again duplicates the visits.

On Android, open the team’s HTTPS site in Chrome and choose **Add to home screen → Install**. Sign in, claim a visit under **Browse Jobs**, and open it in **My Tasks**. Enter the observation and attach up to ten JPEG, PNG, GIF, MP4, MOV, or AVI files, up to 10 MiB each. Stay online until the task shows **submitted**. Closing the page discards an unsent note.

In **Review Tasks**, inspect the note and attachments, then approve or reject the submission. Approval creates a pending payment and credits the worker’s points. Pay the worker through your payment service and select **Payments → Mark Paid** in ybar.

For a noise survey, a worker can type an external meter reading and photograph the display. The app does not capture audio or verify the worker’s location. The coordinates describe the assigned site. The server checks job dates when workers claim visits, but it currently accepts a submission on an existing claim after the job closes.

## Deploy

From the repository root, build the image and generate a signing key. Keep the key in the deployment's secret store across restarts. Changing it signs everyone out.

```sh
docker build -t ybar:local .
export JWT_SECRET="$(openssl rand -hex 32)"
docker volume create ybar-data
docker run -d --name ybar --restart unless-stopped \
  -p 127.0.0.1:3001:3001 -e JWT_SECRET \
  -v ybar-data:/var/lib/ybar ybar:local
curl --fail --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:3001/api/health
```

The database initializes on startup. Use one app instance per volume. Back up SQLite and the upload directory together while the app is stopped. Before reusing an existing deployment, back it up, retire any seeded demo accounts, review administrator assignments, and rotate the signing key. This release migrates the web app's SQLite database.

Create each account on the server. The command reads its password from standard input and refuses a duplicate email. For example, use Bash to create an administrator.

```bash
read -rsp 'New admin password: ' password && echo
printf '%s' "$password" | docker exec -i ybar node dist/db/create-user.js admin admin@example.org 'Field Supervisor'
unset password
```

Use `worker` as the first argument for a fieldworker. The public registration API also creates worker accounts. Existing user roles, passwords, and records persist across image upgrades.

Earlier commits contain a historical database dump with email addresses and password hashes. Rotate any affected credentials still in use.

Point a domain you control at the server and terminate HTTPS at a reverse proxy. For a Caddy instance running on that host, this Caddyfile serves both the site and API. Substitute your domain and allow inbound ports 80 and 443.

```caddyfile
field.example.org {
    reverse_proxy 127.0.0.1:3001
}
```

Keep port 3001 bound to loopback. Login throttling uses the connecting IP. Behind a reverse proxy, set `TRUST_PROXY` to its exact address or trusted subnet after confirming clients cannot connect directly or supply their own forwarded addresses.

Before fieldwork, test installation, photo selection, and submission on a handset using the actual HTTPS domain. Automated Android checks use Chromium with a Pixel 7 profile.

The browser authenticates with an HTTP-only session cookie. API clients can send the token from `POST /api/auth/login` in an `Authorization: Bearer <token>` header. Only the task owner and administrators can retrieve uploaded media through `GET /api/tasks/files/:id`. [API routes](https://github.com/geosensing/ybar/tree/master/backend/src/routes)

## Develop and test

Use Node 24 with npm. From the repository root, start the backend with a fresh development database.

```sh
cd backend
npm ci
export JWT_SECRET="$(openssl rand -hex 32)"
export YBAR_DEMO_ADMIN_PASSWORD="$(openssl rand -hex 24)"
export YBAR_DEMO_WORKER_PASSWORD="$(openssl rand -hex 24)"
npm run migrate
YBAR_DEMO=1 npm run seed
npm run dev
```

Use the seed command once on a fresh, disposable database. It creates sample jobs, an administrator (`admin@example.test`), and two workers (`worker1@example.test` and `worker2@example.test`). Sign in with the corresponding demo password from the setup shell. The production seed guard rejects this command. A production deployment starts with an empty database and uses the account creation command.

From the repository root in a second terminal, start the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Visit `http://localhost:3000`. Vite proxies API calls to the backend. To try installation and the offline page, build with `npm run build` in both package directories, then use `npm start` in the backend and visit `http://127.0.0.1:3001`. A phone needs a reachable HTTPS address.

The backend loads `.env` from its working directory. Set `DATABASE_PATH` and `UPLOADS_DIR` to override `backend/data/ybar.db` and `backend/uploads`. The backend listens on loopback by default. `HOST` and `PORT` override its listener. Files are retrieved through the authenticated `GET /api/tasks/files/:id` endpoint.

Run `make ci-docker` from the repository root to build the application, audit the locked dependencies, and run the backend and browser tests against a disposable database. The [field-plan test](https://github.com/geosensing/ybar/blob/master/frontend/e2e/field-plan.spec.ts) imports 1,000 visits, compares the stored coordinates and times with the plan, and checks that a worker with a ten-visit limit cannot claim an eleventh. The [Android test](https://github.com/geosensing/ybar/blob/master/frontend/e2e/android.spec.ts) follows an uploaded photo and video through review and payment.

To test the outstanding requirements, build both packages, install Playwright Chromium in `frontend/`, and run `npm run test:prd` there. The command reports failures for offline draft recovery, audio upload, and claim expiry. [Requirements tests](https://github.com/geosensing/ybar/blob/master/frontend/e2e/full-prd.spec.ts)

GitHub Actions tests pushes and pull requests, then builds and starts the production container. A successful `v*` tag publishes the tested image to `ghcr.io/geosensing/ybar:<tag>`. [CI and release workflow](https://github.com/geosensing/ybar/blob/master/.github/workflows/ci.yml)

## License

The authors' changes are released under the MIT License. Third-party components retain their respective licenses. [MIT License](https://opensource.org/licenses/MIT)
