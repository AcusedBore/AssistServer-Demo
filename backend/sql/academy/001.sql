CREATE TABLE archers(
 id uuid PRIMARY KEY,
 data bytea NOT NULL,
 dup_index bytea NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON archers(dup_index);
ALTER TABLE archers ENABLE ROW LEVEL SECURITY;
CREATE POLICY academy ON archers TO __ROLE__ USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON archers TO __ROLE__;
