'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    maplibregl?: any;
  }
}

type Props = { latitude: number; longitude: number; title: string };

export default function OpenFreeMap({ latitude, longitude, title }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready || !container.current) return;
    const maplibre = window.maplibregl;
    if (!maplibre) { setFailed(true); return; }
    let map: any = null;
    try {
      map = new maplibre.Map({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [longitude, latitude],
        zoom: 15,
        attributionControl: true,
      });
      map.addControl(new maplibre.NavigationControl(), 'top-right');
      new maplibre.Marker({ color: '#2563eb' }).setLngLat([longitude, latitude]).addTo(map);
      map.once('load', () => map.resize());
    } catch { setFailed(true); }
    return () => map?.remove();
  }, [ready, latitude, longitude]);

  return <div className="openfreemap-shell" role="application" aria-label={'Mapa de ' + title}>
    <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@6.20.0/dist/maplibre-gl.css" />
    <Script
      src="https://unpkg.com/maplibre-gl@6.20.0/dist/maplibre-gl.js"
      strategy="afterInteractive"
      onReady={() => { if (window.maplibregl) setReady(true); else setFailed(true); }}
      onError={() => setFailed(true)}
    />
    <div ref={container} className="openfreemap-canvas" />
    {failed && <p role="status">Não foi possível carregar o mapa. <a href={'https://www.openfreemap.org/'} target="_blank" rel="noreferrer">Abrir OpenFreeMap</a></p>}
  </div>;
}
