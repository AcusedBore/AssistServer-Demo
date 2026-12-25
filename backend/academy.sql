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
SET XACT_ABORT ON;
IF DB_NAME() <> N'ARCM_ARCUM' THROW 50001,'Seleccione ARCM_ARCUM',1;
IF OBJECT_ID('dbo.Places','U') IS NULL THROW 50002,'Falta Places',1;
IF OBJECT_ID('dbo.Archers','U') IS NOT NULL RETURN;
BEGIN TRANSACTION;
CREATE TABLE dbo.Families (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(), name nvarchar(150) NOT NULL UNIQUE);
CREATE TABLE dbo.Categories (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(), name nvarchar(40) NOT NULL UNIQUE, minAge tinyint NOT NULL UNIQUE CHECK(minAge<=120));
INSERT dbo.Categories(name,minAge) VALUES
(N'Sub 13',0),(N'Sub 15',13),(N'Sub 18',15),(N'Sub 21',18),(N'Sub 24',21),(N'Mayor',24),(N'Máster',30);
CREATE TABLE dbo.Coaches (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
 firstName nvarchar(100) NOT NULL, lastName nvarchar(150) NOT NULL,
 birthDate date NOT NULL, gender nvarchar(20), phone nvarchar(40), email nvarchar(254),
 address nvarchar(400), emergencyContact nvarchar(250), notes nvarchar(max), active bit NOT NULL DEFAULT 1, accountId uniqueidentifier NULL);
CREATE UNIQUE INDEX UX_CoachAccount ON dbo.Coaches(accountId) WHERE accountId IS NOT NULL;
CREATE TABLE dbo.Archers (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
 firstName nvarchar(100) NOT NULL, lastName nvarchar(150) NOT NULL,
 birthDate date NOT NULL, gender nvarchar(20), phone nvarchar(40), email nvarchar(254),
 address nvarchar(400), emergencyContact nvarchar(250), notes nvarchar(max), active bit NOT NULL DEFAULT 1,
 familyId uniqueidentifier REFERENCES dbo.Families(id),
 modality nvarchar(40) NOT NULL, profile nvarchar(40) NOT NULL DEFAULT N'Regular',
 yearsExperience smallint CHECK(yearsExperience>=0));
CREATE TABLE dbo.Parents (archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id),
 relation nvarchar(10) NOT NULL CHECK(relation IN (N'Padre',N'Madre')),
 firstName nvarchar(100),lastName nvarchar(150),phone nvarchar(40),email nvarchar(254),
 address nvarchar(400), paysFees bit, PRIMARY KEY(archerId,relation));
CREATE TABLE dbo.Equipment (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id),
 modality nvarchar(40) NOT NULL,isPrimary bit NOT NULL DEFAULT 0,
 details nvarchar(max) NOT NULL DEFAULT N'{}' CHECK(ISJSON(details,OBJECT)=1));
CREATE UNIQUE INDEX UX_PrimaryKit ON dbo.Equipment(archerId) WHERE isPrimary=1;
CREATE TABLE dbo.EquipmentHistory (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),equipmentId uniqueidentifier NOT NULL REFERENCES dbo.Equipment(id) ON DELETE CASCADE,
 changedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),modality nvarchar(40) NOT NULL,
 details nvarchar(max) NOT NULL CHECK(ISJSON(details,OBJECT)=1));
CREATE TABLE dbo.Attendance (archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id),trainingDate date NOT NULL,
 placeId uniqueidentifier NOT NULL REFERENCES dbo.Places(id),
 PRIMARY KEY(trainingDate,archerId));
CREATE INDEX IX_AttendanceArcher ON dbo.Attendance(archerId,trainingDate);
CREATE TABLE dbo.FeePlans (archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id) PRIMARY KEY,
 enrollment decimal(12,2) CHECK(enrollment>=0),monthly decimal(12,2) CHECK(monthly>=0),
 scholarship nvarchar(60),daysPerWeek tinyint CHECK(daysPerWeek<=7),daysPerMonth tinyint CHECK(daysPerMonth<=31));
CREATE TABLE dbo.Payments (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id),
 periodStart date NOT NULL CHECK(DAY(periodStart)=1),paidOn date NOT NULL,
 amount decimal(12,2) NOT NULL CHECK(amount>=0), surcharge tinyint NOT NULL CHECK(surcharge IN (0,20,30,50)),
 method nvarchar(40) NOT NULL,voidedAt datetime2);
CREATE UNIQUE INDEX UX_PaymentPeriod ON dbo.Payments(archerId,periodStart) WHERE voidedAt IS NULL;
CREATE TABLE dbo.Events (id uniqueidentifier PRIMARY KEY DEFAULT NEWID(),
 kind nvarchar(20) NOT NULL CHECK(kind IN (N'Evento',N'Control',N'Competencia')),
 title nvarchar(250) NOT NULL,eventDate date NOT NULL,startTime time(0),site nvarchar(300),
 coachId uniqueidentifier REFERENCES dbo.Coaches(id) ON DELETE SET NULL);
CREATE INDEX IX_EventsDate ON dbo.Events(eventDate);
CREATE TABLE dbo.Results (eventId uniqueidentifier NOT NULL REFERENCES dbo.Events(id),archerId uniqueidentifier NOT NULL REFERENCES dbo.Archers(id),
 modality nvarchar(40) NOT NULL,distance nvarchar(30) NOT NULL,
 maxPoints int NOT NULL CHECK(maxPoints>0),points int,ranking int CHECK(ranking>0),
 CHECK(points BETWEEN 0 AND maxPoints),PRIMARY KEY(eventId,archerId));
CREATE INDEX IX_ResultsArcher ON dbo.Results(archerId,eventId);
COMMIT;
