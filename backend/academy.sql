SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.Places','U') IS NULL
BEGIN
 CREATE TABLE dbo.Places (
  id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
  name nvarchar(100) NOT NULL UNIQUE,
  address nvarchar(250) NOT NULL DEFAULT N'',
  active bit NOT NULL DEFAULT 1
 );
 INSERT dbo.Places(name) VALUES(N'ARCUM'),(N'UAT');
END;
COMMIT;
