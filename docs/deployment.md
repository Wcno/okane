# Deployment

Okane runs in production on one Azure virtual machine with the same four
containers as `compose.yaml`, plus `price-refresher`. The course fixes the
containers, so the production system keeps the Compose topology instead of
splitting it across managed services: only `webapp` publishes a port, on
`127.0.0.1`, and `api-service` and both databases stay on internal networks
(ADR 0001).

## Infrastructure

| Item | Value |
|---|---|
| Subscription | Azure for Students |
| Resource group | `okane-rg` |
| Region | North Central US (`northcentralus`) |
| VM | `okane-vm`, `Standard_B2ats_v2` (2 vCPU, 1 GiB, x86-64), Ubuntu 24.04 LTS |
| Disk | 64 GB Premium SSD (P6) |
| Swap | 4 GB, `vm.swappiness=20` |
| Address | static public IP 52.159.112.185, `okane-utp.northcentralus.cloudapp.azure.com` |
| Domain | `okane.page`, registered at Name.com through the GitHub Student Developer Pack (first year free, expires 2027-11-30, automatic renewal off) |
| Open ports | 22 (SSH, keys only), 80 and 443 |
| TLS | Caddy on the host, certificates from Let's Encrypt |
| App directory | `/home/deploy/okane`, owned by the `deploy` user |

`Standard_B2ats_v2` is one of the sizes with 750 free hours a month in Azure
for Students; East US and Central US do not offer it to this subscription.
The VM is x86-64, so images built on GitHub-hosted runners run unchanged.

Caddy terminates TLS and forwards to `127.0.0.1:8000`. It passes `Host`,
sets `X-Forwarded-Proto` and `X-Forwarded-For` and replaces any value the
client sent, which is what `WEBAPP_HTTPS=true` requires. Do not add
`trusted_proxies`: Caddy would then keep addresses sent by the client, and the
attempt limits count by that address. `www.okane.page` and the Azure name
redirect permanently to `https://okane.page`.

```caddyfile
okane.page {
	encode zstd gzip
	reverse_proxy 127.0.0.1:8000
}

www.okane.page, okane-utp.northcentralus.cloudapp.azure.com {
	redir https://okane.page{uri} permanent
}
```

Over HTTPS, `webapp` sends `Strict-Transport-Security` for one year, without
subdomains: a browser that visited the site refuses plain HTTP during that
time. Every response also carries `Content-Security-Policy-Report-Only`
(`config/middleware.py`). It blocks nothing yet; the browser console names what
an enforced policy would block. Files under `/assets/` are cached as immutable,
since their names change with their content.

At Name.com, `okane.page` has an `A` record to 52.159.112.185 and `www` a
`CNAME` to `okane.page`. Caddy obtains and renews both certificates.

## Production configuration

`/home/deploy/okane/.env` was generated on the VM with `openssl rand -hex 32`
for every secret and is readable only by `deploy`. It differs from
`.env.example` in:

- `WEBAPP_ALLOWED_HOSTS=okane.page,localhost,127.0.0.1`,
  `WEBAPP_PUBLIC_ORIGIN=https://okane.page` and
  `EMAIL_FROM=Okane <no-reply@okane.page>`.
