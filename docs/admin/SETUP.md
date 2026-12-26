# Admin: setting it up

This takes the invoice builder from this repo to admin.shravansamsi.com. Do the steps in this order. Everything is on a free plan.

Keep a private note open for the values you collect. They go into Vercel in step 4 and nowhere else. Never put them in this repo.

## 1. Look at it on your computer

```
pnpm install
pnpm dev:admin
```

Open http://localhost:3001, choose **Continue with Google**, then **asha@example.com**. This is a stand-in for Google. It only works on your computer.

No settings are needed. The invoices you make are kept in `apps/admin/.data`. Delete that folder to start again.

## 2. Create the database at Neon

1. Sign up at [neon.com](https://neon.com) and choose the Free plan.
2. Create a project called `shravansamsi-admin`. For the region, pick **AWS Asia Pacific (Singapore)**. It is the closest one to India, and it can't be changed later.
3. Click **Connect**. Turn **Connection pooling** off, then copy the connection string. The address in it should not contain `-pooler`.

This is `DATABASE_URL`. The app creates its own tables the first time it is deployed.

The free database sleeps after 5 minutes without visitors, so the first page after a break takes a little longer.

## 3. Create the Google sign-in

1. Open the [Google Cloud console](https://console.cloud.google.com) and create a project called `Shravan Samsi admin`.
2. Search for **Google Auth Platform** and start its setup. App name: `Shravan Samsi invoices`. Audience: **External**. Use your own email for the contact fields.
3. Under **Clients**, create a client of the type **Web application**.
4. Under **Authorised redirect URIs**, add exactly this:

   ```
   https://admin.shravansamsi.com/api/auth/callback/google
   ```

5. Copy the client ID and the client secret. These are `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
6. Under **Audience**, leave the status on **Testing**. Publishing needs a homepage and a privacy policy, and this app doesn't need to be published. It only asks for a name, an email address and a profile picture, so [Google's limits on testing](https://support.google.com/cloud/answer/15549945) don't apply to it. If Google ever says access is blocked, add that email under **Test users**. Only the emails in `ALLOWED_EMAILS` can sign in either way.

## 4. Put it on Vercel

**First, the existing website.** Do this right before you push `main`, or its next deployment will fail:

1. Open the existing shravansamsi.com project in Vercel, then **Settings**, **Build and Deployment**.
2. Set **Root Directory** to `apps/web` and save.
3. Check that the Install Command and Build Command aren't overridden with `npm` commands.

**Then push `main`**, wait for that deployment, and check that shravansamsi.com still works.

**Now the new project:**

1. In Vercel, choose **Add New**, **Project**, and pick the same GitHub repo again.
2. Name it `shravansamsi-admin` and set **Root Directory** to `apps/admin`. Leave the build settings alone. They come from `vercel.json`.
3. Add these environment variables, for **Production** only:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | From step 2 |
   | `BETTER_AUTH_SECRET` | Run `openssl rand -base64 32` and use the result |
   | `BETTER_AUTH_URL` | `https://admin.shravansamsi.com` |
   | `GOOGLE_CLIENT_ID` | From step 3 |
   | `GOOGLE_CLIENT_SECRET` | From step 3 |
   | `ALLOWED_EMAILS` | Shravan's Google email and yours, with a comma between them |
   | `CRON_SECRET` | Run `openssl rand -hex 32` and use the result |

4. Deploy. The build should pass. The site shows an error until step 5 is done, because the backup store is still missing.
5. Under **Settings**, **Git**, set **Ignored Build Step** to **Only build production**. Pull requests are checked by GitHub instead, and they never touch the real database.
6. Under **Settings**, **Domains**, add `admin.shravansamsi.com`. If Vercel shows a DNS record, add it where the domain is managed.

**No access to the domain yet?** Use the project's `.vercel.app` address until then:

1. In Google, add `https://<the address>/api/auth/callback/google` as a second redirect URI.
2. In Vercel, set `BETTER_AUTH_URL` to `https://<the address>` and redeploy.

Use the short address listed under **Settings**, **Domains**. Every deployment also gets a longer one of its own, and sign-in doesn't work on those. When the domain is ready, set `BETTER_AUTH_URL` back to `https://admin.shravansamsi.com`, redeploy, and remove the extra redirect URI.

## 5. Create the backup store

1. In the new project, open **Storage**, **Create Storage**, **Blob**.
2. Set the access to **Private**. It can't be changed later. For the region, pick Singapore or Mumbai.
3. Connect it to the project for Production, and tick **Add a read-write token env var to this connection**. That adds `BLOB_READ_WRITE_TOKEN`. Without the tick, the app won't start.
4. Open **Deployments** and redeploy the latest one.

## 6. Check that it works

1. Open https://admin.shravansamsi.com and sign in with your email.
2. Sign out and try another Google account. It should say that the account doesn't have access.
3. In Vercel, open **Settings**, **Cron Jobs** and run `/api/cron/backup`. A file called `backups/` and today's date should appear in the Blob store.

## 7. Fill in Shravan's details

1. Open **Settings** in the app and type in his details. The signature is the file `.private/signature.svg`.
2. Compare the example on the right with the final invoice in `.private/design/screens`.
3. Make one invoice, download both versions, and check them.
4. Delete that invoice from the home page, so that his first real one is `001`.

The site is ready for him.

## Later

**An app variable is missing.** The app doesn't start, and the log in Vercel names the variable.

**Giving someone access, or taking it away.** Change `ALLOWED_EMAILS` in Vercel and redeploy. It takes effect for people who are already signed in too.

**Getting a backup back.** Backups are made early every Sunday morning in India, and the latest 52 are kept.

1. Download the newest file from the Blob store in Vercel.
2. Create a new, empty database in Neon and copy its direct connection string.
3. Create its tables, then load the file:

   ```
   DATABASE_URL="the new connection string" pnpm --filter admin db:migrate
   DATABASE_URL="the new connection string" pnpm --filter admin restore path/to/2026-12-27.json
   ```

4. Put the new connection string in Vercel and redeploy.

It refuses to load into a database that already has invoices. The file has bank details and client addresses in it, so delete it from your computer afterwards.
