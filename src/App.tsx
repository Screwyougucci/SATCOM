import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity, Aperture, ArrowDownToLine, ArrowUpRight, BookImage, CheckCircle2,
  ChevronLeft, ChevronRight, CircleHelp, CloudSun, Command, Database, ExternalLink,
  Globe2, Image as ImageIcon, LocateFixed, Orbit, RadioTower, RefreshCw,
  Satellite, Search, Settings2, ShieldCheck, Signal, X
} from "lucide-react";

type Page = "Overview" | "Earth imagery" | "Ground network" | "ISS tracker" | "Image library";
const navigation: { label: Page; icon: typeof Satellite; detail: string }[] = [
  { label: "Overview", icon: Command, detail: "Mission dashboard" },
  { label: "Earth imagery", icon: CloudSun, detail: "NOAA and NASA images" },
  { label: "Ground network", icon: RadioTower, detail: "Public SatNOGS observations" },
  { label: "ISS tracker", icon: Orbit, detail: "Live orbital position" },
  { label: "Image library", icon: BookImage, detail: "Saved satellite images" }
];
const formatTime = (value?: string | number) => {
  if (!value) return "Time not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};
const pretty = (value: number, digits = 2) => Number.isFinite(value) ? value.toFixed(digits) : "—";

export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  const [images, setImages] = useState<ImageSource[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [iss, setIss] = useState<IssPosition | null>(null);
  const [core, setCore] = useState<CoreStatus>({ available: false, message: "Checking Blood core…" });
  const [library, setLibrary] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState<ImageSource | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [query, setQuery] = useState("");

  const refreshAll = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    setError("");
    try {
      const results = await Promise.allSettled([
        window.satcommand.getHealth(), window.satcommand.getImages(),
        window.satcommand.getIssPosition(), window.satcommand.getObservations(),
        window.satcommand.listLibrary()
      ]);
      const [healthResult, imagesResult, issResult, observationsResult, libraryResult] = results;
      const failed: string[] = [];
      if (healthResult.status === "fulfilled") setCore(healthResult.value.core); else failed.push("app core");
      if (imagesResult.status === "fulfilled") {
        setImages(imagesResult.value);
        setSlideIndex((current) => Math.min(current, Math.max(0, imagesResult.value.length - 1)));
      } else failed.push("imagery");
      if (issResult.status === "fulfilled") setIss(issResult.value); else failed.push("ISS telemetry");
      if (observationsResult.status === "fulfilled") setObservations(observationsResult.value); else failed.push("SatNOGS");
      if (libraryResult.status === "fulfilled") setLibrary(libraryResult.value); else failed.push("image library");
      setError(failed.length ? `Some sources are unavailable: ${failed.join(", ")}. Other feeds remain active.` : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load satellite data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
    const issTimer = window.setInterval(async () => {
      try { setIss(await window.satcommand.getIssPosition()); } catch { /* retain last known position */ }
    }, 10000);
    const dataTimer = window.setInterval(() => void refreshAll(true), 5 * 60 * 1000);
    return () => { window.clearInterval(issTimer); window.clearInterval(dataTimer); };
  }, [refreshAll]);

  useEffect(() => {
    if (!playing || images.length < 2) return;
    const timer = window.setInterval(() => setSlideIndex((index) => (index + 1) % images.length), 6500);
    return () => window.clearInterval(timer);
  }, [playing, images.length]);
  useEffect(() => {
    if (playing && selectedImage && currentImage) setSelectedImage(currentImage);
  }, [slideIndex, playing]);

  const currentImage = images[slideIndex] ?? images[0];
  const filteredObservations = useMemo(() => observations.filter((item) =>
    [item.satellite, item.station, item.status, String(item.id)].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [observations, query]);

  const download = async (image: ImageSource) => {
    const result = await window.satcommand.downloadImage(image);
    if (result.saved) setLibrary(await window.satcommand.listLibrary());
  };
  const openSource = (url: string) => void window.satcommand.openExternal(url);
  const stepSlide = (direction: number) => setSlideIndex((index) => (index + direction + images.length) % images.length);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Satellite size={21} /></div>
          <div><div className="brand-name">SATCOMMAND</div><div className="brand-version">NETWORK EDITION <span>0.1.0</span></div></div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav className="nav-list">
          {navigation.map((item) => {
            const Icon = item.icon;
            return <button key={item.label} className={`nav-item ${page === item.label ? "active" : ""}`} onClick={() => setPage(item.label)}>
              <Icon size={17} /><span>{item.label}</span>{page === item.label && <span className="nav-active-dot" />}
            </button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="network-card">
            <div className="network-card-head"><span className="live-dot" /> PUBLIC DATA NETWORK</div>
            <p>Connected to open satellite-data sources. No dish or SDR required.</p>
            <div className="network-foot"><ShieldCheck size={13} /> Receive-only data mode</div>
          </div>
          <button className="nav-item muted" onClick={() => openSource("https://github.com/Screwyougucci/SATCOM")}><Settings2 size={17} /><span>Project repository</span><ArrowUpRight size={13} /></button>
          <div className="sidebar-user"><div className="user-avatar">SC</div><div><strong>Local station</strong><small>Windows desktop</small></div><span className="user-status" /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>MISSION CONTROL</span><ChevronRight size={13} /> <strong>{page.toUpperCase()}</strong></div>
          <div className="top-actions">
            <div className="data-pill"><span className="live-dot" /> PUBLIC NETWORK</div>
            <button className="icon-button" title="Refresh all data" onClick={() => void refreshAll()} disabled={refreshing}><RefreshCw size={16} className={refreshing ? "spin" : ""} /></button>
            <div className="clock-label">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><div className="eyebrow">SATELLITE DATA • OPEN NETWORKS</div><h1>{page}</h1><p>{navigation.find((item) => item.label === page)?.detail} from public sources.</p></div>
            <button className="button-secondary" onClick={() => void refreshAll()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? "spin" : ""} /> Refresh data</button>
          </div>

          {error && <div className="alert"><CircleHelp size={17} /> {error}</div>}

          {page === "Overview" && <>
            <section className="hero-grid">
              <div className="hero-card">
                <div className="hero-topline"><span><span className="live-dot" /> EARTH OBSERVATION</span><span className="source-tag">NOAA / NESDIS</span></div>
                {currentImage ? <img className="hero-image" src={currentImage.url} alt={currentImage.title} /> : <div className="image-placeholder"><Satellite size={34} />Waiting for imagery sources…</div>}
                <div className="hero-image-footer">
                  <div><h2>{currentImage?.title ?? "Satellite imagery"}</h2><p>{currentImage?.description ?? "Public satellite imagery will appear here."}</p></div>
                  <button className="round-button" onClick={() => { if (currentImage) { setSelectedImage(currentImage); setPlaying(true); } }} title="Open slideshow"><Aperture size={17} /></button>
                </div>
              </div>
              <div className="right-stack">
                <div className="metric-card iss-metric">
                  <div className="card-kicker"><Orbit size={15} /> INTERNATIONAL SPACE STATION <span className="live-text">LIVE</span></div>
                  <div className="iss-coordinates"><strong>{iss ? pretty(iss.latitude, 2) + "°" : "—"}</strong><span>LATITUDE</span><strong>{iss ? pretty(iss.longitude, 2) + "°" : "—"}</strong><span>LONGITUDE</span></div>
                  <div className="metric-divider" />
                  <div className="metric-row"><span>Altitude</span><strong>{iss ? pretty(iss.altitudeKm, 1) + " km" : "—"}</strong></div>
                  <div className="metric-row"><span>Orbital velocity</span><strong>{iss ? Math.round(iss.velocityKmh).toLocaleString() + " km/h" : "—"}</strong></div>
                  <button className="text-link" onClick={() => setPage("ISS tracker")}>Open tracker <ArrowUpRight size={13} /></button>
                </div>
                <div className="metric-card source-card">
                  <div className="card-kicker"><RadioTower size={15} /> PUBLIC GROUND NETWORK</div>
                  <div className="source-number">{observations.length.toString().padStart(2, "0")}<span> recent observations</span></div>
                  <div className="source-copy">SatNOGS community station reports for the ISS catalog number.</div>
                  <button className="text-link" onClick={() => setPage("Ground network")}>Explore observations <ArrowUpRight size={13} /></button>
                </div>
              </div>
            </section>

            <section className="section-block">
              <div className="section-heading"><div><div className="eyebrow">PUBLIC DATA SOURCES</div><h2>Station activity</h2></div><span className="updated-label">{loading ? "Loading sources…" : "Refreshes automatically"}</span></div>
              <div className="status-grid">
                <StatusCard icon={<CloudSun size={18}/>} label="NOAA GOES" value="Satellite imagery" detail="Public full-disk images" status="Image source" />
                <StatusCard icon={<Globe2 size={18}/>} label="NASA WORLDVIEW" value="Earth observation" detail="Public imagery service" status="Image source" />
                <StatusCard icon={<RadioTower size={18}/>} label="SatNOGS" value={observations.length ? `${observations.length} observations` : "Observation feed"} detail="Community ground stations" status={observations.length ? "Data received" : "Checking feed"} />
                <StatusCard icon={<Activity size={18}/>} label="BLOOD CORE" value={core.available ? "Native helper ready" : "Source included"} detail={core.message} status={core.available ? "Available" : "Build optional"} />
              </div>
            </section>

            <section className="section-block">
              <div className="section-heading"><div><div className="eyebrow">LATEST NETWORK REPORTS</div><h2>Recent observations</h2></div><button className="text-link" onClick={() => setPage("Ground network")}>View all <ArrowUpRight size={13}/></button></div>
              <ObservationTable items={observations.slice(0, 4)} onOpen={openSource} />
            </section>
          </>}

          {page === "Earth imagery" && <section className="section-block">
            <div className="section-heading"><div><div className="eyebrow">DOWNLINKED BY PUBLIC PROVIDERS</div><h2>Satellite image catalog</h2><p className="section-subtitle">Imagery is delivered by NOAA and NASA. These are public provider images, not a signal received by your own antenna.</p></div></div>
            <div className="image-grid">
              {images.map((image) => <article className="image-card" key={image.id}>
                <button className="image-click" onClick={() => setSelectedImage(image)}><img src={image.url} alt={image.title} loading="lazy" /><span className="image-open"><Aperture size={16}/> Open image</span></button>
                <div className="image-meta"><span className="source-tag">{image.source}</span><h3>{image.title}</h3><p>{image.description}</p><div className="image-card-bottom"><span>{image.region}</span><button className="small-icon-button" title="Save image" onClick={() => void download(image)}><ArrowDownToLine size={15}/></button></div></div>
              </article>)}
              {!images.length && <div className="empty-state">Satellite imagery sources will appear here when loaded.</div>}
            </div>
          </section>}

          {page === "Ground network" && <section className="section-block">
            <div className="section-heading"><div><div className="eyebrow">COMMUNITY RECEIVING STATIONS</div><h2>SatNOGS observations</h2><p className="section-subtitle">Public observations from volunteer ground stations. This app can browse their published results; it does not remotely control those stations.</p></div></div>
            <div className="toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search satellite, station or status…" /></div><span className="record-count">{filteredObservations.length} RECORDS</span></div>
            <ObservationTable items={filteredObservations} onOpen={openSource} />
            <div className="source-note"><Database size={15}/> API: network.satnogs.org • Public observations under CC BY-SA. Station availability and scheduling are controlled by their operators.</div>
          </section>}

          {page === "ISS tracker" && <section className="tracker-layout">
            <div className="tracker-card">
              <div className="card-kicker"><Orbit size={15}/> NORAD 25544 <span className="live-text">POSITION FEED</span></div>
              <div className="orbit-visual"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-earth"><Globe2 size={64}/></div><div className="orbit-satellite"><Satellite size={23}/></div></div>
              <div className="tracker-status"><span className="live-dot"/> {iss ? "Latest position received" : "Waiting for position data"}</div>
              <p className="tracker-description">The marker is a visual indicator, not a scale-accurate orbital projection. The position data is supplied by Where The ISS At.</p>
            </div>
            <div className="tracker-details">
              <div className="metric-card"><div className="card-kicker"><LocateFixed size={15}/> CURRENT POSITION</div><div className="big-coordinate">{iss ? pretty(iss.latitude, 4) + "°" : "—"} <small>latitude</small></div><div className="big-coordinate">{iss ? pretty(iss.longitude, 4) + "°" : "—"} <small>longitude</small></div><div className="metric-divider"/><div className="metric-row"><span>Altitude</span><strong>{iss ? pretty(iss.altitudeKm, 2) + " km" : "—"}</strong></div><div className="metric-row"><span>Velocity</span><strong>{iss ? Math.round(iss.velocityKmh).toLocaleString() + " km/h" : "—"}</strong></div><div className="metric-row"><span>Visibility</span><strong>{iss?.visibility ?? "—"}</strong></div><div className="metric-row"><span>Data timestamp</span><strong>{iss ? formatTime(iss.timestamp * 1000) : "—"}</strong></div><button className="button-secondary full-width" onClick={() => openSource("https://www.nasa.gov/international-space-station/")}><ExternalLink size={14}/> ISS information</button></div>
              <div className="source-note"><Signal size={15}/> Position refreshes every 10 seconds. Provider rate limits apply.</div>
            </div>
          </section>}

          {page === "Image library" && <section className="section-block">
            <div className="section-heading"><div><div className="eyebrow">LOCAL ARCHIVE</div><h2>Saved satellite images</h2><p className="section-subtitle">Files are saved locally under your Documents/SATCOMMAND/library folder.</p></div><span className="record-count">{library.length} SAVED</span></div>
            {library.length ? <div className="image-grid">{library.map((image) => <article className="image-card" key={image.name}><img className="library-image" src={image.dataUrl} alt={image.name}/><div className="image-meta"><h3>{image.name}</h3><p>Saved to your local station archive.</p></div></article>)}</div> : <div className="empty-state"><ImageIcon size={25}/><strong>Your archive is empty</strong><span>Save an image from the Earth imagery page to start your collection.</span><button className="button-secondary" onClick={() => setPage("Earth imagery")}>Browse imagery</button></div>}
          </section>}
        </div>
        <footer className="footer"><span>SATCOMMAND NETWORK EDITION</span><span>PUBLIC DATA • RECEIVE-ONLY • NOT FOR EMERGENCY OPERATIONS</span></footer>
      </main>

      {selectedImage && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Satellite image viewer">
        <div className="image-modal"><div className="modal-top"><div><span className="source-tag">{selectedImage.source}</span><strong>{selectedImage.title}</strong></div><button className="icon-button" onClick={() => { setSelectedImage(null); setPlaying(false); }}><X size={18}/></button></div>
          <div className="modal-image-wrap"><img src={selectedImage.url} alt={selectedImage.title}/><button className="modal-arrow left" onClick={() => { stepSlide(-1); setSelectedImage(images[(slideIndex - 1 + images.length) % images.length]); }}><ChevronLeft/></button><button className="modal-arrow right" onClick={() => { stepSlide(1); setSelectedImage(images[(slideIndex + 1) % images.length]); }}><ChevronRight/></button></div>
          <div className="modal-bottom"><span>{selectedImage.description} • Credit: {selectedImage.credit}</span><div><button className={`button-secondary ${playing ? "active-toggle" : ""}`} onClick={() => setPlaying(!playing)}>{playing ? "Pause slideshow" : "Play slideshow"}</button><button className="button-primary" onClick={() => void download(selectedImage)}><ArrowDownToLine size={14}/> Save image</button></div></div>
        </div>
      </div>}
    </div>
  );
}

function StatusCard({ icon, label, value, detail, status }: { icon: ReactNode; label: string; value: string; detail: string; status: string }) {
  return <div className="status-card"><div className="status-icon">{icon}</div><div className="status-body"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div><div className="status-footer"><CheckCircle2 size={12}/>{status}</div></div>;
}
function ObservationTable({ items, onOpen }: { items: Observation[]; onOpen: (url: string) => void }) {
  if (!items.length) return <div className="empty-state compact"><RadioTower size={22}/><strong>No public observations returned yet</strong><span>The feed may be quiet, temporarily unavailable, or returning no recent ISS observations.</span><a href="https://network.satnogs.org/" target="_blank" rel="noreferrer">Open SatNOGS Network <ExternalLink size={12}/></a></div>;
  return <div className="table-wrap"><table><thead><tr><th>OBSERVATION</th><th>SATELLITE</th><th>GROUND STATION</th><th>STATUS</th><th>START</th><th></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td className="mono">#{item.id}</td><td>{item.satellite || (item.noradId ? `NORAD ${item.noradId}` : "Unknown")}</td><td>{item.station || "Community station"}</td><td><span className="status-tag">{item.status || "Published"}</span></td><td>{formatTime(item.start)}</td><td><button className="table-link" onClick={() => onOpen(item.dataUrl || item.waterfallUrl || "https://network.satnogs.org/")} title="Open public observation"><ArrowUpRight size={15}/></button></td></tr>)}</tbody></table></div>;
}