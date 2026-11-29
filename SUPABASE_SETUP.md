# Supabase setup for the no-login static HTML app

The app is static HTML hosted on GitHub Pages and accesses Supabase directly through its browser client. No Next.js, npm install, `.env.local`, or login is used. The publishable key in `supabase-config.js` is intended for browser use; never put a `service_role` or secret key there.

## Configure Supabase

1. In Supabase, open **SQL Editor**, paste and run `supabase-schema.sql`.
2. In **Project Settings → API**, ensure the URL and publishable key in `supabase-config.js` match this project.
3. In **Authentication → URL Configuration**, add `https://metaverseid123-sudo.github.io/Jdwl1609/` to the allowed site URLs if needed by your project settings. The app itself does not ask users to sign in.
4. After the SQL script has run, GitHub Pages can load and save schedule rows. The app's personel directory still uses the configured Apps Script endpoint.
5. Use **Impor jadwal lama** in the app to copy existing Apps Script jadwal rows to Supabase. It is safe to repeat: existing date/personel pairs are skipped.

## Important access warning

To meet the no-login requirement, `supabase-schema.sql` grants the `anon` role read, insert, update, and delete access to `jadwal_piket`. Anyone who can reach the app can also alter or erase schedule data. This public access is unsuitable for private or sensitive information. For controlled editing, add a separate authorization mechanism or restore authenticated/admin-only policies.

## Multi-personel dates

Each selected person is stored as a separate row in `jadwal_piket`; therefore one date can have multiple people. The unique constraint prevents the same person from being scheduled twice on the same date.
