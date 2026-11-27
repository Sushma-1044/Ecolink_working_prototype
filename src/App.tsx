import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Cloud,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  RotateCcw,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { INDIAN_CLUSTERS } from './data/indianClusters';
import { createInitialSeedState } from './data/seedData';
import {
  auth,
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  getCalendarAccessToken,
  initCalendarAuthListener,
  signInWithGoogleWorkspace,
  signOutAll,
} from './lib/firebase';
import {
  createEcoLinkCalendarEvent,
  deleteEcoLinkCalendarEvent,
  listEcoLinkCalendarEvents,
} from './services/calendarService';
import {
  acceptOfferInFirestore,
  assignTransportInFirestore,
  createListingInFirestore,
  createOfferInFirestore,
  createOrgInFirestore,
  ensureUserProfile,
  markInTransitInFirestore,
  resetFirestoreDemoData,
  saveShipmentCalendarEventInFirestore,
  seedFirestoreIfEmpty,
  settleDeliveryInFirestore,
  subscribeWorkspaceCollections,
} from './services/firestoreSync';
import { fetchWasteReuseAdvice } from './services/geminiAdvisor';
import type {
  CalendarEventItem,
  EcoState,
  MaterialCategory,
  OrgRole,
  Organization,
  PlantOffer,
  QuantityUnit,
  SettlementTransaction,
  ToastItem,
  TransportJob,
  UserRole,
  WasteAdviceResult,
  WasteListing,
} from './types/ecolink';
import {
  calculateSettlementBreakdown,
  convertToTons,
  formatInr,
} from './utils/calculations';
import { AdvisorModal } from './components/AdvisorModal';
import {
  CalendarConfirmModal,
  type CalendarPendingAction,
} from './components/CalendarConfirmModal';
import { ConverterPortal } from './components/ConverterPortal';
import { GeneratorPortal } from './components/GeneratorPortal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LogisticsPortal } from './components/LogisticsPortal';
import { MakeOfferModal } from './components/MakeOfferModal';
import { OverviewPortal } from './components/OverviewPortal';
import { RegisterOrgModal } from './components/RegisterOrgModal';

const LOCAL_STORAGE_KEY = 'ecolink_india_state_v1';

