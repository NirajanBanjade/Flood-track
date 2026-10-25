-- FloodTrack MVP serving store. Measurements are retained for 24 hours.
CREATE TABLE stations (
  station_id NVARCHAR(40) PRIMARY KEY, source NVARCHAR(10) NOT NULL,
  source_station_id NVARCHAR(20) NOT NULL UNIQUE, name NVARCHAR(200) NOT NULL,
  river NVARCHAR(120) NOT NULL, county NVARCHAR(80) NOT NULL,
  lat FLOAT NOT NULL, lon FLOAT NOT NULL, supported_parameters NVARCHAR(50) NOT NULL,
  active BIT NOT NULL DEFAULT 1, source_url NVARCHAR(500) NOT NULL
);
CREATE TABLE observations (
  station_id NVARCHAR(40) NOT NULL REFERENCES stations(station_id), parameter_code CHAR(5) NOT NULL,
  observed_at DATETIME2 NOT NULL, source NVARCHAR(10) NOT NULL, value FLOAT NOT NULL,
  unit NVARCHAR(10) NOT NULL, quality_code CHAR(1), ingested_at DATETIME2 NOT NULL,
  CONSTRAINT uq_obs UNIQUE(station_id,parameter_code,observed_at,source)
);
CREATE INDEX ix_obs_lookup ON observations(station_id,parameter_code,observed_at DESC);
CREATE TABLE forecasts (
  gauge_id NVARCHAR(10) NOT NULL, parameter_code CHAR(5) NOT NULL, issued_at DATETIME2 NOT NULL,
  valid_at DATETIME2 NOT NULL, value FLOAT NOT NULL, unit NVARCHAR(10) NOT NULL, source_url NVARCHAR(500) NOT NULL,
  CONSTRAINT uq_fc UNIQUE(gauge_id,issued_at,valid_at,parameter_code)
);
CREATE TABLE alerts (
  official_alert_id NVARCHAR(200) PRIMARY KEY, event NVARCHAR(100), severity NVARCHAR(20),
  headline NVARCHAR(500), description NVARCHAR(MAX), area_desc NVARCHAR(500), counties NVARCHAR(MAX),
  sent DATETIME2, onset DATETIME2, expires DATETIME2, source_url NVARCHAR(500)
);
CREATE TABLE station_links (
  usgs_station_id NVARCHAR(40) NOT NULL REFERENCES stations(station_id), noaa_gauge_id NVARCHAR(10) NOT NULL,
  verified BIT NOT NULL DEFAULT 0, method NVARCHAR(200), action_stage FLOAT, minor_stage FLOAT,
  moderate_stage FLOAT, major_stage FLOAT, PRIMARY KEY(usgs_station_id,noaa_gauge_id)
);
CREATE TABLE ingestion_runs (
  run_id NVARCHAR(60) PRIMARY KEY, source NVARCHAR(10) NOT NULL, started_at DATETIME2 NOT NULL,
  finished_at DATETIME2, fetched_count INT, inserted_count INT, status NVARCHAR(10) NOT NULL,
  error_category NVARCHAR(100)
);
