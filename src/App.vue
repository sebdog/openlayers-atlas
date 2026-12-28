<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import OLMap from 'ol/Map.js'
import { fromLonLat } from 'ol/proj.js'
import TileLayer from 'ol/layer/Tile.js'
import OSM from 'ol/source/OSM.js'
import View from 'ol/View.js'
import { createKmlLayer } from './kml/layer.js'
import { parseKmlFeatures } from './kml/parser.js'
import { createMgrsGrid } from './mgrs/grid.js'

const mapElement = ref(null)
const kmlFileInput = ref(null)
const kmlStatus = ref('')
const uploadedFiles = shallowRef([])
const uploadedFilesMenuOpen = ref(false)
const horizontalAxis = ref('Longitude')
const verticalAxis = ref('Latitude')
const gridVisible = ref(true)
const selectedGridType = ref('mgrs')
let map
let mgrsGrid
let nextUploadedFileId = 0

function updateGridVisibility() {
  mgrsGrid?.updateVisibility()
}

function toggleGrid() {
  gridVisible.value = !gridVisible.value
}

function toggleUploadedFileVisibility(file) {
  const visible = !file.visible
  file.layer.setVisible(visible)
  uploadedFiles.value = uploadedFiles.value.map((uploadedFile) => (
    uploadedFile.id === file.id ? { ...uploadedFile, visible } : uploadedFile
  ))
}

async function uploadKml(event) {
  const file = event.target.files?.[0]
  if (!file) return

  try {
    const features = parseKmlFeatures(await file.text(), map.getView().getProjection())
    if (features.length === 0) {
      kmlStatus.value = 'No point, line, or polygon features found in this KML file.'
      return
    }

    const id = nextUploadedFileId++
    const layer = createKmlLayer(features, 60 + id)
    map.addLayer(layer)
    uploadedFiles.value = [
      ...uploadedFiles.value,
      {
        id,
        name: file.name,
        featureCount: features.length,
        visible: true,
        layer,
      },
    ]
    map.getView().fit(layer.getSource().getExtent(), {
      padding: [100, 80, 80, 360],
      maxZoom: 16,
      duration: 400,
    })
    kmlStatus.value = `${file.name} · ${features.length} feature${features.length === 1 ? '' : 's'} loaded`
  } catch {
    kmlStatus.value = `Could not read ${file.name} as a KML file.`
  } finally {
    event.target.value = ''
  }
}

watch([gridVisible, selectedGridType], updateGridVisibility)

onMounted(() => {
  mgrsGrid = createMgrsGrid({
    getGridState: () => ({
      gridVisible: gridVisible.value,
      selectedGridType: selectedGridType.value,
    }),
    setAxes: (horizontal, vertical) => {
      horizontalAxis.value = horizontal
      verticalAxis.value = vertical
    },
  })

  map = new OLMap({
    target: mapElement.value,
    layers: [
      new TileLayer({ source: new OSM() }),
      mgrsGrid.gridLayerGroup,
      mgrsGrid.graticuleLayer,
    ],
    view: new View({
      center: fromLonLat([0, 20]),
      zoom: 2,
    }),
  })

  mgrsGrid.setMap(map)
  mgrsGrid.updateVisibility()
  map.on('moveend', mgrsGrid.updateGrid)
  map.once('postrender', mgrsGrid.updateGrid)
})

onBeforeUnmount(() => {
  map?.setTarget(undefined)
})
</script>
<template>
  <main class="map-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="OpenLayers map home">
        <span class="brand-mark" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </span>
        <span>OpenLayers</span>
      </a>
      <div class="topbar-actions">
        <span class="map-label"><span class="status-dot"></span> Interactive map</span>
        <label class="grid-type-control">
          <span>Grid type</span>
          <select v-model="selectedGridType" aria-label="Grid type">
            <option value="mgrs">MGRS</option>
            <option value="latlon">Lat-Lon</option>
          </select>
        </label>
        <input
          ref="kmlFileInput"
          class="kml-file-input"
          type="file"
          accept=".kml,application/vnd.google-earth.kml+xml,application/xml,text/xml"
          @change="uploadKml"
        />
        <button class="kml-upload" type="button" @click="kmlFileInput?.click()">
          Upload KML
        </button>
        <div class="uploaded-files-menu">
          <button
            class="uploaded-files-trigger"
            type="button"
            aria-haspopup="dialog"
            aria-controls="uploaded-files-popover"
            :aria-expanded="uploadedFilesMenuOpen"
            @click="uploadedFilesMenuOpen = !uploadedFilesMenuOpen"
          >
            Files <span class="uploaded-file-count">{{ uploadedFiles.length }}</span>
          </button>
          <div
            v-if="uploadedFilesMenuOpen"
            id="uploaded-files-popover"
            class="uploaded-files-popover"
            role="dialog"
            aria-label="Uploaded KML files"
            @keydown.esc.stop="uploadedFilesMenuOpen = false"
          >
            <p class="uploaded-files-heading">Uploaded files</p>
            <ul v-if="uploadedFiles.length" class="uploaded-files-list">
              <li v-for="file in uploadedFiles" :key="file.id" class="uploaded-file-row">
                <label>
                  <input
                    type="checkbox"
                    :checked="file.visible"
                    @change="toggleUploadedFileVisibility(file)"
                  />
                  <span class="uploaded-file-name">{{ file.name }}</span>
                </label>
                <small>{{ file.featureCount }} feature{{ file.featureCount === 1 ? '' : 's' }}</small>
              </li>
            </ul>
            <p v-else class="uploaded-files-empty">No KML files uploaded yet.</p>
          </div>
        </div>
        <button
          class="grid-toggle"
          type="button"
          :aria-pressed="gridVisible"
          @click="toggleGrid"
        >
          {{ gridVisible ? 'Grid on' : 'Grid off' }}
        </button>
      </div>
    </header>

    <div ref="mapElement" class="map" aria-label="Interactive world map"></div>

    <aside class="map-card">
      <p class="eyebrow">YOUR MAP, YOUR WAY</p>
      <h1>Explore the world.</h1>
      <p>Pan and zoom to explore. Grid coordinates are labeled along the map edges.</p>
      <p v-if="kmlStatus" class="kml-status" role="status">{{ kmlStatus }}</p>
      <div v-show="gridVisible" class="axis-names" aria-label="Map axes">
        <span>{{ horizontalAxis }}</span>
        <span>{{ verticalAxis }}</span>
      </div>
      <div class="map-card-footer">
        <template v-if="selectedGridType === 'mgrs'">
          <span class="legend-item"><span class="grid-swatch gzd-swatch"></span>GZD (4Q)</span>
          <span class="legend-item"><span class="grid-swatch hundred-km-swatch"></span>100 km (4QFJ)</span>
          <span class="legend-item"><span class="grid-swatch detail-swatch"></span>Higher precision</span>
        </template>
        <span v-else class="legend-item"><span class="grid-swatch graticule-swatch"></span>Lat-Lon graticule</span>
        <span class="legend-item"><span class="legend-dot"></span>OpenStreetMap</span>
      </div>
    </aside>
  </main>
</template>
