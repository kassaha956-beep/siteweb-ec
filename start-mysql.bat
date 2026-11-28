@echo off
set "MYSQLDIR=C:\Program Files\MySQL\MySQL Server 8.0\bin"
rem Absolute data directory
set "DATADIR=%~dp0database\data"
rem If the data directory is missing or empty (no ibdata1), initialize it
if not exist "%DATADIR%\ibdata1" (
  "%MYSQLDIR%\mysqld.exe" --initialize-insecure --datadir="%DATADIR%"
)
"%MYSQLDIR%\mysqld.exe" --datadir="%DATADIR%" --port=3306 --console