-- Todo lo que antes vivía en cada navegador: pagos, asistencia, entrenadores, eventos y ajustes.
CREATE TABLE docs(
 key text PRIMARY KEY,
 data bytea NOT NULL,
 version int NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE docs ENABLE ROW LEVEL SECURITY;
CREATE POLICY academy ON docs TO __ROLE__ USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON docs TO __ROLE__;
