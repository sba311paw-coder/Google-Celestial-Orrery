NASA/JPL Horizons Precomputed Ephemeris Table — Celestial Orrery
================================================================

Source      : NASA/JPL-Caltech Solar System Dynamics, Horizons System
              https://ssd.jpl.nasa.gov/horizons/
API         : https://ssd.jpl.nasa.gov/api/horizons.api (EPHEM_TYPE=VECTORS, VEC_TABLE=2)
Date fetched: 2026-12-12
Time span   : 2026-01-01 to 2029-01-01 (TDB, JD 2461041.5 to 2462137.5)
Frame       : Ecliptic of J2000.0 (REF_PLANE=ECLIPTIC, REF_SYSTEM=ICRF)
Units       : Position (X, Y, Z) in AU; Velocity (VX, VY, VZ) in AU/day (OUT_UNITS=AU-D)
Centers     : Heliocentric Sun (500@10) for planets, small bodies & deep-space probes;
              Geocentric Earth (500@399) for Moon (301)
Interpolation: Cubic Hermite spline using stored positions and velocities
Binary file : horizons-2026-2028.bin (524,408 bytes)

Included bodies (17):
  - mercury              | Mercury (199)                   {source: DE441} | center=500@10 | step=1 d | samples=1097
  - venus                | Venus (299)                     {source: DE441} | center=500@10 | step=1 d | samples=1097
  - earth                | Earth (399)                     {source: DE441} | center=500@10 | step=1 d | samples=1097
  - mars                 | Mars (499)                      {source: mar099} | center=500@10 | step=1 d | samples=1097
  - jupiter              | Jupiter (599)                   {source: jup365_merged} | center=500@10 | step=1 d | samples=1097
  - saturn               | Saturn (699)                    {source: sat441l} | center=500@10 | step=1 d | samples=1097
  - uranus               | Uranus (799)                    {source: ura184_merged} | center=500@10 | step=1 d | samples=1097
  - neptune              | Neptune (899)                   {source: nep098_merged} | center=500@10 | step=1 d | samples=1097
  - pluto                | Pluto (999)                     {source: plu060_merged} | center=500@10 | step=1 d | samples=1097
  - ceres                | 1 Ceres (A801 AA)               {source: JPL#48} | center=500@10 | step=1 d | samples=1097
  - vesta                | 4 Vesta (A807 FA)               {source: JPL#36} | center=500@10 | step=1 d | samples=1097
  - moon                 | Moon (301)                      {source: DE441} | center=500@399 | step=6 h | samples=4385
  - voyager-1            | Voyager 1 (spacecraft) (-31)    {source: Voyager_1_ST+refit2022_m} | center=500@10 | step=1 d | samples=1097
  - voyager-2            | Voyager 2 (spacecraft) (-32)    {source: Voyager_2_ST+refit2022_m} | center=500@10 | step=1 d | samples=1097
  - parker-solar-probe   | Parker Solar Probe (spacecraft) (-96) {source: psp_merged} | center=500@10 | step=1 d | samples=1097
  - juno                 | Juno (spacecraft) (-61)         {source: Juno_merged} [coverage 2026-01-01..2028-09-01] | center=500@10 | step=1 d | samples=975
  - jwst                 | James Webb Space Telescope (spacecraft) (-170) {source: JWST_merged} | center=500@10 | step=1 d | samples=1097

Data Policy:
  Generated offline by scripts/build-horizons-tables.mjs so user browsers never
  call the JPL Horizons API directly. U.S. Government / NASA JPL public-domain data.
