# Local development

Use a current Node 24 LTS installation with npm. From the repository root:

```sh
cd ybar-web/backend
npm ci
export JWT_SECRET="$(openssl rand -hex 32)"
export YBAR_DEMO_ADMIN_PASSWORD="$(openssl rand -hex 24)"
export YBAR_DEMO_WORKER_PASSWORD="$(openssl rand -hex 24)"
npm run migrate
YBAR_DEMO=1 npm run seed
npm run dev
```

Use the seed command once on a fresh, disposable database. It creates sample jobs, an administrator (`admin@example.test`), and two workers (`worker1@example.test` and `worker2@example.test`). Sign in with the corresponding demo password from the setup shell. The production seed guard rejects this command. A production deployment starts with an empty database and uses the account creation command.

In a second terminal:

```sh
cd ybar-web/frontend
npm ci
npm run dev
```

Visit `http://localhost:3000`. Vite proxies API calls to the backend. To try installation and the offline page, build with `npm run build` in both package directories, then use `npm start` in the backend and visit `http://127.0.0.1:3001`. A phone needs a reachable HTTPS address.

The backend loads `.env` from its working directory. Set `DATABASE_PATH` and `UPLOADS_DIR` to override `backend/data/ybar.db` and `backend/uploads`. The backend listens on loopback by default. `HOST` and `PORT` override its listener. Files are retrieved through the authenticated `GET /api/tasks/files/:id` endpoint.

[Deployment and account provisioning](README.md) · [Tests](TESTING.md)
