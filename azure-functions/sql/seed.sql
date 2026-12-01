DECLARE @stations NVARCHAR(MAX)=N'[
{"id":"08167500","name":"Guadalupe Rv nr Spring Branch","river":"Guadalupe River","county":"Comal","lat":29.8605,"lon":-98.3836,"params":"00065,00060"},
{"id":"08168500","name":"Guadalupe Rv abv Comal Rv at New Braunfels","river":"Guadalupe River","county":"Comal","lat":29.7155,"lon":-98.1097,"params":"00065,00060"},
{"id":"08171000","name":"Blanco Rv at Wimberley","river":"Blanco River","county":"Hays","lat":29.9944,"lon":-98.0889,"params":"00065,00060"},
{"id":"08171300","name":"Blanco Rv nr Kyle","river":"Blanco River","county":"Hays","lat":29.9791,"lon":-97.9103,"params":"00065,00060"},
{"id":"08170500","name":"San Marcos Rv at San Marcos","river":"San Marcos River","county":"Hays","lat":29.8891,"lon":-97.9342,"params":"00065,00060"},
{"id":"08172000","name":"San Marcos Rv at Luling","river":"San Marcos River","county":"Caldwell","lat":29.6661,"lon":-97.6503,"params":"00065,00060"},
{"id":"08158000","name":"Colorado Rv at Austin","river":"Colorado River","county":"Travis","lat":30.2444,"lon":-97.6944,"params":"00065,00060"},
{"id":"08155500","name":"Barton Ck at Barton Springs","river":"Barton Creek","county":"Travis","lat":30.2638,"lon":-97.7711,"params":"00065"},
{"id":"08154700","name":"Bull Ck at Loop 360","river":"Bull Creek","county":"Travis","lat":30.3716,"lon":-97.7844,"params":"00065,00060"},
{"id":"08159000","name":"Onion Ck at US 183, Austin","river":"Onion Creek","county":"Travis","lat":30.178,"lon":-97.6886,"params":"00065,00060"},
{"id":"08158810","name":"Bear Ck blw FM 1826","river":"Bear Creek","county":"Hays","lat":30.1549,"lon":-97.9397,"params":"00065"},
{"id":"08153500","name":"Pedernales Rv nr Johnson City","river":"Pedernales River","county":"Blanco","lat":30.2919,"lon":-98.3994,"params":"00065,00060"},
{"id":"08165500","name":"Guadalupe Rv at Hunt","river":"Guadalupe River","county":"Kerr","lat":30.0702,"lon":-99.3222,"params":"00065,00060"},
{"id":"08166200","name":"Guadalupe Rv at Kerrville","river":"Guadalupe River","county":"Kerr","lat":30.0441,"lon":-99.1403,"params":"00065,00060"},
{"id":"08167000","name":"Guadalupe Rv at Comfort","river":"Guadalupe River","county":"Kendall","lat":29.9694,"lon":-98.8925,"params":"00065,00060"},
{"id":"08176500","name":"Guadalupe Rv at Victoria","river":"Guadalupe River","county":"Victoria","lat":28.7925,"lon":-97.0128,"params":"00060"},
{"id":"08178000","name":"San Antonio Rv at San Antonio","river":"San Antonio River","county":"Bexar","lat":29.4019,"lon":-98.4997,"params":"00065,00060"},
{"id":"08181800","name":"San Antonio Rv nr Elmendorf","river":"San Antonio River","county":"Bexar","lat":29.2627,"lon":-98.33,"params":"00065,00060"},
{"id":"08105300","name":"San Gabriel Rv nr Weir","river":"San Gabriel River","county":"Williamson","lat":30.6849,"lon":-97.5925,"params":"00065,00060"},
{"id":"08104500","name":"Little Rv nr Little River","river":"Little River","county":"Bell","lat":30.9663,"lon":-97.3456,"params":"00065,00060"}]';

INSERT INTO stations(station_id,source,source_station_id,name,river,county,lat,lon,supported_parameters,active,source_url)
SELECT CONCAT('usgs-',id),'USGS',id,name,river,county,lat,lon,params,1,
       CONCAT('https://waterdata.usgs.gov/monitoring-location/',id,'/')
FROM OPENJSON(@stations) WITH(id NVARCHAR(20),name NVARCHAR(200),river NVARCHAR(120),county NVARCHAR(80),lat FLOAT,lon FLOAT,params NVARCHAR(50));

INSERT INTO station_links(usgs_station_id,noaa_gauge_id,verified,method) VALUES
('usgs-08167500','SPBT2',1,'manual NWPS cross-check'),('usgs-08168500','NBRT2',1,'manual NWPS cross-check'),
('usgs-08171000','WMBT2',1,'NWPS USGS ID verified'),('usgs-08170500','SMCT2',1,'manual NWPS cross-check'),
('usgs-08158000','ATIT2',1,'manual NWPS cross-check'),('usgs-08166200','KRVT2',1,'manual NWPS cross-check'),
('usgs-08176500','VICT2',1,'manual NWPS cross-check');
UPDATE station_links SET action_stage=10,minor_stage=13,moderate_stage=17,major_stage=26 WHERE noaa_gauge_id='WMBT2';

INSERT INTO local_impact_sites(impact_site_id,station_id,name,kind,threshold_stage,description,lat,lon,source_url,verification_status,verified_at)
VALUES('noaa-wmbt2-low-crossings','usgs-08171000','Low-lying crossings near Wimberley','road_crossing',6,
       'Official NOAA impact guidance says low-lying areas and some secondary-road crossings may begin to flood near this stage.',
       NULL,NULL,'https://water.noaa.gov/gauges/wmbt2','official',SYSUTCDATETIME());
