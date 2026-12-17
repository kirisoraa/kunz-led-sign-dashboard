# Kunz LED Studio on Proxmox VE

Use this procedure to install the server in a new Debian 13 LXC container. For an existing installation, see [Update the application](#update-the-application).

**CAUTION:** Run the shell commands in the container. Do not run them on the Proxmox host.

## Create the container

1. Select the node and storage in Proxmox VE.
2. Download the Debian 13 standard template from **CT Templates** if necessary.
3. Select **Create CT**.
4. Enter the settings in the table.
5. Set a root password or add an SSH public key.
6. Check the configuration before you create the container.
7. Enable **Options → Start at boot**.
8. Start the container.
9. Open **kunz-led → Console**.
10. Log in as `root`.

| Setting | Value |
| --- | --- |
| CT ID | An unused ID |
| Hostname | `kunz-led` |
| Template | Debian 13 standard |
| Unprivileged container | Yes |
| Nesting | No |
| CPU | 1 core |
| RAM | 2 GiB for the build. After the build, 1 GiB is usually sufficient. |
| Swap | 512 MiB |
| Disk | 8 GiB |
| Network | A static address or DHCP reservation on the trusted LAN |

The container needs DNS and access to Debian, NodeSource, GitHub and npm. It must also reach the sign on TCP port 80. The example sign address is `10.5.40.63`. Do not assign this address to the container.

**CAUTION:** The dashboard has no authentication. Restrict TCP port 3000 to trusted clients on IPv4 and IPv6.

## Check the container

Run each command in sequence. If a command fails, correct the problem before you continue.

```sh
hostname -s
systemd-detect-virt --container
cat /etc/os-release
ip -br address
ip route
```

Check for `kunz-led`, `lxc`, Debian 13 and the correct IP address. Record the container ID and IP address.

## Install Node.js 24

1. Install the required packages:

   ```sh
   apt-get update
   apt-get install -y ca-certificates curl gnupg git tzdata
   ```

2. Check the connection to the sign:

   ```sh
   curl -fsS --max-time 8 http://10.5.40.63/docs | grep -F 'POST /update'
   ```

   The output must include `POST /update`. This check does not change the display.

3. Add the NodeSource repository if your site permits external APT repositories:

   ```sh
   install -d -m 0755 /etc/apt/keyrings
   curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o /tmp/nodesource.asc
   gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg /tmp/nodesource.asc
   chmod 0644 /etc/apt/keyrings/nodesource.gpg
   echo 'deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main' > /etc/apt/sources.list.d/nodesource.list
   apt-get update
   apt-get install -y nodejs
   ```

   Otherwise, use the approved method at your site to install Node.js 24 and npm.

4. Check the installation:

   ```sh
   /usr/bin/node -v
   npm -v
   ```

   The service uses `/usr/bin/node`. Check that the version starts with `v24.`.

## Install the application

Do not overwrite an existing account, installation or configuration file.

1. Create the service account and the application directory:

   ```sh
   useradd --system --user-group --home-dir /var/lib/kunz-led --create-home --shell /usr/sbin/nologin kunz-led
   install -d -o kunz-led -g kunz-led /opt/kunz-led
   ```

2. Get the source files:

   ```sh
   cd /opt
   runuser -u kunz-led -- git clone --branch main --single-branch https://github.com/kirisoraa/kunz-led-sign-dashboard.git /opt/kunz-led
   cd /opt/kunz-led
   runuser -u kunz-led -- git rev-parse --short HEAD
   ```

3. Install the dependencies and run the tests:

   ```sh
   runuser -u kunz-led -- npm ci
   runuser -u kunz-led -- npm run check
   runuser -u kunz-led -- npm test
   ```

4. If the tests pass, build the application:

   ```sh
   runuser -u kunz-led -- npm run build
   test -f dist/index.html
   runuser -u kunz-led -- npm prune --omit=dev
   ```

5. Install the service and its configuration file:

   ```sh
   chown -R root:root /opt/kunz-led
   install -m 0644 deploy/kunz-led.service /etc/systemd/system/kunz-led.service
   install -m 0640 deploy/kunz-led.env.example /etc/kunz-led.env
   systemctl daemon-reload
   ```

The service reads the application from `/opt/kunz-led`. It writes the database to `/var/lib/kunz-led`. Keep the TypeScript source files in the application directory.

## Test the simulator

1. Keep the `#` before `SIGN_URL` in `/etc/kunz-led.env`.
2. Start the service:

   ```sh
   systemctl enable --now kunz-led
   systemctl is-enabled kunz-led
   systemctl is-active kunz-led
   ```

3. Check for `enabled` and `active`.
4. Open `http://<container-IP>:3000` in a browser. Use the IP address of the container.
5. Check that the header shows **Simulator**.
6. Check that the line on the timeline moves.

A new database contains five example clips. If the dashboard does not open, see [Fault isolation](#fault-isolation).

## Transfer an existing library

Skip this procedure if you want to use the example clips.

**CAUTION:** Do not mix SQLite files from different databases. A file with the suffix `-wal` can contain recent changes.

1. Stop the old playback server. Closing the browser does not stop the server.
2. [Back up the new installation](#back-up-the-installation). Keep the new service stopped.
3. Transfer the old database files to a private directory in the container.
4. Move the new `kunz.sqlite`, `kunz.sqlite-wal` and `kunz.sqlite-shm` files out of `/var/lib/kunz-led` if present.
5. Copy the old `kunz.sqlite` and its associated `-wal` and `-shm` files, if present, into `/var/lib/kunz-led`.
6. Set the file permissions and start the service:

   ```sh
   chown kunz-led:kunz-led /var/lib/kunz-led/kunz.sqlite*
   chmod 0600 /var/lib/kunz-led/kunz.sqlite*
   systemctl start kunz-led
   ```

7. Check the library, timeline and history in the simulator.

Keep the original database until you have checked the physical sign.

## Connect the sign

**CAUTION:** The next restart changes the physical display. Make sure that no other server controls the sign.

1. Save the simulator configuration:

   ```sh
   cp -p /etc/kunz-led.env /etc/kunz-led.env.simulator
   ```

2. Open `/etc/kunz-led.env` in a text editor.
3. Remove the `#` before `SIGN_URL`. Use the address of the sign, not the container.

   ```ini
   SIGN_URL=http://10.5.40.63
   ```

4. Save the file.
5. Run `systemctl restart kunz-led`.
6. Reload the dashboard.
7. Check that the header shows **Sign online**.
8. Check that the image on the sign is correct. If the text reads backwards, change **Mirror sign**.

To return to the simulator, restore the previous configuration:

```sh
cp -p /etc/kunz-led.env.simulator /etc/kunz-led.env
systemctl restart kunz-led
```

Check for **Simulator** before you start another playback server.

## Back up the installation

1. Stop the service with `systemctl stop kunz-led`.
2. Copy the data and configuration to a new directory:

   ```sh
   backup=$(mktemp -d /root/kunz-led-backup.XXXXXXXX) &&
     cp -a /var/lib/kunz-led /etc/kunz-led.env "$backup/" &&
     printf 'Backup: %s\n' "$backup"
   ```

3. Record the backup path.
4. If you do not plan to transfer data or update the application, run `systemctl start kunz-led`.

## Update the application

Run these commands as `root` in the container console. The update stops playback until the service starts again.

1. Check the application directory:

   ```sh
   cd /opt/kunz-led
   git status --short --branch
   ```

2. Check that the current branch is `main`. If there are local changes, stop.
3. [Back up the installation](#back-up-the-installation). Keep the service stopped.
4. Get the update and install all dependencies:

   ```sh
   git pull --ff-only origin main
   npm ci --include=dev
   ```

5. Run the checks:

   ```sh
   npm run check
   npm test
   ```

6. If the checks pass, build the application:

   ```sh
   npm run build
   npm prune --omit=dev
   ```

7. Start the service:

   ```sh
   systemctl start kunz-led
   systemctl is-active kunz-led
   ```

8. Reload the dashboard. Check the library and playback.

Do not replace `/etc/kunz-led.env` with the example file during an update.

## Fault isolation

Check the service log and the local API response:

```sh
journalctl -u kunz-led -n 30 --no-pager
curl -fsS http://127.0.0.1:3000/api/state
```

Use the port from `/etc/kunz-led.env` if it differs from `3000`.

| Symptom | Check |
| --- | --- |
| The service does not start. | Check the Node.js version and the permissions on `/var/lib/kunz-led`. |
| The API responds, but the browser cannot connect. | Check `HOST`, `PORT`, the container address and the firewall rules. |
| The dashboard shows **Simulator**. | Check `SIGN_URL`. Restart the service after you change the file. |
| The dashboard shows **Sign offline**. | Check the sign address and repeat the connection test in [Install Node.js 24](#install-nodejs-24). |
| The sign alternates between different images. | Check for a second playback server. |
