

const MIN_CHARS = 2;      // start suggesting after this many letters while typing
const DEBOUNCE_MS = 400;  // wait until the user pauses typing

const searchInput = document.getElementById('SearchInput');
const suggestionsBox = document.getElementById('suggestions');

let placeMarker = null;
let SelectedMarker = null;
let debounceTimer = null;
let controller = null;    // used to cancel an outdated request


// Ask Photon (OpenStreetMap search made for typing) for matching places,
// biased toward the user's position so nearby places rank first.
async function fetchPlaces(query) {
  if (controller) controller.abort();
  controller = new AbortController();

  const center = map.getCenter();
  const [lat, lon] = lastlatlng || [center.lat, center.lng];
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lat=${lat}&lon=${lon}`;

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('Server returned ' + response.status);
    return (await response.json()).features;
  } catch (error) {
    if (error.name !== 'AbortError') showMessage('Search failed. Please try again.');
    return null;
  }
}

function showMessage(text) {
  const message = document.createElement('p');
  message.className = 'suggestion-msg';
  message.textContent = text;
  suggestionsBox.replaceChildren(message);
}
// create boxes for recommendation of both the search results and nearby places results
function makeCard(title, detail, onClick){
  const strong= document.createElement('strong');
    strong.textContent = title;

  const small = document.createElement('small');
    small.textContent = detail;

  const card = document.createElement('div');
    card.className = 'suggestion';
    card.append(strong, small);
    card.addEventListener('click', onClick);
    return card;
}
// Build one rectangular card per place (textContent keeps names safe)
function renderSuggestions(features) {
  if (!features.length) return showMessage('No places found.');
  const cards = features.map(function (feature) {
    const p = feature.properties;

    const detail = [p.street, p.district, p.city, p.state, p.country]
      .filter(Boolean)
      .join(', ');
    
    return makeCard(p.name || p.street || 'Unnamed place', detail, function () {
      selectPlace(feature);});
    });

  suggestionsBox.replaceChildren(...cards);
}
// calculate the distance in meters and in kilometers
function FormatDistance(meters){
  return meters < 1000 ? meters + ' m': (meters/1000).toFixed(1) + ' km'
}
// Turn coordinates into a readable address using Photon's reverse search
async function DescribeLocation(lat,lon){
  try{
    const response = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`)
    if (!response.ok) throw new Error('Server returned ' + response.status);

    const p = (await response.json()).features[0]?.properties;
    if (!p) return null;
    // make sure the name does not repeat because street, district, city, and country can have the same name
    return [...new Set([p.name, p.street, p.district, p.city, p.country])].filter(Boolean).join(', ');
  }catch(error){
    console.error(error);
    return null;
  }
}
// Build popup content from text
function Popupcontent(title, detail, lat, lon){
  const link = document.createElement('a');
  link.href = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  link.textContent = 'View in Google Map';
  link.target = '_blank'; // open in a new tab
  link.rel = 'noopener noreferrer'; // safety for links that open a new tab
  const box = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = title;
  const small = document.createElement('small');
  small.textContent = detail;

  box.append(strong, document.createElement('br'), small, document.createElement('br'), link);
  return box;
}
function SelectMarker(marker){
  deselectMarker(); // only one selected at a time
  SelectedMarker = marker;
  marker.getElement().classList.add('marker-selected');
}
// when you stop selecting the marker, the highlight will disappear.
function deselectMarker(){
  if (SelectedMarker) SelectedMarker.getElement()?.classList.remove('marker-selected');
  SelectedMarker = null;
}

function removeMarker(marker){
  if (!marker) return;
  if (marker === SelectedMarker) deselectMarker(); // clean up the highlight first
  map.removeLayer(marker);
  if (marker === placeMarker) placeMarker = null;
}
// Show the chosen place on the map
function selectPlace(feature) {
  const [lon, lat] = feature.geometry.coordinates; // GeoJSON order is lon, lat
  const name = feature.properties.name || 'Selected place';

  setFollowing(false); // keep the map on the result


  removeMarker(placeMarker);
  placeMarker = L.marker([lat, lon], {draggable: true})
  .addTo(map)
  .bindPopup(Popupcontent(name, lat.toFixed(5) + ',' + lon.toFixed(5), lat, lon))
  .openPopup();

  placeMarker.on('click', function(event){
    SelectMarker(event.target)

  })

  placeMarker.on('dragend', async function (event){
    const marker = event.target;
    const position = marker.getLatLng() ;
    const {lat, lng} = position;
    const coords = lat.toFixed(5) + ', ' + lng.toFixed(5);

    // Show the coordinates right away, then replace them with the address
    marker.setPopupContent(Popupcontent('Looking up addresses...', coords,lat,lng)).openPopup();

    const address = await DescribeLocation(lat, lng);

    // stop if the marker was replaced or moved again
    if (marker !== placeMarker || !marker.getLatLng().equals(position)) return;

    marker.setPopupContent(Popupcontent(address || 'No address found', coords, lat, lng)).openPopup();
  });
  map.flyTo([lat, lon], 16);

  searchInput.value = name;
  suggestionsBox.replaceChildren();
}

