
"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import dynamic from "next/dynamic";
import { NotificationBell } from "@/components/NotificationBell";
import {
  DashboardLayoutType,
  CompactDashboardLayoutDropdown,
} from "@/components/dashboard/DashboardLayoutSelector";
import { LeadManagementDashboard } from "@/components/dashboard/LeadManagementDashboard";
import LegalConsentModal from "@/components/auth/LegalConsentModal";
import { getPublicCardUrl } from "@/lib/url";
import { ModernProfileLayout } from "@/components/card/ModernProfileLayout";
import { SimpleProfileLayout } from "@/components/card/SimpleProfileLayout";
import { resolveThemeTokens, resolveSimpleProfileTokens, PROFILE_THEME_PRESETS, ProfileThemePreset, resolveAvatarDiameter, normalizeProfileThemePreference } from "@/lib/themeTokens";
import { ShareDetailsModal } from "@/components/card/ShareDetailsModal";
import { ProfileThemeSwitcher } from "@/components/card/ProfileThemeSwitcher";
import { resolveMediaUrl } from "@/lib/storage/resolver";
import {
  formatCountryCode,
  CardContactNumber,
  MAX_CONTACT_NUMBERS,
  reconcileContactNumbers,
  AppDownloadSettings,
  isValidStoreUrl,
  InstagramAccount,
  MAX_INSTAGRAM_ACCOUNTS,
  extractInstagramHandle,
  isValidInstagramUrl,
  cleanInstagramAccounts,
  cleanSocialAccounts,
  ORDERED_LINK_TYPES,
  SOCIAL_LINK_DEFINITIONS,
  MAX_URLS_PER_TYPE,
  canonicalDedupeKey,
  isValidSocialUrl,
  isValidWhatsAppGroupUrl,
  type SocialLinkAccount,
} from "@/lib/cards";
import { normalizePhoneNumber } from "@/lib/phone";
import { FEATURE_CATALOGUE, isFeatureAllowed, isGroupAllowed, getFirstPermittedTab, isAccountingEntitled } from "@/lib/permissionsRegistry";
import "@/components/accounting/accounting.css";
import { DashboardBackgroundDecor } from "@/components/dashboard/DashboardBackgroundDecor";

const AccountingApp = dynamic(
  () => import("@/components/accounting/AccountingApp"),
  { ssr: false }
);

const DashboardLayoutSelectorModal = dynamic(
  () => import("@/components/dashboard/DashboardLayoutSelector").then((mod) => mod.DashboardLayoutSelectorModal),
  { ssr: false }
);
const LeadSourcesConfig = dynamic(
  () => import("@/components/dashboard/config/LeadSourcesConfig").then((mod) => mod.LeadSourcesConfig),
  { ssr: false }
);
const ProductsConfig = dynamic(
  () => import("@/components/dashboard/config/ProductsConfig").then((mod) => mod.ProductsConfig),
  { ssr: false }
);
const LeadStagesConfig = dynamic(
  () => import("@/components/dashboard/config/LeadStagesConfig").then((mod) => mod.LeadStagesConfig),
  { ssr: false }
);
const CalendarConfig = dynamic(
  () => import("@/components/dashboard/config/CalendarConfig").then((mod) => mod.CalendarConfig),
  { ssr: false }
);
const LobReasonsConfig = dynamic(
  () => import("@/components/dashboard/config/LobReasonsConfig").then((mod) => mod.LobReasonsConfig),
  { ssr: false }
);
const LeadDynamicsConfig = dynamic(
  () => import("@/components/dashboard/config/LeadDynamicsConfig").then((mod) => mod.LeadDynamicsConfig),
  { ssr: false }
);
const LeadsWorkspace = dynamic(
  () => import("@/components/leads/LeadsWorkspace"),
  { ssr: false }
);
const SecuritySettingsView = dynamic(
  () => import("@/components/security/SecuritySettingsView"),
  { ssr: false }
);
const GlobalAccountSettingsView = dynamic(
  () => import("@/components/settings/GlobalAccountSettingsView"),
  { ssr: false }
);
const ChoosePlanSection = dynamic(
  () => import("@/components/dashboard/ChoosePlanSection"),
  { ssr: false }
);
import {
  BusinessKpiGrid,
  DigitalCardKpiGrid,
  CompactTodayCard,
  NeedsAttentionWidget,
  PerformanceAnalyticsWidget,
  ProfileCompletionWidget,
  ActiveCardBanner,
  QuickActionsGrid,
} from "@/components/dashboard/DashboardWidgets";
import {
  Users,
  Sparkles,
  Phone,
  TrendingUp,
  CalendarClock,
  Trophy,
  CheckCircle,
  Flame,
  Filter,
  Search,
  Download,
  Trash2,
  Calendar,
  MessageSquare,
  Check,
  X,
  Shield,
  ShieldAlert,
  ArrowUpRight,
  Clock,
  Plus,
  AlertCircle,
  SlidersHorizontal,
  LayoutDashboard,
  BarChart2,
  ChevronDown,
  CreditCard,
  Bell,
  Layout,
  Landmark,
  Settings,
  Edit3,
  LogOut,
} from "lucide-react";

type Tab =
  | "dashboard"
  | "leads"
  | "modes"
  | "contact"
  | "social"
  | "company"
  | "appearance"
  | "cards"
  | "config-sources"
  | "config-products"
  | "config-stages"
  | "config-calendar"
  | "config-reasons"
  | "config-dynamic"
  | "accounting-overview"
  | "accounting-home"
  | "accounting-transactions"
  | "accounting-people"
  | "accounting-sales-invoices"
  | "accounting-invoices"
  | "accounting-products"
  | "accounting-categories"
  | "accounting-accounts-transfers"
  | "accounting-more"
  | "accounting-budgets"
  | "accounting-loans"
  | "accounting-recurring"
  | "accounting-reports"
  | "accounting-reminders"
  | "accounting-settings"
  | "settings"
  | "security";
type VehicleConnectSettings = {
  vehicleMake?: string; vehicleModel?: string; vehicleColor?: string; licensePlate?: string; parkingNote?: string;
  allowDirectCall?: boolean; allowDirectMessage?: boolean; showEmergencyContact?: boolean;
};
type EmergencyContactSettings = {
  name?: string; relationship?: string; phone?: string; notifyOnScan?: boolean;
};
type LostAndFoundSettings = {
  itemName?: string; itemCategory?: string; rewardNote?: string; returnInstructions?: string; allowAnonymousMessage?: boolean;
};
type Card = {
  id: string; ownerId: string; name: string; slug: string; title: string; business: string;
  countryCode: string; countryIso: string; mobile: string; whatsapp: string; email: string; website: string;
  state: string; stateCode: string; city: string; address: string; brochure: string; brochureData?: string;
  social: Record<string, string>; instagramAccounts?: InstagramAccount[]; socialAccounts?: Record<string, SocialLinkAccount[]>; about: string; services: string[];
  logo: string; cover: string; profileBackground: string; profileAccent: string; profileText: string;
  logoScale: number; logoZoom?: number; logoRotation: number; logoX: number; logoY: number;
  coverScale: number; coverRotation: number; coverX: number; coverY: number;
  start: string; expiry: string; views: number; active: boolean; activatedAt?: string | null;
  analytics?: Record<string, number>;
  profileMode?: "DIGITAL_PROFILE" | "VEHICLE_CONNECT" | "LOST_AND_FOUND";
  profileFormat?: string;
  modernConfig?: Record<string, any>;
  simpleConfig?: Record<string, any>;
  enabledFeatures?: { digitalProfile: boolean; vehicleConnect: boolean; lostAndFound: boolean };
  vehicleConnect?: VehicleConnectSettings;
  emergencyContact?: EmergencyContactSettings;
  lostAndFound?: LostAndFoundSettings;
  contactNumbers?: CardContactNumber[];
  theme?: string;
  profileTheme?: string;
  profileThemePreference?: "dashboard" | "carbon_platinum" | "black_white" | "white_black";
  appDownload?: AppDownloadSettings;
};
type Lead = { id: string; card_id: string; name: string; email?: string; phone?: string; company?: string; message?: string; status: string; created_at: string };
type CurrentUser = { id: string; name: string; email: string; role?: string; featurePermissions?: Record<string, boolean> };

function MyLuxModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 680,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: number;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="mylux-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mylux-modal-title"
    >
      <div className="mylux-modal-dialog" style={{ width: `min(${maxWidth}px, calc(100% - 32px))` }}>
        <div className="mylux-modal-header">
          <div>
            <h3 id="mylux-modal-title" className="mylux-modal-title">{title}</h3>
            {subtitle && <p className="mylux-modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="mylux-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>
        <div className="mylux-modal-body">{children}</div>
        {footer && <div className="mylux-modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

const STORE_PREFIX = "mylux-dashboard-cards-v2:";
const socialFields = ["Instagram", "Facebook", "YouTube", "LinkedIn", "Twitter", "Google Business", "Google Maps", "Google Reviews"];
type DialCode = { flag: string; code: string; name: string; iso: string };
type LocationState = { name: string; isoCode: string };
type LocationCity = { name: string; latitude?: string | null; longitude?: string | null };
type LocationApi = {
  getStatesOfCountry: (countryIso: string) => LocationState[];
  getCitiesOfState: (countryIso: string, stateCode: string) => LocationCity[];
};
const blankSocial = Object.fromEntries(socialFields.map((x) => [x, ""]));
const profileThemes: ProfileThemePreset[] = PROFILE_THEME_PRESETS;
const storageKey = (accountId: string) => `${STORE_PREFIX}${accountId}`;
const cacheCards = (accountId: string, cards: Card[]) => {
  try {
    localStorage.setItem(storageKey(accountId), JSON.stringify(cards));
  } catch {
    // Large uploaded images can exceed the browser quota. Keep the cloud save
    // working and retain a lightweight local fallback instead.
    try {
      const lightweight = cards.map((card) => ({
        ...card,
        logo: card.logo.startsWith("data:") ? "" : card.logo,
        cover: card.cover.startsWith("data:") ? "" : card.cover,
        brochureData: card.brochureData?.startsWith("data:") ? "" : card.brochureData,
      }));
      localStorage.setItem(storageKey(accountId), JSON.stringify(lightweight));
    } catch { /* Cloud storage remains the source of truth. */ }
  }
};
const slugify = (value?: string | null) => String(value ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-card";
const accountSuffix = (email?: string | null) => {
  const safeEmail = String(email ?? "user@zappit.link");
  let hash = 0;
  for (const character of safeEmail) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  return Math.abs(hash).toString().slice(0, 6).padStart(4, "0");
};
const createBlankCard = (user?: CurrentUser | null): Card => {
  const safeEmail = String(user?.email ?? "user@zappit.link");
  const safeName = String(user?.name || safeEmail.split("@")[0] || "User");
  const today = new Date();
  const expiry = new Date(today);
  expiry.setFullYear(expiry.getFullYear() + 1);
  const suffix = accountSuffix(safeEmail);
  return {
    id: `card-${suffix}`, ownerId: safeEmail.toLowerCase(), name: safeName, slug: `${slugify(safeName)}-${suffix}`,
    title: "", business: "", countryCode: "", countryIso: "", mobile: "", whatsapp: "", email: safeEmail, website: "",
    state: "", stateCode: "", city: "", address: "", brochure: "", social: { ...blankSocial }, about: "", services: [],
    logo: "", cover: "", profileBackground: "#050B14", profileAccent: "#0066FF", profileText: "#ffffff",
    logoScale: 100, logoZoom: 100, logoRotation: 0, logoX: 50, logoY: 50,
    coverScale: 100, coverRotation: 0, coverX: 50, coverY: 50,
    start: today.toISOString().slice(0, 10), expiry: expiry.toISOString().slice(0, 10),
    views: 0, active: false,
    profileMode: "DIGITAL_PROFILE",
    profileFormat: "modern",
    enabledFeatures: { digitalProfile: true, vehicleConnect: true, lostAndFound: true },
    vehicleConnect: { vehicleMake: "", vehicleModel: "", vehicleColor: "", licensePlate: "", parkingNote: "If my vehicle is blocking traffic or parked improperly, please tap below to notify me immediately.", allowDirectCall: true, allowDirectMessage: true, showEmergencyContact: true },
    emergencyContact: { name: "", relationship: "", phone: "", notifyOnScan: false },
    lostAndFound: { itemName: "", itemCategory: "Other", rewardNote: "A reward will be offered upon safe return of this item. Thank you for your honesty!", returnInstructions: "Please contact me using the form below or drop this item off at building reception.", allowAnonymousMessage: true },
    contactNumbers: [],
    profileThemePreference: "dashboard",
    appDownload: { appName: "", appStoreUrl: "", playStoreUrl: "", referralUrl: "" },
    instagramAccounts: [{ url: "", name: "" }],
    socialAccounts: Object.fromEntries(ORDERED_LINK_TYPES.map((t) => [t, [{ url: "", name: "" }]])),
  };
};
const normalizeCard = (value: Partial<Card> | null | undefined, user?: CurrentUser | null): Card => {
  const fallback = createBlankCard(user);
  const card = value && typeof value === "object" ? value : {};
  const normInstagram = Array.isArray(card.instagramAccounts) && card.instagramAccounts.length > 0
    ? card.instagramAccounts
    : (card.social?.Instagram || card.social?.instagram
      ? [{ id: "ig_legacy", url: card.social?.Instagram || card.social?.instagram, name: "" }]
      : [{ url: "", name: "" }]);

  const existingSocialAccounts = card.socialAccounts && typeof card.socialAccounts === "object" ? card.socialAccounts : {};
  const normSocialAccounts: Record<string, SocialLinkAccount[]> = {};
  for (const linkType of ORDERED_LINK_TYPES) {
    if (Array.isArray(existingSocialAccounts[linkType]) && existingSocialAccounts[linkType].length > 0) {
      normSocialAccounts[linkType] = existingSocialAccounts[linkType];
    } else if (linkType === "Instagram") {
      normSocialAccounts.Instagram = normInstagram;
    } else if (linkType === "Website") {
      const w = card.website && card.website.trim() ? [{ id: "website_legacy", url: card.website.trim(), name: "" }] : [{ url: "", name: "" }];
      normSocialAccounts.Website = w;
    } else {
      const leg = card.social?.[linkType] || (card.social as any)?.[linkType.toLowerCase().replace(/[^a-z0-9]/g, "")];
      normSocialAccounts[linkType] = leg && leg.trim() ? [{ id: `${linkType}_legacy`, url: leg.trim(), name: "" }] : [{ url: "", name: "" }];
    }
  }

  return {
    ...fallback,
    ...card,
    name: card.name || fallback.name,
    email: card.email || fallback.email,
    slug: card.slug || fallback.slug,
    social: { ...blankSocial, ...(card.social && typeof card.social === "object" ? card.social : {}) },
    services: Array.isArray(card.services) ? card.services.filter((item): item is string => typeof item === "string") : [],
    active: Boolean(card.active),
    activatedAt: typeof card.activatedAt === "string" ? card.activatedAt : null,
    analytics: card.analytics && typeof card.analytics === "object" ? card.analytics : {},
    profileMode: card.profileMode || fallback.profileMode,
    profileFormat: card.profileFormat === "simple" ? "simple" : "modern",
    profileThemePreference: normalizeProfileThemePreference(card.profileThemePreference || fallback.profileThemePreference),
    enabledFeatures: {
      digitalProfile: card.enabledFeatures?.digitalProfile !== false,
      vehicleConnect: card.enabledFeatures?.vehicleConnect !== false,
      lostAndFound: card.enabledFeatures?.lostAndFound !== false,
    },
    vehicleConnect: { ...fallback.vehicleConnect, ...(card.vehicleConnect || {}) },
    emergencyContact: { ...fallback.emergencyContact, ...(card.emergencyContact || {}) },
    lostAndFound: { ...fallback.lostAndFound, ...(card.lostAndFound || {}) },
    contactNumbers: Array.isArray(card.contactNumbers) ? card.contactNumbers : [],
    appDownload: {
      appName: String(card.appDownload?.appName || "").trim(),
      appStoreUrl: String(card.appDownload?.appStoreUrl || "").trim(),
      playStoreUrl: String(card.appDownload?.playStoreUrl || "").trim(),
      referralUrl: String(card.appDownload?.referralUrl || "").trim(),
    },
    instagramAccounts: normInstagram,
    socialAccounts: normSocialAccounts,
  };
};
const emptyCard = createBlankCard({ id: "", name: "", email: "" });

const I = ({ children }: { children: string }) => <span className="nav-icon" aria-hidden>{children}</span>;
const fieldValue = (value: unknown) => String(value ?? "").trim();
const validUrl = (value: string) => !value || /^https?:\/\/.+\..+/i.test(value);
const normalizeActivationCode = (value: string) => {
  const typed = value.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if ("MLC".startsWith(typed)) return typed;
  const compact = (typed.startsWith("MLC") ? typed.slice(3) : typed).replace(/[^0-9A-F]/g, "").slice(0, 16);
  return compact ? `MLC-${compact.match(/.{1,4}/g)?.join("-") || compact}` : "MLC-";
};
const fetchWithSessionRefresh = async (input: RequestInfo | URL, init?: RequestInit) => {
  const options: RequestInit = { credentials: "same-origin", ...init };
  let response = await fetch(input, options);
  if (response.status !== 401) return response;
  const refreshed = await fetch("/api/auth/refresh", { credentials: "same-origin", cache: "no-store" });
  const refreshData = refreshed.ok ? await refreshed.json().catch(() => ({})) : null;
  if (!refreshData?.ok) return response;
  return fetch(input, options);
};
const optimizeProfileImage = async (source: string, maxWidth: number, maxHeight: number) => {
  if (!source.startsWith("data:image/") || source.length < 350_000) return source;
  return new Promise<string>((resolve) => {
    const image = new window.Image();
    image.onload = () => {
      const ratio = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      const context = canvas.getContext("2d");
      if (!context) { resolve(source); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) { resolve(source); return; }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || source));
        reader.onerror = () => resolve(source);
        reader.readAsDataURL(blob);
      }, "image/webp", 0.82);
    };
    image.onerror = () => resolve(source);
    image.src = source;
  });
};
export default function DashboardDemo({ identity, initialTab }: { identity: CurrentUser; initialTab?: Tab }) {
  const router = useRouter();
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(identity || null);
  const [authReady, setAuthReady] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [selectedId, setSelectedId] = useState(emptyCard.id);
  const [draft, setDraft] = useState<Card>(emptyCard);
  const [tab, setTab] = useState<Tab>(
    initialTab && (initialTab as string) !== "analytics" && (initialTab as string) !== "qr-activity" ? initialTab : "dashboard"
  );
  const [isTabLeaving, setIsTabLeaving] = useState(false);
  const navTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const syncTabFromLocation = () => {
      if (typeof window === "undefined") return;
      const sp = new URLSearchParams(window.location.search);
      let qTab = sp.get("tab");
      const settingsTab = sp.get("settingsTab");
      const subtab = sp.get("subtab");
      const editCard = sp.get("editCard");
      const editSlug = sp.get("editSlug");

      // Backward compatibility mapping for old bookmarks:
      if (qTab === "accounting-settings" && settingsTab === "categories") {
        qTab = "accounting-categories";
      } else if (qTab === "accounting-settings") {
        const section = (sp.get("section") || sp.get("settingsTab") || "").toUpperCase();
        if (section === "SECURITY") {
          qTab = "settings";
        } else {
          qTab = "accounting-more";
          if (["ACCOUNTS", "WORKSPACE", "PERMISSIONS", "NOTIFICATIONS", "INTEGRATIONS", "DATA_MANAGEMENT", "DATA"].includes(section)) {
            sp.set("tool", section === "DATA" ? "data_management" : section.toLowerCase());
          } else {
            sp.set("group", "configuration");
          }
        }
      } else if ((qTab === "accounting-invoices" || qTab === "accounting-sales-invoices") && subtab === "products") {
        qTab = "accounting-products";
      }

      if (qTab === "qr-activity" || qTab === "analytics") {
        setTab("dashboard");
      } else if (qTab && (qTab.startsWith("accounting-") || ["dashboard", "leads", "modes", "contact", "social", "company", "appearance", "cards", "config-sources", "config-products", "config-stages", "config-calendar", "config-reasons", "config-dynamic", "security", "settings"].includes(qTab))) {
        setTab(qTab as Tab);
        if (qTab.startsWith("accounting-")) {
          setAccountingOpen(true);
        }
      } else if (editCard || editSlug) {
        setTab("contact");
      }
    };

    syncTabFromLocation();
    window.addEventListener("popstate", syncTabFromLocation);
    return () => window.removeEventListener("popstate", syncTabFromLocation);
  }, []);

  useEffect(() => {
    if (currentUser && currentUser.role !== "SUPER_ADMIN" && currentUser.role !== "ADMIN") {
      const isTabAllowed = (t: Tab) => {
        if (t.startsWith("accounting-")) {
          return isAccountingEntitled(currentUser.featurePermissions, currentUser.role);
        }
        if (t === "dashboard") return isFeatureAllowed(currentUser.featurePermissions, "overview", currentUser.role);
        if (t === "leads") return isFeatureAllowed(currentUser.featurePermissions, "all_leads", currentUser.role);
        if (t === "config-sources") return isFeatureAllowed(currentUser.featurePermissions, "lead_sources", currentUser.role);
        if (t === "config-products") return isFeatureAllowed(currentUser.featurePermissions, "config_products", currentUser.role);
        if (t === "config-stages") return isFeatureAllowed(currentUser.featurePermissions, "lead_stages", currentUser.role);
        if (t === "config-calendar") return isFeatureAllowed(currentUser.featurePermissions, "calendar", currentUser.role);
        if (t === "config-reasons") return isFeatureAllowed(currentUser.featurePermissions, "lob_reasons", currentUser.role);
        if (t === "config-dynamic") return isFeatureAllowed(currentUser.featurePermissions, "dynamic_leads", currentUser.role);
        if (t === "modes") return isFeatureAllowed(currentUser.featurePermissions, "profile_features", currentUser.role);
        if (t === "contact") return isFeatureAllowed(currentUser.featurePermissions, "contact_info", currentUser.role);
        if (t === "social") return isFeatureAllowed(currentUser.featurePermissions, "apps_links", currentUser.role);
        if (t === "company") return isFeatureAllowed(currentUser.featurePermissions, "company", currentUser.role);
        if (t === "appearance") return isFeatureAllowed(currentUser.featurePermissions, "card_design", currentUser.role);
        if (t === "cards") return isFeatureAllowed(currentUser.featurePermissions, "my_cards", currentUser.role);
        if (t === "settings" || t === "security") return true;
        return false;
      };

      if (!isTabAllowed(tab)) {
        const firstPermitted = getFirstPermittedTab(currentUser.featurePermissions, currentUser.role);
        if (firstPermitted && isTabAllowed(firstPermitted as Tab)) {
          setTab(firstPermitted as Tab);
        }
      }
    }
  }, [currentUser, tab]);
  const [sidebar, setSidebar] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(true);
  const [railFlyout, setRailFlyout] = useState<{
    group: "master-config" | "accounting" | "card-profile";
    top: number;
  } | null>(null);
  const [activeRailTip, setActiveRailTip] = useState<{
    text: string;
    top: number;
  } | null>(null);

  // Initialize desktop sidebar: always start collapsed on fresh load/refresh, preserve in-session navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
      document.documentElement.classList.remove("is-rail");
      setDesktopCollapsed(false);
      return;
    }

    // Check if user manually expanded during this current mounted session
    let isSessionOpen = false;
    try {
      localStorage.removeItem("zappit_sidebar_collapsed");
      isSessionOpen = sessionStorage.getItem("zappit_session_sidebar_open") === "1";
    } catch { }

    if (isSessionOpen) {
      setDesktopCollapsed(false);
      document.documentElement.classList.remove("is-rail");
    } else {
      setDesktopCollapsed(true);
      document.documentElement.classList.add("is-rail");
    }

    const handleWindowResize = () => {
      if (window.innerWidth <= 1024) {
        document.documentElement.classList.remove("is-rail");
      } else {
        let openInSession = false;
        try {
          openInSession = sessionStorage.getItem("zappit_session_sidebar_open") === "1";
        } catch { }
        if (openInSession) {
          setDesktopCollapsed(false);
          document.documentElement.classList.remove("is-rail");
        } else {
          setDesktopCollapsed(true);
          document.documentElement.classList.add("is-rail");
        }
      }
    };
    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, []);

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopCollapsed((prev) => {
      const next = !prev;
      setRailFlyout(null);
      setActiveRailTip(null);
      try {
        if (!next) {
          sessionStorage.setItem("zappit_session_sidebar_open", "1");
        } else {
          sessionStorage.removeItem("zappit_session_sidebar_open");
        }
      } catch { }

      if (next) {
        document.documentElement.classList.add("is-rail");
      } else {
        document.documentElement.classList.remove("is-rail");
      }

      // Smoothly dispatch resize events to keep charts, tables and layout in sync during animation (320ms duration)
      const start = performance.now();
      const duration = 320;
      const step = (now: number) => {
        window.dispatchEvent(new Event("resize"));
        if (now - start < duration) {
          requestAnimationFrame(step);
        } else {
          window.dispatchEvent(new Event("resize"));
        }
      };
      requestAnimationFrame(step);

      return next;
    });
  }, []);

  // Keyboard shortcut: "[" toggles desktop sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (e.key === "[" && typeof window !== "undefined" && window.innerWidth > 1024) {
        e.preventDefault();
        toggleDesktopSidebar();
      }
      if (e.key === "Escape") {
        setRailFlyout(null);
        setActiveRailTip(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleDesktopSidebar]);

  // Click outside to close rail flyout
  useEffect(() => {
    if (!railFlyout) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest(".rail-flyout-popover") || target.closest(".side-parent-btn") || target.closest(".side-card-profile-box") || target.closest(".side-nav-item"))) {
        return;
      }
      setRailFlyout(null);
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [railFlyout]);

  useEffect(() => {
    if (sidebar && typeof window !== "undefined" && window.innerWidth <= 1024) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [sidebar]);

  const [toast, setToast] = useState("");
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [service, setService] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [accountMenu, setAccountMenu] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [contactNumbers, setContactNumbers] = useState<any[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<any[]>([]);
  const [cloudReady, setCloudReady] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "unsaved" | "saving" | "error">("saved");
  const lastSavedRef = useRef("");
  const saveSeqRef = useRef(0);

  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = (localStorage.getItem("zappit_theme") as "light" | "dark" | null) ||
        (document.documentElement.getAttribute("data-theme") as "light" | "dark" | null);
      if (stored === "dark" || stored === "light") {
        setTheme(stored);
      }
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    root.setAttribute("data-theme", theme);
    body.setAttribute("data-theme", theme);

    if (theme === "light") {
      root.classList.add("light", "light-mode");
      root.classList.remove("dark", "dark-mode");
      body.classList.add("light", "light-mode");
      body.classList.remove("dark", "dark-mode");
      root.style.colorScheme = "light";
      body.style.colorScheme = "light";
    } else {
      root.classList.add("dark", "dark-mode");
      root.classList.remove("light", "light-mode");
      body.classList.add("dark", "dark-mode");
      body.classList.remove("light", "light-mode");
      root.style.colorScheme = "dark";
      body.style.colorScheme = "dark";
    }
    try {
      localStorage.setItem("zappit_theme", theme);
    } catch { }
  }, [theme]);
  const isThemeTransitioningRef = useRef(false);

  const toggleThemeWithTransition = useCallback(() => {
    const nextTheme = theme === "light" ? "dark" : "light";

    // 1. Check prefers-reduced-motion or missing View Transition API
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (
      typeof document === "undefined" ||
      !("startViewTransition" in document) ||
      prefersReducedMotion
    ) {
      setTheme(nextTheme);
      return;
    }

    // 2. Prevent race conditions on rapid repeated clicks
    if (isThemeTransitioningRef.current) {
      setTheme(nextTheme);
      return;
    }
    isThemeTransitioningRef.current = true;

    // 3. Add directional class (light->dark: left-to-right; dark->light: right-to-left)
    const transitionClass =
      nextTheme === "dark" ? "theme-transition-to-dark" : "theme-transition-to-light";
    document.documentElement.classList.add(transitionClass);

    try {
      const transition = (document as any).startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme);
          document.documentElement.setAttribute("data-theme", nextTheme);
          document.body.setAttribute("data-theme", nextTheme);
          if (nextTheme === "light") {
            document.documentElement.classList.add("light", "light-mode");
            document.documentElement.classList.remove("dark", "dark-mode");
            document.body.classList.add("light", "light-mode");
            document.body.classList.remove("dark", "dark-mode");
            document.documentElement.style.colorScheme = "light";
            document.body.style.colorScheme = "light";
          } else {
            document.documentElement.classList.add("dark", "dark-mode");
            document.documentElement.classList.remove("light", "light-mode");
            document.body.classList.add("dark", "dark-mode");
            document.body.classList.remove("light", "light-mode");
            document.documentElement.style.colorScheme = "dark";
            document.body.style.colorScheme = "dark";
          }
        });
      });

      transition.finished
        .catch(() => { })
        .finally(() => {
          document.documentElement.classList.remove(
            "theme-transition-to-dark",
            "theme-transition-to-light"
          );
          isThemeTransitioningRef.current = false;
        });
    } catch {
      document.documentElement.classList.remove(
        "theme-transition-to-dark",
        "theme-transition-to-light"
      );
      isThemeTransitioningRef.current = false;
      setTheme(nextTheme);
    }
  }, [theme]);


  const [nicknameModalOpen, setNicknameModalOpen] = useState(false);
  const [nicknameInput, setNicknameInput] = useState("");
  const [nicknameError, setNicknameError] = useState("");
  const [savingNickname, setSavingNickname] = useState(false);

  const handleOpenNicknameModal = () => {
    setAccountMenu(false);
    setNicknameInput(currentUser?.name || "");
    setNicknameError("");
    setNicknameModalOpen(true);
  };

  const handleSaveNickname = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = nicknameInput.trim();
    if (!trimmed) {
      setNicknameError("Nickname cannot be empty.");
      return;
    }
    if (trimmed.length < 2) {
      setNicknameError("Nickname must be at least 2 characters.");
      return;
    }
    if (trimmed.length > 30) {
      setNicknameError("Nickname cannot exceed 30 characters.");
      return;
    }

    setSavingNickname(true);
    setNicknameError("");

    try {
      const response = await fetchWithSessionRefresh("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: trimmed }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setNicknameError(data.message || "Failed to update nickname.");
        setSavingNickname(false);
        return;
      }

      if (data.user && currentUser) {
        const updatedUser = { ...currentUser, name: data.user.name };
        setCurrentUser(updatedUser);
        localStorage.setItem("myluxcards_current_user", JSON.stringify(updatedUser));
      }

      setNicknameModalOpen(false);
      setSavingNickname(false);
      notify("Nickname updated successfully.");
    } catch {
      setNicknameError("An error occurred while saving nickname.");
      setSavingNickname(false);
    }
  };


  const reloadContactsData = async () => {
    try {
      const res = await fetchWithSessionRefresh("/api/cards", { cache: "no-store" });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        if (Array.isArray(payload.contactNumbers)) setContactNumbers(payload.contactNumbers);
        if (Array.isArray(payload.emergencyContacts)) setEmergencyContacts(payload.emergencyContacts);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      const user = identity;
      if (!user) {
        setAuthReady(true);
        return;
      }
      console.log("[ProfileImageDebug] HYDRATION_STARTED", { userId: user.id });
      const consentValid = Boolean(
        (user as any).terms_accepted &&
        (user as any).privacy_accepted &&
        (user as any).cookie_consent &&
        (user as any).terms_version === "1.0" &&
        (user as any).privacy_version === "1.0" &&
        (user as any).cookie_version === "1.0"
      );
      if (!consentValid) {
        setConsentModalOpen(true);
      }
      try {
        localStorage.setItem("myluxcards_current_user", JSON.stringify(user));
      } catch { }
      setCurrentUser(user);
      const accountId = user.id || user.email || "user";
      const key = storageKey(accountId);
      let accountCards: Card[] = [];
      try {
        const stored = localStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            accountCards = parsed
              .filter((card): card is Partial<Card> => Boolean(card) && (card.ownerId === user.id || card.ownerId === user.email || !card.ownerId))
              .map((card) => normalizeCard(card, user));
          }
        }
      } catch { }
      const firstCard = accountCards[0] || createBlankCard(user);
      console.log("[ProfileImageDebug] HYDRATION_IMAGE_VALUE", {
        source: "localStorage",
        cardId: firstCard.id,
        logo: firstCard.logo ? firstCard.logo.slice(0, 60) : null,
        avatar: (firstCard as any).avatar ? (firstCard as any).avatar.slice(0, 60) : null,
        cover: firstCard.cover ? firstCard.cover.slice(0, 60) : null,
      });
      setCards(accountCards.length ? accountCards : [firstCard]);
      setSelectedId(firstCard.id);
      setDraft(firstCard);
      lastSavedRef.current = JSON.stringify(firstCard);
      setAuthReady(true);
      console.log("[ProfileImageDebug] CARDS_FETCH_STARTED");
      fetchWithSessionRefresh("/api/cards", { cache: "no-store" }).then(async (response) => {
        console.log("[ProfileImageDebug] CARDS_FETCH_RESPONSE", { status: response.status, ok: response.ok });
        if (response.status === 401) {
          localStorage.removeItem("myluxcards_current_user");
          sessionStorage.setItem("myluxcards_auth_next", "/dashboard?tab=cards");
          window.location.replace("/?login=1");
          return;
        }
        if (!response.ok) { setSaveStatus("error"); notify("Cloud connection failed. Refresh the page and try again."); return; }
        const payload = await response.json();
        const cloudCards = Array.isArray(payload.cards) ? payload.cards.map((card: Partial<Card>) => normalizeCard(card, user)) : [];
        setLeads(Array.isArray(payload.leads) ? payload.leads : []);
        if (Array.isArray(payload.contactNumbers)) setContactNumbers(payload.contactNumbers);
        if (Array.isArray(payload.emergencyContacts)) setEmergencyContacts(payload.emergencyContacts);
        setCloudReady(true);
        if (cloudCards.length) {
          console.log("[ProfileImageDebug] HYDRATION_IMAGE_VALUE", {
            source: "api/cards",
            cardId: cloudCards[0].id,
            logo: cloudCards[0].logo ? cloudCards[0].logo.slice(0, 60) : null,
            avatar: (cloudCards[0] as any).avatar ? (cloudCards[0] as any).avatar.slice(0, 60) : null,
            cover: cloudCards[0].cover ? cloudCards[0].cover.slice(0, 60) : null,
          });
          setCards(cloudCards);

          let targetCard = cloudCards[0];
          let foundRequested = false;
          if (typeof window !== "undefined") {
            const sp = new URLSearchParams(window.location.search);
            const reqCardId = sp.get("editCard");
            const reqSlug = sp.get("editSlug");
            if (reqCardId) {
              const match = cloudCards.find((c: Card) => c.id === reqCardId);
              if (match) {
                targetCard = match;
                foundRequested = true;
              }
            } else if (reqSlug) {
              const match = cloudCards.find((c: Card) => c.slug === reqSlug || c.id === reqSlug);
              if (match) {
                targetCard = match;
                foundRequested = true;
              }
            }
          }

          setSelectedId(targetCard.id);
          setDraft((currentDraft) => {
            if (currentDraft.logo && currentDraft.logo.startsWith("blob:")) {
              return { ...targetCard, logo: currentDraft.logo, cover: currentDraft.cover || targetCard.cover };
            }
            return targetCard;
          });
          lastSavedRef.current = JSON.stringify(targetCard);
          cacheCards(accountId, cloudCards);

          if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("editCard") && !foundRequested) {
            notify("Please sign in with the account that owns this profile.");
          }
        } else {
          const blank = createBlankCard(user);
          setCards([blank]);
          setSelectedId(blank.id);
          setDraft(blank);
          lastSavedRef.current = "";
          cacheCards(accountId, [blank]);
          fetchWithSessionRefresh("/api/cards", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(blank) }).then(async (res) => {
            if (!res.ok) return;
            const data = await res.json().catch(() => ({}));
            if (data.card) {
              const savedCard = normalizeCard(data.card, user);
              setCards([savedCard]);
              setSelectedId(savedCard.id);
              setDraft(savedCard);
              lastSavedRef.current = JSON.stringify(savedCard);
              cacheCards(accountId, [savedCard]);
            }
          }).catch(() => { });
        }
      }).catch(() => { setSaveStatus("error"); notify("Cloud connection failed. Refresh the page and try again."); });
    } catch (err) {
      console.error("[DashboardDemo] Initialization error:", err);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "cards") setTab("cards");
  }, [identity]);

  useEffect(() => {
    const found = cards.find((card) => card.id === selectedId);
    if (found) setDraft(found);
  }, [selectedId]);

  const [previewProfileFormat, setPreviewProfileFormat] = useState<"modern" | "simple" | null>(null);
  const [applyingDesign, setApplyingDesign] = useState(false);
  const [designFeedback, setDesignFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const appliedDesign: "modern" | "simple" = draft.profileFormat === "simple" ? "simple" : "modern";
  const effectivePreviewDesign = previewProfileFormat ?? appliedDesign;

  const handleApplyProfileDesign = async (chosenFormat: "modern" | "simple") => {
    if (applyingDesign) return;
    setApplyingDesign(true);
    setDesignFeedback(null);
    try {
      const updatedDraft = {
        ...draft,
        profileFormat: chosenFormat,
      };
      const response = await fetchWithSessionRefresh("/api/cards", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedDraft),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.message || "Failed to apply profile design.");
      }
      const cloudCard = (payload.card || {}) as Card;
      const finalCard: Card = {
        ...updatedDraft,
        ...cloudCard,
        profileFormat: chosenFormat,
      };
      setDraft(finalCard);
      setCards((prevCards) => prevCards.map((c) => (c.id === finalCard.id ? finalCard : c)));
      if (currentUser) cacheCards(currentUser.id, [finalCard]);
      lastSavedRef.current = JSON.stringify(finalCard);
      setPreviewProfileFormat(null);
      setDesignFeedback({
        type: "success",
        message: `${chosenFormat === "simple" ? "Simple" : "Modern"} design applied and published to your live card!`,
      });
      notify(`${chosenFormat === "simple" ? "Simple" : "Modern"} design applied!`);
    } catch (err: any) {
      setDesignFeedback({
        type: "error",
        message: err?.message || "Failed to save design. Previous design remains active.",
      });
      notify("Failed to apply design.");
    } finally {
      setApplyingDesign(false);
    }
  };

  const notify = (message: string) => {
    setToast(message); window.setTimeout(() => setToast(""), 2600);
  };
  const update = (key: keyof Card, value: Card[keyof Card]) => {
    setSaveStatus("unsaved");
    setDraft((old) => {
      if (old[key] === value) return old;
      const isMediaKey = key === "logo" || key === "cover" || key === "profileBackground";
      if (isMediaKey) {
        console.log("[ProfileImageDebug] STATE_BEFORE_UPDATE", { key, currentVal: typeof old[key] === "string" ? (old[key] as string).slice(0, 60) : old[key] });
        console.log("[MediaTrace] IMAGE_STATE_CHANGED", { key, newVal: typeof value === "string" ? value.slice(0, 60) : value });
      }
      const updated = { ...old, [key]: value };
      if (isMediaKey) {
        console.log("[ProfileImageDebug] STATE_AFTER_UPDATE", { key, newVal: typeof value === "string" ? value.slice(0, 60) : value });
      }
      return updated;
    });
    setCards((prevCards) => prevCards.map((c) => (c.id === draft.id ? { ...c, [key]: value } : c)));
  };
  const selectTab = (next: Tab, extraParams?: Record<string, string>) => {
    if (next === tab && !extraParams) {
      setSidebar(false);
      return;
    }
    setSidebar(false);

    const updateUrl = (targetTab: Tab) => {
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (targetTab === "accounting-settings") {
          url.searchParams.set("tab", "accounting-more");
          url.searchParams.set("group", "configuration");
        } else {
          url.searchParams.set("tab", targetTab);
        }
        if (targetTab === "accounting-categories") {
          url.searchParams.delete("settingsTab");
        }
        if (targetTab === "accounting-products") {
          url.searchParams.delete("subtab");
        }
        if (targetTab === "settings" || targetTab === "security") {
          url.searchParams.delete("settingsTab");
          url.searchParams.delete("subtab");
          url.searchParams.delete("tool");
          url.searchParams.delete("section");
        }
        if (extraParams) {
          Object.entries(extraParams).forEach(([k, v]) => {
            if (v) url.searchParams.set(k, v);
            else url.searchParams.delete(k);
          });
        }
        window.history.pushState({ tab: targetTab, ...(extraParams || {}) }, "", url.toString());
      }
    };

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setTab(next);
      window.scrollTo({ top: 0, behavior: "auto" });
      updateUrl(next);
      return;
    }

    setIsTabLeaving(true);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      setTab(next);
      setIsTabLeaving(false);
      window.scrollTo({ top: 0, behavior: "auto" });
      updateUrl(next);
    }, 160);
  };
  const requestCardOpen = (card: Card) => {
    if (!card.slug) return;
    if (saveStatus === "unsaved") {
      void save("dashboard", undefined, true);
    }
    window.open(`/${card.slug}`, "_blank", "noopener,noreferrer");
  };
  const validate = (section: Tab) => {
    const next: Record<string, string> = {};
    if (section === "contact" || section === "dashboard") {
      if (!fieldValue(draft.name)) next.name = "Card name is required.";
      if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) next.email = "Enter a valid email.";
      if (!validUrl(draft.website)) next.website = "Include http:// or https://.";
      if (Array.isArray(draft.contactNumbers) && draft.contactNumbers.length > 1) {
        const seen = new Set<string>();
        for (const num of draft.contactNumbers) {
          const raw = (num.phoneNumber || "").trim();
          if (!raw) continue;
          const norm = normalizePhoneNumber(raw, num.countryCode || draft.countryCode || "+91");
          const key = norm.isValid ? norm.normalized : `${num.countryCode || draft.countryCode}:${raw}`;
          if (seen.has(key)) {
            next.phoneDuplicate = "Duplicate phone numbers detected. Each number must be unique.";
            break;
          }
          seen.add(key);
        }
      }
    }
    if (section === "social" || section === "dashboard") {
      for (const linkType of ORDERED_LINK_TYPES) {
        const rows = draft.socialAccounts?.[linkType] || [];
        const seenKeys = new Set<string>();

        rows.forEach((acc, idx) => {
          const rawUrl = String(acc.url || "").trim();
          const rawName = String(acc.name || "").trim();
          if (!rawUrl && !rawName) return;

          const errorKey = `${linkType}_${idx}`;
          if (!rawUrl && rawName) {
            next[errorKey] = "Please enter a URL for this display name.";
            return;
          }

          if (linkType === "Instagram") {
            const handle = extractInstagramHandle(rawUrl);
            if (!handle) {
              next[errorKey] = "Enter a valid Instagram profile URL (e.g. https://instagram.com/yourname).";
              return;
            }
            const lowerHandle = handle.toLowerCase();
            if (seenKeys.has(lowerHandle)) {
              next[errorKey] = "This Instagram account has already been added.";
              return;
            }
            seenKeys.add(lowerHandle);
          } else if (linkType === "WhatsApp Group") {
            if (!isValidWhatsAppGroupUrl(rawUrl)) {
              next[errorKey] = "Enter a valid WhatsApp group invite link (e.g. https://chat.whatsapp.com/INVITE_CODE).";
              return;
            }
            const dedupeKey = canonicalDedupeKey(linkType, rawUrl);
            if (dedupeKey && seenKeys.has(dedupeKey)) {
              next[errorKey] = "This WhatsApp Group link has already been added.";
              return;
            }
            if (dedupeKey) seenKeys.add(dedupeKey);
          } else {
            if (!validUrl(rawUrl)) {
              next[errorKey] = "Include http:// or https://.";
              return;
            }
            const dedupeKey = canonicalDedupeKey(linkType, rawUrl);
            if (dedupeKey && seenKeys.has(dedupeKey)) {
              next[errorKey] = `This ${linkType} URL has already been added.`;
              return;
            }
            if (dedupeKey) seenKeys.add(dedupeKey);
          }
        });
      }
      if (draft.appDownload?.appStoreUrl && !isValidStoreUrl(draft.appDownload.appStoreUrl, "apple")) {
        next.appStoreUrl = "Enter a valid direct store link or HTTPS referral link for Apple devices.";
      }
      if (draft.appDownload?.playStoreUrl && !isValidStoreUrl(draft.appDownload.playStoreUrl, "google")) {
        next.playStoreUrl = "Enter a valid direct store link or HTTPS referral link for Android devices.";
      }
      if (draft.appDownload?.referralUrl && !isValidStoreUrl(draft.appDownload.referralUrl, "universal")) {
        next.referralUrl = "Enter a valid HTTPS referral or smart link (e.g. https://...).";
      }
    }
    setErrors(next); return Object.keys(next).length === 0;
    };
    const save = async (section: Tab, next?: Tab, silent = false) => {
      if (saving) return;
      if (!validate(section)) { setSaveStatus("error"); if (!silent) notify("Please fix the highlighted fields."); return; }
      const currentSeq = ++saveSeqRef.current;
      setSaving(true);
      setSaveStatus("saving");
      if (!silent) notify("Saving your card…");
      console.log("[ProfileImageDebug] SAVE_STARTED", { cardId: draft.id, section, logo: draft.logo ? draft.logo.slice(0, 60) : null });
      console.log("[MediaTrace] AUTOSAVE_START", { cardId: draft.id, section, logo: draft.logo ? draft.logo.slice(0, 60) : null });
      const optimizedDraft = {
        ...draft,
        logo: await optimizeProfileImage(draft.logo, 800, 800),
        cover: await optimizeProfileImage(draft.cover, 1600, 900),
      };
      const saved = cards.map((card) => card.id === optimizedDraft.id ? optimizedDraft : card);
      setCards(saved);
      if (currentUser) cacheCards(currentUser.id, saved);
      try {
        // Filter empty draft rows for the network save payload ONLY
        const payloadContactNumbers = Array.isArray(optimizedDraft.contactNumbers)
          ? optimizedDraft.contactNumbers.filter((n, idx) => idx === 0 || Boolean((n.phoneNumber || "").trim()))
          : optimizedDraft.contactNumbers;

        const cleanedSocialAccounts = cleanSocialAccounts(optimizedDraft.socialAccounts);
        const cleanedIgAccounts = cleanedSocialAccounts.Instagram || cleanInstagramAccounts(optimizedDraft.instagramAccounts);
        const updatedSocial: Record<string, string> = { ...(optimizedDraft.social || {}) };

        for (const linkType of ORDERED_LINK_TYPES) {
          if (linkType === "Instagram") {
            updatedSocial.Instagram = cleanedIgAccounts.length > 0 ? cleanedIgAccounts[0].url : "";
          } else if (linkType === "Website") {
            // Handled via website
          } else {
            const list = cleanedSocialAccounts[linkType] || [];
            updatedSocial[linkType] = list.length > 0 ? list[0].url : "";
          }
        }

        const savePayload = {
          ...optimizedDraft,
          social: updatedSocial,
          website: cleanedSocialAccounts.Website?.[0]?.url ?? (optimizedDraft.website || ""),
          instagramAccounts: cleanedIgAccounts,
          socialAccounts: cleanedSocialAccounts,
          contactNumbers: payloadContactNumbers,
        };

        const response = await fetchWithSessionRefresh("/api/cards", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(savePayload) });
        const payload = await response.json().catch(() => ({}));
        console.log("[ProfileImageDebug] SAVE_RESPONSE", { status: response.status, ok: response.ok, savedLogo: payload.card?.logo ? payload.card.logo.slice(0, 60) : null });
        console.log("[MediaTrace] AUTOSAVE_RESPONSE", { status: response.status, ok: response.ok, savedLogo: payload.card?.logo ? payload.card.logo.slice(0, 60) : null });
        if (currentSeq !== saveSeqRef.current) {
          // Discard stale in-flight response if a newer save was triggered
          return;
        }
        if (!response.ok) {
          if (response.status === 401) { notify("Your secure session expired. Please sign in once, then press Save & finish again."); setSaving(false); return; }
          throw new Error(payload.message || "Cloud save failed.");
        }
        const cloudCard = payload.card as Card;
        setDraft((currentDraft) => {
          const isLogoNewer = Boolean(currentDraft.logo && currentDraft.logo !== optimizedDraft.logo && currentDraft.logo !== cloudCard.logo);
          const isCoverNewer = Boolean(currentDraft.cover && currentDraft.cover !== optimizedDraft.cover && currentDraft.cover !== cloudCard.cover);

          const finalLogo = isLogoNewer ? currentDraft.logo : (cloudCard.logo || optimizedDraft.logo);
          const finalCover = isCoverNewer ? currentDraft.cover : (cloudCard.cover || optimizedDraft.cover);

          // Reconcile contact numbers: do NOT write filtered collection back over editor draft rows!
          const finalContactNumbers = reconcileContactNumbers(
            currentDraft.contactNumbers,
            cloudCard.contactNumbers
          );

          const updated = {
            ...cloudCard,
            ...currentDraft,
            id: cloudCard.id || currentDraft.id,
            slug: cloudCard.slug || currentDraft.slug,
            active: typeof cloudCard.active === "boolean" ? cloudCard.active : currentDraft.active,
            activatedAt: cloudCard.activatedAt !== undefined ? cloudCard.activatedAt : currentDraft.activatedAt,
            logo: finalLogo,
            cover: finalCover,
            contactNumbers: finalContactNumbers,
            appDownload: currentDraft.appDownload || cloudCard.appDownload || { appName: "", appStoreUrl: "", playStoreUrl: "", referralUrl: "" },
            socialAccounts: currentDraft.socialAccounts || cloudCard.socialAccounts || cleanedSocialAccounts,
            instagramAccounts: Array.isArray(currentDraft.instagramAccounts) && currentDraft.instagramAccounts.length > 0
              ? currentDraft.instagramAccounts
              : (Array.isArray(cloudCard.instagramAccounts) && cloudCard.instagramAccounts.length > 0
                ? cloudCard.instagramAccounts
                : [{ url: "", name: "" }]),
          };

          setCards((prevCards) => prevCards.map((c) => (c.id === updated.id ? updated : c)));
          if (currentUser) cacheCards(currentUser.id, [updated]);
          lastSavedRef.current = JSON.stringify(updated);
          return updated;
        });
        setCloudReady(true);
        setSaveStatus("saved");
        if (!silent) notify("Card saved securely.");
      } catch (error) { setSaveStatus("error"); if (!silent) notify(error instanceof Error ? error.message : "Saved in this browser, but cloud save failed. Try again."); }
      finally { setSaving(false); }
      if (next) selectTab(next);
    };
    useEffect(() => {
      if (!authReady || !cloudReady || !currentUser || !draft.name || uploadingKind || JSON.stringify(draft) === lastSavedRef.current) return;
      setSaveStatus("unsaved");
      const timer = window.setTimeout(() => { void save("dashboard", undefined, true); }, 1200);
      return () => window.clearTimeout(timer);
    }, [draft, authReady, cloudReady, currentUser, uploadingKind]);
    const openEditor = (card: Card) => { setSelectedId(card.id); setDraft(card); selectTab("contact"); };
    const logout = async () => {
      try {
        const { unsubscribeDeviceFromPush } = await import("@/lib/pushClient");
        await unsubscribeDeviceFromPush().catch(() => { });
      } catch {
        // ignore
      }
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
      localStorage.removeItem("myluxcards_current_user");
      window.location.replace("/");
    };
    const handleFile = async (event: ChangeEvent<HTMLInputElement>, kind: "logo" | "cover" | "brochure") => {
      const file = event.target.files?.[0]; if (!file) return;
      console.log("[ProfileImageDebug] FILE_SELECTED", { kind, fileName: file.name, fileSize: file.size, fileType: file.type });
      console.log("[MediaTrace] UPLOAD_START", { kind, fileName: file.name, fileSize: file.size });
      if (kind === "brochure") {
        if (file.type !== "application/pdf" || file.size > 5 * 1024 * 1024) {
          setErrors((e) => ({ ...e, brochure: "PDF only, maximum 5 MB." })); return;
        }
        setErrors((e) => ({ ...e, brochure: "" }));
      }
      if (kind !== "brochure") {
        const supportedImages = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
        if (!supportedImages.has(file.type)) {
          notify("Please choose a PNG, JPG, WebP, or GIF image.");
          event.target.value = "";
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          notify("Images must be 5 MB or smaller.");
          event.target.value = "";
          return;
        }
      }
      let localUrl = "";
      if (kind !== "brochure") {
        localUrl = URL.createObjectURL(file);
        update(kind, localUrl);
      }

      const form = new FormData();
      form.append("file", file);
      form.append("kind", kind);
      setUploadingKind(kind);
      notify("Uploading securely…");
      console.log("[ProfileImageDebug] MEDIA_UPLOAD_STARTED", { kind, fileName: file.name });

      try {
        const response = await fetchWithSessionRefresh("/api/media", { method: "POST", body: form });
        const payload = await response.json().catch(() => ({}));
        console.log("[ProfileImageDebug] MEDIA_UPLOAD_RESPONSE", { status: response.status, ok: response.ok, hasUrl: Boolean(payload.url) });
        if (!response.ok || !payload.url) throw new Error(payload.message || "Upload failed.");

        console.log("[ProfileImageDebug] MEDIA_REFERENCE_RECEIVED", { kind, reference: payload.url.slice(0, 60) });
        console.log("[MediaTrace] UPLOAD_SUCCESS", { kind, key: payload.key, url: payload.url });

        if (kind === "brochure") {
          setDraft((old) => ({ ...old, brochure: file.name, brochureData: payload.url }));
        } else {
          update(kind, payload.url);
        }
        notify("Upload complete. Press Save & Finish to publish it.");
      } catch (error) {
        console.error("[ProfileImageDebug] UPLOAD_ERROR", error);
        notify(error instanceof Error ? error.message : "Upload failed.");
      } finally {
        setUploadingKind(null);
        event.target.value = "";
        if (localUrl && localUrl.startsWith("blob:")) {
          setTimeout(() => {
            URL.revokeObjectURL(localUrl);
          }, 10000);
        }
      }
    };
    const clearCard = async (cardId: string) => {
      if (/^[0-9a-f-]{36}$/i.test(cardId)) {
        const response = await fetchWithSessionRefresh("/api/cards", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cardId }) });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) { notify(payload.message || "Card could not be removed."); return; }
      }
      const remaining = cards.filter(card => card.id !== cardId);
      const next = remaining[0] || createBlankCard(identity);
      const nextCards = remaining.length ? remaining : [next];
      setCards(nextCards); setDraft(next); setSelectedId(next.id);
      cacheCards(identity.id, nextCards);
      setDeleteId(null); setSaveStatus("saved"); notify("Card removed.");
    };
    const [overviewAnalytics, setOverviewAnalytics] = useState<{ totalOpens: number; nfcTaps: number; qrScans: number; otherOpens: number } | null>(null);
    const [dashboardLayout, setDashboardLayout] = useState<DashboardLayoutType>("business");
    const [layoutModalOpen, setLayoutModalOpen] = useState(false);
    const [analyticsPeriod, setAnalyticsPeriod] = useState<"7d" | "30d" | "90d">("30d");
    const [whatsappConnected, setWhatsappConnected] = useState(true);
    const [masterConfigOpen, setMasterConfigOpen] = useState(true);
    const [accountingOpen, setAccountingOpen] = useState(true);

    // Moving Active Selection Highlight (Sorvo Reference)
    const navScrollRef = useRef<HTMLElement | null>(null);
    const [indicatorStyle, setIndicatorStyle] = useState({
      top: 0,
      left: 0,
      width: 0,
      height: 0,
      borderRadius: 14,
      visible: false,
    });
    const [indicatorReady, setIndicatorReady] = useState(false);

    const updateActiveIndicator = useCallback((immediate = false) => {
      const nav = navScrollRef.current;
      if (!nav) return;
      const activeEl = nav.querySelector<HTMLElement>('[data-active-nav="true"]');
      if (!activeEl) {
        setIndicatorStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const navRect = nav.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();

      if (elRect.width === 0 || elRect.height === 0) return;

      const top = elRect.top - navRect.top + nav.scrollTop;
      const left = elRect.left - navRect.left + nav.scrollLeft;
      const width = elRect.width;
      const height = elRect.height;
      const isSubnav = activeEl.classList.contains("side-subnav-item");
      const borderRadius = isSubnav ? 10 : (desktopCollapsed ? 12 : 14);

      setIndicatorStyle({
        top,
        left,
        width,
        height,
        borderRadius,
        visible: true,
      });

      if (immediate) {
        setIndicatorReady(false);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setIndicatorReady(true);
          });
        });
      } else {
        setIndicatorReady(true);
      }
    }, [desktopCollapsed]);

    // Initial instantaneous placement
    useEffect(() => {
      updateActiveIndicator(true);
    }, [updateActiveIndicator]);

    // Update on route/tab change, accordions, or sidebar expand/collapse
    useEffect(() => {
      updateActiveIndicator(false);
    }, [tab, accountingOpen, masterConfigOpen, desktopCollapsed, updateActiveIndicator]);

    // Keep aligned during sidebar scrolling, resizing, and responsive reflows
    useEffect(() => {
      const nav = navScrollRef.current;
      if (!nav) return;

      const handleResize = () => {
        updateActiveIndicator(false);
      };

      window.addEventListener("resize", handleResize);

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          updateActiveIndicator(false);
        });
        resizeObserver.observe(nav);
      }

      return () => {
        window.removeEventListener("resize", handleResize);
        if (resizeObserver) resizeObserver.disconnect();
      };
    }, [updateActiveIndicator]);



    // Load user dashboard layout preference
    useEffect(() => {
      let active = true;
      const fetchLayoutPref = async () => {
        try {
          const res = await fetch("/api/user/dashboard-layout", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (active && data.layout) {
              setDashboardLayout(data.layout as DashboardLayoutType);
            }
          }
        } catch {
          /* fallback to default 'business' */
        }
      };
      void fetchLayoutPref();
      return () => { active = false; };
    }, []);

    // Load WhatsApp connection status
    useEffect(() => {
      let active = true;
      const checkWa = async () => {
        try {
          const res = await fetch("/api/whatsapp/connection", { cache: "no-store" });
          if (res.ok) {
            const json = await res.json().catch(() => ({}));
            if (active) setWhatsappConnected(Boolean(json?.connected === true));
          } else {
            if (active) setWhatsappConnected(false);
          }
        } catch {
          console.log("WhatsApp connection unavailable");
          if (active) setWhatsappConnected(false);
        }
      };
      void checkWa();
      return () => { active = false; };
    }, []);


    // Handler for layout changes
    const handleSelectDashboardLayout = async (newLayout: DashboardLayoutType) => {
      const previous = dashboardLayout;
      setDashboardLayout(newLayout);
      notify("Dashboard updated.");

      try {
        const res = await fetch("/api/user/dashboard-layout", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ layout: newLayout }),
        });
        if (!res.ok) {
          setDashboardLayout(previous);
          notify("Could not save layout preference.");
        }
      } catch {
        setDashboardLayout(previous);
        notify("Failed to save layout preference.");
      }
    };

    useEffect(() => {
      let active = true;
      const loadOverviewAnalytics = async () => {
        try {
          const res = await fetch(`/api/analytics?period=${analyticsPeriod}`, { cache: "no-store" });
          const json = await res.json().catch(() => ({}));
          if (active && res.ok && json?.summary) {
            setOverviewAnalytics({
              totalOpens: Number(json.summary.totalOpens || 0),
              nfcTaps: Number(json.summary.nfcTaps || 0),
              qrScans: Number(json.summary.qrScans || 0),
              otherOpens: Number(json.summary.otherOpens || 0),
            });
          }
        } catch {
          /* fail silently */
        }
      };
      void loadOverviewAnalytics();
      return () => { active = false; };
    }, [cards, analyticsPeriod]);

    // Handle Escape key to close mobile drawer navigation
    useEffect(() => {
      if (!sidebar) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setSidebar(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [sidebar]);

    const selected = cards.find((card) => card.id === selectedId) || draft;
    const totalViews = cards.reduce((sum, card) => sum + (card.analytics?.VIEW || card.views || 0), 0);
    const serverTotalOpens = overviewAnalytics?.totalOpens ?? totalViews;
    const serverNfcTaps = overviewAnalytics?.nfcTaps ?? 0;
    const serverQrScans = overviewAnalytics?.qrScans ?? 0;
    const serverOtherOpens = overviewAnalytics?.otherOpens ?? 0;

    const overviewUnreadRepliesCount = useMemo(() => {
      return leads.filter((l: any) => l.hasNewReply || l.has_new_reply).length;
    }, [leads]);

    const overviewFollowUpsCount = useMemo(() => {
      const now = new Date();
      return leads.filter((l: any) => {
        if (!l.nextFollowUpAt && !l.next_follow_up_at) return false;
        const d = new Date(l.nextFollowUpAt || l.next_follow_up_at);
        return d.getTime() <= now.getTime() + 24 * 60 * 60 * 1000;
      }).length;
    }, [leads]);

    const activeCards = cards.filter((card) => card.active).length;
    const profileFields = [selected.name, selected.title, selected.business, selected.email, selected.mobile, selected.website, selected.about, selected.logo];
    const profileCompletion = Math.round(profileFields.filter((value) => fieldValue(value)).length / profileFields.length * 100);
    const filtered = useMemo(() => cards.filter((card) =>
      `${card.name} ${card.slug}`.toLowerCase().includes(search.toLowerCase())), [cards, search]);
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
    const start = filtered.length ? (page - 1) * pageSize + 1 : 0;
    const end = Math.min(page * pageSize, filtered.length);

    if (!authReady || !currentUser) {
      return <div className="dash-auth-loading">Opening your dashboard…</div>;
    }

    const userRole = currentUser.role || identity.role;
    const userPermissions = currentUser.featurePermissions || identity.featurePermissions;
    const isSuperOrAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";
    const hasAnyFeatureAccess = isSuperOrAdmin || FEATURE_CATALOGUE.some((f) => isFeatureAllowed(userPermissions, f.key, userRole));

    if (!hasAnyFeatureAccess) {
      return (
        <div className="dash-shell dash-shell-pending flex flex-col min-h-screen font-sans">
          <DashboardBackgroundDecor />
          {/* Top Header Bar */}
          <header className="dash-main-header">
            <div className="dash-header-left">
              <span className="font-extrabold text-xl tracking-tight text-white flex-shrink-0">Zappit</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex-shrink-0">
                Access Pending
              </span>
            </div>

            <div className="dash-header-right">
              <button
                type="button"
                onClick={toggleThemeWithTransition}
                className="dash-theme-btn"
              >
                <span className="theme-btn-icon" aria-hidden="true">{theme === "light" ? "🌙" : "☀️"}</span>
                <span className="theme-btn-label">{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
              </button>
              <div className="hidden sm:flex items-center gap-2 text-sm text-slate-300 flex-shrink-0">
                <span className="font-medium text-white">{currentUser?.name || currentUser?.email}</span>
                <span className="text-xs text-slate-400">({currentUser?.email})</span>
              </div>
              <button
                type="button"
                onClick={() => selectTab(tab === "settings" || tab === "security" ? "dashboard" : "settings")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20 hover:bg-sky-500/20 transition-all cursor-pointer flex-shrink-0 inline-flex items-center gap-1.5 dash-pending-settings-btn"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>{tab === "settings" || tab === "security" ? "View Plans" : "Account Settings"}</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition-all cursor-pointer flex-shrink-0"
              >
                Sign out
              </button>
            </div>
          </header>

          {/* Main Area: Centered Choose your Zappit plan OR Settings if tab === 'settings' */}
          <div className="flex-1 flex flex-col items-center justify-start sm:justify-center p-4 sm:p-6 w-full relative z-10 overflow-y-auto">
            {tab === "settings" || tab === "security" ? (
              <div className="w-full max-w-3xl bg-[#1B1C21] border border-[#343740] rounded-2xl p-6 shadow-2xl dash-pending-settings-wrapper my-auto">
                <button
                  type="button"
                  onClick={() => selectTab("dashboard")}
                  className="mb-4 text-xs font-bold text-sky-400 hover:text-sky-300 cursor-pointer inline-flex items-center gap-1"
                >
                  ← Back to Plans
                </button>
                <GlobalAccountSettingsView
                  currentUser={currentUser}
                  onUpdateNickname={(newName) => {
                    setCurrentUser((prev) => (prev ? { ...prev, name: newName } : prev));
                  }}
                  onNavigateTab={(t: string) => selectTab(t as Tab)}
                />
              </div>
            ) : (
              <ChoosePlanSection
                currentUser={currentUser}
                theme={theme}
                onPlanActivated={(newPermissions) => {
                  setCurrentUser((prev) => (prev ? { ...prev, featurePermissions: newPermissions } : prev));
                  const firstPermitted = getFirstPermittedTab(newPermissions, currentUser?.role || "CUSTOMER");
                  if (firstPermitted) {
                    selectTab(firstPermitted as Tab);
                  } else {
                    window.location.reload();
                  }
                }}
                onOpenSettings={() => selectTab("settings")}
              />
            )}
          </div>
        </div>
      );
    }

    const userDisplayName = currentUser?.name || currentUser?.email?.split("@")[0] || "User";
    const userInitials = userDisplayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "U";

    // Active state helpers for Moving Selection Highlight (Sorvo reference)
    const isOverviewActive = tab === "dashboard";
    const isLeadsActive = tab === "leads";

    const isMasterConfigGroupActive = [
      "config-sources",
      "config-products",
      "config-stages",
      "config-calendar",
      "config-reasons",
      "config-dynamic",
    ].includes(tab);
    const isMasterConfigParentActive = (!masterConfigOpen || desktopCollapsed) && isMasterConfigGroupActive;

    const isAccountingGroupActive = tab.startsWith("accounting-");
    const isAccountingParentActive = (!accountingOpen || desktopCollapsed) && isAccountingGroupActive;

    const isCardProfileGroupActive = ["modes", "contact", "social", "company", "appearance"].includes(tab);
    const isCardProfileRailActive = desktopCollapsed && isCardProfileGroupActive;

    const isCardsActive = tab === "cards";
    const isSettingsActive = tab === "settings" || tab === "security";

    return (
      <div className={`dash-shell ${desktopCollapsed ? "is-rail" : ""}`}>
        <DashboardBackgroundDecor />
        {sidebar && <button className="side-scrim" aria-label="Close navigation" onClick={() => setSidebar(false)} />}

        {/* 1. RECREATED INSET VERTICAL SIDEBAR MATCHING REFERENCE */}
        <aside className={`dash-side ${sidebar ? "open" : ""} ${desktopCollapsed ? "is-rail" : ""} has-moving-indicator`}>
          <div className="side-logo-wrap">
            <div className="side-logo-container">
              <a className="side-brand" href="/" title="Zappit" aria-label="Zappit Dashboard Home">
                <img
                  src="/brand/zappit-logo-transparent.png"
                  alt="Zappit"
                  className="side-brand-logo"
                  width={898}
                  height={436}
                />
              </a>
            </div>

            {/* Desktop rail collapse toggle button (hidden on mobile, matches Sorvo reference) */}
            <button
              type="button"
              className="side-collapse-btn"
              onClick={toggleDesktopSidebar}
              aria-label={desktopCollapsed ? "Expand sidebar (Press [)" : "Collapse sidebar (Press [)"}
              aria-pressed={desktopCollapsed}
              aria-keyshortcuts="["
              title={desktopCollapsed ? "Expand sidebar ([)" : "Collapse sidebar ([)"}
              onMouseEnter={(e) => {
                if (desktopCollapsed) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setActiveRailTip({ text: "Expand  [", top: rect.top + rect.height / 2 });
                }
              }}
              onMouseLeave={() => setActiveRailTip(null)}
            >
              <svg
                className="side-collapse-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M9 3v18" />
                <path d="m16 15-3-3 3-3" />
              </svg>
            </button>

            {/* Mobile drawer close button */}
            <button
              type="button"
              className="side-close-btn"
              onClick={() => setSidebar(false)}
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>

          <nav className="side-nav-scroll scrollbar-thin" ref={navScrollRef}>
            {/* Animated Active Selection Highlight (Sorvo Reference) */}
            <div
              className={`side-active-indicator ${indicatorReady ? "is-ready" : ""}`}
              style={{
                transform: `translate3d(${indicatorStyle.left}px, ${indicatorStyle.top}px, 0)`,
                width: `${indicatorStyle.width}px`,
                height: `${indicatorStyle.height}px`,
                borderRadius: `${indicatorStyle.borderRadius}px`,
                opacity: indicatorStyle.visible ? 1 : 0,
              }}
              aria-hidden="true"
            />
            {/* Section: Dashboards */}
            {(isFeatureAllowed(currentUser?.featurePermissions, "overview", currentUser?.role) ||
              isFeatureAllowed(currentUser?.featurePermissions, "all_leads", currentUser?.role)) && (
                <div className="side-nav-group">
                  <span className="side-group-title">Dashboards</span>
                  {isFeatureAllowed(currentUser?.featurePermissions, "overview", currentUser?.role) && (
                    <button
                      type="button"
                      className={`side-nav-item ${isOverviewActive ? "active" : ""}`}
                      data-active-nav={isOverviewActive ? "true" : undefined}
                      aria-current={isOverviewActive ? "page" : undefined}
                      onClick={() => { selectTab("dashboard"); setSidebar(false); setRailFlyout(null); }}
                      onMouseEnter={(e) => {
                        if (desktopCollapsed && window.innerWidth > 1024) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setActiveRailTip({ text: "Overview", top: rect.top + rect.height / 2 });
                        }
                      }}
                      onMouseLeave={() => setActiveRailTip(null)}
                      onFocus={(e) => {
                        if (desktopCollapsed && window.innerWidth > 1024) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setActiveRailTip({ text: "Overview", top: rect.top + rect.height / 2 });
                        }
                      }}
                      onBlur={() => setActiveRailTip(null)}
                      data-tip="Overview"
                    >
                      <span className="side-nav-item-left">
                        <LayoutDashboard className="side-nav-icon" />
                        <span>Overview</span>
                      </span>
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "all_leads", currentUser?.role) && (
                    <button
                      type="button"
                      className={`side-nav-item ${isLeadsActive ? "active" : ""}`}
                      data-active-nav={isLeadsActive ? "true" : undefined}
                      aria-current={isLeadsActive ? "page" : undefined}
                      onClick={() => { selectTab("leads"); setSidebar(false); setRailFlyout(null); }}
                      onMouseEnter={(e) => {
                        if (desktopCollapsed && window.innerWidth > 1024) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setActiveRailTip({ text: "All Leads", top: rect.top + rect.height / 2 });
                        }
                      }}
                      onMouseLeave={() => setActiveRailTip(null)}
                      onFocus={(e) => {
                        if (desktopCollapsed && window.innerWidth > 1024) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setActiveRailTip({ text: "All Leads", top: rect.top + rect.height / 2 });
                        }
                      }}
                      onBlur={() => setActiveRailTip(null)}
                      data-tip="All Leads"
                    >
                      <span className="side-nav-item-left">
                        <Users className="side-nav-icon" />
                        <span>All Leads</span>
                      </span>
                    </button>
                  )}
                </div>
              )}

            {/* Section: Management (Master Configuration) */}
            {isGroupAllowed("Master Config", currentUser?.featurePermissions) && (
              <div className="side-nav-group">
                <span className="side-group-title">Management</span>
                <div className="side-config-group">
                  <button
                    type="button"
                    className={`side-nav-item side-parent-btn ${isMasterConfigParentActive ? "active" : ""} ${isMasterConfigGroupActive && masterConfigOpen && !desktopCollapsed ? "is-parent-expanded-active" : ""}`}
                    data-active-nav={isMasterConfigParentActive ? "true" : undefined}
                    aria-current={isMasterConfigParentActive ? "page" : undefined}
                    onClick={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setRailFlyout((prev) => prev?.group === "master-config" ? null : { group: "master-config", top: rect.top });
                        setActiveRailTip(null);
                      } else {
                        setMasterConfigOpen((prev) => !prev);
                      }
                    }}
                    onMouseEnter={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: "Master Config", top: rect.top + rect.height / 2 });
                      }
                    }}
                    onMouseLeave={() => setActiveRailTip(null)}
                    onFocus={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: "Master Config", top: rect.top + rect.height / 2 });
                      }
                    }}
                    onBlur={() => setActiveRailTip(null)}
                    data-tip="Master Config"
                  >
                    <span className="side-nav-item-left">
                      <SlidersHorizontal className="side-nav-icon" />
                      <span>Master Config</span>
                    </span>
                    <ChevronDown className={`side-chevron ${masterConfigOpen ? "expanded" : ""}`} />
                  </button>

                  {masterConfigOpen && (
                    <div className="side-subnav-list">
                      {isFeatureAllowed(currentUser?.featurePermissions, "lead_sources", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-sources" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-sources" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-sources" ? "page" : undefined}
                          onClick={() => { selectTab("config-sources" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>Lead Sources</span>
                          {tab === "config-sources" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                      {isFeatureAllowed(currentUser?.featurePermissions, "config_products", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-products" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-products" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-products" ? "page" : undefined}
                          onClick={() => { selectTab("config-products" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>Products</span>
                          {tab === "config-products" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                      {isFeatureAllowed(currentUser?.featurePermissions, "lead_stages", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-stages" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-stages" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-stages" ? "page" : undefined}
                          onClick={() => { selectTab("config-stages" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>Lead Stages</span>
                          {tab === "config-stages" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                      {isFeatureAllowed(currentUser?.featurePermissions, "calendar", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-calendar" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-calendar" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-calendar" ? "page" : undefined}
                          onClick={() => { selectTab("config-calendar" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>Calendar</span>
                          {tab === "config-calendar" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                      {isFeatureAllowed(currentUser?.featurePermissions, "lob_reasons", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-reasons" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-reasons" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-reasons" ? "page" : undefined}
                          onClick={() => { selectTab("config-reasons" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>LOB Reasons</span>
                          {tab === "config-reasons" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                      {isFeatureAllowed(currentUser?.featurePermissions, "dynamic_leads", currentUser?.role) && (
                        <button
                          type="button"
                          className={`side-subnav-item ${tab === "config-dynamic" ? "active" : ""}`}
                          data-active-nav={!desktopCollapsed && tab === "config-dynamic" ? "true" : undefined}
                          aria-current={!desktopCollapsed && tab === "config-dynamic" ? "page" : undefined}
                          onClick={() => { selectTab("config-dynamic" as Tab); setSidebar(false); setRailFlyout(null); }}
                        >
                          <span>Dynamic Fields</span>
                          {tab === "config-dynamic" && <span className="side-subnav-dot" />}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Section: Management (Accounting - One Expandable Sidebar Group) */}
            {isAccountingEntitled(currentUser?.featurePermissions, currentUser?.role) && (
              <div className="side-nav-group">
                <span className="side-group-title">Accounting</span>
                <div className="side-config-group">
                  <button
                    type="button"
                    className={`side-nav-item side-parent-btn ${isAccountingParentActive ? "active" : ""} ${isAccountingGroupActive && accountingOpen && !desktopCollapsed ? "is-parent-expanded-active" : ""}`}
                    data-active-nav={isAccountingParentActive ? "true" : undefined}
                    aria-current={isAccountingParentActive ? "page" : undefined}
                    onClick={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setRailFlyout((prev) => prev?.group === "accounting" ? null : { group: "accounting", top: rect.top });
                        setActiveRailTip(null);
                      } else {
                        setAccountingOpen((prev) => !prev);
                      }
                    }}
                    onMouseEnter={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: "Accounting", top: rect.top + rect.height / 2 });
                      }
                    }}
                    onMouseLeave={() => setActiveRailTip(null)}
                    onFocus={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: "Accounting", top: rect.top + rect.height / 2 });
                      }
                    }}
                    onBlur={() => setActiveRailTip(null)}
                    data-tip="Accounting"
                  >
                    <span className="side-nav-item-left">
                      <Landmark className="side-nav-icon" />
                      <span>Accounting</span>
                    </span>
                    <ChevronDown className={`side-chevron ${accountingOpen ? "expanded" : ""}`} />
                  </button>

                  {accountingOpen && (
                    <div className="side-subnav-list">
                      {/* 1. Home */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-overview" || tab === "accounting-home" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && (tab === "accounting-overview" || tab === "accounting-home") ? "true" : undefined}
                        aria-current={!desktopCollapsed && (tab === "accounting-overview" || tab === "accounting-home") ? "page" : undefined}
                        onClick={() => { selectTab("accounting-overview" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Home</span>
                        {(tab === "accounting-overview" || tab === "accounting-home") && <span className="side-subnav-dot" />}
                      </button>

                      {/* 2. Transactions */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-transactions" || tab === "accounting-accounts-transfers" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && (tab === "accounting-transactions" || tab === "accounting-accounts-transfers") ? "true" : undefined}
                        aria-current={!desktopCollapsed && (tab === "accounting-transactions" || tab === "accounting-accounts-transfers") ? "page" : undefined}
                        onClick={() => { selectTab("accounting-transactions" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Transactions</span>
                        {(tab === "accounting-transactions" || tab === "accounting-accounts-transfers") && <span className="side-subnav-dot" />}
                      </button>

                      {/* 3. People */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-people" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "accounting-people" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "accounting-people" ? "page" : undefined}
                        onClick={() => { selectTab("accounting-people" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>People</span>
                        {tab === "accounting-people" && <span className="side-subnav-dot" />}
                      </button>

                      {/* 4. Invoices */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-sales-invoices" || tab === "accounting-invoices" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && (tab === "accounting-sales-invoices" || tab === "accounting-invoices") ? "true" : undefined}
                        aria-current={!desktopCollapsed && (tab === "accounting-sales-invoices" || tab === "accounting-invoices") ? "page" : undefined}
                        onClick={() => { selectTab("accounting-invoices" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Invoices</span>
                        {(tab === "accounting-sales-invoices" || tab === "accounting-invoices") && <span className="side-subnav-dot" />}
                      </button>

                      {/* 5. Products & Services */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-products" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "accounting-products" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "accounting-products" ? "page" : undefined}
                        onClick={() => { selectTab("accounting-products" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Products & Services</span>
                        {tab === "accounting-products" && <span className="side-subnav-dot" />}
                      </button>

                      {/* 6. Categories */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-categories" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "accounting-categories" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "accounting-categories" ? "page" : undefined}
                        onClick={() => { selectTab("accounting-categories" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Categories</span>
                        {tab === "accounting-categories" && <span className="side-subnav-dot" />}
                      </button>

                      {/* 7. Reports */}
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "accounting-reports" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "accounting-reports" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "accounting-reports" ? "page" : undefined}
                        onClick={() => { selectTab("accounting-reports" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Reports</span>
                        {tab === "accounting-reports" && <span className="side-subnav-dot" />}
                      </button>

                      {/* Secondary: More Tools */}
                      <button
                        type="button"
                        className={`side-subnav-item ${[
                          "accounting-more",
                          "accounting-budgets",
                          "accounting-loans",
                          "accounting-recurring",
                          "accounting-reminders",
                        ].includes(tab) ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && [
                          "accounting-more",
                          "accounting-budgets",
                          "accounting-loans",
                          "accounting-recurring",
                          "accounting-reminders",
                        ].includes(tab) ? "true" : undefined}
                        aria-current={!desktopCollapsed && [
                          "accounting-more",
                          "accounting-budgets",
                          "accounting-loans",
                          "accounting-recurring",
                          "accounting-reminders",
                        ].includes(tab) ? "page" : undefined}
                        onClick={() => { selectTab("accounting-more" as Tab); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>More</span>
                        {[
                          "accounting-more",
                          "accounting-budgets",
                          "accounting-loans",
                          "accounting-recurring",
                          "accounting-reminders",
                        ].includes(tab) && <span className="side-subnav-dot" />}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Section: Card & Profile */}
            {isGroupAllowed("Card & Profile", currentUser?.featurePermissions) && (
              <div className="side-nav-group">
                <span className="side-group-title">Card &amp; Profile</span>
                {/* Collapsed Rail button for Card & Profile */}
                {desktopCollapsed && (
                  <button
                    type="button"
                    className={`side-nav-item ${isCardProfileRailActive ? "active" : ""}`}
                    data-active-nav={isCardProfileRailActive ? "true" : undefined}
                    aria-current={isCardProfileRailActive ? "page" : undefined}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setRailFlyout((prev) => prev?.group === "card-profile" ? null : { group: "card-profile", top: rect.top });
                      setActiveRailTip(null);
                    }}
                    onMouseEnter={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: `Card: ${selected.name}`, top: rect.top + rect.height / 2 });
                      }
                    }}
                    onMouseLeave={() => setActiveRailTip(null)}
                    onFocus={(e) => {
                      if (desktopCollapsed && window.innerWidth > 1024) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveRailTip({ text: `Card: ${selected.name}`, top: rect.top + rect.height / 2 });
                      }
                    }}
                    onBlur={() => setActiveRailTip(null)}
                    aria-label={`Card and Profile: ${selected.name}`}
                    data-tip={`Card: ${selected.name}`}
                  >
                    <CreditCard className="side-nav-icon" />
                    <span
                      className="rail-status-dot-badge"
                      style={{ background: selected.active ? "#10B981" : "#F59E0B" }}
                    />
                  </button>
                )}

                <div className="side-card-profile-box">
                  <div className="side-card-profile-header">
                    <span className="side-card-owner-info">
                      <span className="side-card-status-dot" style={{ background: selected.active ? "#10B981" : "#F59E0B" }} />
                      <strong className="side-card-name-text">{selected.name}</strong>
                    </span>
                    <span className="side-card-status-pill">
                      {selected.active ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="side-subnav-list">
                    {isFeatureAllowed(currentUser?.featurePermissions, "profile_features", currentUser?.role) && (
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "modes" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "modes" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "modes" ? "page" : undefined}
                        onClick={() => { selectTab("modes"); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Profile Features</span>
                        {tab === "modes" && <span className="side-subnav-dot" />}
                      </button>
                    )}
                    {isFeatureAllowed(currentUser?.featurePermissions, "contact_info", currentUser?.role) && (
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "contact" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "contact" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "contact" ? "page" : undefined}
                        onClick={() => { selectTab("contact"); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Contact Info</span>
                        {tab === "contact" && <span className="side-subnav-dot" />}
                      </button>
                    )}
                    {isFeatureAllowed(currentUser?.featurePermissions, "apps_links", currentUser?.role) && (
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "social" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "social" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "social" ? "page" : undefined}
                        onClick={() => { selectTab("social"); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Apps &amp; Links</span>
                        {tab === "social" && <span className="side-subnav-dot" />}
                      </button>
                    )}
                    {isFeatureAllowed(currentUser?.featurePermissions, "company", currentUser?.role) && (
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "company" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "company" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "company" ? "page" : undefined}
                        onClick={() => { selectTab("company"); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Company</span>
                        {tab === "company" && <span className="side-subnav-dot" />}
                      </button>
                    )}
                    {isFeatureAllowed(currentUser?.featurePermissions, "card_design", currentUser?.role) && (
                      <button
                        type="button"
                        className={`side-subnav-item ${tab === "appearance" ? "active" : ""}`}
                        data-active-nav={!desktopCollapsed && tab === "appearance" ? "true" : undefined}
                        aria-current={!desktopCollapsed && tab === "appearance" ? "page" : undefined}
                        onClick={() => { selectTab("appearance"); setSidebar(false); setRailFlyout(null); }}
                      >
                        <span>Card Design</span>
                        {tab === "appearance" && <span className="side-subnav-dot" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Section: Workspace */}
            <div className="side-nav-group">
              <span className="side-group-title">Workspace</span>
              {isFeatureAllowed(currentUser?.featurePermissions, "my_cards", currentUser?.role) && (
                <button
                  type="button"
                  className={`side-nav-item ${isCardsActive ? "active" : ""}`}
                  data-active-nav={isCardsActive ? "true" : undefined}
                  aria-current={isCardsActive ? "page" : undefined}
                  onClick={() => { selectTab("cards"); setSidebar(false); setRailFlyout(null); }}
                  onMouseEnter={(e) => {
                    if (desktopCollapsed && window.innerWidth > 1024) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveRailTip({ text: "My Cards", top: rect.top + rect.height / 2 });
                    }
                  }}
                  onMouseLeave={() => setActiveRailTip(null)}
                  onFocus={(e) => {
                    if (desktopCollapsed && window.innerWidth > 1024) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveRailTip({ text: "My Cards", top: rect.top + rect.height / 2 });
                    }
                  }}
                  onBlur={() => setActiveRailTip(null)}
                  data-tip="My Cards"
                >
                  <span className="side-nav-item-left">
                    <CreditCard className="side-nav-icon" />
                    <span>My Cards</span>
                  </span>
                </button>
              )}
            </div>

            {/* Section: Global Settings (outside all module-specific groups) */}
            <div className="side-nav-group side-nav-settings-group">
              <button
                type="button"
                className={`side-nav-item ${isSettingsActive ? "active" : ""}`}
                data-active-nav={isSettingsActive ? "true" : undefined}
                aria-current={isSettingsActive ? "page" : undefined}
                onClick={() => { selectTab("settings" as Tab); setSidebar(false); setRailFlyout(null); }}
                onMouseEnter={(e) => {
                  if (desktopCollapsed && window.innerWidth > 1024) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setActiveRailTip({ text: "Settings", top: rect.top + rect.height / 2 });
                  }
                }}
                onMouseLeave={() => setActiveRailTip(null)}
                onFocus={(e) => {
                  if (desktopCollapsed && window.innerWidth > 1024) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setActiveRailTip({ text: "Settings", top: rect.top + rect.height / 2 });
                  }
                }}
                onBlur={() => setActiveRailTip(null)}
                data-tip="Settings"
              >
                <span className="side-nav-item-left">
                  <Settings className="side-nav-icon" />
                  <span>Settings</span>
                </span>
              </button>
              {(currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN") && (
                <a
                  className="side-nav-item side-link side-admin-link"
                  href="/admin"
                  onMouseEnter={(e) => {
                    if (desktopCollapsed && window.innerWidth > 1024) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveRailTip({ text: "Admin Portal", top: rect.top + rect.height / 2 });
                    }
                  }}
                  onMouseLeave={() => setActiveRailTip(null)}
                  onFocus={(e) => {
                    if (desktopCollapsed && window.innerWidth > 1024) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveRailTip({ text: "Admin Portal", top: rect.top + rect.height / 2 });
                    }
                  }}
                  onBlur={() => setActiveRailTip(null)}
                  data-tip="Admin Portal"
                >
                  <span className="side-nav-item-left">
                    <ShieldAlert className="side-nav-icon" style={{ color: "#0066FF" }} />
                    <span style={{ color: "#0066FF", fontWeight: 700 }}>Admin Portal</span>
                  </span>
                </a>
              )}
            </div>
          </nav>

          {/* Footer in Expanded state */}
          <div className="side-footer-badge">
            <div className="side-footer-status">
              <span className="side-status-pulse" />
              <span>{cloudReady ? "Secure Cloud Workspace" : "Offline Workspace"}</span>
            </div>
            <small className="side-footer-email">{currentUser.email}</small>
          </div>

          {/* Footer in Collapsed Rail state (Sorvo reference) */}
          <div
            className="side-rail-footer"
            onMouseEnter={(e) => {
              if (desktopCollapsed && window.innerWidth > 1024) {
                const rect = e.currentTarget.getBoundingClientRect();
                setActiveRailTip({
                  text: `${currentUser?.name || currentUser?.email} · ${cloudReady ? "Secure Cloud" : "Offline"}`,
                  top: rect.top + rect.height / 2,
                });
              }
            }}
            onMouseLeave={() => setActiveRailTip(null)}
          >
            <button
              type="button"
              className="rail-user-avatar-btn"
              onClick={() => { selectTab("settings" as Tab); setRailFlyout(null); }}
              aria-label="Account Settings"
            >
              <span>{userInitials}</span>
              <span className="rail-user-status-dot" />
            </button>
          </div>
        </aside>

        {/* Floating Rail Tooltip (Sorvo reference) */}
        {activeRailTip && desktopCollapsed && (
          <div
            className="rail-floating-tooltip"
            style={{ top: `${activeRailTip.top}px` }}
            role="tooltip"
          >
            {activeRailTip.text}
          </div>
        )}

        {/* Anchored Subnav Flyout Popover (Sorvo reference) */}
        {railFlyout && desktopCollapsed && (
          <div
            className="rail-flyout-popover"
            style={{
              top: `${Math.max(16, Math.min(typeof window !== "undefined" ? window.innerHeight - 380 : 400, railFlyout.top - 10))}px`,
            }}
          >
            {railFlyout.group === "accounting" && (
              <>
                <div className="rail-flyout-header">
                  <div className="rail-flyout-header-title">
                    <Landmark style={{ width: 16, height: 16, color: "#168BFF" }} />
                    <span>Accounting</span>
                  </div>
                </div>
                <div className="rail-flyout-list">
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-overview" || tab === "accounting-home" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-overview" as Tab); setRailFlyout(null); }}
                  >
                    <span>Home</span>
                    {(tab === "accounting-overview" || tab === "accounting-home") && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-transactions" || tab === "accounting-accounts-transfers" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-transactions" as Tab); setRailFlyout(null); }}
                  >
                    <span>Transactions</span>
                    {(tab === "accounting-transactions" || tab === "accounting-accounts-transfers") && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-people" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-people" as Tab); setRailFlyout(null); }}
                  >
                    <span>People</span>
                    {tab === "accounting-people" && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-sales-invoices" || tab === "accounting-invoices" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-invoices" as Tab); setRailFlyout(null); }}
                  >
                    <span>Invoices</span>
                    {(tab === "accounting-sales-invoices" || tab === "accounting-invoices") && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-products" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-products" as Tab); setRailFlyout(null); }}
                  >
                    <span>Products & Services</span>
                    {tab === "accounting-products" && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-categories" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-categories" as Tab); setRailFlyout(null); }}
                  >
                    <span>Categories</span>
                    {tab === "accounting-categories" && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${tab === "accounting-reports" ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-reports" as Tab); setRailFlyout(null); }}
                  >
                    <span>Reports</span>
                    {tab === "accounting-reports" && <span className="side-subnav-dot" />}
                  </button>
                  <button
                    type="button"
                    className={`rail-flyout-item ${[
                      "accounting-more",
                      "accounting-budgets",
                      "accounting-loans",
                      "accounting-recurring",
                      "accounting-reminders",
                    ].includes(tab) ? "active" : ""}`}
                    onClick={() => { selectTab("accounting-more" as Tab); setRailFlyout(null); }}
                  >
                    <span>More Tools</span>
                    {[
                      "accounting-more",
                      "accounting-budgets",
                      "accounting-loans",
                      "accounting-recurring",
                      "accounting-reminders",
                    ].includes(tab) && <span className="side-subnav-dot" />}
                  </button>
                </div>
              </>
            )}

            {railFlyout.group === "master-config" && (
              <>
                <div className="rail-flyout-header">
                  <div className="rail-flyout-header-title">
                    <SlidersHorizontal style={{ width: 16, height: 16, color: "#168BFF" }} />
                    <span>Master Config</span>
                  </div>
                </div>
                <div className="rail-flyout-list">
                  {isFeatureAllowed(currentUser?.featurePermissions, "lead_sources", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-sources" ? "active" : ""}`}
                      onClick={() => { selectTab("config-sources" as Tab); setRailFlyout(null); }}
                    >
                      <span>Lead Sources</span>
                      {tab === "config-sources" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "config_products", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-products" ? "active" : ""}`}
                      onClick={() => { selectTab("config-products" as Tab); setRailFlyout(null); }}
                    >
                      <span>Products</span>
                      {tab === "config-products" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "lead_stages", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-stages" ? "active" : ""}`}
                      onClick={() => { selectTab("config-stages" as Tab); setRailFlyout(null); }}
                    >
                      <span>Lead Stages</span>
                      {tab === "config-stages" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "calendar", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-calendar" ? "active" : ""}`}
                      onClick={() => { selectTab("config-calendar" as Tab); setRailFlyout(null); }}
                    >
                      <span>Calendar</span>
                      {tab === "config-calendar" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "lob_reasons", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-reasons" ? "active" : ""}`}
                      onClick={() => { selectTab("config-reasons" as Tab); setRailFlyout(null); }}
                    >
                      <span>LOB Reasons</span>
                      {tab === "config-reasons" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "dynamic_leads", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "config-dynamic" ? "active" : ""}`}
                      onClick={() => { selectTab("config-dynamic" as Tab); setRailFlyout(null); }}
                    >
                      <span>Dynamic Fields</span>
                      {tab === "config-dynamic" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                </div>
              </>
            )}

            {railFlyout.group === "card-profile" && (
              <>
                <div className="rail-flyout-header">
                  <div className="rail-flyout-header-title">
                    <span
                      className="side-card-status-dot"
                      style={{ background: selected.active ? "#10B981" : "#F59E0B" }}
                    />
                    <span style={{ maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {selected.name}
                    </span>
                  </div>
                  <span className="side-card-status-pill">
                    {selected.active ? "Published" : "Draft"}
                  </span>
                </div>
                <div className="rail-flyout-list">
                  {isFeatureAllowed(currentUser?.featurePermissions, "profile_features", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "modes" ? "active" : ""}`}
                      onClick={() => { selectTab("modes"); setRailFlyout(null); }}
                    >
                      <span>Profile Features</span>
                      {tab === "modes" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "contact_info", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "contact" ? "active" : ""}`}
                      onClick={() => { selectTab("contact"); setRailFlyout(null); }}
                    >
                      <span>Contact Info</span>
                      {tab === "contact" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "apps_links", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "social" ? "active" : ""}`}
                      onClick={() => { selectTab("social"); setRailFlyout(null); }}
                    >
                      <span>Apps &amp; Links</span>
                      {tab === "social" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "company", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "company" ? "active" : ""}`}
                      onClick={() => { selectTab("company"); setRailFlyout(null); }}
                    >
                      <span>Company</span>
                      {tab === "company" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                  {isFeatureAllowed(currentUser?.featurePermissions, "card_design", currentUser?.role) && (
                    <button
                      type="button"
                      className={`rail-flyout-item ${tab === "appearance" ? "active" : ""}`}
                      onClick={() => { selectTab("appearance"); setRailFlyout(null); }}
                    >
                      <span>Card Design</span>
                      {tab === "appearance" && <span className="side-subnav-dot" />}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 2. REWORKED DASHBOARD SHELL & INTEGRATED HEADER */}
        <main className="dash-main main-content">
          <header className="dash-main-header">
            <div className="dash-header-left">
              <button className="hamb-toggle" onClick={() => setSidebar(!sidebar)} aria-label="Toggle navigation">
                ☰
              </button>
              <div className="dash-breadcrumbs">
                <span className="crumb-brand">Zappit</span>
                <span className="crumb-slash">/</span>
                <span className="crumb-target">
                  {tab === "settings" || tab === "security"
                    ? "Settings · Account & Security"
                    : tab === "cards"
                      ? "My Cards"
                      : tab === "dashboard"
                        ? "Dashboard"
                        : tab === "leads"
                          ? (searchParams.get("scope") === "mine" || searchParams.get("scope") === "created" || searchParams.get("user") === "me" || searchParams.get("userId") === "me"
                              ? "Leads I Created"
                              : "All Leads")
                          : tab.startsWith("accounting-")
                            ? `Zappit Accounts · ${tab === "accounting-overview" || tab === "accounting-home"
                              ? "HOME"
                              : tab === "accounting-sales-invoices" || tab === "accounting-invoices"
                                ? "INVOICES"
                                : tab === "accounting-products"
                                  ? "PRODUCTS & SERVICES"
                                  : tab === "accounting-categories"
                                    ? "CATEGORIES"
                                    : tab === "accounting-accounts-transfers"
                                      ? "TRANSACTIONS & BALANCES"
                                      : tab === "accounting-more"
                                        ? "MORE TOOLS"
                                        : ["accounting-budgets", "accounting-loans", "accounting-recurring", "accounting-reminders"].includes(tab)
                                          ? `MORE · ${tab.replace("accounting-", "").replace(/-/g, " ").toUpperCase()}`
                                          : tab.replace("accounting-", "").replace(/-/g, " ").toUpperCase()
                            }`
                            : tab.startsWith("config-")
                              ? `Master Config · ${tab.replace("config-", "").toUpperCase()}`
                              : `Edit Card · ${tab[0].toUpperCase() + tab.slice(1)}`}
                </span>
                <span className={`save-state ${saveStatus}`}>
                  {saveStatus === "saving" ? "Saving…" : saveStatus === "unsaved" ? "Changes pending" : saveStatus === "error" ? "Cloud save failed" : "Saved"}
                </span>
              </div>
            </div>

            <div className="dash-header-right">
              <button
                type="button"
                onClick={toggleThemeWithTransition}
                title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
                aria-label="Toggle Theme"
                className="dash-theme-btn"
              >
                <span className="theme-btn-icon" aria-hidden="true">{theme === "light" ? "🌙" : "☀️"}</span>
                <span className="theme-btn-label">{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
              </button>
              <NotificationBell onSelectEntity={(entityType, entityId, actionUrl, notifId) => {
                if (actionUrl) {
                  try {
                    const parsed = new URL(actionUrl, window.location.origin);
                    const targetTab = (parsed.searchParams.get("tab") || "leads") as Tab;
                    if (notifId) {
                      parsed.searchParams.set("notificationId", notifId);
                    }
                    if (tab !== targetTab) {
                      setTab(targetTab);
                    }
                    router.push(parsed.pathname + parsed.search);
                  } catch {
                    window.location.href = actionUrl;
                  }
                }
              }} />
              <div className="account-menu">
                {(() => {
                  const userDisplayName = currentUser?.name || currentUser?.email?.split("@")[0] || "User";
                  const userInitials = userDisplayName
                    .split(" ")
                    .filter(Boolean)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || "ML";
                  return (
                    <>
                      <button className="avatar" title={currentUser?.email || ""} aria-label="Open account menu" aria-expanded={accountMenu} onClick={() => setAccountMenu((open) => !open)}>
                        {userInitials}
                      </button>
                      {accountMenu && (
                        <div className="account-popover" role="menu" aria-label="Account menu">
                          <div className="account-popover-info">
                            <strong className="account-popover-name">{userDisplayName}</strong>
                            <span className="account-popover-email">{currentUser?.email || ""}</span>
                          </div>
                          <div className="account-popover-menu">
                            {(currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN") && (
                              <a
                                href="/admin"
                                className="account-popover-item account-popover-link"
                                role="menuitem"
                              >
                                <Settings size={14} className="account-popover-icon" />
                                <span>Admin Portal</span>
                              </a>
                            )}
                            <button
                              type="button"
                              className="account-popover-item"
                              role="menuitem"
                              onClick={() => { selectTab("settings" as Tab); setAccountMenu(false); }}
                            >
                              <Settings size={14} className="account-popover-icon" />
                              <span>Settings</span>
                            </button>
                            <button
                              type="button"
                              className="account-popover-item btn-change-nickname"
                              role="menuitem"
                              onClick={handleOpenNicknameModal}
                            >
                              <Edit3 size={14} className="account-popover-icon" />
                              <span>Change Nickname</span>
                            </button>
                            <button
                              type="button"
                              className="account-popover-item"
                              role="menuitem"
                              onClick={() => { selectTab("settings" as Tab); setAccountMenu(false); }}
                            >
                              <Shield size={14} className="account-popover-icon" />
                              <span>Security &amp; Password</span>
                            </button>
                            <div className="account-popover-divider" />
                            <button
                              type="button"
                              className="account-popover-item account-popover-danger"
                              role="menuitem"
                              onClick={logout}
                            >
                              <LogOut size={14} className="account-popover-icon" />
                              <span>Log out</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </header>
          <div className={`dash-main-tab-wrap ${isTabLeaving ? "dash-tab-leaving" : "dash-tab-entering"}`} key={tab}>
            {tab === "dashboard" && (
              <section>
                <LeadManagementDashboard
                  userName={currentUser.name}
                  identity={{
                    id: currentUser.id || identity?.id || "",
                    name: currentUser.name || null,
                    email: currentUser.email || "",
                    role: userRole || identity?.role || "CUSTOMER",
                    featurePermissions: userPermissions,
                  }}
                  onNavigateTab={(t: string, params?: Record<string, string>) => selectTab(t as Tab, params)}
                />
              </section>
            )}

            {tab === "leads" && (
              <section>
                <LeadsWorkspace identity={{ id: currentUser.id || identity?.id || "", name: currentUser.name || null, email: currentUser.email || "", role: currentUser.role || "CUSTOMER" }} />
              </section>
            )}

            {/* Master Configuration Page Views */}
            {tab === "config-sources" && <section><LeadSourcesConfig /></section>}
            {tab === "config-products" && <section><ProductsConfig /></section>}
            {tab === "config-stages" && <section><LeadStagesConfig /></section>}
            {tab === "config-calendar" && <section><CalendarConfig /></section>}
            {tab === "config-reasons" && <section><LobReasonsConfig /></section>}
            {tab === "config-dynamic" && <section><LeadDynamicsConfig /></section>}

            {/* Zappit Accounts Financial Management Page Views */}
            {tab.startsWith("accounting-") && (
              <section style={{ width: "100%", maxWidth: "100%", minWidth: 0 }}>
                {!isAccountingEntitled(currentUser?.featurePermissions, currentUser?.role) ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "4rem 2rem",
                      margin: "2rem auto",
                      maxWidth: "560px",
                      borderRadius: "12px",
                      backgroundColor: "var(--acc-surface, #121A26)",
                      border: "1px solid var(--acc-border, #293548)",
                    }}
                  >
                    <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>🔒</div>
                    <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--acc-text-main, #F1F5F9)", margin: 0 }}>
                      Zappit Accounts · Access Restricted
                    </h2>
                    <p style={{ color: "var(--acc-text-muted, #A8B5C7)", marginTop: "0.75rem", fontSize: "0.875rem", lineHeight: 1.5 }}>
                      You do not have entitlement to access the Accounting module. Contact a platform administrator to grant you access in the Admin Portal.
                    </p>
                    <button
                      type="button"
                      style={{
                        marginTop: "1.5rem",
                        padding: "0.625rem 1.25rem",
                        borderRadius: "8px",
                        backgroundColor: "var(--acc-blue, #3B82F6)",
                        color: "#FFFFFF",
                        fontWeight: 600,
                        border: "none",
                        cursor: "pointer",
                      }}
                      onClick={() => selectTab("dashboard")}
                    >
                      Return to Leads Dashboard
                    </button>
                  </div>
                ) : (
                  <AccountingApp
                    currentTab={tab}
                    onSelectTab={(t) => selectTab(t as Tab)}
                    onReturnToDashboard={() => selectTab("dashboard")}
                  />
                )}
              </section>
            )}

            <DashboardLayoutSelectorModal
              currentLayout={dashboardLayout}
              onSelectLayout={handleSelectDashboardLayout}
              isOpen={layoutModalOpen}
              onClose={() => setLayoutModalOpen(false)}
            />

            {(tab === "settings" || tab === "security") && (
              <section className="dashboard-content-section" style={{ minHeight: "80vh", padding: "1rem" }}>
                <GlobalAccountSettingsView
                  currentUser={currentUser}
                  onUpdateNickname={(newName) => {
                    setCurrentUser((prev) => (prev ? { ...prev, name: newName } : prev));
                  }}
                  onNavigateTab={(t) => selectTab(t as Tab)}
                />
              </section>
            )}

            {(["modes", "contact", "social", "company", "appearance"] as Tab[]).includes(tab) && <section>
              <div className="page-heading edit-heading dash-entrance-header"><div><p>EDIT CARD</p><h1>{tab === "modes" ? "Profile mode & feature settings" : tab === "contact" ? "Contact information" : tab === "social" ? "Apps & links" : tab === "company" ? "Company details" : "Card appearance"}</h1><span>Changes appear in the preview as you type.</span></div></div>
              <div className="edit-layout dash-entrance-panel" style={{ "--entrance-delay": "60ms" } as React.CSSProperties}>
                <div className="form-card">
                  {tab === "modes" && <ModesForm draft={draft} update={update} contactNumbers={contactNumbers} emergencyContacts={emergencyContacts} onContactsRefresh={reloadContactsData} />}
                  {tab === "contact" && <ContactForm draft={draft} update={update} errors={errors} same={sameAsMobile} setSame={setSameAsMobile} handleFile={handleFile} />}
                  {tab === "social" && <SocialForm draft={draft} update={update} errors={errors} />}
                  {tab === "company" && <CompanyForm draft={draft} update={update} service={service} setService={setService} notify={notify} />}
                  {tab === "appearance" && (
                    <AppearanceForm
                      draft={draft}
                      update={update}
                      handleFile={handleFile}
                      uploadingKind={uploadingKind}
                      appliedDesign={appliedDesign}
                      previewDesign={effectivePreviewDesign}
                      onSelectPreviewDesign={(fmt: "modern" | "simple") => {
                        setPreviewProfileFormat(fmt);
                        setDesignFeedback(null);
                      }}
                      onApplyDesign={handleApplyProfileDesign}
                      applyingDesign={applyingDesign}
                      designFeedback={designFeedback}
                    />
                  )}
                  {tab === "appearance" && <div className="save-finish-reminder" role="note"><span aria-hidden>✓</span><p><strong>Remember to save</strong>Always press <b>Save &amp; finish</b> when you’re done so your latest changes appear on every device.</p></div>}
                  <div className="form-actions">
                    <button className="save" disabled={saving} onClick={() => save(tab)}>{saving ? "Saving…" : "Update"}</button>
                    {tab !== "appearance" && <button className="next" disabled={saving} onClick={() => save(tab, tab === "modes" ? "contact" : tab === "contact" ? "social" : tab === "social" ? "company" : "appearance")}>{saving ? "Saving…" : "Next →"}</button>}
                    {tab === "appearance" && <button className="next" disabled={saving} onClick={() => save(tab, "cards")}>{saving ? "Saving…" : "Save & finish →"}</button>}
                  </div>
                </div>
                <PreviewPanel
                  card={{ ...draft, profileFormat: effectivePreviewDesign }}
                  onOpen={requestCardOpen}
                  onUpdateThemePreference={async (pref) => {
                    update("profileThemePreference", pref);
                    if (draft.slug) {
                      try {
                        await fetchWithSessionRefresh(`/api/cards/public/${encodeURIComponent(draft.slug)}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ profileThemePreference: pref }),
                        });
                      } catch (err) {
                        console.warn("[DashboardDemo] Failed to sync profileThemePreference:", err);
                      }
                    }
                  }}
                />
              </div>
            </section>}

            {tab === "cards" && <section>
              <div className="page-heading dash-entrance-header"><div><p>CARD LIBRARY</p><h1>My Cards</h1><span>Search, publish, and manage your digital cards.</span></div><button className="primary" onClick={() => selectTab("contact")}>Edit my card</button></div>
              <div className="table-card dash-entrance-panel" style={{ "--entrance-delay": "60ms" } as React.CSSProperties}>
                <div className="table-tools"><label>Show <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}><option>10</option><option>25</option><option>50</option></select> entries</label><label className="search">⌕ <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search cards..." /></label></div>
                <div className="table-scroll"><table><thead><tr><th>Sr. No.</th><th>Name (slug)</th><th>Availability</th><th>Views</th><th>Edit</th><th>Status</th><th>Delete</th></tr></thead>
                  <tbody>{visible.map((card, index) => <tr key={card.id}><td data-label="Card">{start + index}</td><td data-label="Name"><button className="card-name-link" onClick={() => requestCardOpen(card)}><strong>{card.name}</strong><small>/{card.slug}</small></button></td><td data-label="Availability">{card.active ? "Published until you switch it off" : "Switched off"}</td><td data-label="Views"><span className="view-badge">{card.analytics?.VIEW || card.views || 0}</span></td><td data-label="Edit"><button className="edit-btn" onClick={() => openEditor(card)}>Edit</button></td><td data-label="Published"><button className={`switch ${card.active ? "on" : ""}`} aria-label={`Toggle ${card.name}`} onClick={async () => { const response = await fetchWithSessionRefresh("/api/cards", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: card.id, slug: card.slug, toggleActive: true }) }); const payload = await response.json().catch(() => ({})); if (!response.ok) { notify(payload.message || "Status could not be changed."); return; } const confirmed = { ...card, ...payload.card }; lastSavedRef.current = JSON.stringify(confirmed); setCards(current => current.map(item => item.id === card.id ? confirmed : item)); if (selectedId === card.id) setDraft(confirmed); setSaveStatus("saved"); notify(confirmed.active ? "Card published." : "Card switched off. It will stay off until you turn it on."); }}><span /></button></td><td data-label="Remove"><button className="delete-btn" onClick={() => setDeleteId(card.id)}>Delete</button></td></tr>)}</tbody>
                </table></div>
                <div className="table-footer"><span>Showing {start} to {end} of {filtered.length} entries</span><div><button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><button className="current">{page}</button><button disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button></div></div>
              </div>
            </section>}
          </div>
        </main>
        {toast && <div className="dash-toast">✓ {toast}</div>}
        <MyLuxModal
          isOpen={nicknameModalOpen}
          onClose={() => {
            if (!savingNickname) setNicknameModalOpen(false);
          }}
          title="Change Nickname"
          subtitle="Update your nickname displayed across your profile."
          maxWidth={440}
          footer={
            <>
              <button
                type="button"
                className="mylux-btn-cancel"
                onClick={() => setNicknameModalOpen(false)}
                disabled={savingNickname}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mylux-btn-submit"
                onClick={handleSaveNickname}
                disabled={savingNickname}
              >
                {savingNickname ? "Saving…" : "Save"}
              </button>
            </>
          }
        >
          <form onSubmit={handleSaveNickname} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", display: "block", marginBottom: 6, fontWeight: 600 }}>
                Current Nickname
              </label>
              <div style={{ fontSize: 14, fontWeight: 600, color: "#ffffff", background: "rgba(255, 255, 255, 0.05)", padding: "10px 14px", borderRadius: 8, border: "1px solid rgba(255, 255, 255, 0.1)" }}>
                {currentUser?.name || "N/A"}
              </div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label htmlFor="nickname-input" style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", fontWeight: 600 }}>
                  New Nickname
                </label>
                <span style={{ fontSize: 11, color: nicknameInput.trim().length > 30 ? "#ff4d4f" : "rgba(255,255,255,0.5)" }}>
                  {nicknameInput.trim().length}/30
                </span>
              </div>
              <input
                id="nickname-input"
                type="text"
                value={nicknameInput}
                onChange={(e) => {
                  setNicknameInput(e.target.value);
                  if (nicknameError) setNicknameError("");
                }}
                placeholder="Enter new nickname"
                maxLength={30}
                autoFocus
                disabled={savingNickname}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  background: "#0c0d12",
                  border: nicknameError ? "1px solid #ff4d4f" : "1px solid rgba(0, 102, 255, 0.4)",
                  borderRadius: 8,
                  color: "#ffffff",
                  fontSize: 14,
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
              {nicknameError && (
                <p style={{ color: "#ff4d4f", fontSize: 12, marginTop: 6, marginBottom: 0 }}>
                  {nicknameError}
                </p>
              )}
            </div>
          </form>
        </MyLuxModal>
        <MyLuxModal
          isOpen={Boolean(deleteId)}
          onClose={() => setDeleteId(null)}
          title="Remove this card?"
          subtitle="This permanently removes only this card. Your other cards and account remain unchanged."
          maxWidth={480}
          footer={
            <>
              <button type="button" className="mylux-btn-cancel" onClick={() => setDeleteId(null)}>Cancel</button>
              <button type="button" style={{ background: "#e74c3c", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 10, fontWeight: 700, cursor: "pointer" }} onClick={() => deleteId && clearCard(deleteId)}>Remove card</button>
            </>
          }
        >
          <div style={{ fontSize: 14, color: "rgba(255,255,255,0.85)", lineHeight: 1.5 }}>
            Are you sure you want to remove this digital card? All configuration and settings for this card will be permanently removed from your account.
          </div>
        </MyLuxModal>
        <LegalConsentModal
          isOpen={consentModalOpen}
          onConsentAccepted={() => setConsentModalOpen(false)}
        />
      </div>
    );
  }



  function ProfileFeatureEngineManager({ draft, update, onContactsRefresh }: { draft: Card; update: (field: string, val: any) => void; onContactsRefresh: () => void }) {
    const [savingFeature, setSavingFeature] = useState<string | null>(null);
    const [featureError, setFeatureError] = useState("");
    const [activeTab, setActiveTab] = useState<"ALL" | "ACTIVE" | "OFF">("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [itemCounts, setItemCounts] = useState<Record<string, number>>({});
    const [loadingCounts, setLoadingCounts] = useState(false);
    const [activeManagerSection, setActiveManagerSection] = useState<string | null>(null);

    const featureMetadata: Record<string, { label: string; icon: string; desc: string; category: string }> = {
      BASIC_PROFILE: { label: "About Me", icon: "👤", desc: "Your photo, title, business name, bio & overview", category: "PERSONAL" },
      CONTACT: { label: "Contact Details", icon: "📞", desc: "Phone, WhatsApp, email & vCard save contact button", category: "PERSONAL" },
      SOCIAL_LINKS: { label: "Social Links", icon: "🔗", desc: "Instagram, LinkedIn, X, YouTube & web profiles", category: "PERSONAL" },
      WEBSITE: { label: "Website & Brochure", icon: "🌐", desc: "Company website URL & downloadable PDF brochure", category: "PERSONAL" },
      PRODUCTS: { label: "Products", icon: "🛍️", desc: "Custom profile products with pricing, photos & CTAs", category: "BUSINESS" },
      VEHICLE: { label: "Vehicle Connect", icon: "🚗", desc: "Vehicle details, parking notes & direct contact", category: "SPECIAL" },
      LOST_AND_FOUND: { label: "Lost & Found", icon: "🏷️", desc: "Tagged item lost-and-found finder contact form", category: "SPECIAL" },
      EMERGENCY_CONTACT: { label: "Emergency Contact", icon: "🚨", desc: "Emergency contact details & rapid safety response", category: "SPECIAL" },
    };

    const SECTION_CATEGORIES = [
      { key: "PERSONAL", title: "PERSONAL", desc: "Basic details, contact info & links" },
      { key: "BUSINESS", title: "BUSINESS", desc: "Custom profile products & store" },
      { key: "SPECIAL", title: "SPECIAL", desc: "Vehicle Connect, Lost & Found & Emergency" },
    ];

    const profileFeatures = (draft as any).profileFeatures || {
      BASIC_PROFILE: { enabled: true, sortOrder: 0 },
      CONTACT: { enabled: true, sortOrder: 1 },
      SOCIAL_LINKS: { enabled: true, sortOrder: 2 },
      WEBSITE: { enabled: true, sortOrder: 3 },
      EMERGENCY_CONTACT: { enabled: true, sortOrder: 4 },
      VEHICLE: { enabled: true, sortOrder: 5 },
      LOST_AND_FOUND: { enabled: true, sortOrder: 6 },
      PRODUCTS: { enabled: false, sortOrder: 7 },
    };

    const featureOrder = (draft as any).featureOrder || [
      "BASIC_PROFILE",
      "CONTACT",
      "SOCIAL_LINKS",
      "WEBSITE",
      "EMERGENCY_CONTACT",
      "VEHICLE",
      "LOST_AND_FOUND",
      "PRODUCTS",
    ];

  const socialLinkCount = useMemo(() => {
    let count = 0;
    if (draft.socialAccounts && typeof draft.socialAccounts === "object") {
      for (const list of Object.values(draft.socialAccounts)) {
        if (Array.isArray(list)) {
          count += list.filter((a) => Boolean(a.url && a.url.trim())).length;
        }
      }
    } else {
      if (draft.social && typeof draft.social === "object") {
        const igAccounts = Array.isArray(draft.instagramAccounts)
          ? draft.instagramAccounts.filter((a) => Boolean(a.url && a.url.trim()))
          : [];
        const igCount = igAccounts.length > 0 ? igAccounts.length : (draft.social.Instagram ? 1 : 0);
        const otherCount = Object.entries(draft.social)
          .filter(([k, v]) => k !== "Instagram" && Boolean(v && String(v).trim()))
          .length;
        count = igCount + otherCount;
      }
    }
    return count;
  }, [draft.social, draft.instagramAccounts, draft.socialAccounts]);

  // Fetch count metadata for section items where applicable
  useEffect(() => {
    let cancelled = false;
    const fetchCounts = async () => {
      if (!draft.id || !/^[0-9a-f-]{36}$/i.test(draft.id)) return;
      setLoadingCounts(true);
      try {
        const counts: Record<string, number> = {};

        // Products count
        const prodRes = await fetch(`/api/cards/profile-products?cardId=${encodeURIComponent(draft.id)}`);
        if (prodRes.ok) {
          const pData = await prodRes.json();
          if (Array.isArray(pData.products)) counts.PRODUCTS = pData.products.length;
        }

        // Modular sections counts
        const modularTypes: string[] = [];
        if (draft?.id && /^[0-9a-f-]{36}$/i.test(draft.id)) {
          await Promise.all(modularTypes.map(async (sec) => {
            try {
              const res = await fetch(`/api/cards/profile-sections/${sec}?cardId=${encodeURIComponent(draft.id)}`);
              if (res.ok) {
                const d = await res.json();
                const canonicalKey = sec.replace("-", "_").toUpperCase();
                if (Array.isArray(d.items)) counts[canonicalKey] = d.items.length;
              }
            } catch {
              // ignore
            }
          }));
        }

        // Social links count
        counts.SOCIAL_LINKS = socialLinkCount;

        if (!cancelled) {
          setItemCounts((prev) => {
            const isSame =
              Object.keys(counts).length === Object.keys(prev).length &&
              Object.keys(counts).every((k) => prev[k] === counts[k]);
            return isSame ? prev : counts;
          });
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingCounts(false);
      }
    };
    void fetchCounts();
    return () => { cancelled = true; };
  }, [draft.id, socialLinkCount]);

  const handleToggleFeature = async (key: string, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    const updatedFeatures = {
      ...profileFeatures,
      [key]: {
        ...(profileFeatures[key] || { sortOrder: 0 }),
        enabled: newStatus,
      },
    };

    update("profileFeatures", updatedFeatures);
    setSavingFeature(key);
    setFeatureError("");

    try {
      const res = await fetch("/api/profile/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: draft.id,
          featureKey: key,
          enabled: newStatus,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        update("profileFeatures", profileFeatures);
        setFeatureError(data.message || `Unable to update feature status.`);
      }
    } catch {
      update("profileFeatures", profileFeatures);
      setFeatureError(`Unable to update feature status.`);
    } finally {
      setSavingFeature(null);
    }
  };

  const handleMoveFeature = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= featureOrder.length) return;

    const newOrder = [...featureOrder];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    update("featureOrder", newOrder);

    try {
      await fetch("/api/profile/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: draft.id,
          featureOrder: newOrder,
        }),
      });
    } catch {
      // ignore
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    const newOrder = [...featureOrder];
    const [removed] = newOrder.splice(draggedIndex, 1);
    newOrder.splice(dropIndex, 0, removed);

    setDraggedIndex(null);
    update("featureOrder", newOrder);

    try {
      await fetch("/api/profile/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: draft.id,
          featureOrder: newOrder,
        }),
      });
    } catch {
      // ignore
    }
  };

  const activeFeatureKeys = featureOrder.filter((k: string) => profileFeatures[k]?.enabled !== false);
  const availableFeatureKeys = featureOrder.filter((k: string) => profileFeatures[k]?.enabled === false);

  // Filtered keys based on tab and search
  const filteredOrderKeys = featureOrder.filter((key: string) => {
    const meta = featureMetadata[key];
    const matchesSearch = !searchQuery.trim() || (meta && (meta.label.toLowerCase().includes(searchQuery.toLowerCase()) || meta.desc.toLowerCase().includes(searchQuery.toLowerCase())));
    const isEnabled = profileFeatures[key]?.enabled !== false;

    if (!matchesSearch) return false;
    if (activeTab === "ACTIVE") return isEnabled;
    if (activeTab === "OFF") return !isEnabled;
    return true;
  });

  const getSectionStatusBadge = (key: string) => {
    const isEnabled = profileFeatures[key]?.enabled !== false;
    const count = itemCounts[key];

    if (!isEnabled) {
      return <span style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)", padding: "3px 8px", borderRadius: 6 }}>OFF</span>;
    }

    if (count !== undefined) {
      if (count > 0) {
        return <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ {count} {count === 1 ? "item" : "items"}</span>;
      }
      return <span style={{ fontSize: 11.5, fontWeight: 700, color: "#f39c12", background: "rgba(243,156,18,0.15)", padding: "3px 8px", borderRadius: 6 }}>⚠️ No items yet</span>;
    }

    if (key === "BASIC_PROFILE") {
      return draft.name ? <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ Profile Set</span> : <span style={{ fontSize: 11.5, fontWeight: 700, color: "#f39c12", background: "rgba(243,156,18,0.15)", padding: "3px 8px", borderRadius: 6 }}>⚠️ Setup Name</span>;
    }
    if (key === "CONTACT") {
      return (draft.mobile || draft.email) ? <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ Contact Added</span> : <span style={{ fontSize: 11.5, fontWeight: 700, color: "#f39c12", background: "rgba(243,156,18,0.15)", padding: "3px 8px", borderRadius: 6 }}>⚠️ Add Contact</span>;
    }

    return <span style={{ fontSize: 11.5, fontWeight: 800, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>ON</span>;
  };

  return (
    <div className="mode-settings-block" style={{ maxWidth: "100%" }}>
      {/* ── TOP HEADER / STATUS BAR ── */}
      <div className="ps-top-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text-primary)", letterSpacing: 0.5 }}>PROFILE SECTIONS</div>
            <span style={{ fontSize: 11.5, fontWeight: 800, color: "#2ecc71", background: "rgba(46, 204, 113, 0.15)", border: "1px solid rgba(46, 204, 113, 0.3)", padding: "3px 10px", borderRadius: 12, display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ fontSize: 8 }}>🟢</span> PROFILE LIVE
            </span>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "6px 0 0" }}>
            Arrange the structure and content of your public card. Drag sections to reorder. Toggling OFF preserves your data and previous position.
          </p>
        </div>

        <div className="ps-header-actions">
          <button
            type="button"
            className="asset-btn-primary"
            onClick={() => setIsAddModalOpen(true)}
            style={{ background: "var(--primary-btn-bg, #0967D2)", color: "var(--primary-btn-text, #FFFFFF)", border: "none", padding: "9px 18px", borderRadius: 10, fontWeight: 800, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            + ADD SECTION
          </button>
          <div className="ps-secondary-actions">
            <a
              href={`/${draft.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", padding: "9px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              👁 PREVIEW PROFILE
            </a>
            <button
              type="button"
              onClick={() => {
                if (navigator.clipboard) {
                  const link = getPublicCardUrl(draft.slug);
                  void navigator.clipboard.writeText(link);
                  alert("Profile URL copied to clipboard!");
                }
              }}
              style={{ background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", padding: "9px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
            >
              ↗ SHARE
            </button>
          </div>
        </div>
      </div>

      {featureError && (
        <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "12px 16px", borderRadius: 10, fontSize: 13, marginBottom: 20 }}>
          ⚠️ {featureError}
        </div>
      )}

      {/* ── SECTION MANAGEMENT LIST ── */}
      <div style={{ width: "100%" }}>
        {/* SEARCH & FILTER CONTROLS */}
        <div className="ps-filter-bar">
          <div className="ps-filter-tabs">
            {(["ALL", "ACTIVE", "OFF"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                style={{
                  background: activeTab === tab ? "var(--accent-blue-soft, #14263A)" : "transparent",
                  color: activeTab === tab ? "var(--accent-blue, #168BFF)" : "var(--text-secondary)",
                  border: activeTab === tab ? "1px solid rgba(22, 139, 255, 0.35)" : "none",
                  padding: "6px 14px",
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {tab === "ALL" ? `ALL (${featureOrder.length})` : tab === "ACTIVE" ? `ACTIVE (${activeFeatureKeys.length})` : `OFF (${availableFeatureKeys.length})`}
              </button>
            ))}
          </div>

          <div className="ps-search-box">
            <input
              type="text"
              placeholder="Search sections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mylux-input"
              style={{ height: 36, fontSize: 12.5, paddingLeft: 30, borderRadius: 10, background: "var(--input-bg)", color: "var(--text-primary)", borderColor: "var(--border-color)" }}
            />
            <span style={{ position: "absolute", left: 10, top: 9, fontSize: 13, opacity: 0.5 }}>🔍</span>
          </div>
        </div>

        {/* DYNAMIC SECTION CARDS LIST */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
          {filteredOrderKeys.length === 0 ? (
            <div style={{ padding: 30, background: "var(--surface-soft)", border: "1px dashed var(--border-color)", borderRadius: 12, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              No sections found matching your filter criteria.
            </div>
          ) : (
            filteredOrderKeys.map((key: string) => {
              const index = featureOrder.indexOf(key);
              const meta = featureMetadata[key] || { label: key, icon: "⚡", desc: "", category: "GENERAL" };
              const isEnabled = profileFeatures[key]?.enabled !== false;
              const isSaving = savingFeature === key;

              return (
                <div
                  key={key}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={(e) => handleDrop(e, index)}
                  style={{ width: "100%" }}
                >
                  {/* ── DESKTOP HORIZONTAL ROW (≥768px) ── */}
                  <div
                    className="ps-desktop-only"
                    style={{
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: isEnabled ? "var(--surface)" : "var(--surface-soft)",
                      border: isEnabled ? "1px solid var(--border-color)" : "1px dashed var(--border-color)",
                      borderRadius: 14,
                      padding: "14px 18px",
                      opacity: isEnabled ? 1 : 0.65,
                      transition: "all 0.15s ease",
                      cursor: "grab",
                    }}
                  >
                    {/* LEFT: DRAG HANDLE + ICON + TITLE + BADGE */}
                    <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
                      <span
                        title="Drag to reorder section"
                        style={{ fontSize: 16, color: "var(--text-muted)", cursor: "grab", paddingRight: 4, userSelect: "none" }}
                      >
                        ☰
                      </span>
                      <span style={{ fontSize: 24, flexShrink: 0 }}>{meta.icon}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 14.5, fontWeight: 800, color: "var(--text-primary)" }}>{meta.label}</span>
                          {getSectionStatusBadge(key)}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {meta.desc}
                        </div>
                      </div>
                    </div>

                    {/* RIGHT: TOGGLE SWITCH + REORDER + SETTINGS */}
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0, marginLeft: 12 }}>
                      {/* TOUCH REORDER BUTTONS */}
                      <div style={{ display: "flex", gap: 4 }}>
                        <button
                          type="button"
                          title="Move section up"
                          onClick={() => handleMoveFeature(index, "up")}
                          disabled={index === 0}
                          style={{ background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", borderRadius: 6, width: 26, height: 26, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", cursor: index === 0 ? "not-allowed" : "pointer", opacity: index === 0 ? 0.3 : 1 }}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          title="Move section down"
                          onClick={() => handleMoveFeature(index, "down")}
                          disabled={index === featureOrder.length - 1}
                          style={{ background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", borderRadius: 6, width: 26, height: 26, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", cursor: index === featureOrder.length - 1 ? "not-allowed" : "pointer", opacity: index === featureOrder.length - 1 ? 0.3 : 1 }}
                        >
                          ▼
                        </button>
                      </div>

                      {/* SECTION SETTINGS BUTTON */}
                      <button
                        type="button"
                        title="Section Settings & Content Editor"
                        onClick={() => setActiveManagerSection(key)}
                        style={{ background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                      >
                        ⚙ Edit
                      </button>

                      {/* ON/OFF TOGGLE SWITCH */}
                      <div
                        title={isEnabled ? "Click to disable section" : "Click to enable section"}
                        className={`mylux-toggle-switch ${isEnabled ? "active" : ""}`}
                        style={{ opacity: isSaving ? 0.5 : 1, cursor: isSaving ? "wait" : "pointer" }}
                        onClick={() => !isSaving && handleToggleFeature(key, isEnabled)}
                      >
                        <div className="mylux-toggle-knob" />
                      </div>
                    </div>
                  </div>

                  {/* ── MOBILE STACKED CARD VIEW (<768px) ── */}
                  <div className={`ps-mobile-only ps-mobile-card ${isEnabled ? "" : "disabled"}`}>
                    {/* HEADER ROW: DRAG HANDLE + ICON + TITLE + TOGGLE */}
                    <div className="ps-mobile-header">
                      <div className="ps-mobile-title-block">
                        <span style={{ fontSize: 16, color: "rgba(255,255,255,0.4)", cursor: "grab", userSelect: "none", flexShrink: 0 }}>
                          ☰
                        </span>
                        <span style={{ fontSize: 22, flexShrink: 0 }}>{meta.icon}</span>
                        <span style={{ fontSize: 14.5, fontWeight: 800, color: "#fff", lineHeight: 1.3 }}>{meta.label}</span>
                      </div>
                      <div
                        title={isEnabled ? "Click to disable section" : "Click to enable section"}
                        className={`mylux-toggle-switch ${isEnabled ? "active" : ""}`}
                        style={{ opacity: isSaving ? 0.5 : 1, cursor: isSaving ? "wait" : "pointer", flexShrink: 0 }}
                        onClick={() => !isSaving && handleToggleFeature(key, isEnabled)}
                      >
                        <div className="mylux-toggle-knob" />
                      </div>
                    </div>

                    {/* DESCRIPTION */}
                    <div className="ps-mobile-desc">
                      {meta.desc}
                    </div>

                    {/* STATUS BADGE */}
                    <div className="ps-mobile-badge-row">
                      {getSectionStatusBadge(key)}
                    </div>

                    {/* ACTION ROW: REORDER BUTTONS + EDIT BUTTON */}
                    <div className="ps-mobile-actions">
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          title="Move section up"
                          onClick={() => handleMoveFeature(index, "up")}
                          disabled={index === 0}
                          className="ps-mobile-reorder-btn"
                          style={{ opacity: index === 0 ? 0.3 : 1, cursor: index === 0 ? "not-allowed" : "pointer" }}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          title="Move section down"
                          onClick={() => handleMoveFeature(index, "down")}
                          disabled={index === featureOrder.length - 1}
                          className="ps-mobile-reorder-btn"
                          style={{ opacity: index === featureOrder.length - 1 ? 0.3 : 1, cursor: index === featureOrder.length - 1 ? "not-allowed" : "pointer" }}
                        >
                          ▼
                        </button>
                      </div>

                      <button
                        type="button"
                        title="Section Settings & Content Editor"
                        onClick={() => setActiveManagerSection(key)}
                        className="ps-mobile-edit-btn"
                      >
                        ⚙ Edit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── CATEGORIZED ADD SECTION MODAL ── */}
      <MyLuxModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Profile Section"
        subtitle="Select a section to add to your public ZAPPIT profile structure."
        maxWidth={720}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {SECTION_CATEGORIES.map((cat) => {
            const catKeys = featureOrder.filter((k: string) => featureMetadata[k]?.category === cat.key);
            if (catKeys.length === 0) return null;

            return (
              <div key={cat.key} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: "var(--accent-blue, #168BFF)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>
                  {cat.title} • {cat.desc}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
                  {catKeys.map((key: string) => {
                    const meta = featureMetadata[key];
                    const isEnabled = profileFeatures[key]?.enabled !== false;

                    return (
                      <div
                        key={key}
                        style={{
                          background: isEnabled ? "rgba(46, 204, 113, 0.08)" : "rgba(255,255,255,0.04)",
                          border: isEnabled ? "1px solid rgba(46, 204, 113, 0.3)" : "1px solid rgba(255,255,255,0.12)",
                          borderRadius: 10,
                          padding: "10px 12px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 20 }}>{meta.icon}</span>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>{meta.label}</div>
                            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 1 }}>{meta.desc}</div>
                          </div>
                        </div>

                        {isEnabled ? (
                          <div style={{ fontSize: 11, fontWeight: 800, color: "#2ecc71", alignSelf: "flex-end" }}>
                            ✓ Already added
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              void handleToggleFeature(key, false);
                              setIsAddModalOpen(false);
                            }}
                            style={{
                              background: "var(--primary-btn-bg, #0967D2)",
                              color: "var(--primary-btn-text, #FFFFFF)",
                              border: "none",
                              padding: "4px 10px",
                              borderRadius: 6,
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              alignSelf: "flex-end",
                            }}
                          >
                            + Add Section
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </MyLuxModal>

      {/* ── SECTION EDIT / SETTINGS MODAL DELEGATION ── */}
      <MyLuxModal
        isOpen={Boolean(activeManagerSection)}
        onClose={() => setActiveManagerSection(null)}
        title={activeManagerSection ? `${featureMetadata[activeManagerSection]?.icon || "⚙"} Edit ${featureMetadata[activeManagerSection]?.label || "Section"}` : "Edit Section"}
        subtitle="Manage content and settings for this profile section."
        maxWidth={700}
      >
        {activeManagerSection === "PRODUCTS" && <ProfileProductsManager cardId={draft.id} />}
        {activeManagerSection === "VEHICLE" && <VehiclesManager cardId={draft.id} contactNumbers={[]} emergencyContacts={[]} />}
        {activeManagerSection === "LOST_AND_FOUND" && <LostItemsManager cardId={draft.id} contactNumbers={[]} />}
        {activeManagerSection === "EMERGENCY_CONTACT" && <EmergencyContactsManager emergencyContacts={[]} onRefresh={onContactsRefresh} />}
        {activeManagerSection && ["BASIC_PROFILE", "CONTACT", "SOCIAL_LINKS", "WEBSITE"].includes(activeManagerSection) && (
          <div style={{ padding: 16, background: "rgba(255,255,255,0.03)", borderRadius: 10, color: "rgba(255,255,255,0.85)", fontSize: 13, lineHeight: 1.6 }}>
            💡 Content for <strong>{featureMetadata[activeManagerSection]?.label}</strong> can be updated directly under the main profile form tabs. Toggle visibility using the ON/OFF switch in Profile Sections.
          </div>
        )}
      </MyLuxModal>
    </div>
  );
}

function ModesForm({ draft, update, contactNumbers = [], emergencyContacts = [], onContactsRefresh }: any) {
  const enabled = draft.enabledFeatures || { digitalProfile: true, vehicleConnect: true, lostAndFound: true };

  return (
    <>
      <div className="form-intro">
        <h2>Profile Mode &amp; Features</h2>
        <p>Enable features for your single permanent QR code and profile URL. Manage multiple vehicles, tagged items, and contact numbers under your account.</p>
      </div>

      <ProfileFeatureEngineManager draft={draft} update={update} onContactsRefresh={onContactsRefresh} />

      {/* ── CORE PROFILE MODES ── */}
      <div style={{ background: "var(--surface, #1B1C21)", border: "1px solid var(--border-color, #343740)", borderRadius: 16, padding: "20px 22px", marginTop: 24, marginBottom: 24 }}>
        <div style={{ fontSize: 16, fontWeight: 900, color: "var(--text-primary, #F5F6F8)", letterSpacing: 0.5 }}>CORE PROFILE MODES</div>
        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", margin: "6px 0 16px" }}>
          Manage the permanent profile capabilities available to this card. Multiple modes can remain enabled at the same time.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {/* DIGITAL PROFILE ROW */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: enabled.digitalProfile !== false ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.015)",
              border: enabled.digitalProfile !== false ? "1px solid rgba(0, 229, 255, 0.22)" : "1px dashed rgba(255,255,255,0.12)",
              borderRadius: 14,
              padding: "14px 18px",
              opacity: enabled.digitalProfile !== false ? 1 : 0.65,
              transition: "all 0.15s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 24, flexShrink: 0 }}>💼</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: "#fff" }}>Digital Profile</span>
                  {enabled.digitalProfile !== false ? (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ ENABLED</span>
                  ) : (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)", padding: "3px 8px", borderRadius: 6 }}>✕ DISABLED</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 2 }}>
                  Standard digital business card &amp; vCard contact sharing
                </div>
              </div>
            </div>

            <div
              title={enabled.digitalProfile !== false ? "Click to disable mode" : "Click to enable mode"}
              className={`mylux-toggle-switch ${enabled.digitalProfile !== false ? "active" : ""}`}
              style={{ cursor: "pointer", flexShrink: 0, marginLeft: 12 }}
              onClick={() => update("enabledFeatures", { ...enabled, digitalProfile: enabled.digitalProfile === false })}
            >
              <div className="mylux-toggle-knob" />
            </div>
          </div>

          {/* VEHICLE CONNECT ROW */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: enabled.vehicleConnect !== false ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.015)",
              border: enabled.vehicleConnect !== false ? "1px solid rgba(0, 229, 255, 0.22)" : "1px dashed rgba(255,255,255,0.12)",
              borderRadius: 14,
              padding: "14px 18px",
              opacity: enabled.vehicleConnect !== false ? 1 : 0.65,
              transition: "all 0.15s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 24, flexShrink: 0 }}>🚗</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: "#fff" }}>Vehicle Connect</span>
                  {enabled.vehicleConnect !== false ? (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ ENABLED</span>
                  ) : (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)", padding: "3px 8px", borderRadius: 6 }}>✕ DISABLED</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 2 }}>
                  Multiple vehicles, parking information &amp; owner contact
                </div>
              </div>
            </div>

            <div
              title={enabled.vehicleConnect !== false ? "Click to disable mode" : "Click to enable mode"}
              className={`mylux-toggle-switch ${enabled.vehicleConnect !== false ? "active" : ""}`}
              style={{ cursor: "pointer", flexShrink: 0, marginLeft: 12 }}
              onClick={() => update("enabledFeatures", { ...enabled, vehicleConnect: enabled.vehicleConnect === false })}
            >
              <div className="mylux-toggle-knob" />
            </div>
          </div>

          {/* LOST & FOUND TAG ROW */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: enabled.lostAndFound !== false ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.015)",
              border: enabled.lostAndFound !== false ? "1px solid rgba(0, 229, 255, 0.22)" : "1px dashed rgba(255,255,255,0.12)",
              borderRadius: 14,
              padding: "14px 18px",
              opacity: enabled.lostAndFound !== false ? 1 : 0.65,
              transition: "all 0.15s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 24, flexShrink: 0 }}>🏷️</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: "#fff" }}>Lost &amp; Found Tag</span>
                  {enabled.lostAndFound !== false ? (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2ecc71", background: "rgba(46,204,113,0.15)", padding: "3px 8px", borderRadius: 6 }}>✓ ENABLED</span>
                  ) : (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)", padding: "3px 8px", borderRadius: 6 }}>✕ DISABLED</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 2 }}>
                  Multiple tagged items, recovery instructions &amp; direct owner contact
                </div>
              </div>
            </div>

            <div
              title={enabled.lostAndFound !== false ? "Click to disable mode" : "Click to enable mode"}
              className={`mylux-toggle-switch ${enabled.lostAndFound !== false ? "active" : ""}`}
              style={{ cursor: "pointer", flexShrink: 0, marginLeft: 12 }}
              onClick={() => update("enabledFeatures", { ...enabled, lostAndFound: enabled.lostAndFound === false })}
            >
              <div className="mylux-toggle-knob" />
            </div>
          </div>
        </div>
      </div>

      {/* ── EMERGENCY CONTACTS MANAGER ── */}
      <EmergencyContactsManager emergencyContacts={emergencyContacts} onRefresh={onContactsRefresh} />

      {/* ── MULTI-VEHICLE MANAGEMENT ── */}
      <VehiclesManager cardId={draft.id} contactNumbers={contactNumbers} emergencyContacts={emergencyContacts} />

      {/* ── MULTI-ITEM LOST & FOUND MANAGEMENT ── */}
      <LostItemsManager cardId={draft.id} contactNumbers={contactNumbers} />

      {/* ── CUSTOM PROFILE PRODUCTS MANAGEMENT ── */}
      <ProfileProductsManager cardId={draft.id} />
    </>
  );
}

function AccountContactNumbersManager({ contactNumbers, onRefresh }: { contactNumbers: any[]; onRefresh: () => void }) {
  const [editingNumber, setEditingNumber] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNumber || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const isNew = !editingNumber.id;
      const url = "/api/contacts/numbers";
      const method = isNew ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingNumber),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingNumber(null);
        onRefresh();
      } else {
        setSaveError(data.message || "Failed to save contact number.");
      }
    } catch {
      setSaveError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/contacts/numbers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteId }),
      });
      if (res.ok) {
        setDeleteId(null);
        onRefresh();
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const selectedDeleteNumber = contactNumbers.find((cn) => cn.id === deleteId);

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>☎ ACCOUNT CONTACT NUMBERS ({contactNumbers.length})</div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingNumber({
              label: "Personal",
              countryCode: "+91",
              phoneNumber: "",
              isPrimary: contactNumbers.length === 0,
              enabled: true,
            });
          }}
        >
          + ADD PHONE NUMBER
        </button>
      </div>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", margin: "0 0 12px" }}>
        Your contact numbers can be reused across vehicles and Lost &amp; Found items. One number is designated as Primary.
      </p>

      {contactNumbers.length === 0 && !editingNumber && (
        <div style={{ padding: 18, background: "rgba(255,255,255,0.03)", borderRadius: 10, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No contact numbers added yet. Click "+ ADD PHONE NUMBER" above to add your first number!
        </div>
      )}

      <div className="asset-card-list">
        {contactNumbers.map((cn) => (
          <div key={cn.id} className="asset-item-card">
            <div className="asset-item-info">
              <div className="asset-item-title">
                📞 {cn.countryCode ? `${cn.countryCode} ` : ""}{cn.phoneNumber}
                {cn.isPrimary && <span className="asset-badge-active" style={{ background: "rgba(0, 229, 255,0.2)", color: "#0066FF", border: "1px solid rgba(0, 229, 255,0.4)" }}>PRIMARY</span>}
              </div>
              <div className="asset-item-sub">
                Label: <strong>{cn.label}</strong>
              </div>
            </div>
            <div className="asset-item-actions">
              <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingNumber(cn); }}>Edit</button>
              <button type="button" className="delete-btn" onClick={() => setDeleteId(cn.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* ── ADD / EDIT NUMBER MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingNumber)}
        onClose={() => setEditingNumber(null)}
        title={editingNumber?.id ? "Edit Phone Number" : "Add Phone Number"}
        subtitle="Configure an account contact number."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingNumber(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Number"}
            </button>
          </>
        }
      >
        {editingNumber && (
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            <div className="mylux-field">
              <label className="mylux-field-label">Label (e.g. Personal / Work / UAE)</label>
              <select
                className="mylux-select"
                value={["Personal", "Mobile", "Work", "Office", "WhatsApp", "India", "UAE", "Other"].includes(editingNumber.label) ? editingNumber.label : "Custom"}
                onChange={(e) => {
                  if (e.target.value !== "Custom") {
                    setEditingNumber({ ...editingNumber, label: e.target.value });
                  }
                }}
              >
                <option value="Personal">Personal</option>
                <option value="Mobile">Mobile</option>
                <option value="Work">Work</option>
                <option value="Office">Office</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="India">India</option>
                <option value="UAE">UAE</option>
                <option value="Other">Other</option>
                <option value="Custom">Custom Label...</option>
              </select>
              {(!["Personal", "Mobile", "Work", "Office", "WhatsApp", "India", "UAE", "Other"].includes(editingNumber.label) || editingNumber.isCustomLabel) && (
                <input
                  type="text"
                  className="mylux-input"
                  style={{ marginTop: 6 }}
                  value={editingNumber.label || ""}
                  onChange={(e) => setEditingNumber({ ...editingNumber, label: e.target.value, isCustomLabel: true })}
                  placeholder="Enter custom label (e.g. Dubai SIM)"
                />
              )}
            </div>

            <div className="mylux-form-grid-2">
              <div className="mylux-field">
                <label className="mylux-field-label">Country Code</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingNumber.countryCode || ""}
                  onChange={(e) => setEditingNumber({ ...editingNumber, countryCode: e.target.value })}
                  placeholder="e.g. +91 / +971"
                />
              </div>
              <div className="mylux-field">
                <label className="mylux-field-label">Phone Number *</label>
                <input
                  type="tel"
                  className="mylux-input"
                  value={editingNumber.phoneNumber || ""}
                  onChange={(e) => setEditingNumber({ ...editingNumber, phoneNumber: e.target.value })}
                  placeholder="e.g. 98765 43210"
                  required
                />
              </div>
            </div>

            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Set as Primary Number</div>
                <div className="mylux-radio-subtext">Primary number is used by default for Vehicle Connect and Lost &amp; Found.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingNumber.isPrimary ? "active" : ""}`}
                onClick={() => setEditingNumber({ ...editingNumber, isPrimary: !editingNumber.isPrimary })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>

      {/* ── DELETE CONFIRMATION MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title="Remove this phone number?"
        subtitle={selectedDeleteNumber ? `${selectedDeleteNumber.countryCode || ""} ${selectedDeleteNumber.phoneNumber} (${selectedDeleteNumber.label})` : ""}
        maxWidth={460}
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setDeleteId(null)} disabled={saving}>
              Cancel
            </button>
            <button
              type="button"
              style={{ background: "#e74c3c", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 10, fontWeight: 700, cursor: "pointer" }}
              onClick={handleDelete}
              disabled={saving}
            >
              {saving ? "Deleting..." : "Remove"}
            </button>
          </>
        }
      >
        <div style={{ fontSize: 14, color: "rgba(255,255,255,0.85)", lineHeight: 1.5 }}>
          Are you sure you want to remove this phone number from your account? This change will persist permanently.
        </div>
      </MyLuxModal>
    </div>
  );
}

function EmergencyContactsManager({ emergencyContacts, onRefresh }: { emergencyContacts: any[]; onRefresh: () => void }) {
  const [editingContact, setEditingContact] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const isNew = !editingContact.id;
      const url = "/api/contacts/emergency";
      const method = isNew ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingContact),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingContact(null);
        onRefresh();
      } else {
        setSaveError(data.message || "Failed to save emergency contact.");
      }
    } catch {
      setSaveError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/contacts/emergency", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteId }),
      });
      if (res.ok) {
        setDeleteId(null);
        onRefresh();
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const selectedDeleteContact = emergencyContacts.find((ec) => ec.id === deleteId);

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>🚨 EMERGENCY CONTACTS ({emergencyContacts.length})</div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingContact({
              name: "",
              relationship: "",
              isPrimary: emergencyContacts.length === 0,
              enabled: true,
              numbers: [{ label: "Mobile", countryCode: "+91", phoneNumber: "" }],
            });
          }}
        >
          + ADD EMERGENCY CONTACT
        </button>
      </div>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", margin: "0 0 12px" }}>
        Register emergency contacts who can be reached if your vehicle needs to be moved or in an urgent situation.
      </p>

      {emergencyContacts.length === 0 && !editingContact && (
        <div style={{ padding: 18, background: "rgba(255,255,255,0.03)", borderRadius: 10, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No emergency contacts added yet. Click "+ ADD EMERGENCY CONTACT" above to register your first emergency contact!
        </div>
      )}

      <div className="asset-card-list">
        {emergencyContacts.map((ec) => (
          <div key={ec.id} className="asset-item-card">
            <div className="asset-item-info">
              <div className="asset-item-title">
                🚨 {ec.name} {ec.relationship ? `(${ec.relationship})` : ""}
                {ec.isPrimary && <span className="asset-badge-active" style={{ background: "rgba(0, 229, 255,0.2)", color: "#0066FF", border: "1px solid rgba(0, 229, 255,0.4)" }}>PRIMARY</span>}
              </div>
              <div className="asset-item-sub">
                {Array.isArray(ec.numbers) && ec.numbers.length > 0 ? (
                  ec.numbers.map((n: any) => `${n.label}: ${n.countryCode ? n.countryCode + " " : ""}${n.phoneNumber}`).join(" • ")
                ) : (
                  "No phone numbers recorded"
                )}
              </div>
            </div>
            <div className="asset-item-actions">
              <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingContact(ec); }}>Edit</button>
              <button type="button" className="delete-btn" onClick={() => setDeleteId(ec.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* ── ADD / EDIT EMERGENCY CONTACT MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingContact)}
        onClose={() => setEditingContact(null)}
        title={editingContact?.id ? "Edit Emergency Contact" : "Add Emergency Contact"}
        subtitle="Register emergency contact details and phone numbers."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingContact(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Emergency Contact"}
            </button>
          </>
        }
      >
        {editingContact && (
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            <div className="mylux-form-grid-2">
              <div className="mylux-field">
                <label className="mylux-field-label">Name *</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingContact.name || ""}
                  onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })}
                  placeholder="e.g. Dad / Ameen"
                  required
                />
              </div>
              <div className="mylux-field">
                <label className="mylux-field-label">Relationship</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingContact.relationship || ""}
                  onChange={(e) => setEditingContact({ ...editingContact, relationship: e.target.value })}
                  placeholder="e.g. Father / Brother"
                />
              </div>
            </div>

            <div className="mylux-form-section">
              <div className="mylux-form-section-title">PHONE NUMBERS</div>
              {(editingContact.numbers || []).map((num: any, idx: number) => (
                <div key={idx} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="text"
                    className="mylux-input"
                    style={{ width: 110 }}
                    value={num.label || ""}
                    onChange={(e) => {
                      const updated = [...editingContact.numbers];
                      updated[idx] = { ...updated[idx], label: e.target.value };
                      setEditingContact({ ...editingContact, numbers: updated });
                    }}
                    placeholder="Label (Mobile)"
                  />
                  <input
                    type="text"
                    className="mylux-input"
                    style={{ width: 80 }}
                    value={num.countryCode || ""}
                    onChange={(e) => {
                      const updated = [...editingContact.numbers];
                      updated[idx] = { ...updated[idx], countryCode: e.target.value };
                      setEditingContact({ ...editingContact, numbers: updated });
                    }}
                    placeholder="+91"
                  />
                  <input
                    type="tel"
                    className="mylux-input"
                    style={{ flex: 1 }}
                    value={num.phoneNumber || ""}
                    onChange={(e) => {
                      const updated = [...editingContact.numbers];
                      updated[idx] = { ...updated[idx], phoneNumber: e.target.value };
                      setEditingContact({ ...editingContact, numbers: updated });
                    }}
                    placeholder="Phone number"
                  />
                  {editingContact.numbers.length > 1 && (
                    <button
                      type="button"
                      style={{ background: "transparent", border: "none", color: "#e74c3c", cursor: "pointer", fontSize: 16 }}
                      onClick={() => {
                        const updated = editingContact.numbers.filter((_: any, i: number) => i !== idx);
                        setEditingContact({ ...editingContact, numbers: updated });
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px dashed rgba(255,255,255,0.2)", color: "#0066FF", padding: "8px 12px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, cursor: "pointer", alignSelf: "flex-start", marginTop: 4 }}
                onClick={() => {
                  setEditingContact({
                    ...editingContact,
                    numbers: [...(editingContact.numbers || []), { label: "Other", countryCode: "", phoneNumber: "" }],
                  });
                }}
              >
                + Add another number
              </button>
            </div>

            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Set as Primary Emergency Contact</div>
                <div className="mylux-radio-subtext">Primary emergency contact is used by default for Vehicle Connect.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingContact.isPrimary ? "active" : ""}`}
                onClick={() => setEditingContact({ ...editingContact, isPrimary: !editingContact.isPrimary })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>

      {/* ── DELETE CONFIRMATION MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title="Remove emergency contact?"
        subtitle={selectedDeleteContact ? `${selectedDeleteContact.name} (${selectedDeleteContact.relationship})` : ""}
        maxWidth={460}
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setDeleteId(null)} disabled={saving}>
              Cancel
            </button>
            <button
              type="button"
              style={{ background: "#e74c3c", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 10, fontWeight: 700, cursor: "pointer" }}
              onClick={handleDelete}
              disabled={saving}
            >
              {saving ? "Deleting..." : "Remove"}
            </button>
          </>
        }
      >
        <div style={{ fontSize: 14, color: "rgba(255,255,255,0.85)", lineHeight: 1.5 }}>
          Are you sure you want to remove this emergency contact? This change will persist permanently.
        </div>
      </MyLuxModal>
    </div>
  );
}

function VehiclesManager({ cardId, contactNumbers = [], emergencyContacts = [] }: any) {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [editingVehicle, setEditingVehicle] = useState<any | null>(null);

  const primaryContact = contactNumbers.find((c: any) => c.isPrimary) || contactNumbers[0];
  const primaryEmergency = emergencyContacts.find((ec: any) => ec.isPrimary) || emergencyContacts[0];

  const loadVehicles = async () => {
    if (!cardId || !/^[0-9a-f-]{36}$/i.test(cardId)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/cards/vehicles?cardId=${encodeURIComponent(cardId)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.vehicles)) {
        setVehicles(data.vehicles);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVehicles();
  }, [cardId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const isNew = !editingVehicle.id;
      const url = "/api/cards/vehicles";
      const method = isNew ? "POST" : "PUT";
      const body = { ...editingVehicle, cardId };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingVehicle(null);
        await loadVehicles();
      } else {
        setSaveError(resData.message || "Failed to save vehicle. Please try again.");
      }
    } catch {
      setSaveError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this vehicle from your Vehicle Connect list? Your MyLux QR code will continue to work.")) return;
    try {
      const res = await fetch("/api/cards/vehicles", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        await loadVehicles();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>🚘 MY VEHICLES ({vehicles.length})</div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingVehicle({
              cardId,
              displayName: "",
              make: "",
              model: "",
              color: "",
              licensePlate: "",
              contactPhone: "",
              useDefaultContact: true,
              contactMode: "primary",
              emergencyName: "",
              emergencyRelationship: "",
              emergencyPhone: "",
              useDefaultEmergency: true,
              emergencyMode: "default",
              ownerNote: "",
              enabled: true,
            });
          }}
        >
          + ADD VEHICLE
        </button>
      </div>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", margin: "0 0 12px" }}>
        Add all your cars, bikes, or fleets to your single MyLux QR code. If you have multiple vehicles, visitors will select which vehicle they are contacting about.
      </p>

      {vehicles.length === 0 && !editingVehicle && (
        <div style={{ padding: 18, background: "rgba(255,255,255,0.03)", borderRadius: 10, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No vehicles added yet. Click "+ ADD VEHICLE" above to register your first vehicle!
        </div>
      )}

      <div className="asset-card-list">
        {vehicles.map((v) => (
          <div key={v.id} className="asset-item-card">
            <div className="asset-item-info">
              <div className="asset-item-title">
                🚘 {v.displayName || `${v.make} ${v.model}` || "Vehicle"}
                <span className={v.enabled ? "asset-badge-active" : "asset-badge-disabled"}>
                  {v.enabled ? "Active" : "Disabled"}
                </span>
              </div>
              <div className="asset-item-sub">
                {[v.make, v.model, v.color].filter(Boolean).join(" • ")} {v.licensePlate ? `(${v.licensePlate})` : ""}
              </div>
            </div>
            <div className="asset-item-actions">
              <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingVehicle(v); }}>Edit</button>
              <button type="button" className="delete-btn" onClick={() => handleDelete(v.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* ── EDIT / ADD VEHICLE MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingVehicle)}
        onClose={() => setEditingVehicle(null)}
        title={editingVehicle?.id ? "Edit Vehicle" : "Add Vehicle"}
        subtitle="Add a vehicle to your MyLux Vehicle Connect profile."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingVehicle(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Vehicle"}
            </button>
          </>
        }
      >
        {editingVehicle && (
          <form id="vehicle-form" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            {/* Privacy Alert */}
            <div className="mylux-privacy-alert">
              <span style={{ fontSize: 16 }}>⚠️</span>
              <div>
                <strong>Public contact information</strong>
                <div style={{ opacity: 0.9, marginTop: 2 }}>
                  Phone numbers you choose for this vehicle can be visible to people who scan your MyLux QR and open Vehicle Connect.
                </div>
              </div>
            </div>

            {/* Section 1: Vehicle Details */}
            <div className="mylux-form-section">
              <div className="mylux-form-section-title">VEHICLE DETAILS</div>
              <div className="mylux-form-grid-2">
                <div className="mylux-field">
                  <label className="mylux-field-label">Display Name *</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingVehicle.displayName || ""}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, displayName: e.target.value })}
                    placeholder="e.g. My BMW"
                    required
                  />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">Make (Brand)</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingVehicle.make || ""}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, make: e.target.value })}
                    placeholder="e.g. BMW"
                  />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">Model</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingVehicle.model || ""}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, model: e.target.value })}
                    placeholder="e.g. M3"
                  />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">Colour</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingVehicle.color || ""}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, color: e.target.value })}
                    placeholder="e.g. Black"
                  />
                </div>
              </div>
              <div className="mylux-field" style={{ marginTop: 4 }}>
                <label className="mylux-field-label">Registration / License Plate</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingVehicle.licensePlate || ""}
                  onChange={(e) => setEditingVehicle({ ...editingVehicle, licensePlate: e.target.value.toUpperCase() })}
                  placeholder="e.g. KL 10 AB 1234"
                />
              </div>
            </div>

            {/* Section 2: Owner Contact Selection */}
            <div className="mylux-form-section">
              <div className="mylux-form-section-title">OWNER CONTACT</div>
              <div className="mylux-radio-group">
                <div
                  className={`mylux-radio-card ${editingVehicle.useDefaultContact !== false && editingVehicle.contactMode !== "select" && editingVehicle.contactMode !== "custom" ? "selected" : ""}`}
                  onClick={() => setEditingVehicle({ ...editingVehicle, useDefaultContact: true, contactMode: "primary", contactPhone: "" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingVehicle.useDefaultContact !== false && editingVehicle.contactMode !== "select" && editingVehicle.contactMode !== "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use Primary Account Number</div>
                    {primaryContact && (
                      <div className="mylux-radio-subtext">
                        {primaryContact.countryCode ? primaryContact.countryCode + " " : ""}{primaryContact.phoneNumber} ({primaryContact.label})
                      </div>
                    )}
                  </div>
                </div>

                {contactNumbers.length > 0 && (
                  <div
                    className={`mylux-radio-card ${editingVehicle.contactMode === "select" ? "selected" : ""}`}
                    onClick={() => setEditingVehicle({ ...editingVehicle, useDefaultContact: false, contactMode: "select" })}
                  >
                    <div className="mylux-radio-indicator">
                      {editingVehicle.contactMode === "select" && <div className="mylux-radio-dot" />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="mylux-radio-label-text">Select Account Contact Number</div>
                      {editingVehicle.contactMode === "select" && (
                        <select
                          className="mylux-select"
                          style={{ marginTop: 6 }}
                          value={editingVehicle.contactPhone || ""}
                          onChange={(e) => setEditingVehicle({ ...editingVehicle, contactPhone: e.target.value, useDefaultContact: false })}
                        >
                          <option value="">-- Choose Account Number --</option>
                          {contactNumbers.map((cn: any) => (
                            <option key={cn.id} value={`${cn.countryCode ? cn.countryCode + " " : ""}${cn.phoneNumber}`}>
                              {cn.label} — {cn.countryCode ? cn.countryCode + " " : ""}{cn.phoneNumber} {cn.isPrimary ? "(Primary)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={`mylux-radio-card ${editingVehicle.useDefaultContact === false && editingVehicle.contactMode === "custom" ? "selected" : ""}`}
                  onClick={() => setEditingVehicle({ ...editingVehicle, useDefaultContact: false, contactMode: "custom" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingVehicle.useDefaultContact === false && editingVehicle.contactMode === "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use a custom number for this vehicle</div>
                  </div>
                </div>
              </div>

              {editingVehicle.useDefaultContact === false && editingVehicle.contactMode === "custom" && (
                <div className="mylux-field" style={{ marginTop: 8 }}>
                  <label className="mylux-field-label">Vehicle Contact Number *</label>
                  <input
                    type="tel"
                    className="mylux-input"
                    value={editingVehicle.contactPhone || ""}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, contactPhone: e.target.value })}
                    placeholder="Enter phone number (e.g. +91 98765 43210)"
                    required
                  />
                </div>
              )}
            </div>

            {/* Section 3: Emergency Contact Selection */}
            <div className="mylux-form-section">
              <div className="mylux-form-section-title">EMERGENCY CONTACT</div>
              <div className="mylux-radio-group">
                <div
                  className={`mylux-radio-card ${editingVehicle.useDefaultEmergency !== false && editingVehicle.emergencyMode !== "select" && editingVehicle.emergencyMode !== "custom" ? "selected" : ""}`}
                  onClick={() => setEditingVehicle({ ...editingVehicle, useDefaultEmergency: true, emergencyMode: "default" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingVehicle.useDefaultEmergency !== false && editingVehicle.emergencyMode !== "select" && editingVehicle.emergencyMode !== "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use Primary Emergency Contact</div>
                    {primaryEmergency && (
                      <div className="mylux-radio-subtext">
                        {primaryEmergency.name} ({primaryEmergency.relationship || "Emergency"})
                      </div>
                    )}
                  </div>
                </div>

                {emergencyContacts.length > 0 && (
                  <div
                    className={`mylux-radio-card ${editingVehicle.emergencyMode === "select" ? "selected" : ""}`}
                    onClick={() => setEditingVehicle({ ...editingVehicle, emergencyMode: "select" })}
                  >
                    <div className="mylux-radio-indicator">
                      {editingVehicle.emergencyMode === "select" && <div className="mylux-radio-dot" />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="mylux-radio-label-text">Select Emergency Contact</div>
                      {editingVehicle.emergencyMode === "select" && (
                        <select
                          className="mylux-select"
                          style={{ marginTop: 6 }}
                          value={editingVehicle.emergencyName || ""}
                          onChange={(e) => {
                            const selectedEc = emergencyContacts.find((ec: any) => ec.name === e.target.value);
                            const firstNum = selectedEc?.numbers?.[0];
                            setEditingVehicle({
                              ...editingVehicle,
                              useDefaultEmergency: false,
                              emergencyName: selectedEc ? selectedEc.name : "",
                              emergencyRelationship: selectedEc ? selectedEc.relationship : "",
                              emergencyPhone: firstNum ? `${firstNum.countryCode ? firstNum.countryCode + " " : ""}${firstNum.phoneNumber}` : "",
                            });
                          }}
                        >
                          <option value="">-- Choose Emergency Contact --</option>
                          {emergencyContacts.map((ec: any) => (
                            <option key={ec.id} value={ec.name}>
                              {ec.name} — {ec.relationship || "Emergency"} {ec.isPrimary ? "(Primary)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={`mylux-radio-card ${editingVehicle.useDefaultEmergency === false && editingVehicle.emergencyMode === "custom" ? "selected" : ""}`}
                  onClick={() => setEditingVehicle({ ...editingVehicle, useDefaultEmergency: false, emergencyMode: "custom" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingVehicle.useDefaultEmergency === false && editingVehicle.emergencyMode === "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use custom emergency contact for this vehicle</div>
                  </div>
                </div>
              </div>

              {editingVehicle.useDefaultEmergency === false && editingVehicle.emergencyMode === "custom" && (
                <div className="mylux-form-grid-2" style={{ marginTop: 8 }}>
                  <div className="mylux-field">
                    <label className="mylux-field-label">Emergency Name</label>
                    <input
                      type="text"
                      className="mylux-input"
                      value={editingVehicle.emergencyName || ""}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, emergencyName: e.target.value })}
                      placeholder="e.g. Ameen"
                    />
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">Relationship</label>
                    <input
                      type="text"
                      className="mylux-input"
                      value={editingVehicle.emergencyRelationship || ""}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, emergencyRelationship: e.target.value })}
                      placeholder="e.g. Brother"
                    />
                  </div>
                  <div className="mylux-field" style={{ gridColumn: "1 / -1" }}>
                    <label className="mylux-field-label">Emergency Phone Number</label>
                    <input
                      type="tel"
                      className="mylux-input"
                      value={editingVehicle.emergencyPhone || ""}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, emergencyPhone: e.target.value })}
                      placeholder="e.g. +91 99999 88888"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Owner Note */}
            <div className="mylux-form-section">
              <div className="mylux-field">
                <label className="mylux-field-label">Owner Note (Optional)</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingVehicle.ownerNote || ""}
                  onChange={(e) => setEditingVehicle({ ...editingVehicle, ownerNote: e.target.value })}
                  placeholder="e.g. Please call if the vehicle needs to be moved."
                />
              </div>
            </div>

            {/* Section 5: Active Setting Toggle */}
            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Show vehicle publicly</div>
                <div className="mylux-radio-subtext">When disabled, this vehicle will not appear in Vehicle Connect.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingVehicle.enabled !== false ? "active" : ""}`}
                onClick={() => setEditingVehicle({ ...editingVehicle, enabled: editingVehicle.enabled === false })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>
    </div>
  );
}

function LostItemsManager({ cardId, contactNumbers = [] }: any) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [editingItem, setEditingItem] = useState<any | null>(null);

  const primaryContact = contactNumbers.find((c: any) => c.isPrimary) || contactNumbers[0];

  const loadItems = async () => {
    if (!cardId || !/^[0-9a-f-]{36}$/i.test(cardId)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/cards/lost-items?cardId=${encodeURIComponent(cardId)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.lostItems)) {
        setItems(data.lostItems);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, [cardId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const isNew = !editingItem.id;
      const url = "/api/cards/lost-items";
      const method = isNew ? "POST" : "PUT";
      const body = { ...editingItem, cardId };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingItem(null);
        await loadItems();
      } else {
        setSaveError(resData.message || "Failed to save item. Please try again.");
      }
    } catch {
      setSaveError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this item from your Lost & Found list? Your MyLux QR code will continue to work.")) return;
    try {
      const res = await fetch("/api/cards/lost-items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        await loadItems();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>🏷️ MY LOST &amp; FOUND ITEMS ({items.length})</div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingItem({
              cardId,
              name: "",
              category: "Keys",
              description: "",
              color: "",
              contactPhone: "",
              useDefaultContact: true,
              contactMode: "primary",
              rewardEnabled: false,
              rewardText: "Reward available upon safe return.",
              returnInstructions: "Please contact me to arrange collection.",
              enabled: true,
            });
          }}
        >
          + ADD ITEM
        </button>
      </div>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", margin: "0 0 12px" }}>
        Add your keys, laptop, luggage, or wallet. If you have multiple tagged items, visitors will select which item they found.
      </p>

      {items.length === 0 && !editingItem && (
        <div style={{ padding: 18, background: "rgba(255,255,255,0.03)", borderRadius: 10, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No items added yet. Click "+ ADD ITEM" above to register your first tagged item!
        </div>
      )}

      <div className="asset-card-list">
        {items.map((item) => (
          <div key={item.id} className="asset-item-card">
            <div className="asset-item-info">
              <div className="asset-item-title">
                🏷️ {item.name || "Tagged Item"}
                <span className={item.enabled ? "asset-badge-active" : "asset-badge-disabled"}>
                  {item.enabled ? "Active" : "Disabled"}
                </span>
              </div>
              <div className="asset-item-sub">
                Category: {item.category} {item.color ? `• ${item.color}` : ""}
              </div>
            </div>
            <div className="asset-item-actions">
              <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingItem(item); }}>Edit</button>
              <button type="button" className="delete-btn" onClick={() => handleDelete(item.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* ── EDIT / ADD ITEM MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={editingItem?.id ? "Edit Item" : "Add Lost & Found Item"}
        subtitle="Add a tagged item to your MyLux Lost & Found profile."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingItem(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Item"}
            </button>
          </>
        }
      >
        {editingItem && (
          <form id="item-form" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            {/* Privacy Alert */}
            <div className="mylux-privacy-alert">
              <span style={{ fontSize: 16 }}>⚠️</span>
              <div>
                <strong>Public contact information</strong>
                <div style={{ opacity: 0.9, marginTop: 2 }}>
                  The phone number you choose for this item will be publicly visible to anyone who scans your MyLux QR and opens Lost &amp; Found.
                </div>
              </div>
            </div>

            {/* Section 1: Item Details */}
            <div className="mylux-form-section">
              <div className="mylux-form-section-title">ITEM DETAILS</div>
              <div className="mylux-form-grid-2">
                <div className="mylux-field">
                  <label className="mylux-field-label">Item Name *</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingItem.name || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    placeholder="e.g. House Keys"
                    required
                  />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">Category</label>
                  <select
                    className="mylux-select"
                    value={editingItem.category || "Keys"}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  >
                    <option value="Keys">Keys</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Luggage">Luggage</option>
                    <option value="Wallet">Wallet / Purse</option>
                    <option value="Pets">Pet Tag</option>
                    <option value="Personal Item">Personal Item</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="mylux-field" style={{ marginTop: 4 }}>
                <label className="mylux-field-label">Colour / Description</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingItem.color || editingItem.description || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, color: e.target.value, description: e.target.value })}
                  placeholder="e.g. Black leather case"
                />
              </div>
            </div>

            {/* Section 2: Owner Contact */}
            <div className="mylux-form-section">
              <div className="mylux-form-section-title">OWNER CONTACT</div>
              <div className="mylux-radio-group">
                <div
                  className={`mylux-radio-card ${editingItem.useDefaultContact !== false && editingItem.contactMode !== "select" && editingItem.contactMode !== "custom" ? "selected" : ""}`}
                  onClick={() => setEditingItem({ ...editingItem, useDefaultContact: true, contactMode: "primary", contactPhone: "" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingItem.useDefaultContact !== false && editingItem.contactMode !== "select" && editingItem.contactMode !== "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use Primary Account Number</div>
                    {primaryContact && (
                      <div className="mylux-radio-subtext">
                        {primaryContact.countryCode ? primaryContact.countryCode + " " : ""}{primaryContact.phoneNumber} ({primaryContact.label})
                      </div>
                    )}
                  </div>
                </div>

                {contactNumbers.length > 0 && (
                  <div
                    className={`mylux-radio-card ${editingItem.contactMode === "select" ? "selected" : ""}`}
                    onClick={() => setEditingItem({ ...editingItem, useDefaultContact: false, contactMode: "select" })}
                  >
                    <div className="mylux-radio-indicator">
                      {editingItem.contactMode === "select" && <div className="mylux-radio-dot" />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="mylux-radio-label-text">Select Account Contact Number</div>
                      {editingItem.contactMode === "select" && (
                        <select
                          className="mylux-select"
                          style={{ marginTop: 6 }}
                          value={editingItem.contactPhone || ""}
                          onChange={(e) => setEditingItem({ ...editingItem, contactPhone: e.target.value, useDefaultContact: false })}
                        >
                          <option value="">-- Choose Account Number --</option>
                          {contactNumbers.map((cn: any) => (
                            <option key={cn.id} value={`${cn.countryCode ? cn.countryCode + " " : ""}${cn.phoneNumber}`}>
                              {cn.label} — {cn.countryCode ? cn.countryCode + " " : ""}{cn.phoneNumber} {cn.isPrimary ? "(Primary)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={`mylux-radio-card ${editingItem.useDefaultContact === false && editingItem.contactMode === "custom" ? "selected" : ""}`}
                  onClick={() => setEditingItem({ ...editingItem, useDefaultContact: false, contactMode: "custom" })}
                >
                  <div className="mylux-radio-indicator">
                    {editingItem.useDefaultContact === false && editingItem.contactMode === "custom" && <div className="mylux-radio-dot" />}
                  </div>
                  <div>
                    <div className="mylux-radio-label-text">Use a custom number for this item</div>
                  </div>
                </div>
              </div>

              {editingItem.useDefaultContact === false && editingItem.contactMode === "custom" && (
                <div className="mylux-field" style={{ marginTop: 8 }}>
                  <label className="mylux-field-label">Item Contact Number *</label>
                  <input
                    type="tel"
                    className="mylux-input"
                    value={editingItem.contactPhone || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, contactPhone: e.target.value })}
                    placeholder="Enter phone number (e.g. +91 98765 43210)"
                    required
                  />
                </div>
              )}
            </div>

            {/* Section 3: Reward Offered */}
            <div className="mylux-form-section">
              <div className="mylux-toggle-row">
                <div>
                  <div className="mylux-radio-label-text">Offer Reward for Safe Return</div>
                  <div className="mylux-radio-subtext">Display a reward notification to the finder.</div>
                </div>
                <div
                  className={`mylux-toggle-switch ${Boolean(editingItem.rewardEnabled) ? "active" : ""}`}
                  onClick={() => setEditingItem({ ...editingItem, rewardEnabled: !editingItem.rewardEnabled })}
                >
                  <div className="mylux-toggle-knob" />
                </div>
              </div>

              {editingItem.rewardEnabled && (
                <div className="mylux-field" style={{ marginTop: 8 }}>
                  <label className="mylux-field-label">Reward Note</label>
                  <input
                    type="text"
                    className="mylux-input"
                    value={editingItem.rewardText || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, rewardText: e.target.value })}
                    placeholder="e.g. Reward offered upon safe return!"
                  />
                </div>
              )}
            </div>

            {/* Section 4: Return Instructions */}
            <div className="mylux-form-section">
              <div className="mylux-field">
                <label className="mylux-field-label">Return Instructions (Optional)</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingItem.returnInstructions || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, returnInstructions: e.target.value })}
                  placeholder="e.g. Please call me or leave at building reception."
                />
              </div>
            </div>

            {/* Section 5: Active Setting Toggle */}
            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Show item publicly</div>
                <div className="mylux-radio-subtext">When disabled, this item will not appear in Lost &amp; Found.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingItem.enabled !== false ? "active" : ""}`}
                onClick={() => setEditingItem({ ...editingItem, enabled: editingItem.enabled === false })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>
    </div>
  );
}

function ProfileProductsManager({ cardId }: { cardId?: string }) {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saveError, setSaveError] = useState("");

  const loadProducts = async () => {
    if (!cardId || !/^[0-9a-f-]{36}$/i.test(cardId)) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/cards/profile-products?cardId=${encodeURIComponent(cardId)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, [cardId]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    if (file.size > 5 * 1024 * 1024) {
      setSaveError("Image must be 5 MB or smaller.");
      return;
    }

    setUploadingImage(true);
    setSaveError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "product");

      const res = await fetch("/api/media", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setEditingProduct({ ...editingProduct, imageUrl: data.url });
      } else {
        setSaveError(data.message || "Image upload failed. Old image retained.");
      }
    } catch {
      setSaveError("Image upload network error. Old image retained.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || saving) return;

    if (!editingProduct.name.trim()) {
      setSaveError("Product name is required.");
      return;
    }

    setSaving(true);
    setSaveError("");

    try {
      const isNew = !editingProduct.id;
      const url = "/api/cards/profile-products";
      const method = isNew ? "POST" : "PUT";

      const payload = {
        ...editingProduct,
        cardId,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingProduct(null);
        await loadProducts();
      } else {
        setSaveError(data.message || "Failed to save product.");
      }
    } catch {
      setSaveError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProductVisibility = async (product: any) => {
    try {
      const newStatus = !product.enabled;
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, enabled: newStatus } : p));

      const res = await fetch("/api/cards/profile-products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id, enabled: newStatus }),
      });

      if (!res.ok) {
        await loadProducts();
      }
    } catch {
      await loadProducts();
    }
  };

  const handleMoveProduct = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= products.length) return;

    const reordered = [...products];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;

    setProducts(reordered);

    try {
      await fetch("/api/cards/profile-products/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId,
          productIds: reordered.map((p) => p.id),
        }),
      });
    } catch {
      await loadProducts();
    }
  };

  const handleDelete = async () => {
    if (!deleteId || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/cards/profile-products?id=${encodeURIComponent(deleteId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteId(null);
        await loadProducts();
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const selectedDeleteProduct = products.find((p) => p.id === deleteId);

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 10 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>🛍️ MY PRODUCTS ({products.length})</div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingProduct({
              name: "",
              description: "",
              price: "",
              currency: "INR",
              imageUrl: "",
              category: "",
              ctaLabel: "Enquire",
              ctaUrl: "",
              enabled: true,
            });
          }}
        >
          + ADD PRODUCT
        </button>
      </div>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", margin: "0 0 16px" }}>
        Create custom product showcase items for your public profile. These custom products belong exclusively to your profile.
      </p>

      {loading ? (
        <div style={{ padding: 20, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          Loading products…
        </div>
      ) : products.length === 0 && !editingProduct ? (
        <div style={{ padding: 24, background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.15)", borderRadius: 12, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No custom profile products created yet. Click "+ ADD PRODUCT" to feature your first product!
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {products.map((prod, idx) => (
            <div
              key={prod.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: prod.enabled ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.015)",
                border: prod.enabled ? "1px solid rgba(0, 229, 255, 0.25)" : "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                padding: "14px 16px",
                gap: 14,
                opacity: prod.enabled ? 1 : 0.65,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 220, flex: 1 }}>
                {prod.imageUrl ? (
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    style={{ width: 54, height: 54, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(255,255,255,0.15)" }}
                  />
                ) : (
                  <div style={{ width: 54, height: 54, borderRadius: 8, background: "rgba(22, 139, 255, 0.12)", border: "1px solid rgba(22, 139, 255, 0.3)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: "var(--accent-blue, #168BFF)" }}>
                    🛍️
                  </div>
                )}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary, #F5F6F8)" }}>{prod.name}</span>
                    {prod.category && (
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--accent-blue, #168BFF)", background: "rgba(22, 139, 255, 0.12)", padding: "2px 6px", borderRadius: 4, textTransform: "uppercase" }}>
                        {prod.category}
                      </span>
                    )}
                  </div>
                  {prod.price && (
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: "#38ef7d", marginTop: 2 }}>
                      {prod.currency === "INR" ? "₹" : prod.currency === "USD" ? "$" : prod.currency === "EUR" ? "€" : prod.currency === "GBP" ? "£" : `${prod.currency} `}{prod.price}
                    </div>
                  )}
                  {prod.description && (
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", marginTop: 2, display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                      {prod.description}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {/* Visibility state badge & switch */}
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: prod.enabled ? "#2ecc71" : "#e74c3c" }}>
                    {prod.enabled ? "Visible" : "Hidden"}
                  </span>
                  <div
                    className={`mylux-toggle-switch ${prod.enabled ? "active" : ""}`}
                    onClick={() => handleToggleProductVisibility(prod)}
                    style={{ cursor: "pointer", transform: "scale(0.85)" }}
                    title={prod.enabled ? "Hide from public profile" : "Show on public profile"}
                  >
                    <div className="mylux-toggle-knob" />
                  </div>
                </div>

                {/* Ordering controls */}
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.3 : 1 }}
                    onClick={() => handleMoveProduct(idx, "up")}
                    disabled={idx === 0}
                    title="Move up"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, cursor: idx === products.length - 1 ? "not-allowed" : "pointer", opacity: idx === products.length - 1 ? 0.3 : 1 }}
                    onClick={() => handleMoveProduct(idx, "down")}
                    disabled={idx === products.length - 1}
                    title="Move down"
                  >
                    ▼
                  </button>
                </div>

                {/* Action buttons */}
                <div className="asset-item-actions">
                  <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingProduct(prod); }}>Edit</button>
                  <button type="button" className="delete-btn" onClick={() => setDeleteId(prod.id)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── ADD / EDIT PRODUCT MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        title={editingProduct?.id ? "Edit Custom Product" : "Add Custom Product"}
        subtitle="Create or modify custom products for your public profile."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingProduct(null)} disabled={saving || uploadingImage}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving || uploadingImage}>
              {saving ? "Saving Product..." : "Save Product"}
            </button>
          </>
        }
      >
        {editingProduct && (
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            <div className="mylux-field">
              <label className="mylux-field-label">PRODUCT NAME *</label>
              <input
                type="text"
                className="mylux-input"
                value={editingProduct.name || ""}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                placeholder="e.g. Rolex Submariner / Custom Ring / Interior Package"
                required
              />
            </div>

            <div className="mylux-field">
              <label className="mylux-field-label">PRODUCT IMAGE</label>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {editingProduct.imageUrl ? (
                  <img src={editingProduct.imageUrl} alt="Preview" style={{ width: 64, height: 64, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(255,255,255,0.2)" }} />
                ) : (
                  <div style={{ width: 64, height: 64, borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px dashed rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, color: "rgba(255,255,255,0.4)" }}>
                    📷
                  </div>
                )}
                <div>
                  <label className="asset-btn-primary" style={{ cursor: uploadingImage ? "wait" : "pointer", display: "inline-block" }}>
                    {uploadingImage ? "Uploading..." : "Upload Product Image"}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleImageUpload} style={{ display: "none" }} disabled={uploadingImage} />
                  </label>
                  <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
                    Supported: JPG, JPEG, PNG, WEBP, GIF (Max 5MB)
                  </div>
                </div>
              </div>
            </div>

            <div className="mylux-field">
              <label className="mylux-field-label">DESCRIPTION</label>
              <textarea
                className="mylux-textarea"
                rows={3}
                value={editingProduct.description || ""}
                onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                placeholder="Describe your product specs, materials, or details..."
              />
            </div>

            <div className="mylux-form-grid-2">
              <div className="mylux-field">
                <label className="mylux-field-label">PRICE (Optional)</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingProduct.price || ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                  placeholder="e.g. 12,50,000 / 2,999 / Contact for price"
                />
              </div>
              <div className="mylux-field">
                <label className="mylux-field-label">CURRENCY</label>
                <select
                  className="mylux-select"
                  value={editingProduct.currency || "INR"}
                  onChange={(e) => setEditingProduct({ ...editingProduct, currency: e.target.value })}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED (د.إ)</option>
                  <option value="SAR">SAR (﷼)</option>
                  <option value="CAD">CAD ($)</option>
                  <option value="AUD">AUD ($)</option>
                </select>
              </div>
            </div>

            <div className="mylux-form-grid-2">
              <div className="mylux-field">
                <label className="mylux-field-label">CATEGORY (Optional)</label>
                <input
                  type="text"
                  className="mylux-input"
                  value={editingProduct.category || ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                  placeholder="e.g. Watches / Real Estate / Services"
                />
              </div>
              <div className="mylux-field">
                <label className="mylux-field-label">CALL TO ACTION</label>
                <select
                  className="mylux-select"
                  value={editingProduct.ctaLabel || "Enquire"}
                  onChange={(e) => setEditingProduct({ ...editingProduct, ctaLabel: e.target.value })}
                >
                  <option value="Enquire">Enquire</option>
                  <option value="Contact Me">Contact Me</option>
                  <option value="Buy Now">Buy Now</option>
                  <option value="View Details">View Details</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Visit Website">Visit Website</option>
                </select>
              </div>
            </div>

            <div className="mylux-field">
              <label className="mylux-field-label">CALL TO ACTION URL (Optional)</label>
              <input
                type="text"
                className="mylux-input"
                value={editingProduct.ctaUrl || ""}
                onChange={(e) => setEditingProduct({ ...editingProduct, ctaUrl: e.target.value })}
                placeholder="e.g. https://wa.me/919876543210 or https://example.com/product"
              />
              <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
                Only http, https, tel, and mailto links are allowed.
              </div>
            </div>

            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Product Visibility</div>
                <div className="mylux-radio-subtext">When OFF, product is saved but hidden from the public profile.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingProduct.enabled !== false ? "active" : ""}`}
                onClick={() => setEditingProduct({ ...editingProduct, enabled: editingProduct.enabled === false })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>

      {/* ── DELETE CONFIRMATION MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title="Delete Custom Product Permanently?"
        subtitle="Are you sure you want to delete this custom profile product? This action cannot be undone."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setDeleteId(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-danger" onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting..." : "Delete Permanently"}
            </button>
          </>
        }
      >
        {selectedDeleteProduct && (
          <div style={{ padding: "12px 16px", background: "rgba(231,76,60,0.1)", border: "1px solid rgba(231,76,60,0.3)", borderRadius: 10, color: "#fff" }}>
            <strong>{selectedDeleteProduct.name}</strong>
            {selectedDeleteProduct.price && <div>Price: {selectedDeleteProduct.price}</div>}
          </div>
        )}
      </MyLuxModal>
    </div>
  );
}

function cleanNationalPhoneInput(val: string, countryCode?: string): string {
  let digits = val.replace(/\D/g, "");
  const ccDigits = (countryCode || "+91").replace(/\D/g, "") || "91";
  if (ccDigits === "91" && digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (ccDigits && digits.length > 10 && digits.startsWith(ccDigits)) {
    digits = digits.slice(ccDigits.length);
  }
  return digits;
}

function ContactForm({ draft, update, errors, same, setSame, handleFile }: any) {
  const [dialCodes, setDialCodes] = useState<DialCode[]>([]);
  const [locationApi, setLocationApi] = useState<LocationApi | null>(null);
  const [focusTargetId, setFocusTargetId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([import("world-countries"), import("country-state-city")]).then(([countryModule, locationModule]) => {
      if (cancelled) return;
      const countries = countryModule.default;
      setDialCodes(countries
        .filter((country) => country.idd.root)
        .map((country) => {
          const rawCode = `${country.idd.root}${country.idd.suffixes?.[0] || ""}`;
          const code = formatCountryCode(rawCode);
          return {
            flag: country.flag,
            code,
            name: country.name.common,
            iso: country.cca2,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)));
      setLocationApi({
        getStatesOfCountry: locationModule.State.getStatesOfCountry,
        getCitiesOfState: locationModule.City.getCitiesOfState,
      });
    });
    return () => { cancelled = true; };
  }, []);

  const selectedCountryIso = draft.countryIso || dialCodes.find((country) => country.code === draft.countryCode)?.iso || "";
  const selectedCountry = dialCodes.find((country) => country.iso === selectedCountryIso);
  const countryLabel = (country: DialCode) => `${country.flag} ${country.name} (${country.code})`;
  const [countryQuery, setCountryQuery] = useState(selectedCountry ? countryLabel(selectedCountry) : "");
  useEffect(() => {
    setCountryQuery(selectedCountry ? countryLabel(selectedCountry) : "");
  }, [selectedCountryIso, selectedCountry?.name]);

  const availableStates = selectedCountryIso && locationApi ? locationApi.getStatesOfCountry(selectedCountryIso) : [];
  const selectedStateCode = draft.stateCode || availableStates.find((state) => state.name === draft.state)?.isoCode || "";
  const availableCities = selectedCountryIso && selectedStateCode && locationApi ? locationApi.getCitiesOfState(selectedCountryIso, selectedStateCode) : [];
  const selectedState = availableStates.find((state) => state.isoCode === selectedStateCode);
  const [stateQuery, setStateQuery] = useState(selectedState?.name || "");
  const [cityQuery, setCityQuery] = useState(draft.city || "");
  useEffect(() => { setStateQuery(selectedState?.name || ""); }, [selectedCountryIso, selectedStateCode]);
  useEffect(() => { setCityQuery(draft.city || ""); }, [selectedCountryIso, selectedStateCode, draft.city]);

  // Synchronize contact rows with fallback to draft.mobile
  const contactRows: CardContactNumber[] = useMemo(() => {
    if (Array.isArray(draft.contactNumbers) && draft.contactNumbers.length > 0) {
      return draft.contactNumbers.map((row: CardContactNumber, idx: number) => {
        if (idx === 0) {
          return {
            ...row,
            phoneNumber: draft.mobile !== undefined ? draft.mobile : row.phoneNumber,
            countryCode: draft.countryCode || row.countryCode || "+91",
            isPrimary: true,
          };
        }
        return row;
      });
    }
    return [
      {
        id: "primary",
        label: "Mobile",
        countryCode: draft.countryCode || "+91",
        phoneNumber: draft.mobile || "",
        isPrimary: true,
      },
    ];
  }, [draft.contactNumbers, draft.mobile, draft.countryCode]);

  // Duplicate phone detection
  const duplicateIds = useMemo(() => {
    const seen = new Map<string, string>();
    const dupes = new Set<string>();
    for (const row of contactRows) {
      const raw = (row.phoneNumber || "").trim();
      if (!raw) continue;
      const norm = normalizePhoneNumber(raw, row.countryCode || draft.countryCode || "+91");
      const key = norm.isValid ? norm.normalized : `${row.countryCode || draft.countryCode}:${raw}`;
      if (seen.has(key)) {
        dupes.add(row.id);
        dupes.add(seen.get(key)!);
      } else {
        seen.set(key, row.id);
      }
    }
    return dupes;
  }, [contactRows, draft.countryCode]);

  const handlePrimaryPhoneChange = (val: string) => {
    const cleaned = cleanNationalPhoneInput(val, draft.countryCode);
    update("mobile", cleaned);
    if (same) update("whatsapp", cleaned);

    const nextRows = contactRows.map((r, i) =>
      i === 0 ? { ...r, phoneNumber: cleaned, countryCode: draft.countryCode || "+91", isPrimary: true } : r
    );
    update("contactNumbers", nextRows);
  };

  const handleRemovePrimary = () => {
    if (contactRows.length <= 1) return;
    const nextPrimary = {
      ...contactRows[1],
      isPrimary: true,
      label: contactRows[1].label || "Mobile",
    };
    const nextRows = [nextPrimary, ...contactRows.slice(2)];
    update("mobile", nextPrimary.phoneNumber || "");
    update("countryCode", nextPrimary.countryCode || draft.countryCode || "+91");
    if (same) update("whatsapp", nextPrimary.phoneNumber || "");
    update("contactNumbers", nextRows);
  };

  const handleAddRow = () => {
    if (contactRows.length >= MAX_CONTACT_NUMBERS) return;
    const newId = `phone-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newRow: CardContactNumber = {
      id: newId,
      label: "Work",
      countryCode: draft.countryCode || "+91",
      phoneNumber: "",
      isPrimary: false,
    };
    const nextRows = [...contactRows, newRow];
    setFocusTargetId(newId);
    update("contactNumbers", nextRows);
  };

  const handleUpdateAdditionalRow = (id: string, field: keyof CardContactNumber, val: any) => {
    const nextRows = contactRows.map((r) => {
      if (r.id !== id) return r;
      return { ...r, [field]: val };
    });
    update("contactNumbers", nextRows);
  };

  const handleRemoveAdditionalRow = (id: string) => {
    const nextRows = contactRows.filter((r) => r.id !== id);
    update("contactNumbers", nextRows);
  };

  return (
    <>
      <div className="form-intro">
        <h2>Personal details</h2>
        <p>Information visitors can use to connect with you.</p>
      </div>
      <div className="form-grid">
        <Field label="Card Name *" error={errors.name}>
          <input value={draft.name} onChange={(e) => update("name", e.target.value)} placeholder="Your full name" />
        </Field>
        <Field label="Title / Job Description">
          <input value={draft.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Creative Director" />
        </Field>
        <Field label="Business Name">
          <input value={draft.business} onChange={(e) => update("business", e.target.value)} placeholder="Your company" />
        </Field>
        <Field label="Country Code">
          <div className="country-search">
            <span aria-hidden>⌕</span>
            <input
              value={countryQuery}
              list="country-code-options"
              autoComplete="off"
              placeholder="Search country or calling code..."
              onChange={(e) => {
                const query = e.target.value;
                setCountryQuery(query);
                const normalized = query.trim().toLowerCase();
                const country = dialCodes.find((item) =>
                  countryLabel(item).toLowerCase() === normalized ||
                  item.name.toLowerCase() === normalized ||
                  item.iso.toLowerCase() === normalized ||
                  item.code.toLowerCase() === normalized
                );
                if (!country) return;
                update("countryIso", country.iso);
                update("countryCode", country.code);
                update("state", "");
                update("stateCode", "");
                update("city", "");
                if (contactRows.length > 0) {
                  const nextRows = contactRows.map((r, i) => (i === 0 ? { ...r, countryCode: country.code } : r));
                  update("contactNumbers", nextRows);
                }
              }}
              onBlur={() => setCountryQuery(selectedCountry ? countryLabel(selectedCountry) : "")}
            />
            <datalist id="country-code-options">
              {dialCodes.map((country) => (
                <option key={country.iso} value={countryLabel(country)} />
              ))}
            </datalist>
          </div>
        </Field>

        <Field
          label={
            <span className="phone-field-header">
              <span>Mobile Number</span>
              {contactRows.length > 1 && <span className="zappit-primary-badge">Primary</span>}
            </span>
          }
          error={duplicateIds.has(contactRows[0]?.id) ? "Duplicate phone number" : undefined}
        >
          <div className={`phone ${duplicateIds.has(contactRows[0]?.id) ? "is-duplicate" : ""}`}>
            <span>{formatCountryCode(draft.countryCode)}</span>
            <input
              value={draft.mobile}
              onChange={(e) => handlePrimaryPhoneChange(e.target.value)}
              inputMode="tel"
              placeholder="e.g. 9876543210"
              aria-label="Primary mobile phone number"
            />
            {contactRows.length > 1 && (
              <button
                type="button"
                className="primary-phone-remove-btn"
                onClick={handleRemovePrimary}
                title="Remove primary number and promote next number"
                aria-label="Remove primary mobile number"
              >
                ✕
              </button>
            )}
          </div>
        </Field>

        <Field label="WhatsApp Number">
          <div className="phone">
            <span>{formatCountryCode(draft.countryCode)}</span>
            <input
              value={draft.whatsapp}
              disabled={same}
              onChange={(e) => update("whatsapp", cleanNationalPhoneInput(e.target.value, draft.countryCode))}
              inputMode="tel"
              placeholder="e.g. 9876543210"
            />
          </div>
          <label className="same">
            <input
              type="checkbox"
              checked={same}
              onChange={(e) => {
                setSame(e.target.checked);
                if (e.target.checked) update("whatsapp", draft.mobile);
              }}
            />
            Same as mobile
          </label>
        </Field>

        {/* Additional Phone Numbers & Add Button Section */}
        <div className="additional-phones-section wide">
          {duplicateIds.size > 0 && (
            <div className="phone-duplicate-warning" role="alert">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              Duplicate phone number detected. Each number must be unique.
            </div>
          )}

          {contactRows.slice(1).map((row, idx) => (
            <div key={row.id} className="additional-phone-row">
              <div className="phone-row-label">
                <span className="phone-row-sublabel">Label</span>
                <input
                  type="text"
                  value={row.label || ""}
                  onChange={(e) => handleUpdateAdditionalRow(row.id, "label", e.target.value)}
                  placeholder="e.g. Work, Office"
                  list={`label-presets-${row.id}`}
                  maxLength={30}
                  aria-label={`Label for phone ${idx + 2}`}
                />
                <datalist id={`label-presets-${row.id}`}>
                  <option value="Work" />
                  <option value="Office" />
                  <option value="Personal" />
                  <option value="Home" />
                  <option value="Direct" />
                  <option value="Emergency" />
                </datalist>
              </div>

              <div className="phone-row-country">
                <span className="phone-row-sublabel">Country</span>
                <div className="phone-country-select-wrap">
                  <select
                    value={row.countryCode || draft.countryCode || "+91"}
                    onChange={(e) => handleUpdateAdditionalRow(row.id, "countryCode", e.target.value)}
                    aria-label={`Country code for phone ${idx + 2}`}
                  >
                    {dialCodes.map((c) => (
                      <option key={c.iso} value={c.code}>
                        {c.flag} {c.code} ({c.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="phone-row-number">
                <span className="phone-row-sublabel">Phone Number</span>
                <div className={`phone ${duplicateIds.has(row.id) ? "is-duplicate" : ""}`}>
                  <span>{formatCountryCode(row.countryCode || draft.countryCode || "+91")}</span>
                  <input
                    ref={(el) => {
                      if (el && focusTargetId === row.id) {
                        el.focus();
                        setFocusTargetId(null);
                      }
                    }}
                    type="tel"
                    inputMode="tel"
                    value={row.phoneNumber || ""}
                    onChange={(e) =>
                      handleUpdateAdditionalRow(
                        row.id,
                        "phoneNumber",
                        cleanNationalPhoneInput(e.target.value, row.countryCode || draft.countryCode)
                      )
                    }
                    placeholder="e.g. 9876543210"
                    aria-label={`Phone number for ${row.label || "additional phone"}`}
                  />
                </div>
              </div>

              <div className="phone-row-action">
                <button
                  type="button"
                  className="phone-remove-btn"
                  onClick={() => handleRemoveAdditionalRow(row.id)}
                  aria-label={`Remove ${row.label || "additional"} phone number`}
                  title="Remove this phone number"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          ))}

          {contactRows.length < MAX_CONTACT_NUMBERS ? (
            <button
              type="button"
              className="add-phone-btn"
              onClick={handleAddRow}
            >
              <span className="add-phone-icon" aria-hidden>＋</span>
              <span>Add another number</span>
            </button>
          ) : (
            <div className="max-phone-notice">Maximum {MAX_CONTACT_NUMBERS} phone numbers reached</div>
          )}
        </div>

        <Field label="Email Address" error={errors.email}>
          <input type="email" value={draft.email} onChange={(e) => update("email", e.target.value)} placeholder="name@company.com" />
        </Field>
        <Field label="Website" error={errors.website}>
          <input
            value={draft.website}
            onChange={(e) => {
              const val = e.target.value;
              update("website", val);
              const currentWeb = draft.socialAccounts?.Website || [{ url: "", name: "" }];
              const nextWeb = currentWeb.length > 0
                ? currentWeb.map((w: any, i: number) => (i === 0 ? { ...w, url: val } : w))
                : [{ url: val, name: "" }];
              update("socialAccounts", { ...(draft.socialAccounts || {}), Website: nextWeb });
            }}
            placeholder="https://example.com"
          />
        </Field>
        <Field label="State / Province">
          <div className={`country-search ${!selectedCountryIso ? "is-disabled" : ""}`}>
            <span aria-hidden>⌕</span>
            <input
              value={stateQuery}
              list="state-options"
              autoComplete="off"
              disabled={!selectedCountryIso}
              placeholder={selectedCountryIso ? "Search state or province..." : "Select a country first"}
              onChange={(e) => {
                const query = e.target.value;
                setStateQuery(query);
                const normalized = query.trim().toLowerCase();
                const state = availableStates.find((item) => item.name.toLowerCase() === normalized || item.isoCode.toLowerCase() === normalized);
                if (!state) return;
                update("stateCode", state.isoCode);
                update("state", state.name);
                update("city", "");
              }}
              onBlur={() => setStateQuery(selectedState?.name || "")}
            />
            <datalist id="state-options">
              {availableStates.map((state) => (
                <option key={state.isoCode} value={state.name}>
                  {state.isoCode}
                </option>
              ))}
            </datalist>
          </div>
        </Field>
        <Field label="City">
          <div className={`country-search ${!selectedStateCode ? "is-disabled" : ""}`}>
            <span aria-hidden>⌕</span>
            <input
              value={cityQuery}
              list="city-options"
              autoComplete="off"
              disabled={!selectedStateCode}
              placeholder={selectedStateCode ? "Search city..." : "Select a state first"}
              onChange={(e) => {
                const query = e.target.value;
                setCityQuery(query);
                const normalized = query.trim().toLowerCase();
                const city = availableCities.find((item) => item.name.toLowerCase() === normalized);
                if (city) update("city", city.name);
              }}
              onBlur={() => setCityQuery(draft.city || "")}
            />
            <datalist id="city-options">
              {availableCities.map((city) => (
                <option key={`${city.name}-${city.latitude}-${city.longitude}`} value={city.name} />
              ))}
            </datalist>
          </div>
        </Field>
        <Field label="Address" wide>
          <textarea rows={4} value={draft.address} onChange={(e) => update("address", e.target.value)} placeholder="Street, area and postal code" />
        </Field>
        <Field label="Brochure (PDF, max 5 MB)" wide error={errors.brochure}>
          <label className="file-pick">
            <input type="file" accept="application/pdf" onChange={(e) => handleFile(e, "brochure")} />
            <span>Choose PDF</span>
            <b>{draft.brochure || "No file chosen"}</b>
          </label>
        </Field>
      </div>
    </>
  );
}
function getSocialIcon(key: string) {
  if (key === "WhatsApp Group" || key === "WhatsApp") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#25D366" />
        <path
          fill="#FFFFFF"
          d="M17.5 6.5A7.78 7.78 0 0 0 12 4.22c-4.3 0-7.8 3.5-7.8 7.8 0 1.37.36 2.72 1.05 3.91L4 20l4.18-1.1a7.78 7.78 0 0 0 3.82.99h.01c4.3 0 7.8-3.5 7.8-7.8 0-2.08-.81-4.04-2.31-5.59zm-5.49 12.11h-.01a6.47 6.47 0 0 1-3.3-.9l-.24-.14-2.45.64.65-2.39-.16-.25a6.45 6.45 0 0 1-.99-3.48c0-3.57 2.91-6.48 6.49-6.48 1.73 0 3.36.67 4.58 1.9a6.44 6.44 0 0 1 1.9 4.58c0 3.58-2.91 6.49-6.49 6.49zm3.56-4.86c-.2-.1-.17-.28-.35-.37-.18-.09-1.09-.54-1.26-.6-.17-.06-.3-.09-.42.09-.13.18-.49.6-.6.72-.11.12-.22.14-.42.04-.2-.1-.84-.31-1.6-.99-.59-.53-.99-1.18-1.1-1.38-.11-.2 0-.31.09-.41.09-.09.2-.23.3-.35.1-.11.13-.19.2-.32.07-.13.03-.24-.02-.34-.05-.1-.42-1.02-.58-1.4-.15-.36-.31-.32-.42-.32h-.36c-.12 0-.32.05-.49.23-.17.18-.65.64-.65 1.56s.67 1.81.76 1.93c.1.13 1.32 2.02 3.2 2.83.45.19.8.31 1.07.4.45.14.86.12 1.18.07.36-.05 1.09-.45 1.25-.88.15-.43.15-.81.11-.88-.05-.07-.17-.12-.37-.22z"
        />
      </svg>
    );
  }
  if (key === "Google Maps") return "⌖";
  if (key === "Google Reviews") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style={{ borderRadius: "50%" }}>
        <circle cx="12" cy="12" r="12" fill="#FFFFFF" />
        <path fill="#4285F4" d="M20.64 12.2c0-.64-.06-1.25-.16-1.84H12v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62z" />
        <path fill="#34A853" d="M12 21c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H3.86v2.33C5.34 18.94 8.43 21 12 21z" />
        <path fill="#FBBC04" d="M6.96 13.71c-.18-.54-.28-1.12-.28-1.71s.1-1.17.28-1.71V7.96H3.86C3.31 9.06 3 10.49 3 12s.31 2.94.86 4.04l3.1-2.33z" />
        <path fill="#EA4335" d="M12 6.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C16.46 3.9 14.43 3 12 3 8.43 3 5.34 5.06 3.86 8.04l3.1 2.41c.71-2.13 2.7-3.87 5.04-3.87z" />
      </svg>
    );
  }
  if (key === "Website") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    );
  }
  return key[0];
}

function SocialLinkTypeEditor({
  linkType,
  accounts: rawAccounts,
  onChange,
  errors,
}: {
  linkType: string;
  accounts: SocialLinkAccount[];
  onChange: (next: SocialLinkAccount[]) => void;
  errors: Record<string, string>;
}) {
  const def = SOCIAL_LINK_DEFINITIONS[linkType] || {
    key: linkType,
    label: linkType,
    brand: linkType.toLowerCase().replace(/[^a-z0-9]/g, ""),
    defaultLabel: linkType,
    placeholder: "https://...",
  };

  const accounts = useMemo(() => {
    if (Array.isArray(rawAccounts) && rawAccounts.length > 0) {
      return rawAccounts;
    }
    return [{ url: "", name: "" }];
  }, [rawAccounts]);

  const [revealedNames, setRevealedNames] = useState<Record<number, boolean>>({});
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const updateAccount = (index: number, changes: Partial<SocialLinkAccount>) => {
    const next = accounts.map((item, idx) => (idx === index ? { ...item, ...changes } : item));
    onChange(next);
  };

  const removeAccount = (index: number) => {
    let next: SocialLinkAccount[];
    if (accounts.length <= 1) {
      next = [{ url: "", name: "" }];
    } else {
      next = accounts.filter((_, idx) => idx !== index);
    }
    onChange(next);
    setRevealedNames((prev) => {
      const updated: Record<number, boolean> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = Number(key);
        if (k < index) updated[k] = val;
        else if (k > index) updated[k - 1] = val;
      });
      return updated;
    });
  };

  const addAccount = () => {
    if (accounts.length >= MAX_URLS_PER_TYPE) return;
    const newIdx = accounts.length;
    const next = [...accounts, { url: "", name: "" }];
    onChange(next);
    setTimeout(() => {
      inputRefs.current[newIdx]?.focus();
    }, 50);
  };

  const lastIndex = accounts.length - 1;
  const lastAccount = accounts[lastIndex] || accounts[0];
  const lastHasUrl = Boolean(lastAccount.url && lastAccount.url.trim());
  const lastIsNameVisible = Boolean(lastAccount.name && lastAccount.name.trim()) || Boolean(revealedNames[lastIndex]);

  return (
    <div className="zappit-link-group">
      {accounts.map((acc, index) => {
        const isMultiple = accounts.length > 1;
        const isNameVisible = Boolean(acc.name && acc.name.trim()) || Boolean(revealedNames[index]);
        const isRemovable = isMultiple || Boolean(acc.url || acc.name);
        const errorKey = `${linkType}_${index}`;
        const errorMsg = errors[errorKey] || (index === 0 ? errors[linkType] : undefined);
        const hasUrl = Boolean(acc.url && acc.url.trim());

        return (
          <div
            key={acc.id || `${linkType}_row_${index}`}
            className="field wide"
            style={{
              margin: 0,
              padding: isMultiple ? "10px 12px" : "0",
              background: isMultiple ? "rgba(255, 255, 255, 0.02)" : "transparent",
              border: isMultiple ? "1px solid rgba(255, 255, 255, 0.06)" : "none",
              borderRadius: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-main, #fff)" }}>
                {isMultiple ? `${def.label} URL ${index + 1}` : `${def.label} URL`}
              </span>
              {isRemovable && (
                <button
                  type="button"
                  onClick={() => removeAccount(index)}
                  aria-label={`Remove ${def.label} URL ${index + 1}`}
                  title={`Remove this ${def.label} URL`}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--text-muted, #94a3b8)",
                    fontSize: "12px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted, #94a3b8)")}
                >
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="social-input">
              <span title={def.label}>
                {getSocialIcon(linkType)}
              </span>
              <input
                ref={(el) => { inputRefs.current[index] = el; }}
                value={acc.url || ""}
                onChange={(e) => updateAccount(index, { url: e.target.value })}
                placeholder={def.placeholder}
                aria-label={`${def.label} URL ${index + 1}`}
              />
            </div>

            {index === 0 && def.hint && (
              <small className="field-hint" style={{ display: "block", marginTop: "6px", fontSize: "12px", color: "var(--foreground-muted, #94a3b8)", lineHeight: "1.4" }}>
                {def.hint}
              </small>
            )}

            {errorMsg && (
              <div style={{ color: "#ef4444", fontSize: "12px", marginTop: "4px", fontWeight: 500 }}>
                {errorMsg}
              </div>
            )}

            {isNameVisible && (
              <div style={{ marginTop: "6px" }}>
                <label style={{ fontSize: "11.5px", color: "var(--text-muted, #94a3b8)", marginBottom: "3px", display: "block" }}>
                  Display name (optional)
                </label>
                <div className="social-input" style={{ maxWidth: "340px" }}>
                  <input
                    value={acc.name || ""}
                    onChange={(e) => updateAccount(index, { name: e.target.value })}
                    placeholder="e.g. Shop, Personal, Main Office"
                    maxLength={60}
                    aria-label={`${def.label} display name for URL ${index + 1}`}
                    style={{ paddingLeft: "12px", borderRadius: "5px" }}
                  />
                </div>
              </div>
            )}

            {isMultiple && index < lastIndex && hasUrl && !isNameVisible && (
              <div style={{ marginTop: "4px" }}>
                <button
                  type="button"
                  onClick={() => setRevealedNames((prev) => ({ ...prev, [index]: true }))}
                  className="zappit-customize-name-btn"
                  aria-label={`Customize display name for ${def.label} ${index + 1}`}
                >
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>Customize name</span>
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div className="zappit-link-actions-row">
        {accounts.length < MAX_URLS_PER_TYPE ? (
          <button
            type="button"
            onClick={addAccount}
            className="zappit-add-url-btn"
            aria-label={`Add another ${def.label} URL`}
          >
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>+ Add URL</span>
          </button>
        ) : (
          <span style={{ fontSize: "11.5px", color: "var(--text-muted, #94a3b8)" }}>
            Maximum 3 URLs reached
          </span>
        )}

        {lastHasUrl && !lastIsNameVisible && (
          <button
            type="button"
            onClick={() => setRevealedNames((prev) => ({ ...prev, [lastIndex]: true }))}
            className="zappit-customize-name-btn"
            aria-label={`Customize display name for ${def.label}`}
          >
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>Customize name</span>
          </button>
        )}
      </div>
    </div>
  );
}

function SocialForm({ draft, update, errors }: any) {
  const updateLinkType = (linkType: string, accounts: SocialLinkAccount[]) => {
    const nextSocialAccounts = {
      ...(draft.socialAccounts || {}),
      [linkType]: accounts,
    };
    update("socialAccounts", nextSocialAccounts);

    const firstNonEmpty = accounts.find((a) => Boolean(a.url && a.url.trim()));
    const firstUrl = firstNonEmpty ? firstNonEmpty.url : "";

    if (linkType === "Instagram") {
      update("instagramAccounts", accounts);
      update("social", { ...draft.social, Instagram: firstUrl });
    } else if (linkType === "Website") {
      update("website", firstUrl);
    } else {
      update("social", { ...draft.social, [linkType]: firstUrl });
    }
  };

  return (
    <>
      <div className="form-intro">
        <h2>Apps &amp; links</h2>
        <p>Add social profiles, your Google Maps location, and useful links for visitors.</p>
      </div>
      <div className="social-list">
        {ORDERED_LINK_TYPES.map((linkType) => {
          const accounts = draft.socialAccounts?.[linkType] || [];
          return (
            <SocialLinkTypeEditor
              key={linkType}
              linkType={linkType}
              accounts={accounts}
              onChange={(next) => updateLinkType(linkType, next)}
              errors={errors}
            />
          );
        })}
      </div>

      <div className="form-intro" style={{ marginTop: "32px", paddingTop: "24px", borderTop: "1px solid var(--border-subtle, rgba(255,255,255,0.08))" }}>
        <h2>Download Our App</h2>
        <p>Add your app’s store links. Visitors will see one download button that opens the appropriate store for their device.</p>
      </div>

      <div className="social-list">
        <Field label="App Name">
          <div className="social-input">
            <span title="App Name">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
            </span>
            <input
              value={draft.appDownload?.appName || ""}
              onChange={(e) =>
                update("appDownload", {
                  ...(draft.appDownload || {}),
                  appName: e.target.value,
                })
              }
              placeholder="e.g. My App (optional)"
            />
          </div>
        </Field>

        <Field
          label="Apple App Store URL"
          error={errors.appStoreUrl}
          hint="Paste a direct store link or a referral link intended for this platform."
        >
          <div className="social-input">
            <span title="Apple App Store">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 0.93-2.85-.9.04-1.99.6-2.63 1.35-.57.66-.99 1.74-.86 2.76 1 .08 1.94-.51 2.56-1.26z" />
              </svg>
            </span>
            <input
              value={draft.appDownload?.appStoreUrl || ""}
              onChange={(e) =>
                update("appDownload", {
                  ...(draft.appDownload || {}),
                  appStoreUrl: e.target.value,
                })
              }
              placeholder="https://apps.apple.com/app/your-app/id..."
            />
          </div>
        </Field>

        <Field
          label="Google Play Store URL"
          error={errors.playStoreUrl}
          hint="Paste a direct store link or a referral link intended for this platform."
        >
          <div className="social-input">
            <span title="Google Play Store">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M3.609 1.814L13.792 12 3.61 22.186a2.38 2.38 0 01-.61-1.637V3.451c0-.626.228-1.21.609-1.637zm11.242 11.245l2.454 2.454-12.04 6.953 9.586-9.407zm0-2.118L5.265 1.534l12.04 6.953-2.454 2.454zm1.464 1.059l3.524 2.035c.983.568.983 1.492 0 2.06l-3.524 2.035-2.222-2.222 2.222-2.908z" />
              </svg>
            </span>
            <input
              value={draft.appDownload?.playStoreUrl || ""}
              onChange={(e) =>
                update("appDownload", {
                  ...(draft.appDownload || {}),
                  playStoreUrl: e.target.value,
                })
              }
              placeholder="https://play.google.com/store/apps/details?id=..."
            />
          </div>
        </Field>

        <Field
          label="Referral / Smart Link (optional)"
          error={errors.referralUrl}
          hint="If provided, the download button opens this link on all devices. Use a referral or smart link that supports both iPhone and Android."
        >
          <div className="social-input">
            <span title="Referral / Smart Link">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
              </svg>
            </span>
            <input
              value={draft.appDownload?.referralUrl || ""}
              onChange={(e) =>
                update("appDownload", {
                  ...(draft.appDownload || {}),
                  referralUrl: e.target.value,
                })
              }
              placeholder="https://yourapp.link/referral..."
            />
          </div>
        </Field>
      </div>
    </>
  );
}
function CompanyForm({ draft, update, service, setService, notify }: any) {
  const add = () => { if (!service.trim()) { notify("Enter a service or product name."); return; } update("services", [...draft.services, service.trim()]); setService(""); };
  return <><div className="form-intro company-form-title"><h2><span>＋</span> Edit Card Company</h2><p>Add your company introduction, services, and products below.</p></div><Field label="About Company"><textarea className="company-black-input" rows={5} value={draft.about} onChange={(e) => update("about", e.target.value)} placeholder="Type about your company here..." /></Field>
    <div className="company-entry-label">Services / Products</div>
    <div className="add-service"><input className="company-black-input" value={service} onChange={(e) => setService(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Type a service or product name..." /><button onClick={add} aria-label="Add service or product">＋</button></div>
    <div className="service-table"><div className="service-head"><span>Sr. No.</span><span>Name</span><span>Delete</span></div>{draft.services.length ? draft.services.map((name: string, index: number) => <div className="service-row" key={`${name}-${index}`}><span>{index + 1}</span><strong>{name}</strong><button className="delete-btn" onClick={() => update("services", draft.services.filter((_: string, i: number) => i !== index))}>Delete</button></div>) : <p className="empty">No services added yet.</p>}</div></>;
}
function CustomColorField({
  label,
  colorKey,
  colorValue,
  fallback,
  onColorChange,
}: {
  label: string;
  colorKey: "profileBackground" | "profileAccent" | "profileText";
  colorValue: string;
  fallback: string;
  onColorChange: (key: "profileBackground" | "profileAccent" | "profileText", nextHex: string) => void;
}) {
  const effectiveHex = (colorValue || fallback).toUpperCase();
  const [textInput, setTextInput] = useState<string>(effectiveHex);

  // Sync internal text input when colorValue updates externally (e.g. preset selection or reset)
  useEffect(() => {
    setTextInput(effectiveHex);
  }, [effectiveHex]);

  const pickerValue = useMemo(() => {
    const clean = (colorValue || fallback).trim().toLowerCase();
    return /^#[0-9a-f]{6}$/i.test(clean) ? clean : fallback.toLowerCase();
  }, [colorValue, fallback]);

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value.toUpperCase();
    setTextInput(next);
    onColorChange(colorKey, next);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setTextInput(raw);

    let testVal = raw.trim();
    if (testVal && !testVal.startsWith("#")) {
      testVal = `#${testVal}`;
    }

    if (/^#[0-9a-fA-F]{6}$/.test(testVal)) {
      onColorChange(colorKey, testVal.toUpperCase());
    }
  };

  const handleTextBlur = () => {
    let testVal = textInput.trim();
    if (testVal && !testVal.startsWith("#")) {
      testVal = `#${testVal}`;
    }

    if (/^#[0-9a-fA-F]{6}$/.test(testVal)) {
      const normalized = testVal.toUpperCase();
      setTextInput(normalized);
      onColorChange(colorKey, normalized);
      return;
    }

    const match3 = testVal.match(/^#([0-9a-fA-F]{3})$/);
    if (match3) {
      const [r, g, b] = match3[1].split("");
      const normalized = `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
      setTextInput(normalized);
      onColorChange(colorKey, normalized);
      return;
    }

    // Gracefully restore previous valid value if current input is invalid
    setTextInput(effectiveHex);
  };

  return (
    <label key={colorKey}>
      <span>{label}</span>
      <div>
        <input
          type="color"
          value={pickerValue}
          onChange={handlePickerChange}
          aria-label={`${label} colour picker`}
          title={`Click to pick ${label.toLowerCase()} colour`}
        />
        <input
          type="text"
          className="colour-code"
          value={textInput}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          maxLength={7}
          placeholder="#000000"
          aria-label={`${label} hex colour`}
          spellCheck={false}
          autoComplete="off"
        />
      </div>
    </label>
  );
}

function AppearanceForm({
  draft,
  update,
  handleFile,
  uploadingKind,
  appliedDesign,
  previewDesign,
  onSelectPreviewDesign,
  onApplyDesign,
  applyingDesign,
  designFeedback,
}: any) {
  const currentApplied = appliedDesign || (draft.profileFormat === "simple" ? "simple" : "modern");
  const currentPreview = previewDesign || currentApplied;

  const [selectedThemeId, setSelectedThemeId] = useState<string>(() => {
    if (draft.theme && draft.theme !== "custom" && profileThemes.some((t) => t.id === draft.theme)) {
      return draft.theme;
    }
    if (draft.profileTheme && profileThemes.some((t) => t.id === draft.profileTheme)) {
      return draft.profileTheme;
    }
    const matching = profileThemes.find(
      (t) =>
        t.background.toLowerCase() === draft.profileBackground?.toLowerCase() &&
        t.accent.toLowerCase() === draft.profileAccent?.toLowerCase()
    );
    if (matching) return matching.id;
    return "obsidian-luxe";
  });

  const activePreset: ProfileThemePreset = useMemo(() => {
    if (draft.theme && draft.theme !== "custom") {
      const found = profileThemes.find((t) => t.id.toLowerCase() === draft.theme.toLowerCase());
      if (found) return found;
    }
    if (selectedThemeId) {
      const found = profileThemes.find((t) => t.id.toLowerCase() === selectedThemeId.toLowerCase());
      if (found) return found;
    }
    if (draft.profileTheme) {
      const found = profileThemes.find((t) => t.id.toLowerCase() === draft.profileTheme.toLowerCase());
      if (found) return found;
    }
    const matching = profileThemes.find(
      (t) =>
        t.background.toLowerCase() === draft.profileBackground?.toLowerCase() &&
        t.accent.toLowerCase() === draft.profileAccent?.toLowerCase()
    );
    if (matching) return matching;

    return profileThemes.find((t) => t.id === "obsidian-luxe") || profileThemes[0];
  }, [draft.theme, draft.profileTheme, draft.profileBackground, draft.profileAccent, selectedThemeId]);

  const handleCustomColorChange = (key: "profileBackground" | "profileAccent" | "profileText", nextHex: string) => {
    update(key, nextHex);

    const nextBg = key === "profileBackground" ? nextHex : draft.profileBackground;
    const nextAccent = key === "profileAccent" ? nextHex : draft.profileAccent;
    const nextText = key === "profileText" ? nextHex : draft.profileText;

    const matching = profileThemes.find(
      (t) =>
        t.background.toLowerCase() === nextBg?.toLowerCase() &&
        t.accent.toLowerCase() === nextAccent?.toLowerCase() &&
        (!t.text || t.text.toLowerCase() === nextText?.toLowerCase())
    );

    if (matching) {
      setSelectedThemeId(matching.id);
      update("theme", matching.id);
    } else {
      update("theme", "custom");
    }
  };

  const handleResetColours = () => {
    const targetPreset = activePreset;
    update("profileBackground", targetPreset.background);
    update("profileAccent", targetPreset.accent);
    update("profileText", targetPreset.text);
    update("theme", targetPreset.id);
    setSelectedThemeId(targetPreset.id);

    if (draft.modernConfig) {
      const {
        nameColor,
        cardBackground,
        cardBorder,
        mutedText,
        primaryBtnBg,
        primaryBtnText,
        secondaryBtnBg,
        secondaryBtnText,
        secondaryBtnBorder,
        headerGradientStart,
        headerGradientEnd,
        ...restModernConfig
      } = draft.modernConfig;

      const nextConfig = targetPreset.nameColor
        ? { ...restModernConfig, nameColor: targetPreset.nameColor }
        : restModernConfig;

      update("modernConfig", nextConfig);
    }
  };

  const handleResetName = () => {
    const targetPreset = activePreset;
    if (draft.modernConfig?.nameColor) {
      const { nameColor, ...rest } = draft.modernConfig;
      const nextConfig = targetPreset.nameColor
        ? { ...rest, nameColor: targetPreset.nameColor }
        : rest;
      update("modernConfig", nextConfig);
    } else if (targetPreset.nameColor) {
      update("modernConfig", { ...draft.modernConfig, nameColor: targetPreset.nameColor });
    }
    update("profileText", targetPreset.text);
  };

  return (
    <>
      {/* ── PROFILE DESIGN SELECTOR ── */}
      <div className="profile-design-section" id="profile-design-section">
        <div className="profile-design-header">
          <h3>
            <Layout className="w-4 h-4" style={{ color: "#0066FF" }} />
            Profile Design
          </h3>
          <p>Choose a layout style for your public profile. Selecting a card previews it immediately; click Apply Design to save &amp; publish.</p>
        </div>

        <div className="profile-design-grid">
          {/* MODERN DESIGN */}
          <button
            type="button"
            className={`profile-design-card ${currentPreview === "modern" ? "is-selected" : ""}`}
            onClick={() => onSelectPreviewDesign("modern")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectPreviewDesign("modern");
              }
            }}
            aria-pressed={currentPreview === "modern"}
            aria-label="Modern profile design"
          >
            {currentApplied === "modern" && (
              <span className="profile-design-applied-pill">ACTIVE DESIGN</span>
            )}
            <div className="profile-design-radio-badge">
              {currentPreview === "modern" ? "✓" : ""}
            </div>

            <div className="profile-design-thumbnail">
              <div className="mini-thumb-modern">
                <div className="mini-mod-cover-bar" />
                <div className="mini-mod-avatar-circle" />
                <div className="mini-mod-name-line" />
                <div className="mini-mod-btns-row">
                  <div className="mini-mod-btn-item" />
                  <div className="mini-mod-btn-item" />
                  <div className="mini-mod-btn-item" />
                </div>
              </div>
            </div>

            <div className="profile-design-meta">
              <span className="profile-design-title">Modern</span>
              <span className="profile-design-tagline">Expansive &amp; dynamic digital profile</span>
              <span className="profile-design-desc">
                Rich showcase with prominent cover, overlapping avatar ring, and multi-action controls.
              </span>
            </div>
          </button>

          {/* SIMPLE DESIGN */}
          <button
            type="button"
            className={`profile-design-card ${currentPreview === "simple" ? "is-selected" : ""}`}
            onClick={() => onSelectPreviewDesign("simple")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectPreviewDesign("simple");
              }
            }}
            aria-pressed={currentPreview === "simple"}
            aria-label="Simple profile design"
          >
            {currentApplied === "simple" && (
              <span className="profile-design-applied-pill">ACTIVE DESIGN</span>
            )}
            <div className="profile-design-radio-badge">
              {currentPreview === "simple" ? "✓" : ""}
            </div>

            <div className="profile-design-thumbnail">
              <div className="mini-thumb-simple">
                <div className="mini-simp-cover-bar" />
                <div className="mini-simp-avatar" />
                <div className="mini-simp-name" />
                <div className="mini-simp-sub" />
                <div className="mini-simp-primary-btn" />
                <div className="mini-simp-pill-row">
                  <div className="mini-simp-pill" />
                  <div className="mini-simp-pill" />
                  <div className="mini-simp-pill" />
                </div>
              </div>
            </div>

            <div className="profile-design-meta">
              <span className="profile-design-title">Simple</span>
              <span className="profile-design-tagline">Clean digital business card</span>
              <span className="profile-design-desc">
                Clean digital card with cover photo header, contained photo, clear typography, and focused primary contact action.
              </span>
            </div>
          </button>
        </div>

        {/* Action Bar */}
        <div className="profile-design-actions-bar">
          <div className="profile-design-status-text">
            {currentPreview === currentApplied ? (
              <span>
                ✓ <strong>{currentApplied === "simple" ? "Simple" : "Modern"}</strong> is currently applied and live on your public profile.
              </span>
            ) : (
              <span>
                👁 Previewing <strong>{currentPreview === "simple" ? "Simple" : "Modern"}</strong>. Click <strong>Apply Design</strong> to save and publish.
              </span>
            )}
          </div>

          <button
            type="button"
            className="profile-design-apply-btn"
            disabled={applyingDesign || currentPreview === currentApplied}
            onClick={() => onApplyDesign(currentPreview)}
            aria-label="Apply and publish selected profile design"
          >
            {applyingDesign ? (
              <>
                <span className="spinner-sm" style={{ width: 14, height: 14, border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%", display: "inline-block", animation: "spin 0.8s linear infinite" }} />
                <span>Applying…</span>
              </>
            ) : currentPreview === currentApplied ? (
              <>
                <span>✓ Applied</span>
              </>
            ) : (
              <>
                <span>Apply Design</span>
              </>
            )}
          </button>

          {designFeedback && (
            <div className={`profile-design-feedback ${designFeedback.type}`}>
              {designFeedback.type === "success" ? "✓" : "⚠️"} {designFeedback.message}
            </div>
          )}
        </div>
      </div>

      <div className="form-intro"><h2>Brand assets</h2><p>Upload images to personalise your card.</p></div>
      <div className="profile-colours">
        <div>
          <span className="step">01</span>
          <h3>Profile colours</h3>
          <p>Start with a curated premium theme, then customize any colour.</p>
          <div className="profile-theme-grid">
            {profileThemes.map((theme) => {
              const active =
                (draft.theme?.toLowerCase() === theme.id.toLowerCase()) ||
                (draft.theme === "custom" && activePreset.id.toLowerCase() === theme.id.toLowerCase()) ||
                (!draft.theme && activePreset.id.toLowerCase() === theme.id.toLowerCase());

              return (
                <button
                  key={theme.id}
                  type="button"
                  className={`profile-preset-card ${active ? "active" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedThemeId(theme.id);
                    update("profileBackground", theme.background);
                    update("profileAccent", theme.accent);
                    update("profileText", theme.text);
                    update("theme", theme.id);
                    if (theme.nameColor) {
                      update("modernConfig", { ...draft.modernConfig, nameColor: theme.nameColor });
                    } else if (draft.modernConfig?.nameColor) {
                      const { nameColor, ...rest } = draft.modernConfig;
                      update("modernConfig", rest);
                    }
                  }}
                >
                  {/* Visual Swatch representing theme relationship */}
                  <div
                    className="preset-card-preview"
                    style={{ background: theme.background }}
                  >
                    <div
                      className="preset-preview-bar"
                      style={{ background: theme.accent }}
                    />
                    <div
                      className="preset-preview-text-sample"
                      style={{ color: theme.nameColor || theme.text }}
                    >
                      Aa
                    </div>
                    {active && (
                      <div className="preset-active-badge" title="Selected theme">
                        <svg width="8" height="6" viewBox="0 0 10 8" fill="none">
                          <path d="M1 3.8L3.6 6.5L9 1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Text Details */}
                  <div className="preset-card-details">
                    <span className="preset-card-title">{theme.name}</span>
                    <span className="preset-card-desc">{theme.descriptor}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="colour-pickers">
          <CustomColorField
            label="Background"
            colorKey="profileBackground"
            colorValue={draft.profileBackground}
            fallback={activePreset.background}
            onColorChange={handleCustomColorChange}
          />
          <CustomColorField
            label="Accent"
            colorKey="profileAccent"
            colorValue={draft.profileAccent}
            fallback={activePreset.accent}
            onColorChange={handleCustomColorChange}
          />
          <CustomColorField
            label="Text"
            colorKey="profileText"
            colorValue={draft.profileText}
            fallback={activePreset.text}
            onColorChange={handleCustomColorChange}
          />
          <div className="reset-profile-buttons-row">
            <button
              type="button"
              className="reset-profile-colours"
              onClick={handleResetName}
              title={`Reset profile name color to ${activePreset.name} default`}
            >
              Reset Name
            </button>
            <button
              type="button"
              className="reset-profile-colours"
              onClick={handleResetColours}
              title={`Reset colours to ${activePreset.name} defaults`}
            >
              Reset Colours
            </button>
          </div>
          <p className="reset-theme-helper-text">
            Restore defaults for {activePreset.name}.
          </p>
          {currentPreview === "simple" && resolveSimpleProfileTokens(draft).textReadabilityAdjusted && (
            <div
              className="profile-readability-notice"
              style={{
                width: "100%",
                marginTop: "12px",
                padding: "10px 14px",
                borderRadius: "8px",
                background: "rgba(0, 102, 255, 0.08)",
                border: "1px solid rgba(0, 102, 255, 0.25)",
                color: "#93c5fd",
                fontSize: "12.5px",
                lineHeight: 1.45,
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
              }}
            >
              <span style={{ fontSize: "14px" }}>ℹ️</span>
              <span>
                <strong>Readability safeguard active:</strong> Your card text foreground was automatically adjusted to ensure accessible 4.5:1 contrast against your chosen background. Your requested color remains saved.
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="upload-section">
        <div>
          <span className="step">01</span>
          <h3>Logo or photo</h3>
          <p>PNG, JPG, WebP, or GIF, up to 5 MB. Then resize, rotate, and position it.</p>
          <label className="upload-btn">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={uploadingKind === "logo"}
              onChange={(e) => handleFile(e, "logo")}
            />
            {uploadingKind === "logo" ? "Uploading…" : "Select image"}
          </label>
        </div>
        <div className="logo-upload-preview">
          {draft.logo ? (
            <img
              src={resolveMediaUrl(draft.logo)}
              alt="Image preview"
              style={{
                transform: `scale(${((draft.logoZoom || 100) / 100)}) rotate(${draft.logoRotation || 0}deg)`,
                objectPosition: `${draft.logoX || 50}% ${draft.logoY || 50}%`,
              }}
            />
          ) : (
            <span>YOUR<br />IMAGE</span>
          )}
        </div>
      </div>
      {draft.logo && (
        <div className="image-controls">
          <label>
            Size (70px – 200px)
            <input
              type="range"
              min="65"
              max="185"
              value={draft.logoScale || 100}
              onChange={(event) => update("logoScale", Number(event.target.value))}
            />
            <output>
              {resolveAvatarDiameter(draft.logoScale)}px
            </output>
          </label>
          <label>
            Image zoom (100% – 200%)
            <input
              type="range"
              min="100"
              max="200"
              step="1"
              value={draft.logoZoom || 100}
              onChange={(event) => update("logoZoom", Number(event.target.value))}
            />
            <output>{draft.logoZoom || 100}%</output>
          </label>
          <label>
            Rotation
            <input
              type="range"
              min="-180"
              max="180"
              value={draft.logoRotation || 0}
              onChange={(event) => update("logoRotation", Number(event.target.value))}
            />
            <output>{draft.logoRotation || 0}°</output>
          </label>
          <label>
            Horizontal position
            <input
              type="range"
              min="0"
              max="100"
              value={draft.logoX || 50}
              onChange={(event) => update("logoX", Number(event.target.value))}
            />
            <output>{draft.logoX || 50}%</output>
          </label>
          <label>
            Vertical position
            <input
              type="range"
              min="0"
              max="100"
              value={draft.logoY || 50}
              onChange={(event) => update("logoY", Number(event.target.value))}
            />
            <output>{draft.logoY || 50}%</output>
          </label>
          <button
            type="button"
            onClick={() => {
              update("logoScale", 100);
              update("logoZoom", 100);
              update("logoRotation", 0);
              update("logoX", 50);
              update("logoY", 50);
            }}
          >
            Reset image
          </button>
        </div>
      )}

      {/* Design-specific cover crop & controls */}
      {(() => {
        const isSimple = currentPreview === "simple";
        const sc = draft.simpleConfig || {};
        const activeCoverScale = isSimple ? (typeof sc.coverScale === "number" ? sc.coverScale : (draft.coverScale ?? 100)) : (draft.coverScale ?? 100);
        const activeCoverRotation = isSimple ? (typeof sc.coverRotation === "number" ? sc.coverRotation : (draft.coverRotation ?? 0)) : (draft.coverRotation ?? 0);
        const activeCoverX = isSimple ? (typeof sc.coverX === "number" ? sc.coverX : (draft.coverX ?? 50)) : (draft.coverX ?? 50);
        const activeCoverY = isSimple ? (typeof sc.coverY === "number" ? sc.coverY : (draft.coverY ?? 50)) : (draft.coverY ?? 50);

        const updateCrop = (prop: "coverScale" | "coverRotation" | "coverX" | "coverY", val: number) => {
          if (isSimple) {
            update("simpleConfig", {
              ...(draft.simpleConfig || {}),
              [prop]: val,
            });
          } else {
            update(prop, val);
          }
        };

        const resetCrop = () => {
          if (isSimple) {
            update("simpleConfig", {
              ...(draft.simpleConfig || {}),
              coverScale: 100,
              coverRotation: 0,
              coverX: 50,
              coverY: 50,
            });
          } else {
            update("coverScale", 100);
            update("coverRotation", 0);
            update("coverX", 50);
            update("coverY", 50);
          }
        };

        return (
          <>
            <div className="upload-section">
              <div>
                <span className="step">02</span>
                <h3>Cover photo</h3>
                <p>Wide landscape images work best (1600 × 600). PNG, JPG, WebP, or GIF, up to 5 MB.</p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", marginTop: "12px" }}>
                  <label className="upload-btn" style={{ margin: 0 }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={uploadingKind === "cover"}
                      onChange={(e) => handleFile(e, "cover")}
                    />
                    {uploadingKind === "cover" ? "Uploading…" : draft.cover ? "Replace cover photo" : "Select cover photo"}
                  </label>
                  {draft.cover && (
                    <button
                      type="button"
                      className="remove-btn"
                      style={{
                        background: "transparent",
                        border: "1px solid rgba(239, 68, 68, 0.4)",
                        color: "#ef4444",
                        padding: "8px 14px",
                        borderRadius: "8px",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      onClick={() => update("cover", "")}
                    >
                      Remove cover
                    </button>
                  )}
                </div>
              </div>
              <div className="cover-upload-preview">
                {draft.cover ? (
                  <img
                    src={resolveMediaUrl(draft.cover)}
                    alt="Cover preview"
                    style={{
                      transform: `scale(${activeCoverScale / 100}) rotate(${activeCoverRotation}deg)`,
                      objectPosition: `${activeCoverX}% ${activeCoverY}%`,
                    }}
                  />
                ) : (
                  <span>Cover image preview</span>
                )}
              </div>
            </div>
            {draft.cover && (
              <div className="image-controls cover-image-controls">
                <label>
                  Zoom / Scale
                  <input
                    type="range"
                    min="100"
                    max="200"
                    step="1"
                    aria-label="Cover zoom scale"
                    value={activeCoverScale}
                    onChange={(event) => updateCrop("coverScale", Number(event.target.value))}
                    style={{ touchAction: "manipulation" }}
                  />
                  <output>{activeCoverScale}%</output>
                </label>
                <label>
                  Rotation
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    aria-label="Cover rotation"
                    value={activeCoverRotation}
                    onChange={(event) => updateCrop("coverRotation", Number(event.target.value))}
                    style={{ touchAction: "manipulation" }}
                  />
                  <output>{activeCoverRotation}°</output>
                </label>
                <label>
                  Horizontal position
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    aria-label="Cover horizontal position"
                    value={activeCoverX}
                    onChange={(event) => updateCrop("coverX", Number(event.target.value))}
                    style={{ touchAction: "manipulation" }}
                  />
                  <output>{activeCoverX}%</output>
                </label>
                <label>
                  Vertical position
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    aria-label="Cover vertical position"
                    value={activeCoverY}
                    onChange={(event) => updateCrop("coverY", Number(event.target.value))}
                    style={{ touchAction: "manipulation" }}
                  />
                  <output>{activeCoverY}%</output>
                </label>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", width: "100%", marginTop: "4px" }}>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Quick align:</span>
                  <button
                    type="button"
                    style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "6px", background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", cursor: "pointer" }}
                    onClick={() => { updateCrop("coverX", 50); updateCrop("coverY", 0); }}
                  >
                    Top
                  </button>
                  <button
                    type="button"
                    style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "6px", background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", cursor: "pointer" }}
                    onClick={() => { updateCrop("coverX", 50); updateCrop("coverY", 50); }}
                  >
                    Center
                  </button>
                  <button
                    type="button"
                    style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "6px", background: "var(--surface-soft)", border: "1px solid var(--border-color)", color: "var(--text-primary)", cursor: "pointer" }}
                    onClick={() => { updateCrop("coverX", 50); updateCrop("coverY", 100); }}
                  >
                    Bottom
                  </button>
                  <button
                    type="button"
                    style={{ marginLeft: "auto" }}
                    onClick={resetCrop}
                  >
                    Reset cover crop
                  </button>
                </div>
              </div>
            )}
          </>
        );
      })()}
    </>
  );
}



function Field({ label, error, wide, hint, children }: { label: React.ReactNode; error?: string; wide?: boolean; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className={`field ${wide ? "wide" : ""} ${error ? "has-error" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small className="field-hint" style={{ display: "block", marginTop: "6px", fontSize: "12px", color: "var(--foreground-muted, #94a3b8)", lineHeight: "1.4" }}>{hint}</small>}
      {error && <em>{error}</em>}
    </label>
  );
}

function PreviewPanel({
  card,
  onOpen,
  onUpdateThemePreference,
}: {
  card: Card;
  onOpen: (card: Card) => void;
  onUpdateThemePreference?: (pref: "dashboard" | "carbon_platinum" | "black_white" | "white_black") => void;
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrPngUrl, setQrPngUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrDownloading, setQrDownloading] = useState(false);
  const [qrError, setQrError] = useState("");
  const [shareDetailsModalOpen, setShareDetailsModalOpen] = useState(false);
  const qrPngUrlRef = useRef<string | null>(null);
  const [displayHost, setDisplayHost] = useState("3gzappit.com");
  const [previewDevice, setPreviewDevice] = useState<"auto" | "ios" | "android">("auto");

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && typeof window !== "undefined" && window.location?.host) {
      setDisplayHost(window.location.host);
    }
  }, []);

  useEffect(() => {
    setQrOpen(false);
    setQrSvg(null);
    setQrError("");
    setQrPngUrl(null);
    if (qrPngUrlRef.current) {
      URL.revokeObjectURL(qrPngUrlRef.current);
      qrPngUrlRef.current = null;
    }
  }, [card.slug]);

  useEffect(() => {
    return () => {
      if (qrPngUrlRef.current) {
        URL.revokeObjectURL(qrPngUrlRef.current);
        qrPngUrlRef.current = null;
      }
    };
  }, []);

  const openQr = async () => {
    setQrOpen(true);
    if (qrSvg) {
      if (!qrPngUrl) void createPngFromSvg(qrSvg);
      return;
    }
    setQrLoading(true);
    setQrError("");
    try {
      const res = await fetch(`/api/cards/qr?slug=${encodeURIComponent(card.slug)}`);
      if (!res.ok) throw new Error("QR request failed");
      const text = await res.text();
      setQrSvg(text);
      void createPngFromSvg(text);
    } catch {
      setQrError("Could not generate the QR code. Please try again.");
    } finally {
      setQrLoading(false);
    }
  };

  const downloadQr = async () => {
    if (!qrSvg) return;
    if (qrPngUrl) {
      const a = document.createElement("a");
      a.href = qrPngUrl;
      a.download = `mylux-qr-${card.slug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    setQrDownloading(true);
    try {
      const blob = await svgToPngBlob(qrSvg, 1500);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mylux-qr-${card.slug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setQrError("Could not prepare PNG download. Please try again.");
    } finally {
      setQrDownloading(false);
    }
  };

  const downloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mylux-qr-${card.slug}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const createPngFromSvg = async (svg: string) => {
    if (!svg) return;
    setQrDownloading(true);
    try {
      if (qrPngUrlRef.current) {
        URL.revokeObjectURL(qrPngUrlRef.current);
        qrPngUrlRef.current = null;
      }
      const blob = await svgToPngBlob(svg, 1500);
      const url = URL.createObjectURL(blob);
      qrPngUrlRef.current = url;
      setQrPngUrl(url);
    } catch {
      // ignore, allow fallback on click
    } finally {
      setQrDownloading(false);
    }
  };

  const svgToPngBlob = async (svg: string, size: number) => {
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      const image = new window.Image();
      image.crossOrigin = "anonymous";
      const loaded = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Failed to load QR SVG"));
      });
      image.src = svgUrl;
      await loaded;

      const viewBoxMatch = svg.match(/viewBox=["']\d+\s+\d+\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)["']/);
      let naturalWidth = image.naturalWidth || 400;
      let naturalHeight = image.naturalHeight || 460;
      if (viewBoxMatch && viewBoxMatch[1] && viewBoxMatch[2]) {
        naturalWidth = parseFloat(viewBoxMatch[1]);
        naturalHeight = parseFloat(viewBoxMatch[2]);
      }

      const scale = size / Math.max(naturalWidth, naturalHeight);
      const canvasWidth = Math.round(naturalWidth * scale);
      const canvasHeight = Math.round(naturalHeight * scale);

      const canvas = document.createElement("canvas");
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Unable to create canvas context");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.drawImage(image, 0, 0, canvasWidth, canvasHeight);
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Failed to create PNG")), "image/png");
      });
      return pngBlob;
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  return <aside className="preview-panel">
    {qrOpen && (
      <div className="qr-modal-overlay" onClick={() => setQrOpen(false)}>
        <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
          <button className="qr-modal-close" type="button" onClick={() => setQrOpen(false)} aria-label="Close">✕</button>
          <div className="qr-modal-title">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm8-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 13h7v7H3v-7Zm2 2v3h3v-3H5Zm10 0h2v2h-2v-2Zm-2-2h2v2h-2v-2Zm4 0h2v2h-2v-2Zm-2 4h2v2h-2v-2Zm2 0h2v2h-2v-2Zm-4 2h2v2h-2v-2Z" /></svg>
            QR Code
          </div>
          <p className="qr-modal-slug">{displayHost}/{card.slug}</p>
          <div className="qr-modal-img">
            {qrLoading ? <span className="qr-loading">Generating…</span> : qrSvg ? <div dangerouslySetInnerHTML={{ __html: qrSvg }} /> : <span className="qr-loading">{qrError || "QR code unavailable"}</span>}
          </div>
          <div className="qr-modal-actions">
            {qrError ? (
              <button type="button" className="qr-download-btn" onClick={openQr} disabled={qrLoading}>Try again</button>
            ) : (
              <>
                <button type="button" className="qr-download-btn" onClick={downloadQr} disabled={!qrSvg || qrLoading || qrDownloading}>
                  {qrDownloading ? "Downloading…" : "Download PNG"}
                </button>
                <button type="button" className="qr-download-btn svg-btn" onClick={downloadSvg} disabled={!qrSvg || qrLoading}>
                  Download SVG
                </button>
              </>
            )}
            <a className="qr-open-link" href={`/${card.slug}`} target="_blank" rel="noopener noreferrer">Open Card ↗</a>
          </div>
        </div>
      </div>
    )}
    <div className="url-card">
      <div className="url-card-heading">
        <div><span>Your Card URL</span><small>Share your live digital profile</small></div>
        <i aria-label="Card is live">LIVE</i>
      </div>
      <div className="url-card-controls">
        <button className="public-url" type="button" onClick={() => onOpen(card)} title={`Open ${displayHost}/${card.slug}`}>
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1" /></svg>
          <span>{displayHost}/{card.slug}</span>
        </button>
        <div className="url-card-actions">
          <button type="button" className="qr-btn" onClick={openQr} title="Generate QR Code"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden><path fill="currentColor" d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm8-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 13h7v7H3v-7Zm2 2v3h3v-3H5Zm10 0h2v2h-2v-2Zm-2-2h2v2h-2v-2Zm4 0h2v2h-2v-2Zm-2 4h2v2h-2v-2Zm2 0h2v2h-2v-2Zm-4 2h2v2h-2v-2Z" /></svg> QR</button>
          <button className="view-card-link" type="button" onClick={() => onOpen(card)}>View Card <span aria-hidden>↗</span></button>
        </div>
      </div>
    </div>
    <div className="preview-card">
      <div className="preview-title" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
        <span>Card Preview</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            className="zappit-preview-device-toggle"
            role="radiogroup"
            aria-label="Simulated preview device"
            style={{
              display: "inline-flex",
              alignItems: "center",
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              borderRadius: 6,
              padding: 2,
              gap: 2,
            }}
          >
            {(["auto", "ios", "android"] as const).map((mode) => {
              const active = previewDevice === mode;
              const label = mode === "auto" ? "Auto" : mode === "ios" ? "iPhone" : "Android";
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPreviewDevice(mode)}
                  style={{
                    border: "none",
                    borderRadius: 4,
                    padding: "2px 7px",
                    fontSize: 10,
                    fontWeight: active ? 600 : 500,
                    color: active ? "#FFFFFF" : "rgba(255, 255, 255, 0.65)",
                    background: active ? "#0066FF" : "transparent",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    lineHeight: 1.3,
                  }}
                  title={
                    mode === "auto"
                      ? "Use your viewing device (shows dual store icons on desktop)"
                      : `Simulate ${label} device app store tile in preview`
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
          <i>LIVE</i>
        </div>
      </div>
      <div style={{ padding: "8px 0" }}>
        {onUpdateThemePreference && (
          <div className="preview-theme-selector-wrapper" style={{ marginBottom: "14px" }}>
            <ProfileThemeSwitcher
              card={card}
              currentPreference={card.profileThemePreference || "dashboard"}
              onSelectTheme={onUpdateThemePreference}
            />
          </div>
        )}
        {card.profileFormat === "simple" ? (
          <SimpleProfileLayout
            card={card}
            isDashboardPreview
            simulatedDevice={previewDevice}
            onSaveContact={() => alert("Save Contact demo: in live public profile this downloads your .vcf card.")}
            onShareDetails={() => setShareDetailsModalOpen(true)}
            onShare={() => alert("Share demo: in live public profile this opens share options.")}
            onOpenBrochure={card.brochure ? () => alert("Brochure demo: downloads your uploaded brochure file.") : undefined}
          />
        ) : (
          <ModernProfileLayout
            card={card}
            isDashboardPreview
            simulatedDevice={previewDevice}
            onSaveContact={() => alert("Save Contact demo: in live public profile this downloads your .vcf card.")}
            onShareDetails={() => setShareDetailsModalOpen(true)}
            onShare={() => alert("Share demo: in live public profile this opens share options.")}
            onOpenBrochure={card.brochure ? () => alert("Brochure demo: downloads your uploaded brochure file.") : undefined}
          />
        )}
      </div>
      <ShareDetailsModal
        isOpen={shareDetailsModalOpen}
        onClose={() => setShareDetailsModalOpen(false)}
        slug={card.slug}
        recipientName={card.name}
      />
    </div>
  </aside>;
}

function GenericProfileSectionManager({
  cardId,
  section,
  title,
  icon,
  mediaKind,
}: {
  cardId?: string;
  section: string;
  title: string;
  icon: string;
  mediaKind: string;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saveError, setSaveError] = useState("");

  const loadItems = async () => {
    if (!cardId || !/^[0-9a-f-]{36}$/i.test(cardId)) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/cards/profile-sections/${section}?cardId=${encodeURIComponent(cardId)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, [cardId, section]);

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetField: string) => {
    const file = e.target.files?.[0];
    if (!file || !editingItem) return;

    if (file.size > 10 * 1024 * 1024) {
      setSaveError("File must be 10 MB or smaller.");
      return;
    }

    setUploadingMedia(true);
    setSaveError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", mediaKind);

      const res = await fetch("/api/media", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setEditingItem({ ...editingItem, [targetField]: data.url });
      } else {
        setSaveError(data.message || "Media upload failed.");
      }
    } catch {
      setSaveError("Upload network error.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || saving) return;

    setSaving(true);
    setSaveError("");

    try {
      const isNew = !editingItem.id;
      const url = `/api/cards/profile-sections/${section}`;
      const method = isNew ? "POST" : "PUT";

      const payload = {
        ...editingItem,
        cardId,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditingItem(null);
        await loadItems();
      } else {
        setSaveError(data.message || `Failed to save item in ${section}.`);
      }
    } catch {
      setSaveError("Network error while saving item.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (item: any) => {
    try {
      const newStatus = !item.enabled;
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, enabled: newStatus } : i)));

      const res = await fetch(`/api/cards/profile-sections/${section}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, enabled: newStatus }),
      });

      if (!res.ok) await loadItems();
    } catch {
      await loadItems();
    }
  };

  const handleMoveItem = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const reordered = [...items];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;

    setItems(reordered);

    try {
      await fetch(`/api/cards/profile-sections/${section}/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId,
          itemIds: reordered.map((i) => i.id),
        }),
      });
    } catch {
      await loadItems();
    }
  };

  const handleDelete = async () => {
    if (!deleteId || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/cards/profile-sections/${section}?id=${encodeURIComponent(deleteId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteId(null);
        await loadItems();
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const getItemTitle = (item: any) => item.name || item.title || item.label || "Item";

  return (
    <div className="mode-settings-block">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 10 }}>
        <div className="mode-settings-title" style={{ margin: 0 }}>
          {icon} {title} ({items.length})
        </div>
        <button
          type="button"
          className="asset-btn-primary"
          onClick={() => {
            setSaveError("");
            setEditingItem({ enabled: true });
          }}
        >
          + ADD {section.replace(/-/g, " ").toUpperCase().slice(0, -1)}
        </button>
      </div>

      {items.length === 0 && !editingItem && !loading && (
        <div style={{ padding: 18, background: "rgba(255,255,255,0.03)", borderRadius: 10, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
          No entries added yet in {title}. Click the add button above to create one.
        </div>
      )}

      {items.length > 0 && (
        <div className="asset-card-list">
          {items.map((item, idx) => (
            <div key={item.id} className="asset-item-card" style={{ opacity: item.enabled ? 1 : 0.6 }}>
              <div className="asset-item-info">
                <div className="asset-item-title">
                  {icon} {getItemTitle(item)}
                </div>
                <div className="asset-item-sub">
                  {item.category || item.provider || item.organization || item.issuer || item.description || ""}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, color: item.enabled ? "#2ecc71" : "rgba(255,255,255,0.4)", fontWeight: 700 }}>
                    {item.enabled ? "ON" : "OFF"}
                  </span>
                  <div
                    className={`mylux-toggle-switch ${item.enabled !== false ? "active" : ""}`}
                    onClick={() => handleToggleVisibility(item)}
                    style={{ cursor: "pointer", transform: "scale(0.85)" }}
                  >
                    <div className="mylux-toggle-knob" />
                  </div>
                </div>

                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.3 : 1 }}
                    onClick={() => handleMoveItem(idx, "up")}
                    disabled={idx === 0}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, cursor: idx === items.length - 1 ? "not-allowed" : "pointer", opacity: idx === items.length - 1 ? 0.3 : 1 }}
                    onClick={() => handleMoveItem(idx, "down")}
                    disabled={idx === items.length - 1}
                  >
                    ▼
                  </button>
                </div>

                <div className="asset-item-actions">
                  <button type="button" className="edit-btn" onClick={() => { setSaveError(""); setEditingItem(item); }}>Edit</button>
                  <button type="button" className="delete-btn" onClick={() => setDeleteId(item.id)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── ADD / EDIT ITEM MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={editingItem?.id ? `Edit ${title}` : `Add ${title}`}
        subtitle={`Configure item details for your public profile.`}
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setEditingItem(null)} disabled={saving || uploadingMedia}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-submit" onClick={handleSave} disabled={saving || uploadingMedia}>
              {saving ? "Saving..." : "Save Item"}
            </button>
          </>
        }
      >
        {editingItem && (
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {saveError && (
              <div style={{ background: "rgba(231,76,60,0.15)", border: "1px solid #e74c3c", color: "#e74c3c", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>
                ⚠️ {saveError}
              </div>
            )}

            {/* Dynamic fields based on section */}
            {section === "services" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">SERVICE NAME *</label>
                  <input type="text" className="mylux-input" value={editingItem.name || ""} onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })} placeholder="e.g. Executive Consultation" required />
                </div>
                <div className="mylux-form-grid-2">
                  <div className="mylux-field">
                    <label className="mylux-field-label">PRICE</label>
                    <input type="text" className="mylux-input" value={editingItem.price || ""} onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })} placeholder="e.g. 1500" />
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">CURRENCY</label>
                    <select className="mylux-select" value={editingItem.currency || "INR"} onChange={(e) => setEditingItem({ ...editingItem, currency: e.target.value })}>
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">DESCRIPTION</label>
                  <textarea className="mylux-textarea" value={editingItem.description || ""} onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })} placeholder="Service description..." rows={3} />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">CTA BUTTON LABEL &amp; LINK</label>
                  <div style={{ display: "flex", gap: 10 }}>
                    <input type="text" className="mylux-input" style={{ width: 140 }} value={editingItem.ctaLabel || ""} onChange={(e) => setEditingItem({ ...editingItem, ctaLabel: e.target.value })} placeholder="Book Now" />
                    <input type="text" className="mylux-input" style={{ flex: 1 }} value={editingItem.ctaUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, ctaUrl: e.target.value })} placeholder="https://wa.me/91..." />
                  </div>
                </div>
              </>
            )}

            {section === "portfolio" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">PROJECT TITLE *</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="e.g. E-Commerce Redesign" required />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">CATEGORY / TECH</label>
                  <input type="text" className="mylux-input" value={editingItem.category || ""} onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })} placeholder="e.g. Web Development" />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">DESCRIPTION</label>
                  <textarea className="mylux-textarea" value={editingItem.description || ""} onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })} placeholder="Project overview..." rows={3} />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">PROJECT URL</label>
                  <input type="text" className="mylux-input" value={editingItem.projectUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, projectUrl: e.target.value })} placeholder="https://example.com/project" />
                </div>
              </>
            )}

            {section === "gallery" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">PHOTO TITLE / CAPTION</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="Photo title..." />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">IMAGE FILE OR URL *</label>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <input type="text" className="mylux-input" style={{ flex: 1 }} value={editingItem.imageUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })} placeholder="https://..." required />
                    <label style={{ background: "var(--accent-blue-soft, #14263A)", border: "1px solid rgba(22, 139, 255, 0.35)", color: "var(--accent-blue, #168BFF)", padding: "8px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                      Upload
                      <input type="file" accept="image/*" onChange={(e) => handleMediaUpload(e, "imageUrl")} style={{ display: "none" }} />
                    </label>
                  </div>
                </div>
              </>
            )}

            {section === "videos" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">VIDEO TITLE *</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="e.g. Product Demo 2026" required />
                </div>
                <div className="mylux-form-grid-2">
                  <div className="mylux-field">
                    <label className="mylux-field-label">PROVIDER</label>
                    <select className="mylux-select" value={editingItem.provider || "YouTube"} onChange={(e) => setEditingItem({ ...editingItem, provider: e.target.value })}>
                      <option value="YouTube">YouTube</option>
                      <option value="Vimeo">Vimeo</option>
                      <option value="Direct">Direct Link</option>
                    </select>
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">YOUTUBE EMBED ID</label>
                    <input type="text" className="mylux-input" value={editingItem.embedId || ""} onChange={(e) => setEditingItem({ ...editingItem, embedId: e.target.value })} placeholder="e.g. dQw4w9WgXcQ" />
                  </div>
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">VIDEO URL</label>
                  <input type="text" className="mylux-input" value={editingItem.videoUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
                </div>
              </>
            )}

            {section === "payment-links" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">PAYMENT LABEL *</label>
                  <input type="text" className="mylux-input" value={editingItem.label || ""} onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })} placeholder="e.g. Pay via GPay / UPI" required />
                </div>
                <div className="mylux-form-grid-2">
                  <div className="mylux-field">
                    <label className="mylux-field-label">UPI ID</label>
                    <input type="text" className="mylux-input" value={editingItem.upiId || ""} onChange={(e) => setEditingItem({ ...editingItem, upiId: e.target.value })} placeholder="user@upi" />
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">PAYMENT URL</label>
                    <input type="text" className="mylux-input" value={editingItem.payUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, payUrl: e.target.value })} placeholder="https://pay.gpay.app/..." />
                  </div>
                </div>
              </>
            )}

            {section === "documents" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">DOCUMENT TITLE *</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="e.g. Company Deck 2026.pdf" required />
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">FILE ATTACHMENT OR URL *</label>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <input type="text" className="mylux-input" style={{ flex: 1 }} value={editingItem.fileUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, fileUrl: e.target.value })} placeholder="https://..." required />
                    <label style={{ background: "var(--accent-blue-soft, #14263A)", border: "1px solid rgba(22, 139, 255, 0.35)", color: "var(--accent-blue, #168BFF)", padding: "8px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                      Upload PDF
                      <input type="file" accept="application/pdf" onChange={(e) => handleMediaUpload(e, "fileUrl")} style={{ display: "none" }} />
                    </label>
                  </div>
                </div>
              </>
            )}

            {section === "achievements" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">ACHIEVEMENT TITLE *</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="e.g. Entrepreneur of the Year" required />
                </div>
                <div className="mylux-form-grid-2">
                  <div className="mylux-field">
                    <label className="mylux-field-label">ORGANIZATION / AWARDING BODY</label>
                    <input type="text" className="mylux-input" value={editingItem.organization || ""} onChange={(e) => setEditingItem({ ...editingItem, organization: e.target.value })} placeholder="e.g. Forbes" />
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">DATE / YEAR</label>
                    <input type="text" className="mylux-input" value={editingItem.achievementDate || ""} onChange={(e) => setEditingItem({ ...editingItem, achievementDate: e.target.value })} placeholder="e.g. 2025" />
                  </div>
                </div>
              </>
            )}

            {section === "certifications" && (
              <>
                <div className="mylux-field">
                  <label className="mylux-field-label">CERTIFICATION TITLE *</label>
                  <input type="text" className="mylux-input" value={editingItem.title || ""} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} placeholder="e.g. AWS Certified Solutions Architect" required />
                </div>
                <div className="mylux-form-grid-2">
                  <div className="mylux-field">
                    <label className="mylux-field-label">ISSUING ORGANIZATION</label>
                    <input type="text" className="mylux-input" value={editingItem.issuer || ""} onChange={(e) => setEditingItem({ ...editingItem, issuer: e.target.value })} placeholder="e.g. Amazon Web Services" />
                  </div>
                  <div className="mylux-field">
                    <label className="mylux-field-label">ISSUE DATE</label>
                    <input type="text" className="mylux-input" value={editingItem.issueDate || ""} onChange={(e) => setEditingItem({ ...editingItem, issueDate: e.target.value })} placeholder="e.g. Jan 2026" />
                  </div>
                </div>
                <div className="mylux-field">
                  <label className="mylux-field-label">CREDENTIAL VERIFICATION URL</label>
                  <input type="text" className="mylux-input" value={editingItem.credentialUrl || ""} onChange={(e) => setEditingItem({ ...editingItem, credentialUrl: e.target.value })} placeholder="https://credly.com/..." />
                </div>
              </>
            )}

            {/* Item Visibility Toggle */}
            <div className="mylux-toggle-row">
              <div>
                <div className="mylux-radio-label-text">Item Visibility</div>
                <div className="mylux-radio-subtext">Control whether this item is publicly visible.</div>
              </div>
              <div
                className={`mylux-toggle-switch ${editingItem.enabled !== false ? "active" : ""}`}
                onClick={() => setEditingItem({ ...editingItem, enabled: editingItem.enabled === false })}
              >
                <div className="mylux-toggle-knob" />
              </div>
            </div>
          </form>
        )}
      </MyLuxModal>

      {/* ── DELETE MODAL ── */}
      <MyLuxModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title={`Delete Item Permanently?`}
        subtitle="Are you sure you want to delete this item? This action cannot be undone."
        footer={
          <>
            <button type="button" className="mylux-btn-cancel" onClick={() => setDeleteId(null)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="mylux-btn-danger" onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting..." : "Delete Permanently"}
            </button>
          </>
        }
      >
        <div style={{ padding: "12px 16px", background: "rgba(231,76,60,0.1)", border: "1px solid rgba(231,76,60,0.3)", borderRadius: 10, color: "#fff" }}>
          Confirm deletion of this item.
        </div>
      </MyLuxModal>
    </div>
  );
}
