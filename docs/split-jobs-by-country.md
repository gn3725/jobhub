# Split the jobs table by country

The website and the crawl keep using one table called `jobs`. Inside Postgres it is stored in 8 parts: Germany, United States,
United Kingdom, India, Canada, France, Sweden, and one for every other country. A search in India then reads only India's part.
The crawl also saves totals per country, place, field, work mode and skill, so listing pages don't count jobs on each visit.

Each job keeps its skills in its own row, with an index on them. The totals per country and skill are in `job_skill_counts`.

## Before you start

1. **Upgrade the database (RDS) first.** The split reads and writes every job once. The check step refuses to go on while the database is overloaded.
2. **Free disk:** in the RDS console, `database-1` needs at least 5 GB of free storage. The old table is kept until the last step.
3. **Take a snapshot:** RDS > `database-1` > Actions > Take snapshot.
4. **Deploy this code first:** `cd /data/jobhub && bash scripts/deploy.sh`. The new code works with the old table and the split one; the old code doesn't.
5. **Pick a quiet time, not Friday evening.** The steps share a queue with the weekly crawl (Friday 8 PM India time), so a long copy would hold the crawl up.

## Steps

In GitHub: **Actions > Split jobs by country > Run workflow**. Choose the step, run it, and wait for the green tick before the next one.

| Step | What it does | Website |
| --- | --- | --- |
| `check` | Looks at the version, size, login and speed. Changes nothing. | Not affected |
| `copy` | Builds the split copy next to the live table, resting half of the time. If it stops, run it again and it carries on. | Keeps running, a little slower |
| `swap` | Puts the split table in place. The old one is kept as `jobs_before_split`. | Pauses for a moment |

Then run **Actions > Save site counts**, which fills the new totals (the weekly crawl does this by itself afterwards).

Check the website: the home page total, a search in India, a worldwide search, and one job page.

## If something looks wrong

- `undo` puts the old table back. It works until the next crawl; after that the old table is missing new jobs, so the step refuses.
- `reset` deletes an unfinished or unused copy. The live table isn't touched. After an `undo`, wait 10 minutes first.
- "The jobs table changed after the copy began": a crawl ran in between. Run `reset`, then `copy` again.

## Last step, after a good Friday crawl

`cleanup` deletes `jobs_before_split` and frees its disk space. **It can't be undone.**

## Without GitHub

The same steps run on the server with the crawler's database login (the website's login doesn't own the table):

```
DATABASE_URL='postgres://…' npm run db:partition -- check
```

Never run them this way while a crawl is running. `npm run db:setup` is not part of this.
