# Deploying cho9chmen.tech

One branch, `main`. Every push to `main` runs CI, then deploys if CI passes
(`.github/workflows/deploy.yml`). Same pattern as tout-est-casa, without the
preprod/production branches.

The server (`ssh sbh`, 162.19.25.75) also hosts other sites. Cho9chmen is kept
apart from them on every axis:

| | Cho9chmen | Other sites on the box |
|---|---|---|
| Linux user | `cho9chmen` (no sudo), checkout in `/home/cho9chmen/app` | `ubuntu` |
| PM2 | its own daemon (user `cho9chmen`): `cho9chmen-api`, `cho9chmen-web` | `ubuntu`'s PM2 |
| App ports | API `3110`, web `4110` | 3000, 3001, 4000, 4001 |
| Docker | project `cho9chmen-prod`: Postgres `5442`, Redis `6390`, MinIO `9010`/`9011`, Mailpit `1035`/`8035` (all `127.0.0.1`) | 5432/5433, 6379/6380, 9000–9003, 1025/8025 |
| Nginx | `cho9chmen.tech`, `www.`, `api.`, `s3.`, `smtp.dev.` vhosts | their own vhosts |

The eval/demo phishing test pages (`eval/demo`) are **never** deployed (hackathon rule).

## Day to day

```bash
git push origin main        # CI → deploy → health check, in Actions
```

On the server, as `cho9chmen` (`ssh sbh`, then `sudo -iu cho9chmen`):

```bash
pm2 ls                       # only Cho9chmen's processes
pm2 logs cho9chmen-api
cd ~/app && git fetch origin main && git reset --hard origin/main && ./scripts/deploy/deploy.sh   # manual deploy
```

Mail (backoffice 2FA codes, security-team alerts) goes to Mailpit, never to real inboxes:
https://smtp.dev.cho9chmen.tech (login = `MAILPIT_UI_AUTH` in `backend/.env.docker.prod`). MinIO console: `ssh -L 9011:127.0.0.1:9011 sbh`.

Rollback: revert the commit on `main` and push. The deployed commits are listed in
`~/app/logs/.deploy-history`.

## One-time setup (as `ubuntu`, with sudo)

**0. DNS.** `api` and `s3` point to 162.19.25.75 (DNS only). `cho9chmen.tech` and `www`
are proxied by Cloudflare: set SSL/TLS mode to **Full (strict)** and point both
records to 162.19.25.75 before running certbot.

**1. User and checkout**

```bash
sudo adduser --disabled-password --gecos "" cho9chmen
sudo -iu cho9chmen
ssh-keygen -t ed25519 -N "" -f ~/.ssh/github_read -C "cho9chmen-server-read"
cat ~/.ssh/github_read.pub   # GitHub → repo → Settings → Deploy keys (read-only)
cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/github_read
  IdentitiesOnly yes
EOF
git clone git@github.com:Zanned-Amir/cho9chmen-identity-guard.git ~/app
mkdir -p ~/app/logs
exit
```

**2. Environment files** (as `cho9chmen`, `chmod 600` each):

- `~/app/backend/.env.docker.prod` from `scripts/deploy/env/docker.env.prod.example`
- `~/app/backend/.env` from `backend/.env.dev` + `scripts/deploy/env/backend.env.prod.example`
  (passwords must match the Docker file; rotate every secret; set `ANTHROPIC_API_KEY`)
- `~/app/frontend/.env` from `scripts/deploy/env/frontend.env.prod.example`

**3. Docker stack** (as `ubuntu`; `cho9chmen` is deliberately not in the `docker` group)

```bash
cd /home/cho9chmen/app/backend
sudo docker compose -p cho9chmen-prod --env-file .env.docker.prod \
  -f docker-compose.prod.yml -f docker-compose.mailcatcher.yml up -d
# bucket (values from .env.docker.prod)
sudo docker exec cho9chmen-prod-minio-1 sh -c \
  'mc alias set local http://localhost:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" && mc mb -p local/cho9chmen'
```

**4. First deploy and PM2 at boot**

```bash
sudo -iu cho9chmen bash -c 'cd ~/app && ./scripts/deploy/deploy.sh'
sudo env PATH="$PATH:/usr/bin" pm2 startup systemd -u cho9chmen --hp /home/cho9chmen
```

**5. Nginx and TLS**

```bash
cd /home/cho9chmen/app/scripts/deploy/nginx
for f in cho9chmen.tech api.cho9chmen.tech s3.cho9chmen.tech smtp.dev.cho9chmen.tech; do
  sudo cp "$f.conf" /etc/nginx/sites-available/ && sudo ln -sf "/etc/nginx/sites-available/$f.conf" /etc/nginx/sites-enabled/
done
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d cho9chmen.tech -d www.cho9chmen.tech -d api.cho9chmen.tech -d s3.cho9chmen.tech
sudo certbot --nginx --cert-name smtp.dev.cho9chmen.tech -d smtp.dev.cho9chmen.tech
```

**6. GitHub Actions access**

```bash
ssh-keygen -t ed25519 -N "" -f gh_deploy -C github-deploy-cho9chmen   # on your machine
# On the server, one line in /home/cho9chmen/.ssh/authorized_keys:
#   command="/home/cho9chmen/app/scripts/deploy/gh-deploy",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty <contents of gh_deploy.pub>
ssh-keyscan -t ed25519 162.19.25.75    # → DEPLOY_KNOWN_HOSTS
```

GitHub → Settings → Environments → `production` (deployment branch: `main`):
`DEPLOY_HOST=162.19.25.75`, `DEPLOY_USER=cho9chmen`, `DEPLOY_SSH_KEY` (private `gh_deploy`),
`DEPLOY_KNOWN_HOSTS`. Then delete the local `gh_deploy` files.

**7. Staff account.** The seed's demo users are test-only and skipped in production.
Create an account through the API (the web app has no sign-up page), then give it super_admin:

```bash
curl -s https://api.cho9chmen.tech/api/auth/h/register -H 'content-type: application/json' \
  -d '{"email":"<your email>","password":"<strong password>","full_name":"<name>"}'

sudo docker exec -it cho9chmen-prod-database-1 psql -U cho9chmen -d cho9chmen -c \
 "INSERT INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u, roles r
  WHERE u.email = '<your email>' AND r.name = 'super_admin' ON CONFLICT DO NOTHING;"
```
