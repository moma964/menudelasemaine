import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
  updateDoc,
  deleteDoc,
  addDoc,
  getDocs
} from 'firebase/firestore';
import {
  Calendar,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Copy,
  History,
  Share2,
  Download,
  Search,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronUp,
  Store,
  Utensils,
  X,
  Users,
  ArrowRight,
  ShoppingBag,
  Tag,
  Edit3
} from 'lucide-react';

// ============================================================================
// 1. INITIALISATION FIREBASE & CONFIGURATION GLOBALE (AVEC REPLI LOCAL)
// ============================================================================
let firebaseConfig = {};
try {
  firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
} catch (e) {
  firebaseConfig = {};
}

const isFirebaseEnabled = Boolean(firebaseConfig && firebaseConfig.apiKey);
const app = isFirebaseEnabled ? initializeApp(firebaseConfig) : null;
const auth = isFirebaseEnabled ? getAuth(app) : null;
const db = isFirebaseEnabled ? getFirestore(app) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'menu-courses-pwa';

// Helpers de persistance locale (utilisés automatiquement si Firebase n'est pas configuré)
const localStore = {
  get: (key, fallback) => {
    try {
      const raw = localStorage.getItem(`${appId}_${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set: (key, val) => {
    try {
      localStorage.setItem(`${appId}_${key}`, JSON.stringify(val));
    } catch (e) {
      console.error("Erreur localStorage:", e);
    }
  }
};

// ============================================================================
// 2. RÉFÉRENTIELS RAYONS (INTERMARCHÉ BUC vs DRIVE) & MAPPING INTELLIGENT
// ============================================================================
const INTERMARCHE_AISLES = [
  "0 - Marché",
  "01 - Hygiène / Beauté",
  "02 - Entretien nettoyage",
  "03 - Animaux",
  "04 - Fruits légumes",
  "05 - Charcutier / Fromager",
  "06 - Boucher / Poissonnier",
  "07 - Boisson",
  "08 - Apéro",
  "09 - Laitier",
  "10 - Charcutier Traiteur",
  "11 - Epicerie sucrée",
  "12 - Epicerie salée",
  "13 - Oeufs / Crème / Lait",
  "14 - Produits du monde",
  "15 - Boulangerie patisserie",
  "16 - Surgelés"
];

const DRIVE_AISLES = [
  "0 - Marché",
  "01 - Viandes poisson",
  "02 - Fruits légumes",
  "03 - Pains patisserie",
  "04 - Laitier Oeuf Végétal",
  "05 - Charcutier Traiteur",
  "06 - Surgelé",
  "07 - Epicerie salée",
  "08 - Epicerie sucrée",
  "09 - Boisson",
  "10 - Animaux",
  "11 - Hygiène beauté",
  "12 - Entretien nettoyage"
];

// Correspondance automatique Intermarché -> Drive
const INTER_TO_DRIVE_MAP = {
  "0 - Marché": "0 - Marché",
  "01 - Hygiène / Beauté": "11 - Hygiène beauté",
  "02 - Entretien nettoyage": "12 - Entretien nettoyage",
  "03 - Animaux": "10 - Animaux",
  "04 - Fruits légumes": "02 - Fruits légumes",
  "05 - Charcutier / Fromager": "05 - Charcutier Traiteur",
  "06 - Boucher / Poissonnier": "01 - Viandes poisson",
  "07 - Boisson": "09 - Boisson",
  "08 - Apéro": "07 - Epicerie salée",
  "09 - Laitier": "04 - Laitier Oeuf Végétal",
  "10 - Charcutier Traiteur": "05 - Charcutier Traiteur",
  "11 - Epicerie sucrée": "08 - Epicerie sucrée",
  "12 - Epicerie salée": "07 - Epicerie salée",
  "13 - Oeufs / Crème / Lait": "04 - Laitier Oeuf Végétal",
  "14 - Produits du monde": "07 - Epicerie salée",
  "15 - Boulangerie patisserie": "03 - Pains patisserie",
  "16 - Surgelés": "06 - Surgelé"
};

// Correspondance automatique Drive -> Intermarché
const DRIVE_TO_INTER_MAP = {
  "0 - Marché": "0 - Marché",
  "01 - Viandes poisson": "06 - Boucher / Poissonnier",
  "02 - Fruits légumes": "04 - Fruits légumes",
  "03 - Pains patisserie": "15 - Boulangerie patisserie",
  "04 - Laitier Oeuf Végétal": "09 - Laitier",
  "05 - Charcutier Traiteur": "10 - Charcutier Traiteur",
  "06 - Surgelé": "16 - Surgelés",
  "07 - Epicerie salée": "12 - Epicerie salée",
  "08 - Epicerie sucrée": "11 - Epicerie sucrée",
  "09 - Boisson": "07 - Boisson",
  "10 - Animaux": "03 - Animaux",
  "11 - Hygiène beauté": "01 - Hygiène / Beauté",
  "12 - Entretien nettoyage": "02 - Entretien nettoyage"
};

// Dictionnaire initial des produits habituels
const DEFAULT_PRODUCT_CATALOG = {
  "papier toilette": { intermarche: "01 - Hygiène / Beauté", drive: "11 - Hygiène beauté" },
  "litière": { intermarche: "03 - Animaux", drive: "10 - Animaux" },
  "pâtée": { intermarche: "03 - Animaux", drive: "10 - Animaux" },
  "fruits": { intermarche: "04 - Fruits légumes", drive: "02 - Fruits légumes" },
  "pommes de terre": { intermarche: "04 - Fruits légumes", drive: "02 - Fruits légumes" },
  "champignons": { intermarche: "04 - Fruits légumes", drive: "02 - Fruits légumes" },
  "concombre": { intermarche: "04 - Fruits légumes", drive: "02 - Fruits légumes" },
  "rôti de dinde": { intermarche: "06 - Boucher / Poissonnier", drive: "01 - Viandes poisson" },
  "morue": { intermarche: "06 - Boucher / Poissonnier", drive: "01 - Viandes poisson" },
  "grignottes de poulet": { intermarche: "06 - Boucher / Poissonnier", drive: "01 - Viandes poisson" },
  "poulet": { intermarche: "06 - Boucher / Poissonnier", drive: "01 - Viandes poisson" },
  "steaks hachés": { intermarche: "06 - Boucher / Poissonnier", drive: "01 - Viandes poisson" },
  "jambon de poulet": { intermarche: "10 - Charcutier Traiteur", drive: "05 - Charcutier Traiteur" },
  "fromage frais": { intermarche: "09 - Laitier", drive: "04 - Laitier Oeuf Végétal" },
  "gâteaux": { intermarche: "11 - Epicerie sucrée", drive: "08 - Epicerie sucrée" },
  "grains de café": { intermarche: "11 - Epicerie sucrée", drive: "08 - Epicerie sucrée" },
  "tomate concassée": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "petits pois": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "coulis de tomate": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "haricots verts": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "mélange méditerranéen tipiak": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "riz": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "pâtes": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "thon": { intermarche: "12 - Epicerie salée", drive: "07 - Epicerie salée" },
  "crème liquide": { intermarche: "13 - Oeufs / Crème / Lait", drive: "04 - Laitier Oeuf Végétal" },
  "oeufs": { intermarche: "13 - Oeufs / Crème / Lait", drive: "04 - Laitier Oeuf Végétal" },
  "wraps": { intermarche: "15 - Boulangerie patisserie", drive: "03 - Pains patisserie" },
  "pain": { intermarche: "15 - Boulangerie patisserie", drive: "03 - Pains patisserie" },
  "légumes surgelés": { intermarche: "16 - Surgelés", drive: "06 - Surgelé" },
  "purée": { intermarche: "16 - Surgelés", drive: "06 - Surgelé" },
  "fruits et légumes frais": { intermarche: "0 - Marché", drive: "0 - Marché" }
};

// Plats historiques initiaux pour l'auto-complétion
const INITIAL_MEAL_SUGGESTIONS = [
  "Brandade de morue",
  "Roti de dinde aux pommes de terre",
  "Sambar + riz",
  "Omelette aux champignons",
  "Poulet + mélange méditerranéen tipiak",
  "Grignottes de poulet + légumes",
  "Pâtes sauce tomate",
  "Steaks hachés + purée",
  "Salade de crudités + jambon de poulet",
  "Taboulé maison",
  "Wrap thon concombre fromage frais"
];

// Badges rapides en 1 tap
const QUICK_BADGES = [
  { label: "Bureau", color: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
  { label: "Chartres", color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60" },
  { label: "Papa Maman", color: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60" },
  { label: "Dehors / Resto", color: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60" },
  { label: "Marché", color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60" },
  { label: "Restes", color: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60" }
];

const DAY_NAMES_FR = ["Vendredi", "Samedi", "Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi"];

// ============================================================================
// 3. UTILITAIRES DE DATES (CALENDRIER DU VENDREDI AU JEUDI)
// ============================================================================
/**
 * Retourne le vendredi de début de la semaine pour une date donnée.
 * En JS, getDay() : 0=Dim, 1=Lun, 2=Mar, 3=Mer, 4=Jeu, 5=Ven, 6=Sam.
 */
function getFridayStart(dateInput) {
  const d = new Date(dateInput);
  d.setHours(12, 0, 0, 0);
  const day = d.getDay();
  // Nombre de jours écoulés depuis le dernier vendredi (5)
  const diff = (day + 2) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

function formatIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortFr(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

function addDays(date, days) {
  const res = new Date(date);
  res.setDate(res.getDate() + days);
  return res;
}

function getWeekDays(fridayDate) {
  return Array.from({ length: 7 }, (_, idx) => {
    const d = addDays(fridayDate, idx);
    return {
      index: idx,
      dayName: DAY_NAMES_FR[idx],
      dateObj: d,
      iso: formatIsoDate(d),
      shortDate: formatShortFr(d)
    };
  });
}

function formatWeekRangeLabel(fridayDate) {
  const thursdayDate = addDays(fridayDate, 6);
  return `Ven. ${formatShortFr(fridayDate)} au Jeu. ${formatShortFr(thursdayDate)}`;
}

// ============================================================================
// 4. INITIALISATION PWA DYNAMIQUE (MANIFEST + SERVICE WORKER + META)
// ============================================================================
function setupDynamicPWA() {
  try {
    // Meta tags mobile-web-app
    const metaTags = [
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { name: 'apple-mobile-web-app-title', content: 'Menu & Courses' },
      { name: 'theme-color', content: '#059669' }
    ];
    metaTags.forEach(({ name, content }) => {
      if (!document.querySelector(`meta[name="${name}"]`)) {
        const meta = document.createElement('meta');
        meta.name = name;
        meta.content = content;
        document.head.appendChild(meta);
      }
    });

    // Icône SVG encodée en Data URI
    const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#059669"/><path d="M160 144h192v32H160zm0 96h192v32H160zm0 96h128v32H160z" fill="#ffffff"/><circle cx="352" cy="352" r="48" fill="#fbbf24"/></svg>`;
    const iconUrl = `data:image/svg+xml;base64,${btoa(svgIcon)}`;

    // Apple touch icon
    if (!document.querySelector('link[rel="apple-touch-icon"]')) {
      const appleLink = document.createElement('link');
      appleLink.rel = 'apple-touch-icon';
      appleLink.href = iconUrl;
      document.head.appendChild(appleLink);
    }

    // Manifeste dynamique via Blob URL
    const manifest = {
      name: "Menu & Courses - Planning Hebdo",
      short_name: "Menu & Courses",
      description: "Planning des repas du vendredi au jeudi et liste de courses intelligente",
      start_url: window.location.href,
      display: "standalone",
      background_color: "#f8fafc",
      theme_color: "#059669",
      icons: [
        { src: iconUrl, sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
        { src: iconUrl, sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
      ]
    };

    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    const manifestURL = URL.createObjectURL(manifestBlob);
    let manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = manifestURL;

    // Enregistrement d'un Service Worker léger via Blob si supporté
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      const swCode = `
        self.addEventListener('install', (e) => self.skipWaiting());
        self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
        self.addEventListener('fetch', (e) => {
          e.respondWith(fetch(e.request).catch(() => new Response('Hors ligne')));
        });
      `;
      const swBlob = new Blob([swCode], { type: 'application/javascript' });
      const swUrl = URL.createObjectURL(swBlob);
      navigator.serviceWorker.register(swUrl).catch(() => {});
    }
  } catch (err) {
    // Fallback silencieux en environnement sandboxé
  }
}

// ============================================================================
// 5. COMPOSANT PRINCIPAL : APP
// ============================================================================
export default function App() {
  // --- Auth & Foyer partagé ---
  const [user, setUser] = useState(null);
  const [householdId, setHouseholdId] = useState('');
  const [householdInput, setHouseholdInput] = useState('');

  // --- Navigation & UI ---
  const [activeTab, setActiveTab] = useState('menu'); // 'menu' | 'groceries'
  const [currentFriday, setCurrentFriday] = useState(() => getFridayStart(new Date()));
  const [selectedStore, setSelectedStore] = useState('intermarche'); // 'intermarche' | 'drive' | 'marche'
  const [isCartExpanded, setIsCartExpanded] = useState(true);
  const [toastMessage, setToastMessage] = useState(null);

  // --- Modales / Drawers ---
  const [editingSlot, setEditingSlot] = useState(null); // { dayIndex, period: 'midi'|'soir', value }
  const [ingredientModalMeal, setIngredientModalMeal] = useState(null); // string (nom du repas)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  // --- Données Firestore ---
  const [weekMenu, setWeekMenu] = useState({}); // { "0_midi": "...", "0_soir": "..." }
  const [groceryItems, setGroceryItems] = useState([]); // Array d'articles de la semaine active
  const [allWeeksMeta, setAllWeeksMeta] = useState([]); // Historique de toutes les semaines du foyer
  const [catalog, setCatalog] = useState(DEFAULT_PRODUCT_CATALOG); // Mémorisation produit -> rayons
  const [mealHistory, setMealHistory] = useState(INITIAL_MEAL_SUGGESTIONS);
  const [isLoadingWeek, setIsLoadingWeek] = useState(true);

  // --- Formulaire d'ajout rapide liste de courses ---
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [newItemInterAisle, setNewItemInterAisle] = useState('04 - Fruits légumes');
  const [newItemDriveAisle, setNewItemDriveAisle] = useState('02 - Fruits légumes');

  // --- Formulaire ajout ingrédients depuis un plat ---
  const [mealIngText, setMealIngText] = useState('');
  const [mealIngAisle, setMealIngAisle] = useState('04 - Fruits légumes');

  // --- Recherche Historique ---
  const [historySearch, setHistorySearch] = useState('');

  const weekKey = useMemo(() => formatIsoDate(currentFriday), [currentFriday]);
  const todayIso = useMemo(() => formatIsoDate(new Date()), []);
  const weekDays = useMemo(() => getWeekDays(currentFriday), [currentFriday]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // --------------------------------------------------------------------------
  // A. INITIALISATION PWA & GESTION DE L'INSTALLATION SUR L'ÉCRAN D'ACCUEIL
  // --------------------------------------------------------------------------
  useEffect(() => {
    setupDynamicPWA();
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      setIsPwaModalOpen(true);
    }
  };

  // --------------------------------------------------------------------------
  // B. AUTHENTIFICATION FIREBASE (OU MODE LOCAL AUTOMATIQUE)
  // --------------------------------------------------------------------------
  useEffect(() => {
    const resolveHousehold = (defaultId) => {
      const hashParams = new URLSearchParams(window.location.hash.replace('#', ''));
      const urlHousehold = hashParams.get('foyer');
      const initialHousehold = urlHousehold || defaultId;
      setHouseholdId(initialHousehold);
      setHouseholdInput(initialHousehold);
    };

    if (!isFirebaseEnabled) {
      const localUser = { uid: 'local-foyer' };
      setUser(localUser);
      resolveHousehold('foyer-maison');
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Erreur d'authentification:", err);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        resolveHousehold(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, []);

  // --------------------------------------------------------------------------
  // C. CHARGEMENT & SEED INITIAL DU FOYER (PROFIL / CATALOGUE / HISTORIQUE)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user || !householdId) return;

    if (!isFirebaseEnabled) {
      const metaKey = `households_${householdId}_meta`;
      const existingMeta = localStore.get(metaKey, null);
      if (existingMeta) {
        if (existingMeta.catalog) setCatalog({ ...DEFAULT_PRODUCT_CATALOG, ...existingMeta.catalog });
        if (existingMeta.mealHistory && Array.isArray(existingMeta.mealHistory)) {
          setMealHistory(Array.from(new Set([...INITIAL_MEAL_SUGGESTIONS, ...existingMeta.mealHistory])));
        }
      } else {
        seedNewHousehold(householdId);
      }
      const weeksMap = localStore.get(`households_${householdId}_weeks`, {});
      const list = Object.entries(weeksMap).map(([id, data]) => ({ id, ...data }));
      list.sort((a, b) => b.id.localeCompare(a.id));
      setAllWeeksMeta(list);
      return;
    }

    const metaRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}`, 'meta');
    const unsubMeta = onSnapshot(
      metaRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.catalog) setCatalog({ ...DEFAULT_PRODUCT_CATALOG, ...data.catalog });
          if (data.mealHistory && Array.isArray(data.mealHistory)) {
            const merged = Array.from(new Set([...INITIAL_MEAL_SUGGESTIONS, ...data.mealHistory]));
            setMealHistory(merged);
          }
        } else {
          // Premier chargement de ce foyer : initialisation des métadonnées et seed de la semaine actuelle
          await seedNewHousehold(householdId);
        }
      },
      (err) => console.error("Erreur écoute meta foyer:", err)
    );

    // Écoute de toutes les semaines enregistrées pour la modale Historique
    const weeksColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_weeks`);
    const unsubWeeks = onSnapshot(
      weeksColRef,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        list.sort((a, b) => b.id.localeCompare(a.id));
        setAllWeeksMeta(list);
      },
      (err) => console.error("Erreur écoute historique semaines:", err)
    );

    return () => {
      unsubMeta();
      unsubWeeks();
    };
  }, [user, householdId]);

  // Fonction de pré-remplissage (Seed) au tout premier lancement d'un foyer vide
  const seedNewHousehold = async (targetHouseholdId) => {
    const currentFriIso = formatIsoDate(getFridayStart(new Date()));
    const initialWeekMeals = {
      "0_midi": "Poulet + mélange méditerranéen tipiak",
      "0_soir": "Sambar + riz",
      "1_midi": "Roti de dinde aux pommes de terre",
      "1_soir": "Omelette aux champignons",
      "2_midi": "Roti de dinde aux pommes de terre (Restes)",
      "2_soir": "Brandade de morue",
      "3_midi": "Bureau",
      "3_soir": "Grignottes de poulet + légumes",
      "4_midi": "Bureau",
      "4_soir": "Pâtes sauce tomate",
      "5_midi": "Wrap thon concombre fromage frais",
      "5_soir": "Taboulé maison",
      "6_midi": "Salade de crudités + jambon de poulet",
      "6_soir": "Steaks hachés + purée"
    };
    const seedGroceries = [
      { name: "Rôti de dinde", qty: "1", intermarcheAisle: "06 - Boucher / Poissonnier", driveAisle: "01 - Viandes poisson", checked: false },
      { name: "Grignottes de poulet", qty: "500g", intermarcheAisle: "06 - Boucher / Poissonnier", driveAisle: "01 - Viandes poisson", checked: false },
      { name: "Morue", qty: "400g", intermarcheAisle: "06 - Boucher / Poissonnier", driveAisle: "01 - Viandes poisson", checked: false },
      { name: "Pommes de terre", qty: "1.5kg", intermarcheAisle: "04 - Fruits légumes", driveAisle: "02 - Fruits légumes", checked: false },
      { name: "Champignons", qty: "250g", intermarcheAisle: "04 - Fruits légumes", driveAisle: "02 - Fruits légumes", checked: false },
      { name: "Fruits", qty: "", intermarcheAisle: "0 - Marché", driveAisle: "0 - Marché", checked: false },
      { name: "Mélange méditerranéen Tipiak", qty: "1 boîte", intermarcheAisle: "12 - Epicerie salée", driveAisle: "07 - Epicerie salée", checked: false },
      { name: "Coulis de tomate", qty: "2 briques", intermarcheAisle: "12 - Epicerie salée", driveAisle: "07 - Epicerie salée", checked: false },
      { name: "Crème liquide", qty: "1 pack", intermarcheAisle: "13 - Oeufs / Crème / Lait", driveAisle: "04 - Laitier Oeuf Végétal", checked: false },
      { name: "Litière", qty: "1 sac", intermarcheAisle: "03 - Animaux", driveAisle: "10 - Animaux", checked: false },
      { name: "Grains de café", qty: "1kg", intermarcheAisle: "11 - Epicerie sucrée", driveAisle: "08 - Epicerie sucrée", checked: true }
    ];

    if (!isFirebaseEnabled) {
      localStore.set(`households_${targetHouseholdId}_meta`, {
        createdAt: new Date().toISOString(),
        catalog: DEFAULT_PRODUCT_CATALOG,
        mealHistory: INITIAL_MEAL_SUGGESTIONS
      });
      const weekPayload = {
        weekStart: currentFriIso,
        meals: initialWeekMeals,
        updatedAt: new Date().toISOString()
      };
      localStore.set(`households_${targetHouseholdId}_weeks`, { [currentFriIso]: weekPayload });
      const itemsWithIds = seedGroceries.map((item, i) => ({
        ...item,
        id: `seed_${i}_${Date.now()}`,
        createdAt: Date.now()
      }));
      localStore.set(`households_${targetHouseholdId}_items_${currentFriIso}`, itemsWithIds);
      setWeekMenu(initialWeekMeals);
      setGroceryItems(itemsWithIds);
      setAllWeeksMeta([{ id: currentFriIso, ...weekPayload }]);
      return;
    }

    try {
      const metaRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${targetHouseholdId}`, 'meta');
      await setDoc(metaRef, {
        createdAt: new Date().toISOString(),
        catalog: DEFAULT_PRODUCT_CATALOG,
        mealHistory: INITIAL_MEAL_SUGGESTIONS
      });

      const weekDocRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${targetHouseholdId}_weeks`, currentFriIso);
      await setDoc(weekDocRef, {
        weekStart: currentFriIso,
        meals: initialWeekMeals,
        updatedAt: new Date().toISOString()
      });

      const itemsColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${targetHouseholdId}_items_${currentFriIso}`);

      for (const item of seedGroceries) {
        await addDoc(itemsColRef, {
          ...item,
          createdAt: Date.now()
        });
      }
    } catch (e) {
      console.error("Erreur lors du seed initial:", e);
    }
  };

  // --------------------------------------------------------------------------
  // D. ÉCOUTE TEMPS RÉEL DE LA SEMAINE ACTIVE (MENU + LISTE DE COURSES)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user || !householdId || !weekKey) return;
    setIsLoadingWeek(true);

    if (!isFirebaseEnabled) {
      const weeksMap = localStore.get(`households_${householdId}_weeks`, {});
      setWeekMenu(weeksMap[weekKey]?.meals || {});
      const items = localStore.get(`households_${householdId}_items_${weekKey}`, []);
      setGroceryItems(items);
      setIsLoadingWeek(false);
      return;
    }

    // 1. Menu de la semaine active
    const weekDocRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_weeks`, weekKey);
    const unsubWeek = onSnapshot(
      weekDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          setWeekMenu(docSnap.data().meals || {});
        } else {
          setWeekMenu({});
        }
        setIsLoadingWeek(false);
      },
      (err) => {
        console.error("Erreur lecture semaine:", err);
        setIsLoadingWeek(false);
      }
    );

    // 2. Liste de courses indépendante de la semaine active (aucun report auto)
    const itemsColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${weekKey}`);
    const unsubItems = onSnapshot(
      itemsColRef,
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
        setGroceryItems(items);
      },
      (err) => console.error("Erreur lecture articles:", err)
    );

    return () => {
      unsubWeek();
      unsubItems();
    };
  }, [user, householdId, weekKey]);

  // --------------------------------------------------------------------------
  // E. ACTIONS SUR LE MENU (ÉDITION, BADGES, DUPLICATION, AUTO-COMPLÉTION)
  // --------------------------------------------------------------------------
  const saveMealSlot = async (dayIndex, period, textValue) => {
    if (!user || !householdId) return;
    const cleanVal = textValue.trim();
    const slotKey = `${dayIndex}_${period}`;
    const updatedMeals = { ...weekMenu };
    if (cleanVal) {
      updatedMeals[slotKey] = cleanVal;
    } else {
      delete updatedMeals[slotKey];
    }

    setWeekMenu(updatedMeals);
    setEditingSlot(null);

    const isBadge = QUICK_BADGES.some(b => b.label.toLowerCase() === cleanVal.toLowerCase());
    const shouldAddHistory = cleanVal && !isBadge && !mealHistory.some(m => m.toLowerCase() === cleanVal.toLowerCase());
    const nextHistory = shouldAddHistory ? [cleanVal, ...mealHistory].slice(0, 150) : mealHistory;
    if (shouldAddHistory) {
      setMealHistory(nextHistory);
    }

    if (!isFirebaseEnabled) {
      const weeksMap = localStore.get(`households_${householdId}_weeks`, {});
      weeksMap[weekKey] = {
        weekStart: weekKey,
        meals: updatedMeals,
        updatedAt: new Date().toISOString()
      };
      localStore.set(`households_${householdId}_weeks`, weeksMap);
      const list = Object.entries(weeksMap).map(([id, data]) => ({ id, ...data }));
      list.sort((a, b) => b.id.localeCompare(a.id));
      setAllWeeksMeta(list);

      if (shouldAddHistory) {
        const metaKey = `households_${householdId}_meta`;
        const currentMeta = localStore.get(metaKey, {});
        localStore.set(metaKey, { ...currentMeta, mealHistory: nextHistory });
      }
      return;
    }

    try {
      const weekDocRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_weeks`, weekKey);
      await setDoc(weekDocRef, {
        weekStart: weekKey,
        meals: updatedMeals,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // Enregistrer dans l'historique des plats si ce n'est pas un badge contextuel court
      if (shouldAddHistory) {
        const metaRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}`, 'meta');
        await setDoc(metaRef, { mealHistory: nextHistory }, { merge: true });
      }
    } catch (err) {
      console.error("Erreur sauvegarde repas:", err);
      showToast("Erreur lors de la sauvegarde");
    }
  };

  // Dupliquer un repas sur le créneau immédiatement suivant (Midi -> Soir, ou Soir -> Midi lendemain)
  const duplicateToNextSlot = async (dayIndex, period, mealText) => {
    if (!mealText) return;
    let nextDay = dayIndex;
    let nextPeriod = period === 'midi' ? 'soir' : 'midi';
    if (period === 'soir') {
      nextDay = dayIndex + 1;
    }

    if (nextDay > 6) {
      // Déborde sur le vendredi de la semaine suivante
      const nextFriKey = formatIsoDate(addDays(currentFriday, 7));
      if (!isFirebaseEnabled) {
        const weeksMap = localStore.get(`households_${householdId}_weeks`, {});
        const existingNext = weeksMap[nextFriKey]?.meals || {};
        weeksMap[nextFriKey] = {
          weekStart: nextFriKey,
          meals: { ...existingNext, "0_midi": mealText },
          updatedAt: new Date().toISOString()
        };
        localStore.set(`households_${householdId}_weeks`, weeksMap);
        showToast("Reporté au Vendredi midi suivant !");
        return;
      }
      try {
        const nextWeekRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_weeks`, nextFriKey);
        await setDoc(nextWeekRef, {
          weekStart: nextFriKey,
          meals: { "0_midi": mealText },
          updatedAt: new Date().toISOString()
        }, { merge: true });
        showToast("Reporté au Vendredi midi suivant !");
      } catch (err) {
        showToast("Erreur lors du report");
      }
      return;
    }

    await saveMealSlot(nextDay, nextPeriod, mealText);
    const targetDayName = DAY_NAMES_FR[nextDay];
    const targetPeriodName = nextPeriod === 'midi' ? 'Midi' : 'Soir';
    showToast(`Copié sur ${targetDayName} ${targetPeriodName}`);
  };

  // --------------------------------------------------------------------------
  // F. ACTIONS SUR LA LISTE DE COURSES (AUTO-RAYON, COCHAGE, IMPORT MANUEL)
  // --------------------------------------------------------------------------
  // Détection automatique des rayons Intermarché + Drive dès que le nom change
  const handleNewItemNameChange = (val) => {
    setNewItemName(val);
    const normalized = val.trim().toLowerCase();
    if (!normalized) return;

    // Recherche exacte ou partielle dans le catalogue mémorisé
    if (catalog[normalized]) {
      setNewItemInterAisle(catalog[normalized].intermarche);
      setNewItemDriveAisle(catalog[normalized].drive);
    } else {
      const matchedKey = Object.keys(catalog).find(
        (k) => normalized.includes(k) || k.includes(normalized)
      );
      if (matchedKey) {
        setNewItemInterAisle(catalog[matchedKey].intermarche);
        setNewItemDriveAisle(catalog[matchedKey].drive);
      }
    }
  };

  // Synchronisation bidirectionnelle quand l'utilisateur change le rayon dans le sélecteur
  const handleAisleSelectChange = (chosenAisle) => {
    if (selectedStore === 'drive') {
      setNewItemDriveAisle(chosenAisle);
      setNewItemInterAisle(DRIVE_TO_INTER_MAP[chosenAisle] || "12 - Epicerie salée");
    } else {
      setNewItemInterAisle(chosenAisle);
      setNewItemDriveAisle(INTER_TO_DRIVE_MAP[chosenAisle] || "07 - Epicerie salée");
    }
  };

  const addGroceryItem = async (nameInput, qtyInput, interAisleInput, driveAisleInput) => {
    if (!user || !householdId) return;
    const cleanName = nameInput.trim();
    if (!cleanName) return;

    const finalInter = interAisleInput || "12 - Epicerie salée";
    const finalDrive = driveAisleInput || INTER_TO_DRIVE_MAP[finalInter] || "07 - Epicerie salée";
    const normKey = cleanName.toLowerCase();
    const updatedCatalog = {
      ...catalog,
      [normKey]: { intermarche: finalInter, drive: finalDrive }
    };

    if (!isFirebaseEnabled) {
      const newItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        qty: (qtyInput || '').trim(),
        intermarcheAisle: finalInter,
        driveAisle: finalDrive,
        checked: false,
        createdAt: Date.now()
      };
      const nextItems = [...groceryItems, newItem];
      setGroceryItems(nextItems);
      localStore.set(`households_${householdId}_items_${weekKey}`, nextItems);

      setCatalog(updatedCatalog);
      const metaKey = `households_${householdId}_meta`;
      const currentMeta = localStore.get(metaKey, {});
      localStore.set(metaKey, { ...currentMeta, catalog: updatedCatalog });
      return;
    }

    try {
      const itemsColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${weekKey}`);
      await addDoc(itemsColRef, {
        name: cleanName,
        qty: (qtyInput || '').trim(),
        intermarcheAisle: finalInter,
        driveAisle: finalDrive,
        checked: false,
        createdAt: Date.now()
      });

      // Mémoriser l'association produit -> rayons dans le catalogue du foyer
      setCatalog(updatedCatalog);
      const metaRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}`, 'meta');
      await setDoc(metaRef, { catalog: updatedCatalog }, { merge: true });
    } catch (err) {
      console.error("Erreur ajout article:", err);
      showToast("Impossible d'ajouter l'article");
    }
  };

  const handleQuickAddSubmit = async (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    const nameToSave = newItemName;
    const qtyToSave = newItemQty;
    setNewItemName('');
    setNewItemQty('');
    await addGroceryItem(nameToSave, qtyToSave, newItemInterAisle, newItemDriveAisle);
  };

  // Ajout multiple d'ingrédients depuis un repas du menu
  const handleAddIngredientsFromMeal = async (e) => {
    e.preventDefault();
    if (!mealIngText.trim()) return;
    // Sépare par virgule ou retour à la ligne
    const parts = mealIngText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      const norm = part.toLowerCase();
      const known = catalog[norm] || Object.entries(catalog).find(([k]) => norm.includes(k))?.[1];
      const inter = known ? known.intermarche : mealIngAisle;
      const drive = known ? known.drive : (INTER_TO_DRIVE_MAP[mealIngAisle] || "07 - Epicerie salée");
      await addGroceryItem(part, '', inter, drive);
    }
    showToast(`${parts.length} article(s) ajouté(s) aux courses`);
    setMealIngText('');
    setIngredientModalMeal(null);
  };

  const toggleItemChecked = async (item) => {
    if (!user || !householdId) return;
    if (!isFirebaseEnabled) {
      const nextItems = groceryItems.map((it) =>
        it.id === item.id
          ? { ...it, checked: !it.checked, checkedAt: !it.checked ? Date.now() : null }
          : it
      );
      setGroceryItems(nextItems);
      localStore.set(`households_${householdId}_items_${weekKey}`, nextItems);
      return;
    }
    try {
      const itemRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${weekKey}`, item.id);
      await updateDoc(itemRef, {
        checked: !item.checked,
        checkedAt: !item.checked ? Date.now() : null
      });
    } catch (err) {
      console.error("Erreur cochage article:", err);
    }
  };

  const deleteGroceryItem = async (itemId) => {
    if (!user || !householdId) return;
    if (!isFirebaseEnabled) {
      const nextItems = groceryItems.filter((it) => it.id !== itemId);
      setGroceryItems(nextItems);
      localStore.set(`households_${householdId}_items_${weekKey}`, nextItems);
      return;
    }
    try {
      const itemRef = doc(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${weekKey}`, itemId);
      await deleteDoc(itemRef);
    } catch (err) {
      console.error("Erreur suppression article:", err);
    }
  };

  // Import MANUEL optionnel depuis la semaine précédente
  const importFromPreviousWeek = async () => {
    if (!user || !householdId) return;
    const prevFriKey = formatIsoDate(addDays(currentFriday, -7));
    if (!isFirebaseEnabled) {
      const prevItems = localStore.get(`households_${householdId}_items_${prevFriKey}`, []);
      if (!prevItems.length) {
        showToast("Aucun article trouvé la semaine précédente");
        return;
      }
      const imported = prevItems.map((d, idx) => ({
        id: `imp_${Date.now()}_${idx}`,
        name: d.name,
        qty: d.qty || '',
        intermarcheAisle: d.intermarcheAisle || "12 - Epicerie salée",
        driveAisle: d.driveAisle || "07 - Epicerie salée",
        checked: false,
        createdAt: Date.now()
      }));
      const nextItems = [...groceryItems, ...imported];
      setGroceryItems(nextItems);
      localStore.set(`households_${householdId}_items_${weekKey}`, nextItems);
      showToast(`${imported.length} articles importés depuis la semaine précédente`);
      return;
    }
    try {
      const prevColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${prevFriKey}`);
      const snap = await getDocs(prevColRef);
      if (snap.empty) {
        showToast("Aucun article trouvé la semaine précédente");
        return;
      }
      const currentColRef = collection(db, 'artifacts', appId, 'public', 'data', `households_${householdId}_items_${weekKey}`);
      let count = 0;
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        await addDoc(currentColRef, {
          name: d.name,
          qty: d.qty || '',
          intermarcheAisle: d.intermarcheAisle || "12 - Epicerie salée",
          driveAisle: d.driveAisle || "07 - Epicerie salée",
          checked: false,
          createdAt: Date.now()
        });
        count++;
      }
      showToast(`${count} articles importés depuis la semaine précédente`);
    } catch (err) {
      showToast("Erreur lors de l'import");
    }
  };

  // --------------------------------------------------------------------------
  // G. REGROUPEMENT & TRI DES ARTICLES SELON L'ENSEIGNE CHOISIE
  // --------------------------------------------------------------------------
  const { groupedUnchecked, checkedItems, totalRemaining } = useMemo(() => {
    // Filtrage si mode "Marché uniquement"
    const visibleItems = selectedStore === 'marche'
      ? groceryItems.filter(it => it.intermarcheAisle === "0 - Marché" || it.driveAisle === "0 - Marché")
      : groceryItems;

    const unchecked = visibleItems.filter(it => !it.checked);
    const checked = visibleItems
      .filter(it => it.checked)
      .sort((a, b) => (b.checkedAt || 0) - (a.checkedAt || 0));

    const aisleOrder = selectedStore === 'drive' ? DRIVE_AISLES : INTERMARCHE_AISLES;
    const groupsMap = {};

    unchecked.forEach((item) => {
      const aisleKey = selectedStore === 'drive'
        ? (item.driveAisle || INTER_TO_DRIVE_MAP[item.intermarcheAisle] || "07 - Epicerie salée")
        : (item.intermarcheAisle || "12 - Epicerie salée");

      if (!groupsMap[aisleKey]) groupsMap[aisleKey] = [];
      groupsMap[aisleKey].push(item);
    });

    // Trier les rayons selon l'ordre numérique exact de l'enseigne
    const sortedGroups = Object.keys(groupsMap)
      .sort((a, b) => {
        const idxA = aisleOrder.indexOf(a);
        const idxB = aisleOrder.indexOf(b);
        if (idxA === -1 && idxB === -1) return a.localeCompare(b);
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      })
      .map((aisle) => ({
        aisle,
        items: groupsMap[aisle].sort((a, b) => a.name.localeCompare(b.name))
      }));

    return {
      groupedUnchecked: sortedGroups,
      checkedItems: checked,
      totalRemaining: unchecked.length
    };
  }, [groceryItems, selectedStore]);

  // --------------------------------------------------------------------------
  // H. PARTAGE MULTI-UTILISATEURS (REJOINDRE / COPIER UN CODE FOYER)
  // --------------------------------------------------------------------------
  const handleJoinHousehold = (e) => {
    e.preventDefault();
    const cleanCode = householdInput.trim();
    if (!cleanCode) return;
    setHouseholdId(cleanCode);
    window.location.hash = `foyer=${encodeURIComponent(cleanCode)}`;
    setIsShareOpen(false);
    showToast("Foyer synchronisé !");
  };

  const copyShareLink = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#foyer=${encodeURIComponent(householdId)}`;
    navigator.clipboard?.writeText(shareUrl);
    showToast("Lien du foyer copié !");
  };

  // Filtrage des suggestions d'auto-complétion dans la modale d'édition de repas
  const filteredMealSuggestions = useMemo(() => {
    if (!editingSlot) return [];
    const q = editingSlot.value.trim().toLowerCase();
    if (!q) return mealHistory.slice(0, 8);
    return mealHistory.filter(m => m.toLowerCase().includes(q)).slice(0, 8);
  }, [editingSlot, mealHistory]);

  // Filtrage de l'historique global des semaines et plats
  const filteredHistoryWeeks = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return allWeeksMeta;
    return allWeeksMeta.filter((w) => {
      const mealsValues = Object.values(w.meals || {}).join(' ').toLowerCase();
      return mealsValues.includes(q) || w.id.includes(q);
    });
  }, [allWeeksMeta, historySearch]);

  const isCurrentWeek = useMemo(() => {
    return formatIsoDate(getFridayStart(new Date())) === weekKey;
  }, [weekKey]);

  // ==========================================================================
  // RENDU INTERFACE UTILISATEUR (MOBILE-FIRST & DESKTOP ADAPTATIF)
  // ==========================================================================
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pb-24 md:pb-8">
      {/* TOAST DE NOTIFICATION */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2.5 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-400 dark:text-white" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* EN-TÊTE FIXE : TITRE, PARTAGE, PWA & SÉLECTEUR DE SEMAINE VEN -> JEU */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-3 pb-2.5">
          {/* Ligne 1 : Marque + Actions rapides (Historique, Foyer, PWA) */}
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
                <Utensils className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                  Menu & Courses
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                  <span className={`inline-block w-1.5 h-1.5 rounded-full ${isFirebaseEnabled ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                  {isFirebaseEnabled ? 'Synchronisé en direct' : 'Sauvegarde locale active'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Navigation Desktop intégrée */}
              <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mr-2">
                <button
                  onClick={() => setActiveTab('menu')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                    activeTab === 'menu'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  Menu
                </button>
                <button
                  onClick={() => setActiveTab('groceries')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                    activeTab === 'groceries'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  Courses
                  {totalRemaining > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 text-xs rounded-full bg-emerald-600 text-white">
                      {totalRemaining}
                    </span>
                  )}
                </button>
              </div>

              <button
                onClick={() => setIsHistoryOpen(true)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 text-xs font-medium"
                title="Historique des semaines et recettes"
              >
                <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Historique</span>
              </button>

              <button
                onClick={() => setIsShareOpen(true)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 text-xs font-medium"
                title="Synchroniser à deux / Code foyer"
              >
                <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span className="hidden sm:inline">Foyer</span>
              </button>

              <button
                onClick={handleInstallClick}
                className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800 transition-colors flex items-center gap-1 text-xs font-medium"
                title="Installer sur l'écran d'accueil"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Installer l'app</span>
              </button>
            </div>
          </div>

          {/* Ligne 2 : Sélecteur de semaine du Vendredi au Jeudi */}
          <div className="flex items-center justify-between bg-slate-100/90 dark:bg-slate-800/90 rounded-2xl p-1 border border-slate-200/60 dark:border-slate-700/60">
            <button
              onClick={() => setCurrentFriday(prev => addDays(prev, -7))}
              className="p-2 rounded-xl hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all active:scale-95"
              aria-label="Semaine précédente"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center px-2">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                  {formatWeekRangeLabel(currentFriday)}
                </span>
                {isCurrentWeek && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-emerald-600 text-white">
                    Actuelle
                  </span>
                )}
              </div>
              {!isCurrentWeek && (
                <button
                  onClick={() => setCurrentFriday(getFridayStart(new Date()))}
                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline mt-0.5"
                >
                  Revenir à cette semaine
                </button>
              )}
            </div>

            <button
              onClick={() => setCurrentFriday(prev => addDays(prev, 7))}
              className="p-2 rounded-xl hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all active:scale-95"
              aria-label="Semaine suivante"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* CONTENU PRINCIPAL : ONGLET 1 (MENU) OU ONGLET 2 (LISTE DE COURSES)   */}
      {/* ==================================================================== */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 pt-4">
        {activeTab === 'menu' ? (
          /* ---------------------------------------------------------------- */
          /* ONGLET 1 : MENU DE LA SEMAINE (VENDREDI -> JEUDI)                */
          /* ---------------------------------------------------------------- */
          <div className="space-y-3">
            {isLoadingWeek ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Chargement du planning...
              </div>
            ) : (
              weekDays.map((day) => {
                const isToday = day.iso === todayIso;
                const midiMeal = weekMenu[`${day.index}_midi`] || '';
                const soirMeal = weekMenu[`${day.index}_soir`] || '';

                return (
                  <div
                    key={day.iso}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      isToday
                        ? 'bg-white dark:bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs'
                    }`}
                  >
                    {/* En-tête de la carte jour */}
                    <div
                      className={`px-4 py-2 flex items-center justify-between border-b ${
                        isToday
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/50'
                          : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm sm:text-base text-slate-800 dark:text-slate-100">
                          {day.dayName}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {day.shortDate}
                        </span>
                      </div>
                      {isToday && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white">
                          Aujourd'hui
                        </span>
                      )}
                    </div>

                    {/* Créneaux Midi & Soir */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {[
                        { period: 'midi', label: 'Midi', value: midiMeal },
                        { period: 'soir', label: 'Soir', value: soirMeal }
                      ].map((slot) => {
                        const matchedBadge = QUICK_BADGES.find(
                          (b) => b.label.toLowerCase() === slot.value.toLowerCase()
                        );

                        return (
                          <div
                            key={slot.period}
                            className="p-3 sm:px-4 flex items-center justify-between gap-2 group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            {/* Zone cliquable pour éditer le repas */}
                            <button
                              onClick={() =>
                                setEditingSlot({
                                  dayIndex: day.index,
                                  dayName: day.dayName,
                                  period: slot.period,
                                  value: slot.value
                                })
                              }
                              className="flex-1 flex items-start sm:items-center gap-3 text-left min-h-[36px]"
                            >
                              <span
                                className={`shrink-0 w-12 text-center py-1 rounded-lg text-xs font-semibold uppercase tracking-wide ${
                                  slot.period === 'midi'
                                    ? 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-indigo-100/80 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                                }`}
                              >
                                {slot.label}
                              </span>

                              {slot.value ? (
                                matchedBadge ? (
                                  <span
                                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${matchedBadge.color}`}
                                  >
                                    {slot.value}
                                  </span>
                                ) : (
                                  <span className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100 leading-snug">
                                    {slot.value}
                                  </span>
                                )
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-500 italic flex items-center gap-1">
                                  <Plus className="w-3.5 h-3.5" /> Ajouter un repas...
                                </span>
                              )}
                            </button>

                            {/* Actions rapides sur un repas rempli : + Ingrédients & Dupliquer */}
                            {slot.value && (
                              <div className="flex items-center gap-1 shrink-0">
                                {!matchedBadge && (
                                  <button
                                    onClick={() => {
                                      setIngredientModalMeal(slot.value);
                                      setMealIngText('');
                                    }}
                                    className="px-2 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors flex items-center gap-1"
                                    title="Ajouter les ingrédients à la liste de courses"
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">+ Courses</span>
                                  </button>
                                )}

                                <button
                                  onClick={() =>
                                    duplicateToNextSlot(day.index, slot.period, slot.value)
                                  }
                                  className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="Dupliquer sur le repas suivant (restes)"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* ---------------------------------------------------------------- */
          /* ONGLET 2 : LISTE DE COURSES INTELLIGENTE PAR ENSEIGNE            */
          /* ---------------------------------------------------------------- */
          <div className="space-y-4">
            {/* Sélecteur d'enseigne (Intermarché Buc / Drive / Marché) */}
            <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'intermarche', label: 'Intermarché Buc', sub: '17 rayons' },
                  { id: 'drive', label: 'Drive', sub: '13 rayons' },
                  { id: 'marche', label: 'Marché', sub: 'Rayon 0' }
                ].map((store) => (
                  <button
                    key={store.id}
                    onClick={() => {
                      setSelectedStore(store.id);
                      if (store.id === 'marche') {
                        setNewItemInterAisle('0 - Marché');
                        setNewItemDriveAisle('0 - Marché');
                      }
                    }}
                    className={`py-2 px-2 rounded-xl text-center transition-all flex flex-col items-center justify-center ${
                      selectedStore === store.id
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold leading-tight">
                      {store.label}
                    </span>
                    <span
                      className={`text-[10px] mt-0.5 ${
                        selectedStore === store.id
                          ? 'text-emerald-100'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {store.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Barre d'ajout rapide d'article avec détection auto du rayon */}
            <form
              onSubmit={handleQuickAddSubmit}
              className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => handleNewItemNameChange(e.target.value)}
                  placeholder="Ajouter un produit (ex: litière, morue...)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="text"
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(e.target.value)}
                  placeholder="Qté"
                  className="w-20 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!newItemName.trim()}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-sm transition-colors flex items-center justify-center shrink-0"
                  aria-label="Ajouter à la liste"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {/* Sélecteur de rayon synchronisé */}
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={selectedStore === 'drive' ? newItemDriveAisle : newItemInterAisle}
                  onChange={(e) => handleAisleSelectChange(e.target.value)}
                  className="flex-1 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {(selectedStore === 'drive' ? DRIVE_AISLES : INTERMARCHE_AISLES).map((aisle) => (
                    <option key={aisle} value={aisle}>
                      {aisle}
                    </option>
                  ))}
                </select>
              </div>
            </form>

            {/* Liste des articles à acheter regroupés par rayon dans l'ordre du magasin */}
            {groupedUnchecked.length === 0 && checkedItems.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 mx-auto flex items-center justify-center text-slate-400">
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Liste de courses vide pour cette semaine
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Chaque semaine démarre avec une liste vierge. Ajoutez des articles ci-dessus ou depuis vos repas.
                  </p>
                </div>
                <button
                  onClick={importFromPreviousWeek}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Importer depuis la semaine précédente
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {groupedUnchecked.length === 0 && checkedItems.length > 0 && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4 text-center">
                    <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                      Tous les articles sont dans le panier !
                    </p>
                  </div>
                )}

                {groupedUnchecked.map((group) => (
                  <div
                    key={group.aisle}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs"
                  >
                    <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        {group.aisle}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <button
                            onClick={() => toggleItemChecked(item)}
                            className="flex-1 flex items-center gap-3 text-left"
                          >
                            <span className="w-6 h-6 rounded-lg border-2 border-slate-300 dark:border-slate-600 flex items-center justify-center shrink-0 hover:border-emerald-500 transition-colors" />
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100">
                                {item.name}
                              </span>
                              {item.qty && (
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {item.qty}
                                </span>
                              )}
                            </div>
                          </button>

                          <button
                            onClick={() => deleteGroceryItem(item.id)}
                            className="p-2 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                            aria-label="Supprimer l'article"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Section repliable "Dans le panier" tout en bas */}
                {checkedItems.length > 0 && (
                  <div className="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden mt-6">
                    <button
                      onClick={() => setIsCartExpanded(!isCartExpanded)}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-200/50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                          Dans le panier ({checkedItems.length})
                        </span>
                      </div>
                      {isCartExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </button>

                    {isCartExpanded && (
                      <div className="divide-y divide-slate-200/60 dark:divide-slate-800 border-t border-slate-200/60 dark:border-slate-800">
                        {checkedItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between px-3.5 py-2.5 opacity-65"
                          >
                            <button
                              onClick={() => toggleItemChecked(item)}
                              className="flex-1 flex items-center gap-3 text-left"
                            >
                              <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                              <span className="text-sm line-through text-slate-600 dark:text-slate-400">
                                {item.name} {item.qty ? `(${item.qty})` : ''}
                              </span>
                            </button>

                            <button
                              onClick={() => deleteGroceryItem(item.id)}
                              className="p-2 text-slate-400 hover:text-rose-500 rounded-lg"
                              aria-label="Supprimer définitivement"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================================================================== */}
      {/* BARRE DE NAVIGATION INFÉRIEURE FIXE (MOBILE-FIRST UNE MAIN)          */}
      {/* ==================================================================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 py-2 safe-area-pb">
        <div className="grid grid-cols-2 gap-2 max-w-md mx-auto">
          <button
            onClick={() => setActiveTab('menu')}
            className={`py-2.5 px-3 rounded-2xl flex items-center justify-center gap-2 font-semibold text-sm transition-all ${
              activeTab === 'menu'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span>Menu</span>
          </button>

          <button
            onClick={() => setActiveTab('groceries')}
            className={`py-2.5 px-3 rounded-2xl flex items-center justify-center gap-2 font-semibold text-sm transition-all relative ${
              activeTab === 'groceries'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShoppingCart className="w-5 h-5" />
            <span>Courses</span>
            {totalRemaining > 0 && (
              <span
                className={`px-2 py-0.5 text-xs rounded-full font-bold ${
                  activeTab === 'groceries'
                    ? 'bg-white text-emerald-700'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {totalRemaining}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* ==================================================================== */}
      {/* TIROIR / MODALE 1 : ÉDITION D'UN CRÉNEAU DE REPAS (BADGES + AUTO)    */}
      {/* ==================================================================== */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">
                  {editingSlot.dayName} — {editingSlot.period === 'midi' ? 'Midi' : 'Soir'}
                </h2>
                <p className="text-xs text-slate-500">
                  Choisissez un badge rapide ou saisissez un plat
                </p>
              </div>
              <button
                onClick={() => setEditingSlot(null)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Badges rapides en 1 tap */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Contextes rapides :</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_BADGES.map((badge) => (
                  <button
                    key={badge.label}
                    type="button"
                    onClick={() =>
                      saveMealSlot(editingSlot.dayIndex, editingSlot.period, badge.label)
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-transform active:scale-95 ${badge.color}`}
                  >
                    {badge.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Saisie libre avec auto-complétion */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMealSlot(editingSlot.dayIndex, editingSlot.period, editingSlot.value);
              }}
              className="space-y-3"
            >
              <div className="relative">
                <input
                  type="text"
                  autoFocus
                  value={editingSlot.value}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, value: e.target.value })
                  }
                  placeholder="Ex: Brandade de morue, Sambar + riz..."
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {editingSlot.value && (
                  <button
                    type="button"
                    onClick={() => setEditingSlot({ ...editingSlot, value: '' })}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Suggestions basées sur l'historique */}
              {filteredMealSuggestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    Suggestions de vos recettes :
                  </p>
                  <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                    {filteredMealSuggestions.map((meal) => (
                      <button
                        key={meal}
                        type="button"
                        onClick={() =>
                          saveMealSlot(editingSlot.dayIndex, editingSlot.period, meal)
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-medium text-left transition-colors"
                      >
                        {meal}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                {editingSlot.value && (
                  <button
                    type="button"
                    onClick={() =>
                      saveMealSlot(editingSlot.dayIndex, editingSlot.period, '')
                    }
                    className="px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-sm font-semibold"
                  >
                    Effacer
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE 2 : AJOUTER DES INGRÉDIENTS DEPUIS UN REPAS                   */}
      {/* ==================================================================== */}
      {ingredientModalMeal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">Ajouter aux courses</h2>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  Pour : {ingredientModalMeal}
                </p>
              </div>
              <button
                onClick={() => setIngredientModalMeal(null)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddIngredientsFromMeal} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Articles (séparés par une virgule ou une ligne) :
                </label>
                <textarea
                  rows={3}
                  autoFocus
                  value={mealIngText}
                  onChange={(e) => setMealIngText(e.target.value)}
                  placeholder="Ex: morue, pommes de terre, crème liquide"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Rayon par défaut si nouveau produit :
                </label>
                <select
                  value={mealIngAisle}
                  onChange={(e) => setMealIngAisle(e.target.value)}
                  className="w-full text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
                >
                  {INTERMARCHE_AISLES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
              >
                Ajouter à la liste de cette semaine
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE 3 : HISTORIQUE DES SEMAINES & RECHERCHE DE RECETTES           */}
      {/* ==================================================================== */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-xl max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold">Historique & Recherche</h2>
              </div>
              <button
                onClick={() => setIsHistoryOpen(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Rechercher un plat passé (ex: brandade, sambar...)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredHistoryWeeks.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">
                  Aucune semaine trouvée pour cette recherche.
                </p>
              ) : (
                filteredHistoryWeeks.map((w) => {
                  const friDate = new Date(`${w.id}T12:00:00`);
                  const mealsList = Object.values(w.meals || {}).filter(
                    (m) => m && !QUICK_BADGES.some((b) => b.label.toLowerCase() === m.toLowerCase())
                  );
                  return (
                    <button
                      key={w.id}
                      onClick={() => {
                        setCurrentFriday(friDate);
                        setIsHistoryOpen(false);
                      }}
                      className="w-full text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-slate-50/50 dark:bg-slate-800/40 transition-all"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
                          {formatWeekRangeLabel(friDate)}
                        </span>
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          Ouvrir <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      {mealsList.length > 0 ? (
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {mealsList.join(' • ')}
                        </p>
                      ) : (
                        <p className="text-xs italic text-slate-400">Aucun plat enregistré</p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE 4 : PARTAGE MULTI-UTILISATEURS (CODE FOYER SYNCHRONISÉ)       */}
      {/* ==================================================================== */}
      {isShareOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-600" />
                <h2 className="text-base font-bold">Synchroniser à deux (Foyer)</h2>
              </div>
              <button
                onClick={() => setIsShareOpen(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Partagez ce code ou ce lien avec votre conjoint(e) : vous verrez et cocherez exactement le même menu et la même liste de courses en temps réel.
            </p>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Code du foyer actuel
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 truncate">
                  {householdId}
                </code>
                <button
                  onClick={copyShareLink}
                  className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Copier lien
                </button>
              </div>
            </div>

            <form onSubmit={handleJoinHousehold} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Rejoindre un autre foyer existant :
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={householdInput}
                  onChange={(e) => setHouseholdInput(e.target.value)}
                  placeholder="Coller le code du foyer..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Rejoindre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE 5 : GUIDE D'INSTALLATION PWA (iOS / ANDROID)                  */}
      {/* ==================================================================== */}
      {isPwaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Installer sur votre téléphone</h2>
              <button
                onClick={() => setIsPwaModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <p className="font-bold text-slate-800 dark:text-white mb-1">Sur iPhone (Safari) :</p>
                <p>Appuyez sur l'icône <strong>Partager</strong> (carré avec une flèche vers le haut) puis sélectionnez <strong>« Sur l'écran d'accueil »</strong>.</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <p className="font-bold text-slate-800 dark:text-white mb-1">Sur Android (Chrome) :</p>
                <p>Appuyez sur le menu <strong>⋮</strong> en haut à droite puis sélectionnez <strong>« Ajouter à l'écran d'accueil »</strong> ou <strong>« Installer l'application »</strong>.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}