# Supabase setup for the static HTML app

The app is hosted as static HTML on GitHub Pages. It uses the Supabase browser client (CDN ES module), not Next.js, npm packages, `.env.local`, or server middleware. The publishable key in `supabase-config.js` is designed for browser use; never put a `service_role` or secret key there.

## Configure the database

1. In Supabase, open **SQL Editor**, paste and run `supabase-schema.sql`.
2. In **Authentication → URL Configuration**, add the deployed GitHub Pages URL to the allowed redirect/site URLs, for example `https://metaverseid123-sudo.github.io/Jdwl1609/`.
3. Ensure email/password sign-up is enabled. Users may register from the app; if email confirmation is on, they must confirm their email first.
4. Register the administrator account through the app and confirm its email if requested. Then run the following in SQL Editor, replacing the address with that account's email:

```sql
update public.profiles p
set role = 'admin', active = true
from auth.users u
where p.id = u.id and lower(u.email) = lower('admin@example.com');
```

5. Admins can activate a registered user with:

```sql
update public.profiles p
set active = true
from auth.users u
where p.id = u.id and lower(u.email) = lower('user@example.com');
```

## What the app stores

- Personel records and their existing add/edit/delete operations remain on the configured Apps Script endpoint.
- Jadwal records are stored in Supabase table `jadwal_piket`. Each selected person becomes a row, so one date can contain several people. A unique constraint prevents the same person being added twice on the same date.
- Logged-in active users can view jadwal. Only active admins can add/edit/delete jadwal and manage personel. Row Level Security is enabled in the SQL script.
- The **Impor jadwal lama** button is shown to admins and imports old jadwal from Apps Script without overwriting rows already in Supabase.

After committing to `main`, GitHub Pages redeploys the static files. If browser caching keeps an older app, hard-refresh or clear the site's cache.