// Typing uses MIN_CHARS; the button works from 1 letter and jumps
// straight to the place when there is only one match.
async function runSearch(fromButton = false) {
  const query = searchInput.value.trim();
  if (query.length < (fromButton ? 1 : MIN_CHARS)) return suggestionsBox.replaceChildren();

  const features = await fetchPlaces(query);
  if (!features) return;

  if (fromButton && features.length === 1) selectPlace(features[0]);
  else renderSuggestions(features);
}

function searchNow() {
  clearTimeout(debounceTimer);
  runSearch(true);
}

searchInput.addEventListener('input', function () {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runSearch, DEBOUNCE_MS);
});
document.getElementById('Searchbtn').addEventListener('click', searchNow);
searchInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') searchNow();
});
map.on('click', function(){
  deselectMarker();
})
// keyboard listener (with delete option)
document.addEventListener('keydown', function(e){
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;// only these two keys
  if (!SelectedMarker) return; // nothing selected
// do nothing while the user is typing
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  e.preventDefault();
  removeMarker(SelectedMarker);
})
const nearbyLayer = L.layerGroup().addTo(map);

const CATEGORIES = {
    cafe: {label: "Cafe", tag: '"amenity"="cafe"'},
    mall: {label: "Mall", tag: '"shop"="mall"'},
    restaurant: {label: "Restaurant", tag: '"amenity"="restaurant"'},
    pharmacy: {label: "Pharmacy", tag: '"amenity"="pharmacy"'},
    atm: {label: "Atm", tag: '"amenity"="atm"'},
    hospital: {label: "Hospital", tag: '"amenity"="hospital"'}
}
function escapeHtml(text){
    return String(text).replace(/[&<>"']/g, function(c){
        return{'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
async function findNearby(){
    if (!lastlatlng){
        return showMessage('Your location is not available, Allow location access and try again.');
    }
    const category = CATEGORIES[document.getElementById('NearbyType').value];
    const radius = 1500;
    const [lat, lon] = lastlatlng;
    const query = `
    [out:json][timeout:25];nwr[${category.tag}](around:${radius},${lat},${lon});
    out center 50;`;
    const button = document.getElementById('NearbyBtn');
    button.disabled = true;
    button.textContent = 'Searching...';

    try{
        const response = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST', 
            body: 'data=' + encodeURIComponent(query)
        });
        if (!response.ok) throw new Error (' Server returned ' + response.status);
        const data = await response.json();
        nearbyLayer.clearLayers();
        // keep places that is in the data, and calculate the distance
        const places= data.elements
        .map(function(el){
            const pLat = el.lat !== undefined ? el.lat: el.center && el.center.lat;
            const pLon = el.lon !== undefined ? el.lon:el.center && el.center.lon;
            if (pLat === undefined || pLon === undefined) return null;
            return {
                name: (el.tags && el.tags.name) || 'Unnamed ' + category.label.toLowerCase(),
                latlng: [pLat,pLon],
                distance: Math.round(map.distance(lastlatlng, [pLat, pLon]))
            };
        })
        .filter(Boolean)
        .sort(function(a,b){return a.distance - b.distance;});
        if (places.length === 0){
            return showMessage('No ' + category.label.toLowerCase() + 'found within' + radius + ' m.');
        }
        places.forEach(function(place){
            place.marker= L.circleMarker(place.latlng, {
                radius: 8,
                color: '#6aeb1a',
                fillColor: '#bbf436',
                fillOpacity: 0.85,
            })
            .bindPopup('<b>' + escapeHtml(place.name) + '</b><br>' + FormatDistance(place.distance) + ' away<br>' + '<a href = "https://www.google.com/maps/search/?api=1&query=' + place.latlng[0] + ',' + place.latlng[1] + '" target = "_blank" rel = "noopener noreferrer"> View in GoogleMap </a>')
            .addTo(nearbyLayer);
        });
        // add cards code for hovering 
        const cards = places.map(function(place){
          const card = makeCard(place.name, FormatDistance(place.distance) + ' away', function (){
            setFollowing(false);  // keep the map where we send it
            map.flyTo(place.latlng, 17);
            map.once('moveend', function(){place.marker.openPopup();}); // the message will pop up automatically after move to marker

          });
          card.addEventListener('mouseenter', function(){place.marker.setStyle({radius: 12});});
          card.addEventListener('mouseleave', function(){place.marker.setStyle({radius: 8});});
          return card
        })
        const summary = document.createElement('p');
        summary.className = 'suggestion-msg';
        summary.textContent = places.length + ' ' + category.label.toLowerCase() + ' withtin ' + radius + ' m'

        suggestionsBox.replaceChildren(summary, ...cards);
        // Stop auto-follow so the map stays on the results, then zoom to fit them
        setFollowing(false);
        const bounds = L.latLngBounds(places.map(function(p){
            return p.latlng;
        }));
        bounds.extend(lastlatlng);
        map.fitBounds(bounds, {padding: [40,40], maxZoom: 15});
    }catch(error){
        console.error(error);
        showMessage('Could not load nearby places. Please try again in a moment.');
    } finally{
        button.disabled = false;
        button.textContent = 'Near me';
    }
}
document.getElementById('NearbyBtn').addEventListener('click', findNearby);
