-- Existing exposed schemas verified by PGRST106 before this operation.
-- This role override must be maintained through SQL thereafter.
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, seed';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';