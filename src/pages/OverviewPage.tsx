import React from 'react';
import {
  Activity,
  ArrowUpRight,
  AlertTriangle,
  Bookmark,
  Compass,
  Crosshair,
  Droplets,
  MapPin,
  RefreshCw,
  Thermometer,
  Wind,
} from 'lucide-react';
import { TimeSeriesTelemetryChart, type SeriesPoint } from '../components/Charts.tsx';
import {
  formatMetric,
  formatTimeAgo,
  formatWindCompass,
  getAqiCategory,
  type ActiveLocation,
  type AirQualityReading,
  type AqiStandard,
  type ForecastResponse,
  type HotspotCluster,
  type HourlyPoint,
  type NavPageId,
  type StationNode,
} from '../types/env.ts';

export function OverviewPage({
  location,
  current,
  history,
  forecast,
  stations,
  hotspots,
  standard,
  loading,
  telemetryError,
  lastRefreshIso,
  wsConnected,
  autoSyncEnabled,
  syncIntervalSec,
  onToggleAutoSync,
  onChangeSyncInterval,
  onRefresh,
  onSaveLocation,
  onLocateUser,
  locatingUser,
  onNavigate,
}: {
  location: ActiveLocation;
  current: AirQualityReading | null;
  history: HourlyPoint[];
  forecast: ForecastResponse | null;
  stations: StationNode[];
  hotspots: HotspotCluster[];
  standard: AqiStandard;
  loading: boolean;
  telemetryError?: string | null;
  lastRefreshIso: string | null;
  wsConnected: boolean;
  autoSyncEnabled: boolean;
  syncIntervalSec: number;
  onToggleAutoSync: () => void;
  onChangeSyncInterval: (sec: number) => void;
  onRefresh: () => void;
  onSaveLocation: () => void;
  onLocateUser: () => void;
  locatingUser: boolean;
  onNavigate: (page: NavPageId) => void;
}) {
  const aqiVal =
    standard === 'EU_AQI' ? current?.pollutants.euAqi ?? null : current?.pollutants.usAqi ?? null;
  const cat = getAqiCategory(aqiVal, standard);

  const pmForecast = forecast?.status === 'ready' && forecast.target === 'pm2_5' ? forecast : null;
  const chartSeries: SeriesPoint[] = [
    ...history.slice(-24).map((pt) => ({
      label: pt.timestamp.slice(11, 16), timestamp: pt.timestamp, observed: pt.pm2_5, forecast: null,
    })),
    ...(pmForecast?.predictions.slice(0, 12).map((fp) => ({
      label: fp.timestamp.slice(11, 16), timestamp: fp.timestamp, observed: null,
      forecast: fp.predictedValue, lower: fp.lowerBound, upper: fp.upperBound,
    })) ?? []),
  ];
  const pollutantCards = [
    { key: 'PM2.5', name: 'Fine particles', value: current?.pollutants.pm2_5, limit: 'WHO 15 µg/m³ (24h)' },
    { key: 'PM10', name: 'Coarse particles', value: current?.pollutants.pm10, limit: 'WHO 45 µg/m³ (24h)' },
    { key: 'NO₂', name: 'Nitrogen dioxide', value: current?.pollutants.no2, limit: 'WHO 25 µg/m³ (24h)' },
    { key: 'O₃', name: 'Ozone', value: current?.pollutants.o3, limit: 'WHO 100 µg/m³ (8h)' },
    { key: 'SO₂', name: 'Sulfur dioxide', value: current?.pollutants.so2, limit: 'WHO 40 µg/m³ (24h)' },
    { key: 'CO', name: 'Carbon monoxide', value: current?.pollutants.co, limit: 'WHO 4000 µg/m³ (24h)' },
  ];
  const eu = standard === 'EU_AQI';
  const maxAqi = eu ? 120 : 500;
  const aqiStops = eu ? [0, 20, 40, 60, 80, 100, 120] : [0, 50, 100, 150, 200, 300, 500];
  const aqiColors = ['#10b981', '#06b6d4', '#f59e0b', '#f97316', '#ef4444', '#b91c1c'];
  const aqiPercent = aqiVal === null ? null : Math.min(100, Math.max(0, aqiVal / maxAqi * 100));
  const sourceLabel = current?.sourceType === 'observed' ? 'Observed sensor' : current ? 'Modeled estimate' : 'Awaiting data';
  const metric = (value: number | null | undefined, unit: string, digits = 1) =>
    value == null || !Number.isFinite(value) ? '—' : formatMetric(value, digits) + (unit ? ' ' + unit : '');

  return (
    <div className="ag-overview space-y-5">
      <section className="ag-overview-heading" aria-label="Location and synchronization">
        <div className="ag-location">
          <div className="ag-location-meta"><MapPin className="w-4 h-4" /> {location.region || location.country || 'Selected location'}{location.region && location.country ? ' · ' + location.country : ''}</div>
          <h1>{location.name}</h1>
          <div className="ag-coordinates">{location.lat.toFixed(4)}, {location.lon.toFixed(4)} <span>·</span> {sourceLabel}</div>
        </div>
        <div className="ag-head-actions">
          <button type="button" onClick={onLocateUser} disabled={locatingUser} className="ag-button ag-secondary"><Crosshair className="w-4 h-4" /> {locatingUser ? 'Locating…' : 'My location'}</button>
          <button type="button" onClick={onSaveLocation} className="ag-button ag-secondary"><Bookmark className="w-4 h-4" /> Save location</button>
          <button type="button" onClick={onRefresh} disabled={loading} className="ag-button ag-primary"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> {loading ? 'Syncing…' : 'Refresh data'}</button>
        </div>
      </section>

      <section className="ag-sync-strip" aria-label="Data freshness and controls">
        <div className="ag-sync-items">
          <span className={`ag-sync-state ${!autoSyncEnabled ? 'paused' : wsConnected ? 'connected' : 'polling'}`}><span className="ag-indicator" />{!autoSyncEnabled ? 'Auto-sync paused' : wsConnected ? 'Live WebSocket' : 'HTTP sync'}</span>
          <span>{current?.provider || 'Open-Meteo CAMS'}</span>
          <span>Observation <strong>{formatTimeAgo(current?.observedAt)}</strong></span>
          <span>Last sync <strong>{formatTimeAgo(lastRefreshIso)}</strong></span>
        </div>
        <div className="ag-sync-controls">
          <button type="button" role="switch" aria-checked={autoSyncEnabled} onClick={onToggleAutoSync} className="ag-toggle"><span className="ag-toggle-track"><span /></span> Auto-sync</button>
          <select aria-label="Open-Meteo real-time sync interval" value={syncIntervalSec} onChange={(e) => onChangeSyncInterval(Number(e.target.value))}>
            <option value={15}>15s</option><option value={30}>30s</option><option value={60}>1m</option><option value={300}>5m</option>
          </select>
        </div>
      </section>

      {(telemetryError || !!current?.providerErrors?.length) && (
        <div role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 flex-1 min-w-0"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><div><strong>Provider notice:</strong> {telemetryError || current?.providerErrors.join(' · ')}</div></div>
          <button type="button" onClick={onRefresh} disabled={loading} className="ag-button ag-secondary">Retry sync</button>
        </div>
      )}

      <div className="ag-hero-grid">
        <section className="ag-panel ag-aqi" style={{ '--aqi-color': cat.colorHex } as React.CSSProperties}>
          <div className="ag-panel-heading"><div><h2>Air quality index</h2><p>{eu ? 'European AQI' : 'US EPA AQI'} · {sourceLabel}</p></div><div className="ag-icon-tile"><Activity className="w-5 h-5" /></div></div>
          <div className="ag-aqi-value"><span>{aqiVal === null ? '—' : Math.round(aqiVal)}</span><div className="ag-category">{cat.label}</div></div>
          <div className="ag-aqi-scale" aria-label={`AQI scale from 0 to ${maxAqi}`}>
            <div className="ag-scale-track">{aqiColors.map((color, i) => <span key={color} style={{ background: color, flex: aqiStops[i + 1] - aqiStops[i] }} />)}{aqiPercent !== null && <i style={{left: aqiPercent + '%'}} />}</div>
            <div className="ag-scale-labels">{aqiStops.map((stop) => <span key={stop} style={{left: stop / maxAqi * 100 + '%'}}>{stop}</span>)}</div>
          </div>
          <p className="ag-advisory">{cat.advisory}</p>
          <div className="ag-methodology">Methodology: {current?.methodology || 'Open-Meteo Atmospheric CAMS'}</div>
        </section>

        <section className="ag-panel ag-weather">
          <div className="ag-panel-heading"><div><h2>Meteorology</h2><p>Current atmospheric conditions</p></div><div className="ag-icon-tile"><Wind className="w-5 h-5" /></div></div>
          <div className="ag-weather-grid">
            <div><span><Thermometer className="w-4 h-4" /> Temperature</span><strong>{metric(current?.weather.temperature, '°C')}</strong></div>
            <div><span><Droplets className="w-4 h-4" /> Humidity</span><strong>{metric(current?.weather.humidity, '%', 0)}</strong></div>
            <div><span><Wind className="w-4 h-4" /> Wind speed</span><strong>{metric(current?.weather.windSpeed, 'km/h')}</strong></div>
            <div><span><Compass className="w-4 h-4" /> Direction</span><strong>{formatWindCompass(current?.weather.windDirection ?? null)}</strong></div>
          </div>
          <div className="ag-methodology">Surface pressure <strong>{metric(current?.weather.surfacePressure, 'hPa', 0)}</strong></div>
        </section>

        <section className="ag-panel ag-station">
          <div className="ag-panel-heading"><div><h2>Monitoring network</h2><p>Ground stations within 25 km</p></div><div className="ag-icon-tile"><MapPin className="w-5 h-5" /></div></div>
          <div className="ag-station-count"><strong>{stations.length}</strong><span>Reported stations</span></div>
          {current?.nearestObservedStation ? (
            <div className="ag-station-detail"><strong>{current.nearestObservedStation.name}</strong><span>{current.nearestObservedStation.provider} · {current.nearestObservedStation.distanceKm} km away</span><span>Observed PM2.5 {metric(current.nearestObservedStation.pm2_5, 'µg/m³')} · PM10 {metric(current.nearestObservedStation.pm10, 'µg/m³')}</span></div>
          ) : <p className="ag-station-detail">No ground sensor reported within 12 km. Modeled estimates are shown where available.</p>}
          <div className="ag-station-actions">
            <button type="button" onClick={() => onNavigate('hotspots')} className="ag-link"><AlertTriangle className="w-4 h-4" /> Hotspots <strong>{hotspots.length}</strong></button>
            <button type="button" onClick={() => onNavigate('map')} className="ag-link">Open live map <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /></button>
          </div>
        </section>
      </div>

      <section aria-label="Pollutant concentrations">
        <div className="ag-section-heading"><h2>Pollutant concentrations</h2><span>Current readings · µg/m³</span></div>
        <div className="ag-pollutant-grid">
          {pollutantCards.map((item) => <article className="ag-panel ag-pollutant" key={item.key}>
            <div className="ag-pollutant-name"><strong>{item.key}</strong><span>{item.name}</span></div>
            <div className="ag-pollutant-value">{item.value != null && Number.isFinite(item.value) ? item.value.toFixed(1) : '—'}<span>µg/m³</span></div>
            <div className="ag-pollutant-limit">{item.limit}</div>
          </article>)}
        </div>
      </section>

      <section className="ag-panel ag-chart-panel">
        <div className="ag-panel-heading ag-chart-heading"><div><h2>PM2.5 trajectory</h2><p>Recent 24-hour modeled history{pmForecast ? ` · next ${Math.min(12, pmForecast.predictions.length)} forecast hours` : ' · PM2.5 forecast unavailable'}</p></div>
          <button type="button" onClick={() => onNavigate('predictions')} className="ag-button ag-secondary">Model metrics <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /></button>
        </div>
        <TimeSeriesTelemetryChart data={chartSeries} unit="µg/m³" observedLabel="Modeled history (Open-Meteo)" forecastLabel={pmForecast ? `AI forecast (${pmForecast.modelVersion})` : 'AI forecast unavailable'} threshold={35.4} />
        <div className="ag-chart-foot">Forecasts are experimental estimates. The dashed line represents AI predictions; shading indicates the 90% uncertainty interval when available.</div>
      </section>
    </div>
  );
}
