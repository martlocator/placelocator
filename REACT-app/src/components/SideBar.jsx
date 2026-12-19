export default function SideBar(){
    return(
        <header className="header">
        <aside id="sidebar">
                <span className="logo">Findlocation</span>
                <br />
                <br />
                <label> find your location</label>  
            <div class="custom-searchbox">
                <input type="text" placeholder="Enter the location" />
                <button> Search </button>
                <button title="Follow my location">📍</button>
            </div>
            <div id="suggestions"></div>
            
        </aside>
    </header>
    )
}