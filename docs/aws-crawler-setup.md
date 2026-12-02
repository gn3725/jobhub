# Run the job crawler on the AWS EC2 server

The RDS database is private, so only the EC2 server can reach it. These steps install a GitHub Actions
runner on that server. The existing "Update jobs" workflow (twice a day, with backup times) then runs there,
and the database stays private. Nothing changes in RDS or its security group.

Total time: about 15 minutes, done once.

## 1. Make a separate database login for the crawler

On the EC2 server, connect as the admin user to the `urjobhub` database:

```bash
psql "host=<RDS endpoint> port=5432 dbname=urjobhub user=postgres sslmode=require"
```

Then paste the following. Pick your own strong password in place of `CHANGE_ME`.

```sql
create extension if not exists pg_trgm;
create role jobhub_crawler login password 'CHANGE_ME';
grant connect on database urjobhub to jobhub_crawler;
grant usage, create on schema public to jobhub_crawler;
-- The crawler keeps the jobs table up to date (new columns, cleanup), so it owns that table.
alter table if exists jobs owner to jobhub_crawler;
-- Keep the crawler (and any other login) out of your other databases:
revoke connect on database zytraads from public;
```

If the ZytraAds database has a different name, use that name in the last line. Run `\l` to list the databases.
If the ZytraAds app logs in as a user other than `postgres`, also run `grant connect on database zytraads to <that user>;`.

The crawler login can now reach the `urjobhub` database only.

## 2. Point GitHub at the new login

In GitHub, open the repo's **Settings → Secrets and variables → Actions** and set `DATABASE_URL` to:

```
postgresql://jobhub_crawler:CHANGE_ME@<RDS endpoint>:5432/urjobhub?sslmode=require
```

The website can keep using its own login.

## 3. Install the GitHub runner on EC2

1. In GitHub, open the repo's **Settings → Actions → Runners → New self-hosted runner**, and choose **Linux**.
   Under Architecture, choose **ARM64** if the server is a Graviton type (t4g, m7g and similar), otherwise **x64**.
2. On the EC2 server, run the **Download** and **Configure** commands that GitHub shows.
   When `config.sh` asks for **additional labels**, type `jobhub`. Press Enter to accept the defaults for the other questions.
3. Install the runner as a service, so it keeps running after logout and reboots:

```bash
sudo ./svc.sh install
sudo ./svc.sh start
```

The runner should now show as **Idle** on the Runners page.

## 4. If the server has less than 2 GB of memory, add swap

A crawl holds about 150,000 jobs in memory for a few minutes. Check the memory with `free -m`. If the total is under 2000, run:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 5. Test

In GitHub, open **Actions → Update jobs → Run workflow**. In the log, the line `• Database: … jobs stored before this run`
shows it reached RDS. The first run brings in about 60,000 jobs.

## Good to know

- The runner only takes jobs from this repo. It uses little CPU except during the crawl, about 10 minutes twice a day.
- If the server is off, updates wait in the queue until it is back, for up to 24 hours.
- To remove it later: `sudo ./svc.sh uninstall`, then remove the runner on the Runners page.
