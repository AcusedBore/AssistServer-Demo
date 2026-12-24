-- Ejecutar en master con una cuenta de aprovisionamiento.
IF DB_ID(N'ARCM_Master') IS NULL EXEC(N'CREATE DATABASE [ARCM_Master]');
IF DB_ID(N'ARCM_ARCUM') IS NULL EXEC(N'CREATE DATABASE [ARCM_ARCUM]');
