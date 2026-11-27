import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createInitialSeedState } from '../data/seedData';
import type {
  EcoState,
  Organization,
  PlantOffer,
  SettlementTransaction,
  TransportJob,
  WasteListing,
} from '../types/ecolink';

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export async function ensureUserProfile(user: User, activeOrgId?: string): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: sanitizeId(user.uid),
      displayName: clampStr(user.displayName || 'EcoLink Operator', 120),
      email: clampStr(user.email || 'user@ecolink.in', 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (activeOrgId) {
      payload.activeOrgId = sanitizeId(activeOrgId);
    }
    await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedFirestoreIfEmpty(ownerUid: string): Promise<boolean> {
  try {
    const orgsQuery = query(
      collection(db, 'organizations'),
      where('ownerUid', '==', ownerUid)
    );
    const snap = await getDocs(orgsQuery);
    if (!snap.empty) {
      return false;
    }
    await resetFirestoreDemoData(ownerUid);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'organizations');
  }
}

export async function resetFirestoreDemoData(ownerUid: string): Promise<EcoState> {
  const seed = createInitialSeedState(ownerUid);
  const collectionsToClear = [
    'transactions',
    'shipments',
    'offers',
    'listings',
    'organizations',
  ] as const;

  try {
    const deleteBatch = writeBatch(db);
    let deleteCount = 0;
    for (const colName of collectionsToClear) {
      const q = query(collection(db, colName), where('ownerUid', '==', ownerUid));
      const existingDocs = await getDocs(q);
      existingDocs.forEach((d) => {
        deleteBatch.delete(d.ref);
        deleteCount += 1;
      });
    }
    if (deleteCount > 0) {
      await deleteBatch.commit();
    }

    const seedBatch = writeBatch(db);
    for (const org of seed.organizations) {
      seedBatch.set(doc(db, 'organizations', org.id), {
        ...org,
        ownerUid,
        name: clampStr(org.name, 160),
        cluster: clampStr(org.cluster, 160),
        city: clampStr(org.city, 100),
        state: clampStr(org.state, 100),
        acceptedMaterials: org.acceptedMaterials.slice(0, 10),
        fleetVehicles: org.fleetVehicles.slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const lst of seed.listings) {
      const { createdAtMs: _c, ...rest } = lst;
      seedBatch.set(doc(db, 'listings', lst.id), {
        ...rest,
        ownerUid,
        title: clampStr(lst.title, 160),
        purityNotes: clampStr(lst.purityNotes, 500),
        pickupWindow: clampStr(lst.pickupWindow, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const off of seed.offers) {
      const { createdAtMs: _c, ...rest } = off;
      seedBatch.set(doc(db, 'offers', off.id), {
        ...rest,
        ownerUid,
        endProduct: clampStr(off.endProduct, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const shp of seed.shipments) {
      const { createdAtMs: _c, ...rest } = shp;
      seedBatch.set(doc(db, 'shipments', shp.id), {
        ...rest,
        ownerUid,
        cargoType: clampStr(shp.cargoType, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const tx of seed.transactions) {
      const { settledAtMs: _s, ...rest } = tx;
      seedBatch.set(doc(db, 'transactions', tx.id), {
        ...rest,
        ownerUid,
        settledAt: serverTimestamp(),
      });
    }

    await seedBatch.commit();
    return seed;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'resetFirestoreDemoData');
  }
}

export function subscribeWorkspaceCollections(
  ownerUid: string,
  callbacks: {
    onOrganizations: (items: Organization[]) => void;
    onListings: (items: WasteListing[]) => void;
    onOffers: (items: PlantOffer[]) => void;
    onShipments: (items: TransportJob[]) => void;
    onTransactions: (items: SettlementTransaction[]) => void;
    onPermissionError: (msg: string) => void;
  }
): Unsubscribe[] {
  const safeError = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      callbacks.onPermissionError(
        wrapped instanceof Error ? wrapped.message : 'Firestore sync error'
      );
    }
  };

  const unsubOrgs = onSnapshot(
    query(collection(db, 'organizations'), where('ownerUid', '==', ownerUid)),
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Organization);
      callbacks.onOrganizations(items);
    },
    (err) => safeError(err, OperationType.LIST, 'organizations')
  );

  const unsubListings = onSnapshot(
    query(collection(db, 'listings'), where('ownerUid', '==', ownerUid)),
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const ts = raw.createdAt as { toMillis?: () => number } | undefined;
        return {
          ...(raw as unknown as WasteListing),
          createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      callbacks.onListings(items.sort((a, b) => b.createdAtMs - a.createdAtMs));
    },
    (err) => safeError(err, OperationType.LIST, 'listings')
  );

  const unsubOffers = onSnapshot(
    query(collection(db, 'offers'), where('ownerUid', '==', ownerUid)),
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const ts = raw.createdAt as { toMillis?: () => number } | undefined;
        return {
          ...(raw as unknown as PlantOffer),
          createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      callbacks.onOffers(items.sort((a, b) => b.createdAtMs - a.createdAtMs));
    },
    (err) => safeError(err, OperationType.LIST, 'offers')
  );

  const unsubShipments = onSnapshot(
    query(collection(db, 'shipments'), where('ownerUid', '==', ownerUid)),
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const ts = raw.createdAt as { toMillis?: () => number } | undefined;
        return {
          ...(raw as unknown as TransportJob),
          createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      callbacks.onShipments(items.sort((a, b) => b.createdAtMs - a.createdAtMs));
    },
    (err) => safeError(err, OperationType.LIST, 'shipments')
  );

  const unsubTx = onSnapshot(
    query(collection(db, 'transactions'), where('ownerUid', '==', ownerUid)),
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const ts = raw.settledAt as { toMillis?: () => number } | undefined;
        return {
          ...(raw as unknown as SettlementTransaction),
          settledAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      callbacks.onTransactions(items.sort((a, b) => b.settledAtMs - a.settledAtMs));
    },
    (err) => safeError(err, OperationType.LIST, 'transactions')
  );

  return [unsubOrgs, unsubListings, unsubOffers, unsubShipments, unsubTx];
}

export async function createOrgInFirestore(org: Organization): Promise<void> {
  const id = sanitizeId(org.id);
  try {
    await setDoc(doc(db, 'organizations', id), {
      ...org,
      id,
      name: clampStr(org.name, 160),
      cluster: clampStr(org.cluster, 160),
      city: clampStr(org.city, 100),
      state: clampStr(org.state, 100),
      acceptedMaterials: org.acceptedMaterials.slice(0, 10),
      fleetVehicles: org.fleetVehicles.slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organizations/${id}`);
  }
}

export async function createListingInFirestore(listing: WasteListing): Promise<void> {
  const id = sanitizeId(listing.id);
  const { createdAtMs: _c, ...rest } = listing;
  try {
    await setDoc(doc(db, 'listings', id), {
      ...rest,
      id,
      title: clampStr(listing.title, 160),
      purityNotes: clampStr(listing.purityNotes, 500),
      pickupWindow: clampStr(listing.pickupWindow, 120),
      locationCluster: clampStr(listing.locationCluster, 160),
      city: clampStr(listing.city, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `listings/${id}`);
  }
}

export async function createOfferInFirestore(offer: PlantOffer): Promise<void> {
  const id = sanitizeId(offer.id);
  const { createdAtMs: _c, ...rest } = offer;
  try {
    await setDoc(doc(db, 'offers', id), {
      ...rest,
      id,
      endProduct: clampStr(offer.endProduct, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `offers/${id}`);
  }
}

export async function acceptOfferInFirestore(params: {
  acceptedOffer: PlantOffer;
  declinedOfferIds: string[];
  newShipment: TransportJob;
}): Promise<void> {
  const { acceptedOffer, declinedOfferIds, newShipment } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'offers', sanitizeId(acceptedOffer.id)), {
      status: 'Accepted',
      updatedAt: serverTimestamp(),
    });

    for (const decId of declinedOfferIds) {
      batch.update(doc(db, 'offers', sanitizeId(decId)), {
        status: 'Declined',
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'listings', sanitizeId(acceptedOffer.listingId)), {
      status: 'Matched',
      acceptedOfferId: sanitizeId(acceptedOffer.id),
      updatedAt: serverTimestamp(),
    });

    const { createdAtMs: _c, ...shipRest } = newShipment;
    batch.set(doc(db, 'shipments', sanitizeId(newShipment.id)), {
      ...shipRest,
      id: sanitizeId(newShipment.id),
      cargoType: clampStr(newShipment.cargoType, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `offers/${acceptedOffer.id}`);
  }
}

export async function assignTransportInFirestore(params: {
  shipmentId: string;
  listingId: string;
  logisticsOrgId: string;
  logisticsName: string;
  vehicleDetails: string;
}): Promise<void> {
  const { shipmentId, listingId, logisticsOrgId, logisticsName, vehicleDetails } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shipments', sanitizeId(shipmentId)), {
      logisticsOrgId: sanitizeId(logisticsOrgId),
      logisticsName: clampStr(logisticsName, 160),
      vehicleDetails: clampStr(vehicleDetails, 160),
      status: 'Pickup Scheduled',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'listings', sanitizeId(listingId)), {
      status: 'Transport Assigned',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `shipments/${shipmentId}`);
  }
}

export async function markInTransitInFirestore(shipmentId: string, listingId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shipments', sanitizeId(shipmentId)), {
      status: 'In Transit',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'listings', sanitizeId(listingId)), {
      status: 'In Transit',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `shipments/${shipmentId}`);
  }
}

export async function settleDeliveryInFirestore(params: {
  shipmentId: string;
  listingId: string;
  transaction: SettlementTransaction;
  generatorNewBalance: number;
  logisticsNewBalance: number;
  converterNewBalance: number;
}): Promise<void> {
  const {
    shipmentId,
    listingId,
    transaction,
    generatorNewBalance,
    logisticsNewBalance,
    converterNewBalance,
  } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shipments', sanitizeId(shipmentId)), {
      status: 'Delivered to Plant',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'listings', sanitizeId(listingId)), {
      status: 'Processed & Settled',
      updatedAt: serverTimestamp(),
    });

    const { settledAtMs: _s, ...txRest } = transaction;
    batch.set(doc(db, 'transactions', sanitizeId(transaction.id)), {
      ...txRest,
      id: sanitizeId(transaction.id),
      settledAt: serverTimestamp(),
    });

    batch.update(doc(db, 'organizations', sanitizeId(transaction.generatorOrgId)), {
      walletBalanceInr: Math.max(0, Math.round(generatorNewBalance)),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'organizations', sanitizeId(transaction.logisticsOrgId)), {
      walletBalanceInr: Math.max(0, Math.round(logisticsNewBalance)),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'organizations', sanitizeId(transaction.converterOrgId)), {
      walletBalanceInr: Math.max(0, Math.round(converterNewBalance)),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${transaction.id}`);
  }
}

export async function saveShipmentCalendarEventInFirestore(
  shipmentId: string,
  scheduledPickupIso: string,
  calendarEventId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'shipments', sanitizeId(shipmentId)), {
      scheduledPickupIso: clampStr(scheduledPickupIso, 64),
      calendarEventId: clampStr(calendarEventId, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `shipments/${shipmentId}`);
  }
}
