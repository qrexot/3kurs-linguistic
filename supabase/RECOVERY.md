# AGU Notes database recovery

The four recovered migration files for calls and documents match the versions already recorded in the active database. They are for source control and a future recovery plan; do not reapply them to the running project.

Some foundation tables and policies predate the migrations available in this repository. A clean deployment is not verified from this directory alone. Keep a reviewed schema-only baseline (application schemas plus project-defined Auth/Storage policies, grants, triggers and bucket settings), reconcile migration order/versions, and test a restore in an isolated project with synthetic accounts, documents and photos. Do not commit production rows, sessions, secrets, private links or credentials. Record a successful staged restore and verify the admin access, photo storage, document revisions and guest permission checks before calling this a full recovery procedure.

The `agu_access_and_data_safety` and `agu_search_and_favorites` migrations use their recorded active-project version identifiers; production migrations should be linked to the matching version rather than run again.
