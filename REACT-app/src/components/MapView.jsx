import {MapContainer, TileLayer} from 'react-leaflet' 

export default function MapView() {
  return(
    <main>
      <MapContainer id="map" center= {[11.5564, 104.9282]} zoom={12}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />
      </MapContainer>
    </main>
  )
  
  
}