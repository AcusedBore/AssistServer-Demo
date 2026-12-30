-- Requiere que el rol arcm_api ya exista. Se puede ejecutar varias veces.
CREATE SCHEMA IF NOT EXISTS central;
REVOKE ALL ON SCHEMA central FROM PUBLIC;

CREATE TABLE IF NOT EXISTS central.academies(
 id uuid PRIMARY KEY,
 schema_name text NOT NULL UNIQUE,
 name_enc bytea NOT NULL,
 wrapped_key bytea NOT NULL,
 key_version int NOT NULL DEFAULT 1,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS central.accounts(
 id uuid PRIMARY KEY,
 academy_id uuid REFERENCES central.academies(id),
 role text NOT NULL,
 name_enc bytea NOT NULL,
 email_enc bytea NOT NULL,
 email_index bytea NOT NULL UNIQUE,
 password_hash text NOT NULL,
 active boolean NOT NULL DEFAULT true,
 CHECK ((role='superadmin' AND academy_id IS NULL) OR (role IN ('owner','admin','coach','seller','viewer') AND academy_id IS NOT NULL))
);
-- Las bases anteriores no admitían los perfiles Consulta (viewer) ni Tienda (seller).
ALTER TABLE central.accounts DROP CONSTRAINT IF EXISTS accounts_check;
ALTER TABLE central.accounts ADD CONSTRAINT accounts_check CHECK ((role='superadmin' AND academy_id IS NULL) OR (role IN ('owner','admin','coach','seller','viewer') AND academy_id IS NOT NULL));
-- Permisos especiales que se suman al perfil.
ALTER TABLE central.accounts ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '[]';
-- Una academia puede tener varios Dueños; las bases anteriores traían este límite.
DROP INDEX IF EXISTS central.one_owner;
CREATE TABLE IF NOT EXISTS central.sessions(
 token_hash bytea PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES central.accounts(id),
 acting_academy uuid REFERENCES central.academies(id),
 expires_at timestamptz NOT NULL,
 last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS central.audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 account_id uuid NOT NULL,
 academy_id uuid,
 action text NOT NULL,
 at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS central.academy_scripts(version int PRIMARY KEY, sql text NOT NULL);

ALTER TABLE central.accounts ADD COLUMN IF NOT EXISTS last_login timestamptz;
ALTER TABLE central.academies ADD COLUMN IF NOT EXISTS grants jsonb;
ALTER TABLE central.academies ADD COLUMN IF NOT EXISTS grants_version int NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS central.login_attempts(email_index bytea NOT NULL, at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, DELETE ON central.login_attempts TO arcm_api;
ALTER TABLE central.login_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api ON central.login_attempts;
CREATE POLICY api ON central.login_attempts TO arcm_api USING (true) WITH CHECK (true);

-- Latido: una escritura y un borrado al día para que Supabase no pause el proyecto por falta de uso.
CREATE TABLE IF NOT EXISTS central.heartbeat(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON central.heartbeat TO arcm_api;
ALTER TABLE central.heartbeat ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api ON central.heartbeat;
CREATE POLICY api ON central.heartbeat TO arcm_api USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA central TO arcm_api;
GRANT SELECT, UPDATE ON central.academies TO arcm_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.accounts TO arcm_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.sessions TO arcm_api;
GRANT SELECT, INSERT ON central.audit TO arcm_api;

ALTER TABLE central.academies ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.academy_scripts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api ON central.academies;
DROP POLICY IF EXISTS api ON central.accounts;
DROP POLICY IF EXISTS api ON central.sessions;
DROP POLICY IF EXISTS api ON central.audit;
CREATE POLICY api ON central.academies TO arcm_api USING (true) WITH CHECK (true);
CREATE POLICY api ON central.accounts TO arcm_api USING (true) WITH CHECK (true);
CREATE POLICY api ON central.sessions TO arcm_api USING (true) WITH CHECK (true);
CREATE POLICY api ON central.audit TO arcm_api USING (true) WITH CHECK (true);

-- Única forma que tiene el servidor de crear una academia. Todo ocurre en una transacción.
CREATE OR REPLACE FUNCTION central.create_academy(p_id uuid, p_name bytea, p_key bytea) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
 s text := 'academy_' || replace(p_id::text,'-','');
 script record;
BEGIN
 INSERT INTO central.academies(id,schema_name,name_enc,wrapped_key) VALUES(p_id,s,p_name,p_key);
 EXECUTE format('CREATE ROLE %I NOLOGIN', s);
 EXECUTE format('GRANT %I TO arcm_api WITH INHERIT FALSE, SET TRUE', s);
 EXECUTE format('CREATE SCHEMA %I', s);
 EXECUTE format('CREATE TABLE %I.schema_migrations(version int PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())', s);
 EXECUTE format('ALTER TABLE %I.schema_migrations ENABLE ROW LEVEL SECURITY', s);
 PERFORM set_config('search_path', s, true);
 FOR script IN SELECT version, sql FROM central.academy_scripts ORDER BY version LOOP
  EXECUTE replace(script.sql, '__ROLE__', quote_ident(s));
  EXECUTE format('INSERT INTO %I.schema_migrations(version) VALUES(%s)', s, script.version);
 END LOOP;
 EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', s, s);
 RETURN s;
END $$;
REVOKE ALL ON FUNCTION central.create_academy(uuid,bytea,bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION central.create_academy(uuid,bytea,bytea) TO arcm_api;

-- Borrado definitivo, solo de academias dadas de baja. El servidor no puede borrar esquemas por sí mismo.
CREATE OR REPLACE FUNCTION central.delete_academy(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
 s text;
BEGIN
 SELECT schema_name INTO s FROM central.academies WHERE id=p_id AND NOT active FOR UPDATE;
 IF s IS NULL OR s <> 'academy_' || replace(p_id::text,'-','') THEN
  RAISE EXCEPTION 'La academia no existe o sigue activa';
 END IF;
 DELETE FROM central.sessions WHERE account_id IN (SELECT id FROM central.accounts WHERE academy_id=p_id);
 UPDATE central.sessions SET acting_academy=NULL WHERE acting_academy=p_id;
 DELETE FROM central.accounts WHERE academy_id=p_id;
 DELETE FROM central.academies WHERE id=p_id;
 EXECUTE format('DROP SCHEMA %I CASCADE', s);
 EXECUTE format('DROP ROLE %I', s);
END $$;
REVOKE ALL ON FUNCTION central.delete_academy(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION central.delete_academy(uuid) TO arcm_api;
