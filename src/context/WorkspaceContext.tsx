import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  isAuthorizedUser,
  OperationType,
} from '../lib/firebase.ts';
import { getTranslations, type TranslationDict } from '../lib/i18n.ts';
import {
  cacheCollectionRecords,
  cacheProfile,
  deleteCachedRecord,
  enqueueSyncMutation,
  getCachedCollectionRecords,
  getCachedProfile,
  getSyncQueue,
  removeSyncQueueItem,
  updateSyncQueueItem,
  upsertCachedRecord,
} from '../lib/offlineStore.ts';
import { generateRecordId } from '../lib/format.ts';
import { buildSampleWorkspaceData } from '../lib/sampleData.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import type {
  CollectionName,
  Customer,
  Expense,
  Ingredient,
  Invoice,
  Language,
  Order,
  Product,
  Recipe,
  SyncQueueItem,
  TodoItem,
  UserProfile,
} from '../types/index.ts';

const LANG_STORAGE_KEY = 'anythingbymich_lang';
const THEME_STORAGE_KEY = 'anythingbymich_theme';
const HIDE_PRICES_STORAGE_KEY = 'anythingbymich_hide_prices';
const LAST_UID_KEY = 'anythingbymich_last_uid';

export type ThemeMode = 'light' | 'dark';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'warning' | 'error';
}

interface WorkspaceContextValue {
  authReady: boolean;
  user: User | null;
  authDeniedEmail: string | null;
  lang: Language;
  setLang: (lang: Language) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  hideSensitivePrices: boolean;
  toggleHideSensitivePrices: () => void;
  t: TranslationDict;
  isOnline: boolean;
  isSyncing: boolean;
  loadingData: boolean;
  syncQueue: SyncQueueItem[];
  profile: UserProfile | null;
  ingredients: Ingredient[];
  recipes: Recipe[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
  invoices: Invoice[];
  expenses: Expense[];
  todos: TodoItem[];
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'warning' | 'error') => void;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  upsertRecord: <T extends { id: string }>(
    col: CollectionName,
    record: Omit<T, 'ownerId'> & { id?: string },
    isNew: boolean,
    silent?: boolean
  ) => Promise<T>;
  deleteRecord: (col: CollectionName, id: string) => Promise<void>;
  syncPendingQueue: () => Promise<void>;
  discardQueueItem: (queueId: string) => Promise<void>;
  loadSampleData: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function stripClientFields(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'createdAtMs' || k === 'updatedAtMs') continue;
    if (v !== undefined) clean[k] = v;
  }
  return clean;
}

