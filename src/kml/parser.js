import KML from 'ol/format/KML.js'

const supportedGeometryTypes = new Set([
  'Point',
  'MultiPoint',
  'LineString',
  'MultiLineString',
  'Polygon',
  'MultiPolygon',
  'GeometryCollection',
])

export function parseKmlFeatures(xml, featureProjection) {
  return new KML({ extractStyles: false })
    .readFeatures(xml, { featureProjection })
    .filter((feature) => {
      const geometry = feature.getGeometry()
      return geometry && supportedGeometryTypes.has(geometry.getType())
    })
}
