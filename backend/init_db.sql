\getenv app_password SAMA_ECOLE_APP_PASSWORD

SELECT format(
    'CREATE ROLE samaecole_app LOGIN PASSWORD %L NOSUPERUSER NOBYPASSRLS CREATEDB',
    :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'samaecole_app')
\gexec

SELECT format(
    'ALTER ROLE samaecole_app LOGIN PASSWORD %L NOSUPERUSER NOBYPASSRLS CREATEDB',
    :'app_password'
)
\gexec

ALTER DATABASE samaecole OWNER TO samaecole_app;
GRANT ALL ON SCHEMA public TO samaecole_app;
