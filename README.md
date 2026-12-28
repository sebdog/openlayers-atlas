# OpenLayers Atlas

An interactive world map built with Vue 3 and OpenLayers. Switch between MGRS and latitude/longitude grids, explore KML overlays, and pan or zoom through map data.

## Features

- OpenStreetMap base map with pan, zoom, and attribution controls
- MGRS grid rendering with zone, 100 km, and progressively finer grid levels
- Latitude/longitude graticule with labeled coordinates
- Grid visibility and grid-type controls
- KML upload support for point, line, and polygon geometries
- Uploaded-file list with per-file visibility controls
- Automatic map fitting to uploaded KML features
- Responsive layout for desktop and mobile screens

## Getting started

### Prerequisites

- Node.js 18 or newer
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Vite prints the local development URL in the terminal, usually `http://localhost:5173`.

### Production build

```bash
npm run build
```

The production files are written to `dist/`.

### Preview the build

```bash
npm run preview
```

## Usage

1. Use the map to pan and zoom.
2. Choose **MGRS** or **Lat-Lon** in the **Grid type** control.
3. Use **Grid on** or **Grid off** to show or hide the selected grid.
4. Select **Upload KML** to add a local `.kml` file.
5. Open **Files** to toggle uploaded KML layers on or off.

The included `test-files/` directory contains example KML data for trying the upload workflow.

## Technology

- [Vue 3](https://vuejs.org/)
- [OpenLayers](https://openlayers.org/)
- [Vite](https://vite.dev/)
- [NGA Grid JavaScript](https://github.com/ngageoint/grid-js)
- [NGA MGRS JavaScript](https://github.com/ngageoint/mgrs-js)

## Project structure

```text
src/
  kml/
    layer.js       # OpenLayers vector layer for uploaded KML features
    parser.js      # KML parsing and geometry filtering
  mgrs/
    grid.js        # MGRS and latitude/longitude grid generation
  App.vue          # Application layout and map controls
  main.js          # Vue and global style entry point
  style.css        # Application styles
test-files/        # Example KML files
```

## License

This project is licensed under the [MIT License](LICENSE).
