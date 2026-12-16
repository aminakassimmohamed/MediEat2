# MediEat – Smart Campus Food Ordering

React + Tailwind CSS front end, Supabase (PostgreSQL + Auth + Row Level Security) back end, hosted on GitHub Pages.

    frontend/            the web application (Vite + React + TypeScript)
    supabase/setup.sql   tables, security rules, business functions and the menu (run once in Supabase SQL Editor)
    figma-prompt.md      prompt used to design the screens in Figma
    .github/workflows/   automatic deployment to GitHub Pages

## 1. Supabase (once)
1. SQL Editor > paste `supabase/setup.sql` > Run.
2. Authentication > Sign In / Providers > Email: turn off "Confirm email" (demo).
3. Authentication > Users > Add user (auto confirm) for staff / manager / admin, or sign up on the site, then give the roles:

       update public.profiles set role = 'ADMINISTRATOR'   where email = 'admin@medieat.test';
       update public.profiles set role = 'CAFETERIA_STAFF' where email = 'staff@medieat.test';
       update public.profiles set role = 'MANAGER'         where email = 'manager@medieat.test';

4. Every morning: `select public.open_day();` (creates the stock and the pickup slots of the day).

## 2. Run on your computer
    cd frontend
    copy .env.example to .env  and fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public key only!)
    npm install
    npm run dev

## 3. Publish on GitHub Pages
1. Push the project to GitHub (branch `main`).
2. Repository > Settings > Secrets and variables > Actions: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Settings > Pages > Source: **GitHub Actions**. Each push to `main` publishes the site at `https://YOUR_NAME.github.io/REPOSITORY/`.
4. Supabase > Authentication > URL Configuration: set that address as Site URL.
5. Run `npm install` once in `frontend` and commit `package-lock.json` (the workflow needs it).

## Test cards (simulated payment)
Any 16 digits are approved, e.g. 4242 4242 4242 4242. A card ending in 0000 is declined. Wallet is always approved.
Never put the `service_role` / secret key in the front end.
