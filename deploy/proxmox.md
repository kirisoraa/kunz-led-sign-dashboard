# Install Kunz LED Studio in Proxmox VE

For a **new, dedicated, unprivileged Debian 13 LXC** using the Proxmox web UI and the container’s console. The app runs as a systemd service, not Docker. The server drives the sign even when nobody has the dashboard open.

**Scope:** Only create and configure the new `kunz-led` guest. Do not modify an existing guest, run installation commands on the Proxmox host, change host networking or firewall policy, or expose the app publicly. Everyone who can reach the app can edit or delete everything. Have the operator handle logins, passwords and MFA directly. Stop on unexpected errors or ambiguous choices and report what happened. Do not delete or recreate an existing guest to retry.

## 1. Confirm the plan and create the guest

1. In the Proxmox web UI, check the available node, storage and unused CT ID. Confirm with the operator which **trusted LAN bridge/VLAN** and IP configuration to use. The guest needs access to the sign at `10.5.40.63:80`, DNS, Debian packages, NodeSource, GitHub and npm. Never assign the sign's IP to the guest. Do not guess the subnet, gateway or an unused address. If a suitable guest already exists, stop and ask.
2. Select a storage supporting **Container template** → **CT Templates → Templates** and download the official Debian 13 standard template if needed.
3. Select **Create CT**. Use hostname `kunz-led`, the unused ID, **Unprivileged** on, nesting off. Have the operator enter the login password or configure their SSH key. Choose the Debian template and approved root disk storage. Allocate **8 GiB disk, 1 CPU core, 2 GiB RAM for the build, 512 MiB swap**. After verifying playback, 1 GiB RAM is normally sufficient.
4. Use the confirmed bridge, VLAN and reserved DHCP or approved static address. Keep existing security policy. Ensure only trusted clients can reach TCP 3000, including via IPv6 if applicable. If this cannot be confirmed, stop before starting the application. Review the summary and confirm with the operator before creating the CT.
5. Enable **Options → Start at boot** for this guest. Start it, select **kunz-led → Console**, and have the operator log in as root. Use the container console, not the node’s Shell. If pasting does not work, ask the operator to paste the commands there.

## 2. Verify the target before installing

Run each block separately, checking the result before continuing. All shell commands below belong **inside the new CT**.

```sh
hostname -s
systemd-detect-virt --container
cat /etc/os-release
ip -br address
ip route
```

Expect `kunz-led`, `lxc`, Debian 13 and the intended LAN address. If any differ, stop. Record the CT ID and IP.

## 3. Install Node.js 24 and the app

This uses the signed NodeSource Node 24 APT repository. If external APT repositories are not approved, ask for the site's supported Node 24 installation method. The bundled unit needs `/usr/bin/node`.

```sh
apt-get update && apt-get install -y ca-certificates curl gnupg git tzdata
curl -fsS --max-time 8 http://10.5.40.63/docs | grep -F 'POST /update'
```

The last command is a **read-only** sign check. Expect `POST /update`. If absent, check routing with the operator, without changing the sign or other guests.

```sh
install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o /tmp/nodesource.asc
gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg /tmp/nodesource.asc
chmod 0644 /etc/apt/keyrings/nodesource.gpg
echo 'deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main' > /etc/apt/sources.list.d/nodesource.list
apt-get update && apt-get install -y nodejs
/usr/bin/node -v
npm -v
```

Expect `v24.x` and a working npm. Build from the public repository as a non-root user. No GitHub token is needed. If the user, checkout or configuration already exists, stop rather than overwrite it.

```sh
useradd --system --user-group --home-dir /var/lib/kunz-led --create-home --shell /usr/sbin/nologin kunz-led
install -d -o kunz-led -g kunz-led /opt/kunz-led
cd /opt
runuser -u kunz-led -- git clone --branch main --single-branch https://github.com/kirisoraa/kunz-led-sign-dashboard.git /opt/kunz-led
cd /opt/kunz-led
runuser -u kunz-led -- git rev-parse --short HEAD
runuser -u kunz-led -- npm ci
runuser -u kunz-led -- npm run check
runuser -u kunz-led -- npm test
runuser -u kunz-led -- npm run build
runuser -u kunz-led -- npm prune --omit=dev
```

