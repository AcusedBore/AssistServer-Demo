SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.Academies','U') IS NULL
BEGIN
 CREATE TABLE dbo.Academies (
  id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
  code varchar(40) UNIQUE NOT NULL,
  name nvarchar(100) NOT NULL,
  active bit NOT NULL DEFAULT 1
 );
 CREATE TABLE dbo.Accounts (
  id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
  academyId uniqueidentifier NULL REFERENCES dbo.Academies(id),
  name nvarchar(100) NOT NULL,
  email nvarchar(254) COLLATE Latin1_General_100_CI_AS NOT NULL UNIQUE,
  passwordHash varchar(255) NOT NULL,
  [role] varchar(15) NOT NULL,
  active bit NOT NULL DEFAULT 1,
  CHECK (([role]='root' AND academyId IS NULL) OR
   ([role] IN ('owner','admin','coach') AND academyId IS NOT NULL))
 );
 CREATE UNIQUE INDEX oneOwner ON dbo.Accounts(academyId) WHERE [role]='owner' AND active=1;
 CREATE TABLE dbo.Sessions (
  digest char(64) PRIMARY KEY,
  accountId uniqueidentifier NOT NULL REFERENCES dbo.Accounts(id),
  expiresAt datetime2 NOT NULL
 );
 CREATE INDEX expiredSessions ON dbo.Sessions(expiresAt);
 INSERT dbo.Academies(code,name) VALUES('ARCUM',N'ARCUM');
END;
COMMIT;
