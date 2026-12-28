import Feature from 'ol/Feature.js'
import GeometryCollection from 'ol/geom/GeometryCollection.js'
import LineString from 'ol/geom/LineString.js'
import OLPoint from 'ol/geom/Point.js'
import { transform, transformExtent } from 'ol/proj.js'
import { Fill, Stroke, Style, Text } from 'ol/style.js'
import Graticule from 'ol/layer/Graticule.js'
import LayerGroup from 'ol/layer/Group.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorSource from 'ol/source/Vector.js'
import { Bounds, Point as GridPoint } from '@ngageoint/grid-js'
import { GridType, GridZones, MGRS, UTM } from '@ngageoint/mgrs-js'

const GRID_SPACING_PIXELS = 12
const OVERVIEW_GRID_SPACING_PIXELS = 36

function getGridType(resolution) {
  if (resolution > GridType.HUNDRED_KILOMETER / GRID_SPACING_PIXELS) return GridType.GZD
  if (resolution > GridType.TEN_KILOMETER / GRID_SPACING_PIXELS) return GridType.HUNDRED_KILOMETER
  if (resolution > GridType.KILOMETER / GRID_SPACING_PIXELS) return GridType.TEN_KILOMETER
  if (resolution > GridType.HUNDRED_METER / GRID_SPACING_PIXELS) return GridType.KILOMETER
  if (resolution > GridType.TEN_METER / GRID_SPACING_PIXELS) return GridType.HUNDRED_METER
  if (resolution > GridType.METER / GRID_SPACING_PIXELS) return GridType.TEN_METER
  return GridType.METER
}

function getUtmGridLine(line, zone) {
  const point1 = line.getPoint1().toDegrees()
  const point2 = line.getPoint2().toDegrees()
  const utm1 = UTM.from(point1, zone.getNumber(), zone.getHemisphere())
  const utm2 = UTM.from(point2, zone.getNumber(), zone.getHemisphere())

  return {
    diagonal: Math.abs(utm1.getEasting() - utm2.getEasting()) > 1 &&
      Math.abs(utm1.getNorthing() - utm2.getNorthing()) > 1,
    easting1: utm1.getEasting(),
    easting2: utm2.getEasting(),
    northing1: utm1.getNorthing(),
    northing2: utm2.getNorthing(),
  }
}

