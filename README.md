# TRACEFOOD

Responsive food traceability application starter for a food manufacturer / processor.

## Included in this first build
- React + Vite application shell
- Supabase browser client configured with environment variables
- Email/password sign-in and sign-up
- Protected application shell and sign-out
- First-login organization creation through the existing bootstrap_organization RPC
- Organization membership lookup and workspace gating
- Responsive dashboard/navigation for the planned traceability modules
- Placeholder module screens ready for database-backed workflows

## Important next implementation steps
This is the application foundation, not a finished FSMA 204 compliance product. Before production use:
- Test organization onboarding and membership assignment with a real confirmed user.
- Connect each module to the existing schema with tenant-scoped queries and RLS.
- Add audit history, role permissions, validation, and error handling.
- Implement KDE/CTE capture, TLC lifecycle, lot genealogy, shipping records, and FDA-ready reporting.
- Implement GS1-128 and GS1 DataMatrix with a standards-compliant encoder, FNC1 handling, and 4x6 label print preview.
- Add end-to-end tests, security review, and backup/restore checks.

No service-role key belongs in this project.