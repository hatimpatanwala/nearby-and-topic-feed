import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { LatLon } from './geo';
import type { Business } from './overpass';

interface Props {
  centre: LatLon;
  radiusM?: number;
  businesses: Business[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

export function MapView({ centre, radiusM, businesses, selectedId, onSelect }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const layer = useRef<L.LayerGroup>(null);
  const markers = useRef(new Map<string, L.CircleMarker>());

  useEffect(() => {
    if (!host.current) return;
    const created = L.map(host.current, { zoomControl: true }).setView([centre.lat, centre.lon], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(created);
    map.current = created;
    layer.current = L.layerGroup().addTo(created);
    return () => {
      created.remove();
      map.current = null;
      layer.current = null;
    };
    // The map is created once; the effects below move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    markers.current.clear();
    const here = L.latLng(centre.lat, centre.lon);
    L.circleMarker(here, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 })
      .bindTooltip('Searching from here')
      .addTo(layer.current);
    if (radiusM) L.circle(here, { radius: radiusM, color: '#2563eb', weight: 1, fillOpacity: 0.04, interactive: false }).addTo(layer.current);

    for (const business of businesses) {
      const marker = L.circleMarker([business.lat, business.lon], { radius: 8, color: '#fff', weight: 2, fillColor: '#0f766e', fillOpacity: 1 });
      const label = document.createElement('span'); // textContent, so map data can never inject HTML.
      label.textContent = business.name;
      marker.bindTooltip(label).on('click', () => onSelect(business.id)).addTo(layer.current);
      markers.current.set(business.id, marker);
    }

    const bounds = L.latLngBounds([here, ...businesses.slice(0, 15).map((b) => L.latLng(b.lat, b.lon))]);
    if (businesses.length) map.current.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
    else map.current.setView(here, 14);
  }, [centre, radiusM, businesses, onSelect]);

  useEffect(() => {
    for (const [id, marker] of markers.current) {
      const selected = id === selectedId;
      marker.setStyle({ fillColor: selected ? '#c2410c' : '#0f766e' }).setRadius(selected ? 11 : 8);
      if (selected) {
        marker.bringToFront().openTooltip();
        map.current?.panTo(marker.getLatLng());
      }
    }
  }, [selectedId, businesses]);

  return <div ref={host} className="map" role="region" aria-label="Map of results" />;
}