Expect no check errors, passing tests and `dist/index.html`. Record the commit. Leave the checkout and built files in place. The server runs the TypeScript files directly. Keep the service account's writable data separate from the installed code.

```sh
cd /opt/kunz-led
chown -R root:root /opt/kunz-led
install -m 0644 deploy/kunz-led.service /etc/systemd/system/kunz-led.service
install -m 0640 deploy/kunz-led.env.example /etc/kunz-led.env
systemctl daemon-reload
```

## 4. Start in simulator mode

**Leave `SIGN_URL` commented out.** The supplied environment listens on the LAN on port 3000, uses `Asia/Jerusalem` and sets output intensity to 25%.

```sh
systemctl enable --now kunz-led
systemctl is-enabled kunz-led
systemctl is-active kunz-led
journalctl -u kunz-led -n 20 --no-pager
curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:3000/api/state | node -p 'const s=JSON.parse(require("fs").readFileSync(0)); ({clips:s.order.length,mirror:s.mirror})'
```

Expect `enabled`, `active`, a simulator log entry and, on a fresh database, five queued clips and `mirror: true`. Open `http://<CT-IP>:3000` in Chrome using the actual address. Verify the **Simulator** label, live preview and advancing playhead. If the browser cannot reach it, report the failed check; do not disable firewalls or create a public tunnel.

**Pause for the operator here.** Report the CT ID, IP, dashboard URL, commit and test results. Ask whether to migrate the existing laptop library or start with the five starter clips. The Git checkout does not include the laptop’s database. Do not enable live mode until the operator explicitly confirms that the old playback process has stopped. Closing a browser tab does not stop it.

## 5. Optional: transfer existing work

If the operator wants the old library, stop the guest service with `systemctl stop kunz-led`. Have the operator stop the laptop playback server and transfer a consistent backup of the laptop project's `data/` directory to the guest using an approved private transfer method. Never put the database in Git or a public file share. Back up the guest’s `/var/lib/kunz-led` first and replace `kunz.sqlite` and any matching `-wal`/`-shm` files **as a set**, not mixed with the guest database. Do not overwrite unrelated files. If file transfer isn't available in the browser, wait for the operator to handle it.

```sh
chown kunz-led:kunz-led /var/lib/kunz-led/kunz.sqlite*
systemctl start kunz-led
```

Verify the expected clips in simulator mode. Keep the old copy until the operator has verified the sign.

## 6. Switch the door to the new server

Only after explicit approval and confirmation that the previous controller has stopped, use the console editor to uncomment `SIGN_URL=http://10.5.40.63` in `/etc/kunz-led.env`, or use the exact replacement below on the supplied template. **This will change the physical sign.**

```sh
grep -Fx '# SIGN_URL=http://10.5.40.63' /etc/kunz-led.env
cp -p /etc/kunz-led.env /etc/kunz-led.env.simulator
perl -pi -e 's/^# SIGN_URL=/SIGN_URL=/' /etc/kunz-led.env
grep -Fx 'SIGN_URL=http://10.5.40.63' /etc/kunz-led.env
systemctl restart kunz-led
systemctl is-active kunz-led
journalctl -u kunz-led -n 20 --no-pager
```

Refresh the dashboard. Verify **Sign online**, **Mirror sign** enabled and advancing playback. Ask the operator to confirm the door image is readable. Do not claim physical verification from the API status alone. Report the URL, CT ID, service name, database path and any outstanding issues.

**Rollback if the handoff fails:** restore simulator mode before allowing the old server to resume. Do not delete the CT or its database.

```sh
cp -p /etc/kunz-led.env.simulator /etc/kunz-led.env
systemctl restart kunz-led
```

Confirm **Simulator** in the browser. The sign may hold the last image until another controller takes over.
