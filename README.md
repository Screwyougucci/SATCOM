# SATCOMMAND

**Network Edition** is a Windows desktop satellite-data dashboard built with React and Electron, with a native helper core written in Blood.

## First milestone

- NOAA GOES-19 and GOES-18 public full-disk imagery.
- NASA Worldview daily MODIS imagery.
- ISS position telemetry from Where The ISS At.
- Public SatNOGS observation browsing for NORAD 25544.
- Save approved NOAA/NASA images to a local library.
- Dark mission-control interface and rotating image viewer.
- Blood native core source, checks, tests, and optional Windows build script.
- GitHub Actions Windows installer build.

## Important scope notes

- This application consumes public data published by third-party services. It does **not** receive satellite RF signals itself.
- SatNOGS observations are published by volunteer ground-station operators. The app cannot control a station or guarantee a live observation.
- ISS position is provider telemetry; it is not an RF link to the ISS.
- NOAA GOES GeoColor imagery must be credited to CIRA/NOAA. NASA imagery must retain its source attribution.
- Blood is early pre-alpha. The native helper is intentionally small; Electron's Node main process handles HTTPS because Blood's TLS implementation is unaudited. Do not use Blood's TLS for production traffic.

## Development on Windows 11

Install Node.js 22 LTS and Git, then in PowerShell:

```powershell
git clone https://github.com/Screwyougucci/SATCOM.git
cd SATCOM
git checkout feature/satcommand-network-edition
npm install
npm run dev
```

## Run tests and build

```powershell
npm test
npm run build
npm run dist:win
```

The Windows installer is written to `release/`.

## Build the Blood core (optional)

Install the Blood compiler from https://github.com/anomalyco/blood, reopen PowerShell, then run:

```powershell
npm run build:blood
```

When present, the compiled helper is packaged into the Electron app and reports native-core readiness. The UI and public-data features do not require Blood to be installed.

## Data providers

- [NOAA GOES imagery](https://www.star.nesdis.noaa.gov/GOES/)
- [NASA Worldview](https://worldview.earthdata.nasa.gov/)
- [SatNOGS Network API](https://docs.satnogs.org/projects/satnogs-network/en/latest/api.html)
- [Where The ISS At API](https://docs.wheretheiss.at/w/developer)