function getTimestampMs(val: unknown): number | undefined {
  if (!val) return undefined;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

function isNetworkOrOfflineError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    !navigator.onLine ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('failed to fetch') ||
    msg.includes('deadline-exceeded')
  );
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'id' ? 'id' : 'en';
    } catch {
      return 'en';
    }
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#191719' : '#FFEFF5');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [hideSensitivePrices, setHideSensitivePrices] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_PRICES_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleHideSensitivePrices = useCallback(() => {
    setHideSensitivePrices((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_PRICES_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authDeniedEmail, setAuthDeniedEmail] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);

  const syncLockRef = useRef(false);
  const langRef = useRef(lang);
  langRef.current = lang;
  const t = getTranslations(lang);

  const showToast = useCallback((text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    const id = String(Date.now());
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      if (user && isAuthorizedUser(user) && profile) {
        const updated: UserProfile = { ...profile, language: next };
        setProfile(updated);
        cacheProfile(user.uid, updated);
        if (navigator.onLine) {
          updateDoc(doc(db, 'users', user.uid), {
            language: next,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    },
    [user, profile]
  );

  // Auth listener: strictly permit only verified anythingbymich@gmail.com Google account
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u && !isAuthorizedUser(u)) {
        const rejectedEmail = u.email || 'unknown';
        setUser(null);
        setAuthDeniedEmail(rejectedEmail);
        setProfile(null);
        setIngredients([]);
        setRecipes([]);
        setProducts([]);
        setCustomers([]);
        setOrders([]);
        setInvoices([]);
        setExpenses([]);
        setTodos([]);
        setSyncQueue([]);
        try {
          localStorage.removeItem(LAST_UID_KEY);
        } catch {
          // ignore
        }
        setAuthReady(true);
        signOut(auth).catch(() => {});
        return;
      }

      if (u && isAuthorizedUser(u)) {
        setAuthDeniedEmail(null);
        setUser(u);
        setAuthReady(true);
        try {
          localStorage.setItem(LAST_UID_KEY, u.uid);
        } catch {
          // ignore
        }
        return;
      }

      setUser(null);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const hydrateFromCache = useCallback(async (uid: string) => {
    const [p, ing, rec, prod, cust, ord, inv, exp, td, q] = await Promise.all([
      getCachedProfile(uid),
      getCachedCollectionRecords<Ingredient>(uid, 'ingredients'),
      getCachedCollectionRecords<Recipe>(uid, 'recipes'),
      getCachedCollectionRecords<Product>(uid, 'products'),
      getCachedCollectionRecords<Customer>(uid, 'customers'),
      getCachedCollectionRecords<Order>(uid, 'orders'),
      getCachedCollectionRecords<Invoice>(uid, 'invoices'),
      getCachedCollectionRecords<Expense>(uid, 'expenses'),
      getCachedCollectionRecords<TodoItem>(uid, 'todos'),
      getSyncQueue(uid),
    ]);
    if (p) setProfile(p);
    setIngredients(ing);
    setRecipes(rec);
    setProducts(prod);
    setCustomers(cust);
    setOrders(ord);
    setInvoices(inv);
    setExpenses(exp);
    setTodos(td);
    setSyncQueue(q);
  }, []);

  // Process pending offline mutations safely without duplicates
  const syncPendingQueue = useCallback(async () => {
    if (!user || !isAuthorizedUser(user) || !navigator.onLine || syncLockRef.current) return;
    syncLockRef.current = true;
    setIsSyncing(true);
    try {
      const items = await getSyncQueue(user.uid);
      if (items.length === 0) {
        setSyncQueue([]);
        return;
      }
      let hadError = false;
      for (const item of items) {
        const updatingItem: SyncQueueItem = { ...item, status: 'syncing' };
        await updateSyncQueueItem(updatingItem);

        const docPath =
          item.collection === 'profile'
            ? `users/${user.uid}`
            : `users/${user.uid}/${item.collection}/${item.docId}`;
        const docRef =
          item.collection === 'profile'
            ? doc(db, 'users', user.uid)
            : doc(db, 'users', user.uid, item.collection, item.docId);

        try {
          if (item.operation === 'delete') {
            await deleteDoc(docRef);
          } else if (item.operation === 'create' && item.payload) {
            const clean = stripClientFields(item.payload);
            await setDoc(docRef, {
              ...clean,
              ownerId: user.uid,
              clientMutationId: item.clientMutationId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else if (item.operation === 'update' && item.payload) {
            const clean = stripClientFields(item.payload);
            delete clean.createdAt;
            delete clean.ownerId;
            delete clean.id;
            await updateDoc(docRef, {
              ...clean,
              clientMutationId: item.clientMutationId,
              updatedAt: serverTimestamp(),
            });
          }
          await removeSyncQueueItem(item.queueId);
        } catch (err) {
          hadError = true;
          const msg = err instanceof Error ? err.message : String(err);
          await updateSyncQueueItem({
            ...item,
            status: 'failed',
            retryCount: item.retryCount + 1,
            lastError: `${docPath}: ${msg}`,
          });
        }
      }
      const remaining = await getSyncQueue(user.uid);
      setSyncQueue(remaining);
      if (remaining.length === 0 && !hadError) {
        showToast(getTranslations(lang).pwa.syncSuccess, 'success');
      } else if (hadError) {
        showToast(
          getTranslations(lang).pwa.syncFailed.replace('{count}', String(remaining.length)),
          'error'
        );
      }
    } finally {
      syncLockRef.current = false;
      setIsSyncing(false);
    }
  }, [user, lang, showToast]);

  // Sync Firestore network transport with browser connectivity & process queued mutations
  useEffect(() => {
    if (isOnline) {
      enableNetwork(db).catch(() => {});
      if (user && isAuthorizedUser(user)) {
        syncPendingQueue();
      }
    } else {
      disableNetwork(db).catch(() => {});
    }
  }, [isOnline, user, syncPendingQueue]);

  // Subscribe to Firestore collections when authenticated and authorized
  useEffect(() => {
    if (!authReady) return;
    if (!user || !isAuthorizedUser(user)) {
      setProfile(null);
      setIngredients([]);
      setRecipes([]);
      setProducts([]);
      setCustomers([]);
      setOrders([]);
      setInvoices([]);
      setExpenses([]);
      setTodos([]);
      setSyncQueue([]);
      return;
    }

    let cancelled = false;
    setLoadingData(true);
    hydrateFromCache(user.uid).finally(() => {
      if (!cancelled) setLoadingData(false);
    });

    const unsubs: Unsubscribe[] = [];
    const uid = user.uid;

    // Ensure profile exists on server
    const profileRef = doc(db, 'users', uid);
    unsubs.push(
      onSnapshot(
        profileRef,
        async (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserProfile & { createdAt?: unknown; updatedAt?: unknown };
            const normalized: UserProfile = {
              ...data,
              createdAtMs: getTimestampMs(data.createdAt),
              updatedAtMs: getTimestampMs(data.updatedAt),
            };
            setProfile(normalized);
            cacheProfile(uid, normalized);
          } else if (navigator.onLine) {
            const initialProfile: Record<string, unknown> = {
              ownerId: uid,
              businessName: 'anythingbymich',
              ownerName: user.displayName || '',
              email: user.email || '',
              phone: '',
              address: '',
              bankName: '',
              bankAccountNumber: '',
              bankAccountName: '',
              invoiceNotes: '',
              language: langRef.current,
              taxRatePercent: 0,
              clientMutationId: generateRecordId('mut'),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            setDoc(profileRef, initialProfile).catch((err) => {
              if (!isNetworkOrOfflineError(err)) {
                handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
              }
            });
          }
        },
        (err) => {
          if (!isNetworkOrOfflineError(err)) {
            handleFirestoreError(err, OperationType.GET, `users/${uid}`);
          }
        }
      )
    );

    const subscribeCol = <T extends { id: string }>(
      colName: CollectionName,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const path = `users/${uid}/${colName}`;
      const q = query(
        collection(db, 'users', uid, colName),
        where('ownerId', '==', uid),
        limit(200)
      );
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const rows: T[] = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...raw,
                id: d.id,
                createdAtMs: getTimestampMs(raw.createdAt),
                updatedAtMs: getTimestampMs(raw.updatedAt),
              } as unknown as T;
            });
            setter(rows);
            cacheCollectionRecords(uid, colName, rows);
          },
          (err) => {
            if (!isNetworkOrOfflineError(err)) {
              handleFirestoreError(err, OperationType.LIST, path);
            }
          }
        )
      );
    };

    subscribeCol<Ingredient>('ingredients', setIngredients);
    subscribeCol<Recipe>('recipes', setRecipes);
    subscribeCol<Product>('products', setProducts);
    subscribeCol<Customer>('customers', setCustomers);
    subscribeCol<Order>('orders', setOrders);
    subscribeCol<Invoice>('invoices', setInvoices);
    subscribeCol<Expense>('expenses', setExpenses);
    subscribeCol<TodoItem>('todos', setTodos);

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, hydrateFromCache]);

  const signIn = useCallback(async () => {
    setAuthDeniedEmail(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      if (!isAuthorizedUser(cred.user)) {
        const rejectedEmail = cred.user.email || 'unknown';
        setUser(null);
        setAuthDeniedEmail(rejectedEmail);
        await signOut(auth).catch(() => {});
        showToast(getTranslations(lang).auth.accessDeniedToast, 'error');
      }
    } catch (err) {
      showToast(getTranslations(lang).auth.authError, 'error');
      throw err;
    }
  }, [lang, showToast]);

  const signOutUser = useCallback(async () => {
    setAuthDeniedEmail(null);
    await signOut(auth);
  }, []);

  const saveProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!user || !isAuthorizedUser(user)) return;
      const clientMutationId = generateRecordId('mut');
      const next: UserProfile = {
        ownerId: user.uid,
        businessName: updates.businessName ?? profile?.businessName ?? 'anythingbymich',
        ownerName: updates.ownerName ?? profile?.ownerName ?? '',
        email: updates.email ?? profile?.email ?? user.email ?? '',
        phone: updates.phone ?? profile?.phone ?? '',
        address: updates.address ?? profile?.address ?? '',
        bankName: updates.bankName ?? profile?.bankName ?? '',
        bankAccountNumber: updates.bankAccountNumber ?? profile?.bankAccountNumber ?? '',
        bankAccountName: updates.bankAccountName ?? profile?.bankAccountName ?? '',
        invoiceNotes: updates.invoiceNotes ?? profile?.invoiceNotes ?? '',
        language: updates.language ?? profile?.language ?? lang,
        taxRatePercent: updates.taxRatePercent ?? profile?.taxRatePercent ?? 0,
        clientMutationId,
        createdAtMs: profile?.createdAtMs ?? Date.now(),
        updatedAtMs: Date.now(),
      };

      setProfile(next);
      await cacheProfile(user.uid, next);

      const cleanPayload = stripClientFields(next as unknown as Record<string, unknown>);
      if (!navigator.onLine) {
        await enqueueSyncMutation({
          userId: user.uid,
          collection: 'profile',
          docId: user.uid,
          operation: profile ? 'update' : 'create',
          payload: cleanPayload,
          clientMutationId,
          createdAtMs: Date.now(),
          retryCount: 0,
          status: 'pending',
        });
        setSyncQueue(await getSyncQueue(user.uid));
        showToast(getTranslations(lang).common.savedSuccess, 'warning');
        return;
      }

      try {
        const ref = doc(db, 'users', user.uid);
        if (profile) {
          const updateFields = { ...cleanPayload };
          delete updateFields.ownerId;
          await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
        } else {
          await setDoc(ref, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(getTranslations(lang).common.savedSuccess, 'success');
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          await enqueueSyncMutation({
            userId: user.uid,
            collection: 'profile',
            docId: user.uid,
            operation: profile ? 'update' : 'create',
            payload: cleanPayload,
            clientMutationId,
            createdAtMs: Date.now(),
            retryCount: 0,
            status: 'pending',
          });
          setSyncQueue(await getSyncQueue(user.uid));
          showToast(getTranslations(lang).common.savedSuccess, 'warning');
        } else {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    },
    [user, profile, lang, showToast]
  );

  const updateLocalState = useCallback(
    <T extends { id: string }>(col: CollectionName, record: T, remove = false) => {
      const apply = <X extends { id: string }>(
        setter: React.Dispatch<React.SetStateAction<X[]>>
      ) => {
        setter((prev) => {
          if (remove) return prev.filter((item) => item.id !== record.id);
          const idx = prev.findIndex((item) => item.id === record.id);
          if (idx === -1) return [record as unknown as X, ...prev];
          const copy = [...prev];
          copy[idx] = record as unknown as X;
          return copy;
        });
      };
      if (col === 'ingredients') apply(setIngredients);
      else if (col === 'recipes') apply(setRecipes);
      else if (col === 'products') apply(setProducts);
      else if (col === 'customers') apply(setCustomers);
      else if (col === 'orders') apply(setOrders);
      else if (col === 'invoices') apply(setInvoices);
      else if (col === 'expenses') apply(setExpenses);
      else if (col === 'todos') apply(setTodos);
    },
    []
  );

  const upsertRecord = useCallback(
    async <T extends { id: string }>(
      col: CollectionName,
      record: Omit<T, 'ownerId'> & { id?: string },
      isNew: boolean,
      silent = false
    ): Promise<T> => {
      if (!user || !isAuthorizedUser(user)) throw new Error('Unauthorized account');
      const prefix = col.slice(0, 3);
      const id = record.id && record.id.trim() ? record.id : generateRecordId(prefix);
      const clientMutationId = generateRecordId('mut');
      const nowMs = Date.now();

      const fullRecord = {
        ...record,
        id,
        ownerId: user.uid,
        clientMutationId,
        createdAtMs: (record as { createdAtMs?: number }).createdAtMs ?? nowMs,
        updatedAtMs: nowMs,
      } as unknown as T;

      updateLocalState(col, fullRecord, false);
      await upsertCachedRecord(user.uid, col, fullRecord);

      const cleanPayload = stripClientFields(fullRecord as unknown as Record<string, unknown>);
      const docPath = `users/${user.uid}/${col}/${id}`;

      if (!navigator.onLine) {
        await enqueueSyncMutation({
          userId: user.uid,
          collection: col,
          docId: id,
          operation: isNew ? 'create' : 'update',
          payload: cleanPayload,
          clientMutationId,
          createdAtMs: nowMs,
          retryCount: 0,
          status: 'pending',
        });
        setSyncQueue(await getSyncQueue(user.uid));
        if (!silent) showToast(getTranslations(lang).common.savedSuccess, 'warning');
        return fullRecord;
      }

      try {
        const ref = doc(db, 'users', user.uid, col, id);
        if (isNew) {
          await setDoc(ref, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const updateFields = { ...cleanPayload };
          delete updateFields.id;
          delete updateFields.ownerId;
          await updateDoc(ref, {
            ...updateFields,
            updatedAt: serverTimestamp(),
          });
        }
        if (!silent) showToast(getTranslations(lang).common.savedSuccess, 'success');
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          await enqueueSyncMutation({
            userId: user.uid,
            collection: col,
            docId: id,
            operation: isNew ? 'create' : 'update',
            payload: cleanPayload,
            clientMutationId,
            createdAtMs: nowMs,
            retryCount: 0,
            status: 'pending',
          });
          setSyncQueue(await getSyncQueue(user.uid));
          if (!silent) showToast(getTranslations(lang).common.savedSuccess, 'warning');
        } else {
          handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, docPath);
        }
      }

      return fullRecord;
    },
    [user, lang, showToast, updateLocalState]
  );

  const deleteRecord = useCallback(
    async (col: CollectionName, id: string) => {
      if (!user || !isAuthorizedUser(user)) return;
      const clientMutationId = generateRecordId('mut');
      updateLocalState(col, { id }, true);
      await deleteCachedRecord(user.uid, col, id);
      const docPath = `users/${user.uid}/${col}/${id}`;

      if (!navigator.onLine) {
        await enqueueSyncMutation({
          userId: user.uid,
          collection: col,
          docId: id,
          operation: 'delete',
          clientMutationId,
          createdAtMs: Date.now(),
          retryCount: 0,
          status: 'pending',
        });
        setSyncQueue(await getSyncQueue(user.uid));
        showToast(getTranslations(lang).common.deletedSuccess, 'warning');
        return;
      }

      try {
        await deleteDoc(doc(db, 'users', user.uid, col, id));
        showToast(getTranslations(lang).common.deletedSuccess, 'success');
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          await enqueueSyncMutation({
            userId: user.uid,
            collection: col,
            docId: id,
            operation: 'delete',
            clientMutationId,
            createdAtMs: Date.now(),
            retryCount: 0,
            status: 'pending',
          });
          setSyncQueue(await getSyncQueue(user.uid));
          showToast(getTranslations(lang).common.deletedSuccess, 'warning');
        } else {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        }
      }
    },
    [user, lang, showToast, updateLocalState]
  );

  const discardQueueItem = useCallback(
    async (queueId: string) => {
      if (!user || !isAuthorizedUser(user)) return;
      await removeSyncQueueItem(queueId);
      setSyncQueue(await getSyncQueue(user.uid));
    },
    [user]
  );

  const loadSampleData = useCallback(async () => {
    if (!user || !isAuthorizedUser(user)) return;
    const sample = buildSampleWorkspaceData(user.uid, lang);
    const existingIds = new Set([
      ...ingredients.map((i) => i.id),
      ...recipes.map((r) => r.id),
      ...products.map((p) => p.id),
      ...customers.map((c) => c.id),
      ...orders.map((o) => o.id),
      ...invoices.map((iv) => iv.id),
      ...expenses.map((e) => e.id),
      ...todos.map((td) => td.id),
    ]);

    for (const item of sample.ingredients) {
      await upsertRecord<Ingredient>('ingredients', item, !existingIds.has(item.id));
    }
    for (const item of sample.recipes) {
      await upsertRecord<Recipe>('recipes', item, !existingIds.has(item.id));
    }
    for (const item of sample.products) {
      await upsertRecord<Product>('products', item, !existingIds.has(item.id));
    }
    for (const item of sample.customers) {
      await upsertRecord<Customer>('customers', item, !existingIds.has(item.id));
    }
    for (const item of sample.orders) {
      await upsertRecord<Order>('orders', item, !existingIds.has(item.id));
    }
    for (const item of sample.invoices) {
      await upsertRecord<Invoice>('invoices', item, !existingIds.has(item.id));
    }
    for (const item of sample.expenses) {
      await upsertRecord<Expense>('expenses', item, !existingIds.has(item.id));
    }
    for (const item of sample.todos) {
      await upsertRecord<TodoItem>('todos', item, !existingIds.has(item.id));
    }
    showToast(getTranslations(lang).common.sampleLoaded, 'success');
  }, [user, lang, ingredients, recipes, products, customers, orders, invoices, expenses, todos, upsertRecord, showToast]);

  return (
    <WorkspaceContext.Provider
      value={{
        authReady,
        user,
        authDeniedEmail,
        lang,
        setLang,
        theme,
        setTheme,
        toggleTheme,
        hideSensitivePrices,
        toggleHideSensitivePrices,
        t,
        isOnline,
        isSyncing,
        loadingData,
        syncQueue,
        profile,
        ingredients,
        recipes,
        products,
        customers,
        orders,
        invoices,
        expenses,
        todos,
        toast,
        showToast,
        signIn,
        signOutUser,
        saveProfile,
        upsertRecord,
        deleteRecord,
        syncPendingQueue,
        discardQueueItem,
        loadSampleData,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