- `WEBAPP_HTTPS=true`.
- New random values for both Django secret keys, `INTERNAL_SERVICE_KEY` and both database passwords.
- The SMTP settings in [Email](#email).

Market data activation requires a provider key and permission for the intended
audience under the [provider's terms](https://twelvedata.com/terms). In the
server's protected environment file, set `QUOTES_PROVIDER=auto` and
`TWELVE_DATA_API_KEY`. Only `api-service` and `price-refresher` read the key.
Keep the public trial credential out of deployments. With no key, `auto`
uses the example catalog. Explicit `sample` stays offline even with a key.
Explicit `twelvedata` without a key can only find previously stored listings.

Before updating, back up both databases. Migrations `investments/0005` and
`0006` add refresh coordination, verification and shared credit accounting.
Old quotes cannot be authenticated retrospectively. They remain stored but
are excluded from valuations, so review historical changes in net worth and
returns. Transactions and manual prices keep their dates and ownership.

After updating, check the `price-refresher` logs for the number of updated,
skipped and failed instruments. For an eligible USD holding, check the
provider and market date in **Posiciones**. An already current close uses no
credit. See [ADR 0006](adr/0006-asset-search-provider.md) for timing and limits.

Change a value with `nano ~/okane/.env`, then run the `up` command below.

## Email

`webapp` sends password reset messages through [Resend](https://resend.com)
over SMTP. The free plan allows 3,000 messages a month and 100 a day. Azure
blocks outbound port 25, so the connection uses port 587 with STARTTLS:

```dotenv
EMAIL_HOST=smtp.resend.com
EMAIL_PORT=587
EMAIL_HOST_USER=resend
EMAIL_HOST_PASSWORD=<Resend API key>
EMAIL_USE_TLS=true
EMAIL_FROM=Okane <no-reply@okane.page>
```

The API key lives only in `/home/deploy/okane/.env`. `config/mail.py` gives
each connection a 10-second timeout. `users/recovery.py` logs a failed send
as `Could not send a password reset message.` with its traceback, and the
forgot-password page still gives its usual answer, so it does not reveal
which addresses have accounts. Search for that line with the `logs` command
below when a message never reaches Resend.

Resend verified `okane.page` through these records at Name.com:

| Type | Host | Answer | Purpose |
|---|---|---|---|
| `TXT` | `resend._domainkey` | `p=MIGfMA0…` (public key) | DKIM signature |
| `CNAME` | `send` | `send.forge.rmta.net` | return path; carries SPF and bounces |
| `CNAME` | `rsend` | `rsend.forge.rmta.net` | required by Resend's domain check |
| `TXT` | `_dmarc` | `v=DMARC1; p=none;` | DMARC, report only |

The full DKIM key is on the domain's page in the Resend dashboard; copy it
from there if the record is ever recreated. Once the domain has sent for a
few weeks without failures, `p=quarantine` makes spoofed mail less likely to
reach inboxes.

Check a delivery in Resend under **Emails**: each message shows its status
(Delivered, Bounced, Complained) and the recipient's server response. To
test end to end, request a link at `https://okane.page/forgot-password`;
the link expires in one hour and works once. The first messages from a new
domain may land in Spam until the domain builds a reputation.

Give the key sending access only, limited to `okane.page`. Rotate it by
creating a new one in Resend, replacing `EMAIL_HOST_PASSWORD` in `.env`,
running the `up` command below, sending a test message and then deleting
the old key. Without SSH access, read the key
with `read -s` in Cloud Shell and pass it through `az vm run-command`, so it
never appears in the shell history.

## Continuous deployment

`.github/workflows/deploy.yml` runs after CI succeeds on a push to `main`,
or by hand from the Actions tab:

1. `images` builds `webapp` and `api-service`, tags them with the commit and
   `latest`, and pushes them to `ghcr.io/wcno/okane-webapp` and
   `ghcr.io/wcno/okane-api-service`.
2. `deploy` connects to the VM as `deploy` and runs
   `scripts/deploy-remote.sh`. The job's short-lived `GITHUB_TOKEN` reads the
   private repository (`contents: read`) and the images (`packages: read`).
   The VM's `origin` uses HTTPS on github.com. Git receives the authorization
   header only for the fetch, without saving credentials in the checkout.
   The script checks out the same commit, pulls the images, restarts the stack
   with `compose.prod.yaml`, runs `scripts/smoke-test.sh` and removes images
   older than a week.
3. The job checks `https://<public host>/health` and `/api/health`.

It does nothing until a repository admin sets:

| Kind | Name | Value |
|---|---|---|
| Variable | `DEPLOY_ENABLED` | `true` |
| Variable | `DEPLOY_HOST` | `okane-utp.northcentralus.cloudapp.azure.com`, the SSH name |
| Variable | `DEPLOY_PUBLIC_HOST` | `okane.page`, checked after each deployment |
| Environment `production` secret | `DEPLOY_SSH_KEY` | private key whose public half is in `/home/deploy/.ssh/authorized_keys` |
| Environment `production` secret | `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan -t ed25519 <host>` |

Add required reviewers to the `production` environment to approve each
deployment by hand. Enable branch protection on `main` before enabling
deployment, so only reviewed changes reach production.

## Operating the VM

```bash
ssh deploy@okane-utp.northcentralus.cloudapp.azure.com
cd ~/okane
docker compose -f compose.yaml -f compose.prod.yaml ps
docker compose -f compose.yaml -f compose.prod.yaml logs --tail 100 webapp
OKANE_TAG=<sha> docker compose -f compose.yaml -f compose.prod.yaml up -d --no-build --wait
docker stats --no-stream
```

Without SSH access, `az vm run-command invoke -g okane-rg -n okane-vm
--command-id RunShellScript --scripts '...'` runs a command as root from
Azure Cloud Shell.

Roll back by reverting the commit on `main`, or by running the `up` command
above with an earlier commit as `OKANE_TAG`.

Back up both databases before risky changes:

```bash
docker compose exec -T webapp-db pg_dump -U okane_webapp okane_webapp | gzip > webapp-$(date +%F).sql.gz
docker compose exec -T api-db pg_dump -U okane_api okane_api | gzip > api-$(date +%F).sql.gz
```

## Cost

The domain costs nothing until 2027-11-30; renewing it costs USD 18.99 a
year and is manual. The free amounts of Azure for Students cover the VM (750 hours a month of
`B2ats_v2`) and the P6 disk for 12 months; the static IP and traffic draw on
the $100 credit. The subscription has a spending limit: when the credit or
the 12 months run out, Azure disables the resources instead of charging.
Check Cost Management monthly.

## Activación del catálogo y cierres diarios

Aplica las migraciones de ambos servicios. Sin clave, QUOTES_PROVIDER=auto ofrece el catálogo de ejemplo. Para probar con una clave personal utiliza un entorno privado. Antes de habilitar cotizaciones en una instalación compartida confirma que el contrato permita mostrarlas a sus usuarios.

Configura TWELVE_DATA_API_KEY solo en el entorno del servidor y usa QUOTES_PROVIDER=auto. Recrea api-service y price-refresher. Confirma que la búsqueda de NVDA devuelve catalog igual a twelvedata y comprueba el mercado y la fecha de cierre. Conserva el último precio conocido si el proveedor falla.

Respalda ambas bases antes de reasignar activos. Ejecuta `docker compose exec api-service python manage.py remap_sample_assets --dry-run`. Revisa los símbolos, los mercados y los conflictos. La consulta puede consumir créditos. La simulación no mueve datos financieros. Para aplicar un destino revisado añade `--symbol NVDA --apply` en lugar de `--dry-run`. En una colisión de precios manuales del mismo usuario y día se conserva el precio del destino. Los casos ambiguos quedan pendientes. Contrasta unidades, saldos y costos y repite la simulación. Si se registraron operaciones durante el proceso, revisa las que hayan quedado en el activo de origen y repite la reasignación cuando no haya escrituras concurrentes.

La primera actualización solicita hasta 260 barras diarias. Para ampliar o reponer la serie ejecuta `docker compose exec api-service python manage.py backfill_closes --symbol NVDA --outputsize 260`. Omite el símbolo para recorrer todas las posiciones abiertas. Si se agota la cuota, reanuda por símbolo tras su restablecimiento. El plan gratuito comparte la cuota entre búsquedas, botones y actualización automática.

## Internal market data

Set TWELVE_DATA_API_KEY in the production environment secrets only for an authorized internal deployment. Deploy forwards the key through SSH stdin to Compose. Recreating services outside Deploy requires the same environment. Set production variable LINK_SAMPLE_HOLDINGS=true for one deployment only, then remove it. The VM backs up both databases under the deploy home before running activate_market. Keep these private and apply the normal backup retention policy. The command checks exact symbol, market, currency and type and requires two verified closes. Existing destinations, manual assets and ambiguous listings require manual review. Check the aggregate counts in Deploy. No intraday data is requested.
