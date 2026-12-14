# Smart University – Cloud-Based Document and Resource Sharing System

A student academic project using HTML, CSS, JavaScript, Supabase and Render.

## Features
- Student registration and administrator-approved access
- Supabase email/password authentication
- Role-based Admin, Faculty and Student views
- Faculty/admin document upload, edit and delete
- Student document search, filtering and download
- Admin user approval, role management and categories
- Activity log
- Private Supabase Storage bucket

## Project files
- `index.html` – application layout
- `style.css` – responsive styling
- `script.js` – frontend behaviour and Supabase connection
- `database.sql` – database tables, trigger, RLS and Storage policies

## Setup
1. Create a Supabase project.
2. Open SQL Editor and run all of `database.sql`.
3. In Supabase Project Settings > API, copy the Project URL and publishable key (or legacy anon key).
4. Paste both into the first two constants in `script.js`.
5. In Supabase Authentication settings, configure the Site URL and allowed redirect URLs for local testing and your deployed Render URL.
6. Open `index.html` with a local development server (for example, VS Code Live Server).
7. Register your account. Confirm the email if email confirmation is enabled.
8. In Supabase SQL Editor, promote your own account to the first administrator by running the final UPDATE statement in `database.sql` with your registered email.
9. Sign in as admin and approve newly registered users. Use the user management screen to assign faculty roles.

## Deploy to Render
1. Push this folder to a GitHub repository.
2. In Render choose New > Static Site and connect the repository.
3. Set the Publish Directory to `.`. No build command is needed.
4. Deploy, then add the deployed URL to Supabase Authentication allowed redirect URLs.

## Important security notes
- Never place the Supabase service_role key in browser code.
- Only the publishable/anon key belongs in `script.js`.
- Keep the Storage bucket private.
- Review RLS policies before using real or confidential university documents.
- This is an academic prototype, not a production university records system.
- Password reset emails require correct Supabase SMTP/email configuration.