export function createMgrsGrid({ getGridState, setAxes }) {
  const gridTypes = [
    GridType.GZD,
    GridType.HUNDRED_KILOMETER,
    GridType.TEN_KILOMETER,
    GridType.KILOMETER,
    GridType.HUNDRED_METER,
    GridType.TEN_METER,
    GridType.METER,
  ]
  const gridFeatures = new Map(
    gridTypes.map((gridType) => [
      gridType,
      new Feature({
        geometry: new GeometryCollection([]),
        gridType,
      }),
    ]),
  )
  const gridSource = new VectorSource({ wrapX: false })
  gridSource.addFeatures([...gridFeatures.values()])
  const gridStyles = new Map([
    [
      GridType.GZD,
      new Style({ stroke: new Stroke({ color: '#c93434', width: 2.5 }) }),
    ],
    [
      GridType.HUNDRED_KILOMETER,
      new Style({ stroke: new Stroke({ color: '#27834d', width: 1.25 }) }),
    ],
    [
      GridType.TEN_KILOMETER,
      new Style({ stroke: new Stroke({ color: '#202326', width: 0.6 }) }),
    ],
    [
      GridType.KILOMETER,
      new Style({ stroke: new Stroke({ color: '#202326', width: 0.6 }) }),
    ],
    [
      GridType.HUNDRED_METER,
      new Style({ stroke: new Stroke({ color: '#202326', width: 0.6 }) }),
    ],
    [
      GridType.TEN_METER,
      new Style({ stroke: new Stroke({ color: '#202326', width: 0.6 }) }),
    ],
    [
      GridType.METER,
      new Style({ stroke: new Stroke({ color: '#202326', width: 0.6 }) }),
    ],
  ])
  const blackGridLayer = new VectorLayer({
    source: gridSource,
    style: (feature) => {
      const type = feature.get('gridType')
      return type !== GridType.GZD && type !== GridType.HUNDRED_KILOMETER
        ? gridStyles.get(type)
        : undefined
    },
  })
  blackGridLayer.setZIndex(10)
  const hundredKilometerLayer = new VectorLayer({
    source: gridSource,
    style: (feature) => feature.get('gridType') === GridType.HUNDRED_KILOMETER
      ? gridStyles.get(GridType.HUNDRED_KILOMETER)
      : undefined,
  })
  hundredKilometerLayer.setZIndex(20)
  const gzdLayer = new VectorLayer({
    source: gridSource,
    style: (feature) => feature.get('gridType') === GridType.GZD
      ? gridStyles.get(GridType.GZD)
      : undefined,
  })
  gzdLayer.setZIndex(30)
  const axisSource = new VectorSource({ wrapX: false })
  const axisLayer = new VectorLayer({
    source: axisSource,
    style: (feature) => new Style({
      text: new Text({
        text: feature.get('label'),
        font: '600 11px "Segoe UI", sans-serif',
        fill: new Fill({ color: '#264c4b' }),
        stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.96)', width: 3 }),
        textAlign: feature.get('axis') === 'northing' ? 'right' : 'center',
        offsetX: feature.get('axis') === 'northing' ? -8 : 0,
        offsetY: feature.get('axis') === 'easting' ? -12 : 0,
      }),
    }),
  })
  axisLayer.setZIndex(40)
  const gridLayerGroup = new LayerGroup({
    layers: [blackGridLayer, hundredKilometerLayer, gzdLayer, axisLayer],
  })
  const graticuleLayer = new Graticule({
    visible: false,
    showLabels: true,
    targetSize: 160,
    strokeStyle: new Stroke({ color: '#e87519', width: 1.25, lineDash: [8, 6] }),
    wrapX: true,
  })
  graticuleLayer.setZIndex(50)

  let map

  function updateGrid() {
    const { gridVisible, selectedGridType } = getGridState()
    if (!map || !gridVisible || selectedGridType !== 'mgrs') return

    const size = map.getSize()
    if (!size) return

    const view = map.getView()
    const [west, south, east, north] = transformExtent(
      view.calculateExtent(size),
      view.getProjection(),
      'EPSG:4326',
    )
    const gridBounds = Bounds.degrees(
      Math.max(-180, west),
      Math.max(-80, south),
      Math.min(180, east),
      Math.min(84, north),
    )

    if (gridBounds.getWest() >= gridBounds.getEast() || gridBounds.getSouth() >= gridBounds.getNorth()) {
      for (const feature of gridFeatures.values()) {
        feature.setGeometry(new GeometryCollection([]))
      }
      axisSource.clear(true)
      return
    }

    const gridType = getGridType(view.getResolution())
    const visibleGridTypes = [GridType.GZD, GridType.HUNDRED_KILOMETER]
    if (gridType !== GridType.GZD && gridType !== GridType.HUNDRED_KILOMETER) {
      visibleGridTypes.push(gridType)
    }
    const hundredKilometerStride = Math.max(
      1,
      Math.ceil((OVERVIEW_GRID_SPACING_PIXELS * view.getResolution()) / GridType.HUNDRED_KILOMETER),
    )
    const geometries = new Map(gridTypes.map((type) => [type, []]))
    const labelCandidates = []
    const width = size[0]
    const height = size[1]

    for (const zone of GridZones.getZones(gridBounds)) {
      for (const lineType of visibleGridTypes) {
        const lines = zone.getLines(gridBounds, lineType) ?? []
        for (const line of lines) {
          let utmLine
          if (lineType !== GridType.GZD) {
            utmLine = getUtmGridLine(line, zone)
            // Discard clipped edge stubs that are not aligned to either UTM axis.
            if (utmLine.diagonal) continue

            if (lineType === GridType.HUNDRED_KILOMETER && hundredKilometerStride > 1) {
              const isEastingLine = Math.abs(utmLine.easting1 - utmLine.easting2) <= 1
              const coordinate = isEastingLine ? utmLine.easting1 : utmLine.northing1
              if (Math.round(coordinate / lineType) % hundredKilometerStride !== 0) continue
            }
          }

          const point1 = line.getPoint1().toDegrees()
          const point2 = line.getPoint2().toDegrees()
          const coordinate1 = transform(
            [point1.getLongitude(), point1.getLatitude()],
            'EPSG:4326',
            view.getProjection(),
          )
          const coordinate2 = transform(
            [point2.getLongitude(), point2.getLatitude()],
            'EPSG:4326',
            view.getProjection(),
          )
          geometries.get(lineType).push(new LineString([coordinate1, coordinate2]))

          if (lineType !== gridType) continue

          const pixel1 = map.getPixelFromCoordinate(coordinate1)
          const pixel2 = map.getPixelFromCoordinate(coordinate2)
          if (!pixel1 || !pixel2) continue

          const isEastingLine = Math.abs(pixel2[0] - pixel1[0]) < Math.abs(pixel2[1] - pixel1[1])
          const axis = isEastingLine ? 'easting' : 'northing'
          const edge = isEastingLine ? 'bottom' : 'right'
          const edgePosition = edge === 'bottom' ? height - 24 : width - 18
          const delta = edge === 'bottom' ? pixel2[1] - pixel1[1] : pixel2[0] - pixel1[0]

          if (delta === 0) continue

          const start = edge === 'bottom' ? pixel1[1] : pixel1[0]
          const fraction = (edgePosition - start) / delta
          if (fraction < 0 || fraction > 1) continue

          const pixel = [
            pixel1[0] + fraction * (pixel2[0] - pixel1[0]),
            pixel1[1] + fraction * (pixel2[1] - pixel1[1]),
          ]
          if (
            (axis === 'easting' && (pixel[0] < 24 || pixel[0] > width - 96)) ||
            (axis === 'northing' && (pixel[1] < 100 || pixel[1] > height - 140))
          ) {
            continue
          }

          const coordinate = transform(
            map.getCoordinateFromPixel(pixel),
            view.getProjection(),
            'EPSG:4326',
          )
          let label
          if (gridType === GridType.GZD) {
            const value = axis === 'easting' ? coordinate[0] : coordinate[1]
            const direction = axis === 'easting'
              ? value < 0 ? 'W' : 'E'
              : value < 0 ? 'S' : 'N'
            label = `${Math.round(Math.abs(value))}°${direction}`
          } else {
            const mgrs = MGRS.from(
              GridPoint.point(
                Math.max(-179.999999, Math.min(179.999999, coordinate[0])),
                Math.max(-79.999999, Math.min(83.999999, coordinate[1])),
              ),
            )
            const value = axis === 'easting' ? mgrs.getUTMEasting() : mgrs.getUTMNorthing()
            const meters = Math.round(value / gridType) * gridType
            label = `${mgrs.getZone()} ${axis === 'easting' ? 'E' : 'N'} ${meters}`
          }

          labelCandidates.push({
            axis,
            label,
            pixel,
            position: axis === 'easting' ? pixel[0] : pixel[1],
          })
        }
      }
    }

    for (const [type, feature] of gridFeatures) {
      feature.setGeometry(new GeometryCollection(geometries.get(type)))
    }
    setAxes(
      gridType === GridType.GZD ? 'Longitude' : 'MGRS Easting (m)',
      gridType === GridType.GZD ? 'Latitude' : 'MGRS Northing (m)',
    )

    const labels = []
    for (const axis of ['easting', 'northing']) {
      const candidates = labelCandidates
        .filter((candidate) => candidate.axis === axis)
        .sort((a, b) => a.position - b.position)
      let previousPosition = -Infinity
      for (const candidate of candidates) {
        if (candidate.position - previousPosition < 72) continue
        labels.push(
          new Feature({
            geometry: new OLPoint(map.getCoordinateFromPixel(candidate.pixel)),
            axis,
            label: candidate.label,
          }),
        )
        previousPosition = candidate.position
      }
    }

    axisSource.clear(true)
    axisSource.addFeatures(labels)
  }

  function updateVisibility() {
    const { gridVisible, selectedGridType } = getGridState()
    const mgrsVisible = gridVisible && selectedGridType === 'mgrs'
    gridLayerGroup.setVisible(mgrsVisible)
    graticuleLayer.setVisible(gridVisible && selectedGridType === 'latlon')

    if (selectedGridType === 'latlon') {
      setAxes('Longitude', 'Latitude')
    } else if (mgrsVisible) {
      updateGrid()
    }
  }

  return {
    graticuleLayer,
    gridLayerGroup,
    setMap(value) {
      map = value
    },
    updateGrid,
    updateVisibility,
  }
}
