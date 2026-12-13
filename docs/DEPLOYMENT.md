# Deploying a Signal Clone demo

The [source repository](https://github.com/Shivam-creator7/signal-clone) is public. These instructions cover hosting the demo separately.

## Railway and Vercel

1. On Railway, use the repository root with one replica. The root Dockerfile copies only the backend application and its dependencies. Mount persistent storage at `/data` and set `DATABASE_URL=sqlite:////data/signal.db`. Set `ENVIRONMENT=production`, a private random `SECRET_KEY` of at least 32 bytes, and `FRONTEND_ORIGIN` to the exact HTTPS production origin of the Vercel app. Use no trailing slash. The Dockerfile seeds fictional accounts on first startup, then starts a single API worker on Railway's assigned port.
2. Generate a public Railway HTTPS domain and check `/health`. Set the Railway health check to that path.
3. On Vercel, select the Next.js framework and `frontend` root. Set `NEXT_PUBLIC_API_URL=same-origin`, `API_ORIGIN=https://YOUR-API-HOST` and `NEXT_PUBLIC_WS_URL=wss://YOUR-API-HOST/ws` before building. Replace both host placeholders with the Railway domain. Keep `NEXT_PUBLIC_DEMO_OTP=123456` consistent with the backend demo code.
4. Verify the production domain matches `FRONTEND_ORIGIN`. The frontend proxies HTTP API calls through its own origin for session cookies. WebSockets connect directly to Railway. Use the production domain for sign-in tests because arbitrary preview origins are intentionally excluded.
5. Connect both services to the repository's `main` branch for automatic deployments. Verify the deployed commit on each dashboard. Check login, refresh, messaging between two accounts and persistence after a backend restart.

### Railway infrastructure changes

After pushing the checked-out commit to `main`, run `python scripts/check_deployment.py --wait 240`. It compares the public login page's `X-Web-Revision` header and the healthy API's `revision` with local HEAD. A nonzero exit means at least one release could not be verified. Check the provider's deployment history for a missing trigger, skipped build or failure. A successful manual deploy alone does not test the GitHub integration.

If Railway shows **Auto deploy unavailable**, check that the [Railway GitHub App](https://github.com/apps/railway-app) has access to this repository. In the API service's source settings, choose **Refresh GitHub Repos**, retry loading branches and confirm that automatic deployments are enabled for `main`. Verify with the next push before triggering any manual deployment.

The production API uses the root Dockerfile and one replica. `.railway/railway.py` describes the existing 500 MB volume mounted at `/data`. Secrets and environment variables stay in Railway. The former `railway.json` has been retired.

Application pushes and infrastructure changes are separate. A Git push does not apply the Python infrastructure file. For infrastructure edits, use the linked Railway CLI in the repository root with a dedicated Python environment.

```powershell
python -m venv .railway/.venv
.\.railway\.venv\Scripts\Activate.ps1
python -m pip install -r .railway/requirements.txt
$env:PYTHONPATH = "$env:VIRTUAL_ENV\Lib\site-packages"
railway status
railway config plan --out .railway/review.plan
# Check the project, service, volume and mount before applying.
railway config apply --plan .railway/review.plan
railway config plan
```

Stop if the plan would detach the disk, replace the service, or remove variables. Confirm the API is healthy and existing conversations load after each rollout.

## Alternative single-host setup

Use one long-running API worker, a writable persistent local volume, and one Node.js web process. Place both behind a TLS reverse proxy on a single hostname. Avoid ephemeral/serverless SQLite storage. Use a separate demo database and synthetic numbers. Anyone who knows a number can sign in using the public mock code.

1. Copy the source to the host without local environment files, databases, test output, virtual environments or node_modules. Install Python 3.13 and Node 24. Run the services as a non-root user. Create a persistent directory such as `/srv/signal-data` writable by the API only.
2. Set the API environment below. Replace the example hostname and set `SECRET_KEY` in the host's secret store to a unique random value, at least 32 bytes. Generate it privately, for example with Python's `secrets.token_urlsafe(48)`. Keep it stable across restarts.
3. In `backend/` create a virtual environment, install `requirements.txt`, then run `python -m app.seed.seed_data` against the mounted volume. Start `python -m uvicorn app.main:app --host 127.0.0.1 --port 8011 --workers 1 --no-access-log`. Configure the process supervisor to restart on failure.
4. Set the web environment **before building**. In `frontend/` run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run build`, then `npm start -- --hostname 127.0.0.1`. Rebuild when public variables change.
5. Terminate HTTPS at the proxy. Route `/api/*`, `/ws` and `/health` to port 8011, and everything else to port 3011. Preserve the original host and Origin. Forward the WebSocket upgrade and allow an idle timeout longer than the 25-second heartbeat, for example 90 seconds. Keep query strings out of logs. Only trust forwarding headers from the proxy. Do not expose the two loopback ports publicly.
6. Check `/health` for a 200 response, then test registration and reload over HTTPS. Verify the refresh cookie is Secure and HttpOnly, WSS connects and a second profile receives direct and group messages. Remove a member, confirm access is denied and restart the API. Confirm the same history is still present. Validate the final public URL in a signed-out browser before submission.

### Backend environment

```dotenv
ENVIRONMENT=production
FRONTEND_ORIGIN=https://chat.example.com
DATABASE_URL=sqlite:////srv/signal-data/signal.db
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7
MOCK_OTP=123456
```

### Web environment

```dotenv
NEXT_PUBLIC_API_URL=https://chat.example.com
NEXT_PUBLIC_WS_URL=wss://chat.example.com/ws
NEXT_PUBLIC_DEMO_OTP=123456
```

No private keys, database URLs or real credentials belong in public variables. The demo code is deliberately public. Back up SQLite with its backup API before schema changes. Maintain only one API process because connected sockets and live presence are held in memory. Multiple processes would split delivery across independent connection registries.

For eventual submission, review `git status` and `git check-ignore` before publishing. Confirm the repository contains the two source directories and README and excludes secrets and personal data. Check both links from a separate session. Use synthetic data for the hosted demo.
