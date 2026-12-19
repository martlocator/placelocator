    const map = L.map('map').setView([11.5564, 104.9282], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '&copy; OpenStreetMap contributors'}).addTo(map);
    let following = true;
    let lastlatlng = null;
    let locationmarker = null;
    const locatebtn = document.getElementById('Locatebtn');
    function setFollowing(value){
        following = value;
        locatebtn.classList.toggle('following', value);
    }
    setFollowing(true); 
    // load up and check for user's coordinates
    if ('geolocation' in navigator){
        let fixed= true;
        navigator.geolocation.watchPosition(function(position){
            lastlatlng = [position.coords.latitude, position.coords.longitude];

                if (!locationmarker){
                    locationmarker = L.marker(lastlatlng).addTo(map).bindPopup('អ្នកនៅទីនេះ!');
                }else{
                    locationmarker.setLatLng(lastlatlng);
                }
                if (fixed){
                    map.setView(lastlatlng,15);
                    locationmarker.openPopup();
                    fixed = false;
                }else if (following){
                    map.panTo(lastlatlng);
                }
            },
                
        function(error){
            console.warn('Geolocation error:', error.message);
        },
        {enableHighAccuracy: true, maximumAge: 5000}
        );
    }else{
    alert('Geolocation is not supported in this browser ');
    }
    // Dragging the map manually stops auto-follow
    map.on('dragstart', function(){setFollowing(false);});
    // 📍 button: resume following and jump back to current position
    locatebtn.addEventListener('click', function(){setFollowing(true);
        if (lastlatlng) map.flyTo(lastlatlng, 16);
    });

    const handle = document.getElementById('resize');
    const root = document.documentElement;
    const MIN_WIDTH = 250;
    const MAX_WIDTH = 500;
    let dragging = false;

    //start the dragging when click and hold
    handle.addEventListener('pointerdown', function(e){
        dragging = true;
        document.body.style.userSelect = 'none'
    });
    // follow pointer when moving
    document.addEventListener('pointermove', function(e){
        if (!dragging) return;
        const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, e.clientX));
        root.style.setProperty('--sidebar-width', width + 'px');
        map.invalidateSize()
    });
    // stop dragging
    document.addEventListener('pointerup',function(){
        if (!dragging) return;
        dragging = false;
        document.body.style.userSelect = '';
        map.invalidateSize()
    })
    



    