function loadLocalEcoState(): EcoState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EcoState;
      if (parsed?.organizations?.length && parsed?.listings) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialSeedState('demo-workspace');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [role, setRole] = useState<UserRole>('overview');
  const [ecoState, setEcoState] = useState<EcoState>(() => loadLocalEcoState());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Maps API key & quota state
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Firebase Auth & Firestore readiness
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Google Calendar state (token lives in memory only)
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [pendingCalendarAction, setPendingCalendarAction] =
    useState<CalendarPendingAction | null>(null);
  const [calendarBusy, setCalendarBusy] = useState(false);

  // Modals & Toasts
  const [advisorListing, setAdvisorListing] = useState<WasteListing | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [advisorResult, setAdvisorResult] = useState<WasteAdviceResult | null>(null);

  const [offerModalListing, setOfferModalListing] = useState<WasteListing | null>(null);
  const [registerOrgOpen, setRegisterOrgOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, description?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Listen for Maps quota events
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Load Maps API key fallback from backend if not in Vite env
  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/config')
      .then((r) => r.json())
      .then((data: { mapsApiKey?: string }) => {
        if (data.mapsApiKey) setMapsApiKey(data.mapsApiKey);
      })
      .catch(() => {
        // Silent fallback
      });
  }, [mapsApiKey]);

  // Persist local state when not authenticated in Firestore mode
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(ecoState));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [ecoState, user]);

  // Primary Firebase Auth listener & Firestore subscription
  useEffect(() => {
    let unsubs: Array<() => void> = [];

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubs.forEach((u) => u());
      unsubs = [];

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setSyncingCloud(false);
        return;
      }

      setSyncingCloud(true);
      try {
        await ensureUserProfile(currentUser);
        await seedFirestoreIfEmpty(currentUser.uid);

        unsubs = subscribeWorkspaceCollections(currentUser.uid, {
          onOrganizations: (organizations) => {
            if (organizations.length === 0) return;
            setEcoState((prev) => {
              const firstByRole = (r: OrgRole) =>
                organizations.find((o) => o.role === r)?.id || '';
              return {
                ...prev,
                organizations,
                activeOrgByRole: {
                  generator: organizations.some((o) => o.id === prev.activeOrgByRole.generator)
                    ? prev.activeOrgByRole.generator
                    : firstByRole('generator'),
                  converter: organizations.some((o) => o.id === prev.activeOrgByRole.converter)
                    ? prev.activeOrgByRole.converter
                    : firstByRole('converter'),
                  logistics: organizations.some((o) => o.id === prev.activeOrgByRole.logistics)
                    ? prev.activeOrgByRole.logistics
                    : firstByRole('logistics'),
                },
              };
            });
            setSyncingCloud(false);
          },
          onListings: (listings) => setEcoState((prev) => ({ ...prev, listings })),
          onOffers: (offers) => setEcoState((prev) => ({ ...prev, offers })),
          onShipments: (shipments) => setEcoState((prev) => ({ ...prev, shipments })),
          onTransactions: (transactions) => setEcoState((prev) => ({ ...prev, transactions })),
          onPermissionError: (msg) => {
            setSyncingCloud(false);
            pushToast('error', 'Firestore Sync Error', msg);
          },
        });
      } catch (err) {
        setSyncingCloud(false);
        pushToast(
          'error',
          'Cloud Sync Notice',
          err instanceof Error ? err.message : 'Unable to sync workspace.'
        );
      }
    });

    return () => {
      unsubAuth();
      unsubs.forEach((u) => u());
    };
  }, [pushToast]);

  // Google Calendar auth listener
  useEffect(() => {
    return initCalendarAuthListener((hasToken) => {
      setCalendarConnected(hasToken);
      if (!hasToken) {
        setCalendarEvents([]);
      }
    });
  }, []);

  const refreshCalendarEvents = useCallback(async () => {
    if (!getCalendarAccessToken()) return;
    setCalendarLoading(true);
    try {
      const items = await listEcoLinkCalendarEvents();
      setCalendarEvents(items);
    } catch (err) {
      pushToast(
        'error',
        'Google Calendar Sync Failed',
        err instanceof Error ? err.message : 'Could not fetch events.'
      );
    } finally {
      setCalendarLoading(false);
    }
  }, [pushToast]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      const signedInUser = await signInWithGoogleWorkspace();
      pushToast(
        'success',
        'Signed in with Google',
        `Cloud workspace synced for ${signedInUser.displayName || signedInUser.email}.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Sign-In Cancelled',
        err instanceof Error ? err.message : 'Unable to sign in.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAll();
    setCalendarConnected(false);
    setCalendarEvents([]);
    setEcoState(loadLocalEcoState());
    pushToast('info', 'Signed Out', 'Switched back to local browser demo mode.');
  };

  const handleConnectCalendar = async () => {
    try {
      await connectGoogleCalendar();
      setCalendarConnected(true);
      await refreshCalendarEvents();
      pushToast('success', 'Google Calendar Connected', 'You can now schedule pickup windows.');
    } catch (err) {
      pushToast(
        'error',
        'Calendar Connection Cancelled',
        err instanceof Error ? err.message : 'Could not connect Google Calendar.'
      );
    }
  };

  const handleRequestCalendarEvent = async (action: CalendarPendingAction) => {
    if (!getCalendarAccessToken()) {
      try {
        await connectGoogleCalendar();
        setCalendarConnected(true);
        await refreshCalendarEvents();
      } catch (err) {
        pushToast(
          'error',
          'Calendar Sign-In Required',
          err instanceof Error ? err.message : 'Connect Google Calendar to schedule pickups.'
        );
        return;
      }
    }
    setPendingCalendarAction(action);
  };

  const handleConfirmCalendarAction = async (action: CalendarPendingAction) => {
    setCalendarBusy(true);
    try {
      if (action.type === 'create') {
        const created = await createEcoLinkCalendarEvent({
          summary: action.summary,
          location: action.location,
          description: action.description,
          startIso: action.startIso,
          endIso: action.endIso,
        });
        if (action.shipmentId) {
          setEcoState((prev) => ({
            ...prev,
            shipments: prev.shipments.map((s) =>
              s.id === action.shipmentId
                ? { ...s, scheduledPickupIso: action.startIso, calendarEventId: created.id }
                : s
            ),
          }));
          if (user) {
            await saveShipmentCalendarEventInFirestore(
              action.shipmentId,
              action.startIso,
              created.id
            );
          }
        }
        await refreshCalendarEvents();
        pushToast('success', 'Pickup Scheduled in Google Calendar', created.summary);
      } else if (action.type === 'delete' && action.eventId) {
        await deleteEcoLinkCalendarEvent(action.eventId);
        await refreshCalendarEvents();
        pushToast('info', 'Calendar Event Removed', action.summary);
      }
      setPendingCalendarAction(null);
    } catch (err) {
      pushToast(
        'error',
        'Google Calendar Error',
        err instanceof Error ? err.message : 'Operation failed.'
      );
    } finally {
      setCalendarBusy(false);
    }
  };

  const handleResetDemoData = async () => {
    if (user) {
      setSyncingCloud(true);
      try {
        const fresh = await resetFirestoreDemoData(user.uid);
        setEcoState(fresh);
        pushToast('success', 'Cloud Demo Data Reset', 'Restored Indian industrial seed records.');
      } catch (err) {
        pushToast(
          'error',
          'Reset Failed',
          err instanceof Error ? err.message : 'Could not reset Firestore.'
        );
      } finally {
        setSyncingCloud(false);
      }
    } else {
      const fresh = createInitialSeedState('demo-workspace');
      setEcoState(fresh);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
      pushToast('success', 'Demo Data Reset', 'Restored all Indian seed listings and shipments.');
    }
  };

  const generatorOrgs = useMemo(
    () => ecoState.organizations.filter((o) => o.role === 'generator'),
    [ecoState.organizations]
  );
  const converterOrgs = useMemo(
    () => ecoState.organizations.filter((o) => o.role === 'converter'),
    [ecoState.organizations]
  );
  const logisticsOrgs = useMemo(
    () => ecoState.organizations.filter((o) => o.role === 'logistics'),
    [ecoState.organizations]
  );

  const activeGenerator =
    generatorOrgs.find((o) => o.id === ecoState.activeOrgByRole.generator) ||
    generatorOrgs[0];
  const activeConverter =
    converterOrgs.find((o) => o.id === ecoState.activeOrgByRole.converter) ||
    converterOrgs[0];
  const activeLogistics =
    logisticsOrgs.find((o) => o.id === ecoState.activeOrgByRole.logistics) ||
    logisticsOrgs[0];

  const handleSelectOrg = (orgRole: OrgRole, orgId: string) => {
    setEcoState((prev) => ({
      ...prev,
      activeOrgByRole: {
        ...prev.activeOrgByRole,
        [orgRole]: orgId,
      },
    }));
  };

  const handleRegisterOrg = async (payload: {
    name: string;
    role: OrgRole;
    clusterIndex: number;
    acceptedMaterials: MaterialCategory[];
    fleetVehicles: string[];
  }) => {
    const preset = INDIAN_CLUSTERS[payload.clusterIndex] || INDIAN_CLUSTERS[0];
    const ownerUid = user?.uid || 'demo-workspace';
    const newOrg: Organization = {
      id: makeId(`org-${payload.role.slice(0, 3)}`),
      ownerUid,
      name: payload.name,
      role: payload.role,
      cluster: preset.cluster,
      city: preset.city,
      state: preset.state,
      lat: preset.lat,
      lng: preset.lng,
      acceptedMaterials: payload.acceptedMaterials,
      fleetVehicles: payload.fleetVehicles,
      walletBalanceInr: payload.role === 'converter' ? 500000 : 25000,
      verified: true,
    };

    setEcoState((prev) => ({
      ...prev,
      organizations: [...prev.organizations, newOrg],
      activeOrgByRole: {
        ...prev.activeOrgByRole,
        [payload.role]: newOrg.id,
      },
    }));

    setRole(payload.role);

    if (user) {
      await createOrgInFirestore(newOrg);
    }
    pushToast('success', 'Organization Registered', `${newOrg.name} (${newOrg.cluster})`);
  };

  const handleCreateListing = async (payload: {
    category: MaterialCategory;
    title: string;
    quantity: number;
    unit: QuantityUnit;
    askingPricePerUnitInr: number;
    clusterIndex: number;
    purityNotes: string;
    pickupWindow: string;
  }) => {
    if (!activeGenerator) return;
    const preset = INDIAN_CLUSTERS[payload.clusterIndex] || INDIAN_CLUSTERS[0];
    const ownerUid = user?.uid || 'demo-workspace';
    const tonsEquivalent = convertToTons(payload.quantity, payload.unit);

    const newListing: WasteListing = {
      id: makeId('lst'),
      ownerUid,
      generatorOrgId: activeGenerator.id,
      generatorName: activeGenerator.name,
      category: payload.category,
      title: payload.title,
      quantity: payload.quantity,
      unit: payload.unit,
      tonsEquivalent,
      askingPricePerUnitInr: payload.askingPricePerUnitInr,
      locationCluster: preset.cluster,
      city: preset.city,
      lat: preset.lat,
      lng: preset.lng,
      purityNotes: payload.purityNotes,
      pickupWindow: payload.pickupWindow,
      status: 'Listed',
      isPublic: true,
      createdAtMs: Date.now(),
    };

    setEcoState((prev) => ({
      ...prev,
      listings: [newListing, ...prev.listings],
    }));

    if (user) {
      await createListingInFirestore(newListing);
    }
    pushToast('success', 'Waste Stream Listed', `${newListing.title} (${tonsEquivalent}T)`);
  };

  const handleSubmitOffer = async (payload: {
    listing: WasteListing;
    offerPricePerTonInr: number;
    endProduct: string;
    estimatedFreightInr: number;
    distanceKm: number;
    totalMaterialCostInr: number;
  }) => {
    if (!activeConverter) return;
    const ownerUid = user?.uid || 'demo-workspace';
    const newOffer: PlantOffer = {
      id: makeId('off'),
      ownerUid,
      listingId: payload.listing.id,
      converterOrgId: activeConverter.id,
      converterName: activeConverter.name,
      converterCluster: activeConverter.cluster,
      converterLat: activeConverter.lat,
      converterLng: activeConverter.lng,
      offerPricePerTonInr: payload.offerPricePerTonInr,
      estimatedFreightInr: payload.estimatedFreightInr,
      distanceKm: payload.distanceKm,
      totalMaterialCostInr: payload.totalMaterialCostInr,
      endProduct: payload.endProduct,
      status: 'Pending',
      createdAtMs: Date.now(),
    };

    setEcoState((prev) => ({
      ...prev,
      offers: [newOffer, ...prev.offers],
    }));
    setOfferModalListing(null);

    if (user) {
      await createOfferInFirestore(newOffer);
    }
    pushToast(
      'success',
      'Procurement Offer Submitted',
      `${formatInr(newOffer.totalMaterialCostInr)} bid sent to ${payload.listing.generatorName}.`
    );
  };

  const handleAcceptOffer = async (offer: PlantOffer) => {
    const listing = ecoState.listings.find((l) => l.id === offer.listingId);
    if (!listing) return;
    const ownerUid = user?.uid || 'demo-workspace';

    const declinedIds = ecoState.offers
      .filter((o) => o.listingId === offer.listingId && o.id !== offer.id && o.status === 'Pending')
      .map((o) => o.id);

    const newShipment: TransportJob = {
      id: makeId('shp'),
      ownerUid,
      listingId: listing.id,
      offerId: offer.id,
      generatorOrgId: listing.generatorOrgId,
      generatorName: listing.generatorName,
      converterOrgId: offer.converterOrgId,
      converterName: offer.converterName,
      pickupLocation: `${listing.locationCluster}, ${listing.city}`,
      pickupLat: listing.lat,
      pickupLng: listing.lng,
      dropoffFacility: `${offer.converterName} · ${offer.converterCluster}`,
      dropoffLat: offer.converterLat,
      dropoffLng: offer.converterLng,
      cargoType: `${listing.category} (${listing.tonsEquivalent} Metric Tons)`,
      weightTons: listing.tonsEquivalent,
      distanceKm: offer.distanceKm,
      suggestedFreightInr: offer.estimatedFreightInr,
      status: 'Awaiting Transport',
      createdAtMs: Date.now(),
    };

    setEcoState((prev) => ({
      ...prev,
      offers: prev.offers.map((o) =>
        o.id === offer.id
          ? { ...o, status: 'Accepted' }
          : declinedIds.includes(o.id)
          ? { ...o, status: 'Declined' }
          : o
      ),
      listings: prev.listings.map((l) =>
        l.id === listing.id ? { ...l, status: 'Matched', acceptedOfferId: offer.id } : l
      ),
      shipments: [newShipment, ...prev.shipments],
    }));

    if (user) {
      await acceptOfferInFirestore({
        acceptedOffer: offer,
        declinedOfferIds: declinedIds,
        newShipment,
      });
    }
    pushToast(
      'success',
      'Deal Locked & Transport Requested',
      `Freight job posted for ${offer.converterName} (${formatInr(offer.estimatedFreightInr)}).`
    );
  };

  const handleAcceptTransportJob = async (shipment: TransportJob, vehicleDetails: string) => {
    if (!activeLogistics) return;
    const cleanVehicle = vehicleDetails.trim() || 'Eicher Pro 14ft';

    setEcoState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id === shipment.id
          ? {
              ...s,
              logisticsOrgId: activeLogistics.id,
              logisticsName: activeLogistics.name,
              vehicleDetails: cleanVehicle,
              status: 'Pickup Scheduled',
            }
          : s
      ),
      listings: prev.listings.map((l) =>
        l.id === shipment.listingId ? { ...l, status: 'Transport Assigned' } : l
      ),
    }));

    if (user) {
      await assignTransportInFirestore({
        shipmentId: shipment.id,
        listingId: shipment.listingId,
        logisticsOrgId: activeLogistics.id,
        logisticsName: activeLogistics.name,
        vehicleDetails: cleanVehicle,
      });
    }
    pushToast('success', 'Freight Job Accepted', `${cleanVehicle} assigned for pickup.`);
  };

  const handleAdvanceTransit = async (shipment: TransportJob) => {
    setEcoState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id === shipment.id ? { ...s, status: 'In Transit' } : s
      ),
      listings: prev.listings.map((l) =>
        l.id === shipment.listingId ? { ...l, status: 'In Transit' } : l
      ),
    }));

    if (user) {
      await markInTransitInFirestore(shipment.id, shipment.listingId);
    }
    pushToast('info', 'Shipment In Transit', `${shipment.cargoType} is en route to plant.`);
  };

  const handleMarkDelivered = async (shipment: TransportJob) => {
    const listing = ecoState.listings.find((l) => l.id === shipment.listingId);
    const offer = ecoState.offers.find((o) => o.id === shipment.offerId);
    const genOrg = ecoState.organizations.find((o) => o.id === shipment.generatorOrgId);
    const logOrg = ecoState.organizations.find(
      (o) => o.id === (shipment.logisticsOrgId || activeLogistics?.id)
    );
    const convOrg = ecoState.organizations.find((o) => o.id === shipment.converterOrgId);

    if (!listing || !offer || !genOrg || !logOrg || !convOrg) return;

    const breakdown = calculateSettlementBreakdown(
      offer.totalMaterialCostInr,
      shipment.suggestedFreightInr,
      listing.category,
      shipment.weightTons
    );

    const ownerUid = user?.uid || 'demo-workspace';
    const tx: SettlementTransaction = {
      id: makeId('tx'),
      ownerUid,
      shipmentId: shipment.id,
      listingId: listing.id,
      generatorOrgId: genOrg.id,
      generatorName: genOrg.name,
      converterOrgId: convOrg.id,
      converterName: convOrg.name,
      logisticsOrgId: logOrg.id,
      logisticsName: logOrg.name,
      materialGrossInr: breakdown.materialGrossInr,
      freightFeeInr: breakdown.freightFeeInr,
      platformFeeInr: breakdown.platformFeeInr,
      generatorNetInr: breakdown.generatorNetInr,
      co2SavedKg: breakdown.co2SavedKg,
      tonsDiverted: shipment.weightTons,
      settledAtMs: Date.now(),
    };

    const generatorNewBalance = genOrg.walletBalanceInr + breakdown.generatorNetInr;
    const logisticsNewBalance = logOrg.walletBalanceInr + breakdown.logisticsNetInr;
    const converterNewBalance = Math.max(
      0,
      convOrg.walletBalanceInr - breakdown.totalConverterOutlayInr
    );

    setEcoState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id === shipment.id ? { ...s, status: 'Delivered to Plant' } : s
      ),
      listings: prev.listings.map((l) =>
        l.id === listing.id ? { ...l, status: 'Processed & Settled' } : l
      ),
      transactions: [tx, ...prev.transactions],
      organizations: prev.organizations.map((org) => {
        if (org.id === genOrg.id) return { ...org, walletBalanceInr: generatorNewBalance };
        if (org.id === logOrg.id) return { ...org, walletBalanceInr: logisticsNewBalance };
        if (org.id === convOrg.id) return { ...org, walletBalanceInr: converterNewBalance };
        return org;
      }),
    }));

    if (user) {
      await settleDeliveryInFirestore({
        shipmentId: shipment.id,
        listingId: listing.id,
        transaction: tx,
        generatorNewBalance,
        logisticsNewBalance,
        converterNewBalance,
      });
    }

    pushToast(
      'success',
      'Delivery Verified & INR Ledger Settled',
      `Credited ${formatInr(breakdown.generatorNetInr)} to ${genOrg.name} and ${formatInr(breakdown.logisticsNetInr)} to ${logOrg.name} (2% fee: ${formatInr(breakdown.platformFeeInr)}).`
    );
  };

  const handleAnalyzeListing = async (listing: WasteListing) => {
    setAdvisorListing(listing);
    setAdvisorLoading(true);
    setAdvisorError(null);
    setAdvisorResult(null);
    try {
      const result = await fetchWasteReuseAdvice(listing);
      setAdvisorResult(result);
    } catch (err) {
      setAdvisorError(
        err instanceof Error ? err.message : 'Unable to reach AI Waste-to-Resource Advisor.'
      );
    } finally {
      setAdvisorLoading(false);
    }
  };

  const navItems: { id: UserRole; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Ecosystem Overview',
      shortLabel: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'generator',
      label: 'Waste Generator',
      shortLabel: 'Generator',
      icon: <Package className="w-4 h-4" />,
    },
    {
      id: 'converter',
      label: 'Resource Converter',
      shortLabel: 'Converter',
      icon: <Factory className="w-4 h-4" />,
    },
    {
      id: 'logistics',
      label: 'Logistics Provider',
      shortLabel: 'Logistics',
      icon: <Truck className="w-4 h-4" />,
    },
  ];

  const activePortalOrg =
    role === 'generator'
      ? activeGenerator
      : role === 'converter'
      ? activeConverter
      : role === 'logistics'
      ? activeLogistics
      : activeGenerator;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Required Google Maps Demo Key Quota Banner */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Navigation Bar (3-zone contract) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Toggle workspace menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setRole('overview')}
              className="text-xl font-bold tracking-tight text-[#14532D] whitespace-nowrap shrink-0"
            >
              EcoLink
            </button>
          </div>

          {/* Role Switcher Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#14532D] border-[#14532D] font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Primary Action: Reset Demo Data */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetDemoData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Grid: Left Sidebar + Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex relative">
        {/* Left Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 block pt-16' : 'hidden'
          } lg:block lg:static w-[268px] shrink-0 bg-white border-r border-slate-200 p-5 space-y-6 overflow-y-auto`}
        >
          {/* Portal Switcher */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 px-2">Active Portal</p>
            <div className="space-y-1">
              {navItems.map((item) => {
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRole(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#14532D] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Organization Summary */}
          {activePortalOrg && (
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">Organization Context</p>
                <button
                  type="button"
                  onClick={() => setRegisterOrgOpen(true)}
                  className="text-xs font-medium text-[#14532D] hover:underline"
                >
                  + New Org
                </button>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 leading-snug">
                  {activePortalOrg.name}
                </p>
                <p className="text-xs text-slate-500">
                  {activePortalOrg.cluster} · {activePortalOrg.city}
                </p>
                <p className="text-sm font-mono font-bold text-[#14532D] tabular-nums pt-1">
                  {formatInr(activePortalOrg.walletBalanceInr)}
                </p>
              </div>
            </div>
          )}

          {/* Google Account & Firestore Persistence */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#14532D]" />
                Cloud Workspace
              </p>
              {syncingCloud && (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-700" />
              )}
            </div>

            {!authReady ? (
              <p className="text-xs text-slate-500">Checking session...</p>
            ) : user ? (
              <div className="space-y-2.5">
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-slate-900 truncate">
                    {user.displayName || 'Google User'}
                  </p>
                  <p className="text-slate-500 truncate">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sign in with Google to save your listings, bids, and INR ledger in Firestore.
                </p>
                <GoogleSignInButton
                  fullWidth
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                />
              </div>
            )}
          </div>

          {/* Google Calendar Pickups Integration */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#14532D]" />
                Google Calendar
              </p>
              {calendarConnected && (
                <button
                  type="button"
                  onClick={refreshCalendarEvents}
                  className="text-xs text-[#14532D] hover:underline"
                >
                  Refresh
                </button>
              )}
            </div>

            {!calendarConnected ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-600">
                  Sync waste pickup and truck dispatch windows to your Google Calendar.
                </p>
                <GoogleSignInButton
                  fullWidth
                  label="Connect Google Calendar"
                  onClick={handleConnectCalendar}
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                {calendarLoading ? (
                  <p className="text-xs text-slate-500">Loading pickup schedule...</p>
                ) : calendarEvents.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No upcoming EcoLink pickups scheduled yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {calendarEvents.slice(0, 4).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-slate-900 line-clamp-2">{ev.summary}</p>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingCalendarAction({
                                type: 'delete',
                                eventId: ev.id,
                                summary: ev.summary,
                                location: ev.location || '',
                                description: ev.description || '',
                                startIso: ev.startIso,
                                endIso: ev.endIso,
                              })
                            }
                            className="text-slate-400 hover:text-red-600 shrink-0"
                            aria-label="Delete calendar event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {ev.startIso && (
                          <p className="text-[11px] font-mono text-slate-500">
                            {new Date(ev.startIso).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => disconnectGoogleCalendar()}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Disconnect Calendar
                </button>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setRegisterOrgOpen(true);
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <Building2 className="w-3.5 h-3.5 text-[#14532D]" />
              Register New Organization
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          {role === 'overview' && (
            <OverviewPortal
              listings={ecoState.listings}
              organizations={ecoState.organizations}
              transactions={ecoState.transactions}
              mapsApiKey={mapsApiKey}
              onSwitchRole={setRole}
              onAnalyzeListing={handleAnalyzeListing}
            />
          )}

          {role === 'generator' && activeGenerator && (
            <GeneratorPortal
              activeOrg={activeGenerator}
              generatorOrgs={generatorOrgs}
              listings={ecoState.listings}
              offers={ecoState.offers}
              shipments={ecoState.shipments}
              calendarConnected={calendarConnected}
              onSelectOrg={(id) => handleSelectOrg('generator', id)}
              onOpenRegisterOrg={() => setRegisterOrgOpen(true)}
              onCreateListing={handleCreateListing}
              onAcceptOffer={handleAcceptOffer}
              onAnalyzeListing={handleAnalyzeListing}
              onRequestCalendarEvent={handleRequestCalendarEvent}
            />
          )}

          {role === 'converter' && activeConverter && (
            <ConverterPortal
              activeOrg={activeConverter}
              converterOrgs={converterOrgs}
              listings={ecoState.listings}
              offers={ecoState.offers}
              mapsApiKey={mapsApiKey}
              onSelectOrg={(id) => handleSelectOrg('converter', id)}
              onOpenRegisterOrg={() => setRegisterOrgOpen(true)}
              onOpenOfferModal={setOfferModalListing}
              onAnalyzeListing={handleAnalyzeListing}
            />
          )}

          {role === 'logistics' && activeLogistics && (
            <LogisticsPortal
              activeOrg={activeLogistics}
              logisticsOrgs={logisticsOrgs}
              shipments={ecoState.shipments}
              listings={ecoState.listings}
              offers={ecoState.offers}
              transactions={ecoState.transactions}
              mapsApiKey={mapsApiKey}
              calendarConnected={calendarConnected}
              onSelectOrg={(id) => handleSelectOrg('logistics', id)}
              onOpenRegisterOrg={() => setRegisterOrgOpen(true)}
              onAcceptJob={handleAcceptTransportJob}
              onAdvanceTransit={handleAdvanceTransit}
              onMarkDelivered={handleMarkDelivered}
              onRequestCalendarEvent={handleRequestCalendarEvent}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <AdvisorModal
        listing={advisorListing}
        loading={advisorLoading}
        error={advisorError}
        advice={advisorResult}
        onClose={() => setAdvisorListing(null)}
      />

      <MakeOfferModal
        listing={offerModalListing}
        plant={activeConverter || null}
        onClose={() => setOfferModalListing(null)}
        onSubmit={handleSubmitOffer}
      />

      <RegisterOrgModal
        open={registerOrgOpen}
        defaultRole={role === 'overview' ? 'generator' : role}
        onClose={() => setRegisterOrgOpen(false)}
        onRegister={handleRegisterOrg}
      />

      <CalendarConfirmModal
        pending={pendingCalendarAction}
        busy={calendarBusy}
        onCancel={() => setPendingCalendarAction(null)}
        onConfirm={handleConfirmCalendarAction}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto bg-white border rounded-xl p-4 shadow-lg flex items-start gap-3 ${
                toast.type === 'error'
                  ? 'border-red-200'
                  : toast.type === 'success'
                  ? 'border-emerald-200'
                  : 'border-slate-200'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  toast.type === 'error'
                    ? 'text-red-600'
                    : toast.type === 'success'
                    ? 'text-[#14532D]'
                    : 'text-slate-600'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-slate-600 mt-0.5">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
