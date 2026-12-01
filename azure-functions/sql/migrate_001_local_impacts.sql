-- Apply once to an existing FloodTrack database created before flood impacts
-- and one-year observation retention were introduced.
IF OBJECT_ID('dbo.flood_impacts', 'U') IS NULL
BEGIN
  CREATE TABLE flood_impacts (
    gauge_id NVARCHAR(10) NOT NULL,
    stage FLOAT NOT NULL,
    statement NVARCHAR(2000) NOT NULL,
    source_url NVARCHAR(500) NOT NULL,
    updated_at DATETIME2 NOT NULL,
    PRIMARY KEY(gauge_id,stage)
  );
END;

IF OBJECT_ID('dbo.local_impact_sites', 'U') IS NULL
BEGIN
  CREATE TABLE local_impact_sites (
    impact_site_id NVARCHAR(80) PRIMARY KEY,
    station_id NVARCHAR(40) NOT NULL REFERENCES stations(station_id),
    name NVARCHAR(200) NOT NULL,
    kind NVARCHAR(30) NOT NULL,
    threshold_stage FLOAT NOT NULL,
    description NVARCHAR(2000) NOT NULL,
    lat FLOAT,
    lon FLOAT,
    source_url NVARCHAR(500) NOT NULL,
    verification_status NVARCHAR(30) NOT NULL,
    verified_at DATETIME2
  );
  CREATE INDEX ix_local_impact_station ON local_impact_sites(station_id,threshold_stage);
END;
