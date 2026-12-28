import CircleStyle from 'ol/style/Circle.js'
import { Fill, Stroke, Style, Text } from 'ol/style.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorSource from 'ol/source/Vector.js'

function getKmlFeatureStyle(feature) {
  const name = feature.get('name')
  return new Style({
    fill: new Fill({ color: 'rgba(24, 123, 120, 0.18)' }),
    stroke: new Stroke({ color: '#187b78', width: 2.5 }),
    image: new CircleStyle({
      radius: 6,
      fill: new Fill({ color: '#187b78' }),
      stroke: new Stroke({ color: '#ffffff', width: 2 }),
    }),
    text: name
      ? new Text({
          text: String(name),
          placement: 'point',
          textAlign: 'center',
          font: '600 13px "Segoe UI", sans-serif',
          fill: new Fill({ color: '#173c3a' }),
          stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.95)', width: 3 }),
          overflow: true,
        })
      : undefined,
  })
}

export function createKmlLayer(features, zIndex) {
  const source = new VectorSource({ wrapX: false })
  source.addFeatures(features)
  const layer = new VectorLayer({ source, style: getKmlFeatureStyle })
  layer.setZIndex(zIndex)
  return layer
}
