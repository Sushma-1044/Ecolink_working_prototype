import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  useAdvancedMarkerRef,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Factory, Package } from 'lucide-react';
import type { Organization, TransportJob, WasteListing } from '../types/ecolink';
import { formatInr } from '../utils/calculations';

interface EcoClusterMapProps {
  apiKey: string;
  listings: WasteListing[];
  plants: Organization[];
  selectedShipment?: TransportJob | null;
  mode?: 'clusters' | 'route';
  heightClass?: string;
  onSelectListing?: (listing: WasteListing) => void;
}

interface RoutePolyline {
  setOptions: (options: {
    strokeColor?: string;
    strokeOpacity?: number;
    strokeWeight?: number;
  }) => void;
  setMap: (map: ReturnType<typeof useMap>) => void;
}

type MapFitBoundsArg = Parameters<NonNullable<ReturnType<typeof useMap>>['fitBounds']>[0];

function ListingPin({
  listing,
  isSelected,
  onSelect,
}: {
  listing: WasteListing;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: listing.lat, lng: listing.lng }}
        onClick={onSelect}
        title={listing.title}
      >
        <Pin
          background={listing.status === 'Listed' ? '#10B981' : '#0F766E'}
          borderColor="#14532D"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect} maxWidth={260}>
          <div className="p-1 space-y-1 text-slate-900">
            <p className="text-xs font-medium text-emerald-800">{listing.category}</p>
            <p className="text-sm font-semibold leading-snug">{listing.title}</p>
            <p className="text-xs text-slate-600">
              {listing.quantity} {listing.unit} · {listing.locationCluster}
            </p>
            <p className="text-xs font-mono font-semibold text-[#14532D]">
              {listing.askingPricePerUnitInr > 0
                ? `${formatInr(listing.askingPricePerUnitInr)} / ${listing.unit}`
                : 'Free Pickup / Disposal'}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function PlantPin({
  plant,
  isSelected,
  onSelect,
}: {
  plant: Organization;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: plant.lat, lng: plant.lng }}
        onClick={onSelect}
        title={plant.name}
      >
        <Pin
          background="#14532D"
          borderColor="#052E16"
          glyphColor="#D1FAE5"
          scale={isSelected ? 1.2 : 0.95}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect} maxWidth={260}>
          <div className="p-1 space-y-1 text-slate-900">
            <p className="text-xs font-medium text-slate-500">Processing Plant</p>
            <p className="text-sm font-semibold leading-snug">{plant.name}</p>
            <p className="text-xs text-slate-600">{plant.cluster}, {plant.city}</p>
            <p className="text-xs text-emerald-800">
              Accepts: {plant.acceptedMaterials.join(', ')}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function ActiveRouteOverlay({ shipment }: { shipment: TransportJob }) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<RoutePolyline[]>([]);
  const [routeSummary, setRouteSummary] = useState<{
    km: number;
    durationText: string;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    if (!routesLib || !map || !shipment) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    setRouteError(null);

    const request = {
      origin: { lat: shipment.pickupLat, lng: shipment.pickupLng },
      destination: { lat: shipment.dropoffLat, lng: shipment.dropoffLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const routeClass = routesLib.Route as unknown as {
      computeRoutes: (req: typeof request) => Promise<{
        routes?: Array<{
          distanceMeters?: number;
          durationMillis?: number;
          viewport?: MapFitBoundsArg;
          createPolylines: () => RoutePolyline[];
        }>;
      }>;
    };

    routeClass
      .computeRoutes(request)
      .then((response) => {
        const primaryRoute = response.routes?.[0];
        if (!primaryRoute) {
          setRouteError('Direct road route unavailable; displaying cluster coordinates.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#14532D',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const km = Math.round((primaryRoute.distanceMeters ?? shipment.distanceKm * 1000) / 1000);
        const mins = Math.round((primaryRoute.durationMillis ?? 0) / 60000);
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        const durationText = hrs > 0 ? `${hrs}h ${remMins}m` : `${mins} mins`;
        setRouteSummary({ km, durationText });
      })
      .catch((err: unknown) => {
        console.error('Routes API error:', err);
        setRouteError('Unable to compute live road polyline right now.');
      });

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, shipment]);

  return (
    <>
      <AdvancedMarker
        position={{ lat: shipment.pickupLat, lng: shipment.pickupLng }}
        title={`Pickup: ${shipment.pickupLocation}`}
      >
        <Pin background="#10B981" borderColor="#065F46" glyphColor="#FFFFFF" />
      </AdvancedMarker>
      <AdvancedMarker
        position={{ lat: shipment.dropoffLat, lng: shipment.dropoffLng }}
        title={`Drop-off: ${shipment.dropoffFacility}`}
      >
        <Pin background="#14532D" borderColor="#052E16" glyphColor="#D1FAE5" />
      </AdvancedMarker>
      {(routeSummary || routeError) && (
        <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 shadow-sm max-w-xs">
          {routeSummary ? (
            <div className="flex items-center gap-2 font-medium tabular-nums">
              <Navigation className="w-3.5 h-3.5 text-[#14532D]" />
              <span>
                {routeSummary.km} km · Est. Transit {routeSummary.durationText}
              </span>
            </div>
          ) : (
            <span className="text-slate-600">{routeError}</span>
          )}
        </div>
      )}
    </>
  );
}

function MapStatusGuard({ children }: { children: React.ReactNode }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-slate-100 text-slate-600 p-6 text-center space-y-2">
        <MapPin className="w-6 h-6 text-slate-400" />
        <p className="text-sm font-medium text-slate-800">
          Unable to load interactive map right now.
        </p>
        <p className="text-xs text-slate-500 max-w-sm">
          Please check your network connection or Google Maps API key restrictions.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export function EcoClusterMap({
  apiKey,
  listings,
  plants,
  selectedShipment,
  mode = 'clusters',
  heightClass = 'h-80',
  onSelectListing,
}: EcoClusterMapProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!apiKey) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-3`}
      >
        <MapPin className="w-7 h-7 text-[#14532D]" />
        <div className="space-y-1 max-w-md">
          <p className="text-sm font-semibold text-slate-900">
            Industrial Cluster Coordinates Ready
          </p>
          <p className="text-xs text-slate-600">
            {listings.length} active waste streams and {plants.length} verified converter plants across
            Pune MIDC, Chakan, Peenya, Vatva GIDC, and Tiruppur.
          </p>
        </div>
      </div>
    );
  }

  const defaultCenter =
    mode === 'route' && selectedShipment
      ? {
          lat: (selectedShipment.pickupLat + selectedShipment.dropoffLat) / 2,
          lng: (selectedShipment.pickupLng + selectedShipment.dropoffLng) / 2,
        }
      : { lat: 18.8, lng: 76.2 };

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
      <APIProvider
        apiKey={apiKey}
        libraries={['marker', 'routes']}
        language="en"
        region="IN"
      >
        <MapStatusGuard>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={defaultCenter}
            defaultZoom={mode === 'route' ? 6 : 5}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {mode === 'route' && selectedShipment ? (
              <ActiveRouteOverlay shipment={selectedShipment} />
            ) : (
              <>
                {listings.map((lst) => (
                  <ListingPin
                    key={lst.id}
                    listing={lst}
                    isSelected={selectedId === lst.id}
                    onSelect={() => {
                      setSelectedId((prev) => (prev === lst.id ? null : lst.id));
                      onSelectListing?.(lst);
                    }}
                  />
                ))}
                {plants.map((plant) => (
                  <PlantPin
                    key={plant.id}
                    plant={plant}
                    isSelected={selectedId === plant.id}
                    onSelect={() =>
                      setSelectedId((prev) => (prev === plant.id ? null : plant.id))
                    }
                  />
                ))}
              </>
            )}
          </GoogleMap>
        </MapStatusGuard>
      </APIProvider>

      {mode === 'clusters' && (
        <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-1.5 flex items-center gap-4 text-xs text-slate-700 shadow-sm">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Package className="w-3.5 h-3.5 text-emerald-600" />
            Waste Streams ({listings.length})
          </span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Factory className="w-3.5 h-3.5 text-[#14532D]" />
            Processing Plants ({plants.length})
          </span>
        </div>
      )}
    </div>
  );
}
