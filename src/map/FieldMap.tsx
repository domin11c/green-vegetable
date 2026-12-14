import boundary from "./thailand.json";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  Scan,
  Plus,
  Minus,
  Layers,
  ExternalLink,
} from "lucide-react";

import type { Point, Area } from "../agriculture/analysis";
const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const pinUrl = import.meta.env.BASE_URL + "planting-pin.svg";
const pinTitle = "ขยายแผนที่ไปยังจุดปลูกผัก";
const satellite =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const roads = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
type Controls = {
  overview: () => void;
  move: (p: Point) => void;
  zoom: (n: number) => void;
  layer: (sat: boolean) => void;
};
export function FieldMap({
  point,
  choose,
  areas,
}: {
  point: Point;
  choose: (p: Point) => void;
  areas: Area[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Controls | null>(null);
  const initial = useRef(true);
  const [sat, setSat] = useState(true);
  const [googleMode, setGoogle] = useState(Boolean(key));
  const [note, setNote] = useState("");
  const latest = useRef({ point, choose, sat });
  latest.current = { point, choose, sat };
  function pick(lat: number, lon: number) {
    latest.current.choose({ lat, lon });
  }
  useEffect(() => {
    const el = host.current!;
    let disposed = false;
    let cleanup = () => {};
    function fallback() {
      if (!disposed) {
        setGoogle(false);
        setNote("ใช้แผนที่สำรอง");
      }
    }
    async function start() {
      if (googleMode) {
        try {
          const { importLibrary, setOptions } =
            await import("@googlemaps/js-api-loader");
          Object.assign(window, { gm_authFailure: fallback });
          setOptions({ key, language: "th" });
          const { Map } = await importLibrary("maps");
          const { Marker } = await importLibrary("marker");
          if (disposed) return;
          const map = new Map(el, {
            zoom: 13,
            mapTypeId: latest.current.sat ? "hybrid" : "roadmap",
            disableDefaultUI: true,
            renderingType: google.maps.RenderingType.RASTER,
            gestureHandling: "greedy",
            clickableIcons: false,
          });
          const marker = new Marker({
            map,
            title: pinTitle,
            icon: {
              url: new URL(pinUrl, document.baseURI).href,
              scaledSize: new google.maps.Size(52, 64),
              anchor: new google.maps.Point(26, 62),
            },
          });
          const focusPin = marker.addListener("click", () =>
            api.current?.move(latest.current.point),
          );
          map.data.addGeoJson(boundary);
          const style = () =>
            map.data.setStyle({
              clickable: false,
              fillColor: "#83eb91",
              fillOpacity: (map.getZoom() ?? 5) > 8 ? 0.025 : 0.19,
              strokeColor: "#43e7a4",
              strokeWeight: 2.5,
            });
          map.addListener("zoom_changed", style);
          const overview = () =>
            map.fitBounds(
              { north: 20.5, south: 5.5, east: 105.7, west: 97.3 },
              { top: 116, bottom: 30, left: 24, right: 36 },
            );
          const event = map.addListener(
            "click",
            (e: google.maps.MapMouseEvent) => {
              if (e.latLng) pick(e.latLng.lat(), e.latLng.lng());
            },
          );
          api.current = {
            overview,
            move: (p) => {
              map.setZoom(Math.max(map.getZoom() ?? 13, 13));
              const pos = { lat: p.lat, lng: p.lon };
              map.setCenter(pos);
              marker.setPosition(pos);
            },
            zoom: (n) => map.setZoom((map.getZoom() ?? 13) + n),
            layer: (s) => map.setMapTypeId(s ? "hybrid" : "roadmap"),
          };
          const pos = latest.current.point;
          marker.setPosition({ lat: pos.lat, lng: pos.lon });
          if (pos === point) overview();
          else api.current.move(pos);
          cleanup = () => {
            event.remove();
            focusPin.remove();
            marker.setMap(null);
            el.replaceChildren();
          };
        } catch {
          fallback();
        }
        return;
      }
      const map = L.map(el, {
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true,
      }).setView([point.lat, point.lon], 13);
      L.control.attribution({ prefix: false }).addTo(map);
      const earth = L.tileLayer(satellite, {
        attribution: "Tiles © Esri · Maxar · Earthstar Geographics",
        maxZoom: 18,
      });
      const street = L.tileLayer(roads, {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      });
      let failures = 0;
      earth.on("tileerror", () => {
        if (++failures === 5 && map.hasLayer(earth)) {
          setSat(false);
          setNote("โหลดภาพดาวเทียมไม่ได้");
        }
      });
      const icon = L.icon({
        className: "planting-pin",
        iconUrl: pinUrl,
        iconSize: [52, 64],
        iconAnchor: [26, 62],
      });
      const pin = L.marker([point.lat, point.lon], {
        icon,
        title: pinTitle,
        alt: pinTitle,
      }).addTo(map);
      pin.on("click", () => api.current?.move(latest.current.point));
      const outline = L.geoJSON(boundary as unknown as GeoJSON.GeoJsonObject, {
        interactive: false,
        style: {
          color: "#42edab",
          weight: 2.5,
          fillColor: "#85f996",
          fillOpacity: 0.18,
        },
      }).addTo(map);
      const overview = () =>
        map.fitBounds(outline.getBounds(), {
          paddingTopLeft: [16, 116],
          paddingBottomRight: [40, 28],
          animate: false,
        });
      map.on("zoomend", () =>
        outline.setStyle({ fillOpacity: map.getZoom() > 8 ? 0.025 : 0.18 }),
      );
      overview();
      const labels = L.layerGroup().addTo(map);
      function redraw() {
        labels.clearLayers();
        if (!map.hasLayer(earth) || map.getZoom() < 9) return;
        const occupied: L.Point[] = [
          map.latLngToContainerPoint(pin.getLatLng()),
        ];
        const bounds = map.getBounds();
        for (const area of areas) {
          if (
            !bounds.contains([area.lat, area.lon]) ||
            area.point_level !== "subdistrict"
          )
            continue;
          const pt = map.latLngToContainerPoint([area.lat, area.lon]);
          if (occupied.some((p) => p.distanceTo(pt) < 120)) continue;
          occupied.push(pt);
          L.marker([area.lat, area.lon], {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: "label",
              html: area.subdistrict,
              iconSize: [130, 24],
            }),
          }).addTo(labels);
        }
      }
      map.on("moveend", redraw);
      map.on("click", (e) => pick(e.latlng.lat, e.latlng.lng));
      api.current = {
        overview,
        move: (p) => {
          pin.setLatLng([p.lat, p.lon]);
          map.setView([p.lat, p.lon], Math.max(13, map.getZoom()), {
            animate: false,
          });
          redraw();
        },
        zoom: (n) => map.setZoom(map.getZoom() + n),
        layer: (s) => {
          map.removeLayer(s ? street : earth);
          map.addLayer(s ? earth : street);
          redraw();
        },
      };
      api.current.layer(latest.current.sat);
      const obs = new ResizeObserver(() => map.invalidateSize());
      obs.observe(el);
      cleanup = () => {
        obs.disconnect();
        map.remove();
      };
    }
    start();
    return () => {
      disposed = true;
      cleanup();
      api.current = null;
    };
  }, [googleMode]);
  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    api.current?.move(point);
  }, [point]);
  useEffect(() => api.current?.layer(sat), [sat]);
  useEffect(() => {
    const t = setTimeout(() => setNote(""), 5000);
    return () => clearTimeout(t);
  }, [note]);
  return (
    <>
      <div className="canvas" ref={host} key={String(googleMode)} />
      <button className="layer float" onClick={() => setSat(!sat)}>
        <Layers />
        {sat ? "แผนที่ถนน" : "ดาวเทียม"}
      </button>
      <div className="controls">
        <button
          title="ดูประเทศไทย"
          aria-label="ดูประเทศไทย"
          onClick={() => api.current?.overview()}
        >
          <Scan />
        </button>
        <button
          title="ตำแหน่งของฉัน"
          onClick={() =>
            navigator.geolocation.getCurrentPosition(
              (p) => pick(p.coords.latitude, p.coords.longitude),
              () => setNote("เข้าถึงตำแหน่งไม่ได้ ลองค้นหาชื่อตำบล"),
            )
          }
        >
          <Crosshair />
        </button>
        <div>
          <button title="ขยาย" onClick={() => api.current?.zoom(1)}>
            <Plus />
          </button>
          <button title="ย่อ" onClick={() => api.current?.zoom(-1)}>
            <Minus />
          </button>
        </div>
      </div>
      <a
        className="coords float"
        href={
          "https://www.google.com/maps/search/?api=1&query=" +
          point.lat +
          "," +
          point.lon
        }
        target="_blank"
        rel="noreferrer"
      >
        {point.lat.toFixed(5)}, {point.lon.toFixed(5)}{" "}
        <ExternalLink size={15} />
      </a>
      {note && <div className="note">{note}</div>}
    </>
  );
}
