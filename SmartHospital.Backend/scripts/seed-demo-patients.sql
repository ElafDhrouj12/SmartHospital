-- Development only: fictional, non-clinical patient profiles.
-- Idempotent by FullName + Phone. Preserves all existing patient records.
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @Actor uniqueidentifier = (
    SELECT TOP 1 Id FROM dbo.AspNetUsers
    WHERE NormalizedEmail = 'DOCTOR.DEMO@SMARTHOSPITAL.LOCAL'
);
IF @Actor IS NULL
BEGIN
    THROW 50001, 'Development doctor account not present; no demo data inserted.', 1;
END;

DECLARE @Demo TABLE
(
    FullName nvarchar(150),
    DateOfBirth date,
    Gender nvarchar(30),
    Phone nvarchar(30),
    Address nvarchar(300),
    EmergencyContactName nvarchar(150),
    EmergencyContactPhone nvarchar(30)
);

INSERT INTO @Demo VALUES
(N'DEMO - Layla Hassan', '1992-03-14', N'Female', N'202-555-0101', N'Fictional Address 101, Demo City', N'DEMO - Omar Hassan', N'202-555-0191'),
(N'DEMO - Adam Faris', '1984-07-08', N'Male', N'202-555-0102', N'Fictional Address 102, Demo City', N'DEMO - Mona Faris', N'202-555-0192'),
(N'DEMO - Sara Khalil', '2001-12-11', N'Female', N'202-555-0103', N'Fictional Address 103, Demo City', N'DEMO - Yasmin Khalil', N'202-555-0193'),
(N'DEMO - Youssef Nasser', '1976-05-26', N'Male', N'202-555-0104', N'Fictional Address 104, Demo City', N'DEMO - Leen Nasser', N'202-555-0194'),
(N'DEMO - Noor Ahmed', '1997-09-02', N'Female', N'202-555-0105', N'Fictional Address 105, Demo City', N'DEMO - Ahmad Ahmed', N'202-555-0195'),
(N'DEMO - Ibrahim Saeed', '1965-11-19', N'Male', N'202-555-0106', N'Fictional Address 106, Demo City', N'DEMO - Rania Saeed', N'202-555-0196'),
(N'DEMO - Mariam Saleh', '2013-06-30', N'Female', N'202-555-0107', N'Fictional Address 107, Demo City', N'DEMO - Khaled Saleh', N'202-555-0197'),
(N'DEMO - Rami Darwish', '2006-01-16', N'Male', N'202-555-0108', N'Fictional Address 108, Demo City', N'DEMO - Hala Darwish', N'202-555-0198'),
(N'DEMO - Huda Mansour', '1989-04-22', N'Female', N'202-555-0109', N'Fictional Address 109, Demo City', N'DEMO - Samer Mansour', N'202-555-0199'),
(N'DEMO - Karim Haddad', '1994-10-05', N'Male', N'202-555-0110', N'Fictional Address 110, Demo City', N'DEMO - Lana Haddad', N'202-555-0180'),
(N'DEMO - Dalia Ibrahim', '1958-02-17', N'Female', N'202-555-0111', N'Fictional Address 111, Demo City', N'DEMO - Tariq Ibrahim', N'202-555-0181'),
(N'DEMO - Samir Othman', '2000-08-09', N'Male', N'202-555-0112', N'Fictional Address 112, Demo City', N'DEMO - Maryam Othman', N'202-555-0182');

INSERT INTO dbo.Patients (
    Id, CreatedAt, FullName, DateOfBirth, Gender, Phone, Address,
    EmergencyContactName, EmergencyContactPhone, IsTemporary, CreatedByUserId
)
SELECT NEWID(), SYSUTCDATETIME(), d.FullName, d.DateOfBirth, d.Gender, d.Phone,
    d.Address, d.EmergencyContactName, d.EmergencyContactPhone, 0, @Actor
FROM @Demo d
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Patients p
    WHERE p.FullName = d.FullName AND p.Phone = d.Phone
);

DECLARE @Inserted int = @@ROWCOUNT;
COMMIT TRANSACTION;
SELECT @Inserted AS DemoRowsInserted;
SELECT COUNT(*) AS TotalDemoRows FROM dbo.Patients WHERE FullName LIKE N'DEMO - %';
SELECT COUNT(*) AS TotalActivePatients FROM dbo.Patients WHERE DeletedAt IS NULL;
