"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Plus,
  Download,
  Upload,
  Star,
  Phone,
  MessageSquare,
  ArrowUpDown,
  MoreVertical,
  Eye,
  Edit2,
  Trash2,
  Users,
  Calendar,
  SlidersHorizontal,
  TrendingUp,
  Search,
  RotateCcw,
  CheckSquare,
  Columns,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Layers,
  IndianRupee,
  X,
  Check
} from "lucide-react";
import Sparkline from "./Sparkline";
import AddLeadDrawer from "./AddLeadDrawer";
import LeadDetailsDrawer from "./LeadDetailsDrawer";
import LeadIdentityBlock from "./LeadIdentityBlock";
import LeadSourceBadge from "./LeadSourceBadge";
import LeadExportModal from "./LeadExportModal";
import ImportLeadsModal from "./ImportLeadsModal";
import LeadContactCardDrawer from "./LeadContactCardDrawer";
import "../../app/dashboard/leads/leads.css";
import { exportLeadContact, showToastNotification } from "@/lib/contactExport";
import { normalizePhoneNumber } from "@/lib/phone";
import { useDashboardEntrance, getCardEntranceDelay } from "@/lib/dashboardMotion";
import { formatFollowUpReadable } from "@/lib/leadFollowUpFormat";

interface LeadsWorkspaceProps {
  identity: { id: string; name: string | null; email: string; role: string };
}

function LeadsWorkspaceContent({ identity }: LeadsWorkspaceProps) {
  const { shouldAnimateEntrance } = useDashboardEntrance(true);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [kpis, setKpis] = useState<{
    openPipeline: number;
    wonLeads: number;
    dueToday: number;
    expectedRevenue: number;
    series?: {
      totalLeads?: any[];
      openPipeline?: any[];
      dueToday?: any[];
      expectedRevenue?: any[];
    };
  }>({ openPipeline: 0, wonLeads: 0, dueToday: 0, expectedRevenue: 0 });

  // Sorting & Pagination States (URL sync initialized)
  const [page, setPage] = useState<number>(() => {
    const p = parseInt(searchParams.get("page") || "1", 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });
  const [pageSize, setPageSize] = useState<number>(() => {
    const ps = parseInt(searchParams.get("pageSize") || searchParams.get("limit") || "10", 10);
    return isNaN(ps) || ps < 1 ? 10 : Math.min(100, ps);
  });
  const [sortBy, setSortBy] = useState<string>(searchParams.get("sortBy") || "created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">((searchParams.get("sortOrder") as "asc" | "desc") || "desc");

  // Filter States
  const [showFilters, setShowFilters] = useState(false);
  const initialQ = searchParams.get("q") || searchParams.get("search") || "";
  const [searchInput, setSearchInput] = useState<string>(initialQ);
  const [searchQuery, setSearchQuery] = useState<string>(initialQ);
  const [stageFilter, setStageFilter] = useState<string>(searchParams.get("stage") || "");
  const [userFilter, setUserFilter] = useState<string>(searchParams.get("userId") || searchParams.get("user") || "");
  const [sourceFilter, setSourceFilter] = useState<string>(searchParams.get("source") || "");
  const [officeFilter, setOfficeFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get("status") || "");
  const [scopeFilter, setScopeFilter] = useState<string>(searchParams.get("scope") || "all");
  const [startDate, setStartDate] = useState<string>(searchParams.get("startDate") || "");
  const [endDate, setEndDate] = useState<string>(searchParams.get("endDate") || "");
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);

  // Quick Lead Views
  const [quickView, setQuickView] = useState<string>(searchParams.get("quickView") || "all");
  const [quickViewCounts, setQuickViewCounts] = useState<{
    all: number;
    overdue: number;
    dueToday: number;
    noFollowup: number;
  }>({ all: 0, overdue: 0, dueToday: 0, noFollowup: 0 });

  // Column Visibility & Density Preferences
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [visibleColumns, setVisibleColumns] = useState<{
    nextFollowUp: boolean;
    assignedTo: boolean;
    stage: boolean;
    source: boolean;
    lastRemark: boolean;
    totalAmount: boolean;
    advanceAmount: boolean;
  }>({
    nextFollowUp: true,
    assignedTo: true,
    stage: true,
    source: true,
    lastRemark: true,
    totalAmount: true,
    advanceAmount: true,
  });
  const [columnsDropdownOpen, setColumnsDropdownOpen] = useState(false);
  const columnsDropdownRef = useRef<HTMLDivElement>(null);

  // Dynamic filter options populated from server dataset
  const [availableAssignees, setAvailableAssignees] = useState<{ id: string; name: string }[]>([]);
  const [availableSources, setAvailableSources] = useState<string[]>([]);

  // Pagination Metadata
  const [totalPages, setTotalPages] = useState<number>(1);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);
  const [hasPreviousPage, setHasPreviousPage] = useState<boolean>(false);
  const [startRecord, setStartRecord] = useState<number>(0);
  const [endRecord, setEndRecord] = useState<number>(0);

  const requestIdRef = useRef(0);

  // UI Selection State
  const [selectMode, setSelectMode] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Record<string, boolean>>({});

  // Drawers & Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(
    searchParams.get("import") === "1" || searchParams.get("action") === "import"
  );
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const [selectedExportFormat, setSelectedExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  const [editingLead, setEditingLead] = useState<any | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(searchParams.get("leadId") || null);
  const [selectedFollowUpId, setSelectedFollowUpId] = useState<string | null>(searchParams.get("followUpId") || null);
  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(searchParams.get("notificationId") || null);
  const [openWithSchedule, setOpenWithSchedule] = useState(false);
  const [contactSheetLead, setContactSheetLead] = useState<any | null>(null);
  const [starredLeads, setStarredLeads] = useState<Record<string, boolean>>({});
  const [actionMenuTarget, setActionMenuTarget] = useState<{ lead: any; top: number; left: number } | null>(null);

  // Notice when created lead is hidden by active filters
  const [filterNotice, setFilterNotice] = useState<{
    show: boolean;
    leadId: string;
    leadName: string;
  } | null>(null);
  const [highlightedLeadId, setHighlightedLeadId] = useState<string | null>(null);

  // Load saved preferences on mount
  useEffect(() => {
    try {
      const savedDensity = localStorage.getItem(`zappit_crm_density_${identity.id}`);
      if (savedDensity === "comfortable" || savedDensity === "compact") {
        setDensity(savedDensity);
      }
      const savedCols = localStorage.getItem(`zappit_crm_cols_${identity.id}`);
      if (savedCols) {
        const parsed = JSON.parse(savedCols);
        setVisibleColumns((prev) => ({ ...prev, ...parsed }));
      }
    } catch (e) {
      // silent
    }
  }, [identity.id]);

  const handleToggleColumn = (colKey: keyof typeof visibleColumns) => {
    setVisibleColumns((prev) => {
      const updated = { ...prev, [colKey]: !prev[colKey] };
      try {
        localStorage.setItem(`zappit_crm_cols_${identity.id}`, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const handleToggleDensity = () => {
    const nextDensity = density === "comfortable" ? "compact" : "comfortable";
    setDensity(nextDensity);
    try {
      localStorage.setItem(`zappit_crm_density_${identity.id}`, nextDensity);
    } catch (e) {}
  };

  // Outside click & Escape listener for Export and Columns Dropdown Menus
  useEffect(() => {
    if (!exportDropdownOpen && !columnsDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setExportDropdownOpen(false);
      }
      if (columnsDropdownRef.current && !columnsDropdownRef.current.contains(e.target as Node)) {
        setColumnsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExportDropdownOpen(false);
        setColumnsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportDropdownOpen, columnsDropdownOpen]);

  // Helper to sync state changes to URL query parameters
  const updateUrl = useCallback(
    (updates: Record<string, string | number | null | undefined>) => {
      const current = new URLSearchParams(Array.from(searchParams.entries()));

      Object.entries(updates).forEach(([key, val]) => {
        if (
          val === undefined ||
          val === null ||
          val === "" ||
          (key === "page" && val === 1) ||
          (key === "pageSize" && val === 10) ||
          (key === "scope" && val === "all") ||
          (key === "quickView" && val === "all")
        ) {
          current.delete(key);
        } else {
          current.set(key, String(val));
        }
      });

      const search = current.toString();
      const query = search ? `?${search}` : "";
      router.push(`${pathname}${query}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  // Debounce searchInput (300ms) to trigger server query and URL sync
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== searchQuery) {
        setSearchQuery(searchInput);
        setPage(1);
        updateUrl({ q: searchInput || null, page: 1 });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, updateUrl]);

  // Sync state when searchParams change (e.g. browser Back / Forward navigation)
  useEffect(() => {
    const p = parseInt(searchParams.get("page") || "1", 10);
    const ps = parseInt(searchParams.get("pageSize") || searchParams.get("limit") || "10", 10);
    const q = searchParams.get("q") || searchParams.get("search") || "";
    const stage = searchParams.get("stage") || "";
    const user = searchParams.get("userId") || searchParams.get("user") || "";
    const source = searchParams.get("source") || "";
    const status = searchParams.get("status") || "";
    const scope = searchParams.get("scope") || "all";
    const sDate = searchParams.get("startDate") || "";
    const eDate = searchParams.get("endDate") || "";
    const sBy = searchParams.get("sortBy") || "created_at";
    const sOrder = (searchParams.get("sortOrder") as "asc" | "desc") || "desc";

    setPage(isNaN(p) || p < 1 ? 1 : p);
    setPageSize(isNaN(ps) || ps < 1 ? 10 : Math.min(100, ps));
    setSearchInput(q);
    setSearchQuery(q);
    setStageFilter(stage);
    setUserFilter(user);
    setSourceFilter(source);
    setStatusFilter(status);
    setScopeFilter(scope);
    setStartDate(sDate);
    setEndDate(eDate);
    setSortBy(sBy);
    setSortOrder(sOrder);
    const qv = searchParams.get("quickView") || "all";
    setQuickView(qv);
    const paramLeadId = searchParams.get("leadId");
    const paramFollowUpId = searchParams.get("followUpId");
    const paramNotificationId = searchParams.get("notificationId");
    setSelectedLeadId(paramLeadId || null);
    setSelectedFollowUpId(paramFollowUpId || null);
    setSelectedNotificationId(paramNotificationId || null);
  }, [searchParams]);

  // Open lead with optional follow-up and URL sync
  const handleOpenLead = useCallback(
    (leadId: string, followUpId?: string | null, shouldSchedule: boolean = false) => {
      setSelectedLeadId(leadId);
      setSelectedFollowUpId(followUpId || null);
      setSelectedNotificationId(null);
      setOpenWithSchedule(Boolean(shouldSchedule));
      updateUrl({ leadId, followUpId: followUpId || null, notificationId: null });
    },
    [updateUrl]
  );

  // Server-side lead fetching with race-condition identity check
  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const currentRequestId = ++requestIdRef.current;

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        limit: pageSize.toString(),
        sortBy,
        sortOrder,
      });

      if (searchQuery) params.append("q", searchQuery);
      if (stageFilter) params.append("stage", stageFilter);
      if (userFilter && userFilter !== "all") params.append("userId", userFilter === "me" ? identity.id : userFilter);
      if (sourceFilter) params.append("source", sourceFilter);
      if (statusFilter) params.append("status", statusFilter);
      if (scopeFilter && scopeFilter !== "all") params.append("scope", scopeFilter);
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);
      if (quickView && quickView !== "all") params.append("quickView", quickView);

      if (startDate && endDate && startDate > endDate) {
        setDateRangeError("From date cannot be after To date.");
        setLoading(false);
        return;
      } else {
        setDateRangeError(null);
      }

      const res = await fetch(`/api/leads/search?${params.toString()}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.details || errorData.message || errorData.error || "Unable to load leads");
      }
      const data = await res.json();

      // Prevent race conditions: ignore response if a newer request was dispatched
      if (currentRequestId !== requestIdRef.current) return;

      const fetchedLeads = data.leads || [];
      const totalCount = data.pagination?.total ?? data.total ?? fetchedLeads.length;
      const fetchedPage = data.pagination?.page ?? page;
      const fetchedPageSize = data.pagination?.pageSize ?? pageSize;
      const computedTotalPages = data.pagination?.totalPages ?? (totalCount === 0 ? 1 : Math.ceil(totalCount / fetchedPageSize));

      setLeads(fetchedLeads);
      setTotal(totalCount);
      setTotalPages(computedTotalPages);
      setHasNextPage(data.pagination?.hasNextPage ?? (fetchedPage < computedTotalPages));
      setHasPreviousPage(data.pagination?.hasPreviousPage ?? (fetchedPage > 1));

      const compStart = totalCount === 0 ? 0 : data.pagination?.start ?? ((fetchedPage - 1) * fetchedPageSize + 1);
      const compEnd = totalCount === 0 ? 0 : data.pagination?.end ?? Math.min(fetchedPage * fetchedPageSize, totalCount);
      setStartRecord(compStart);
      setEndRecord(compEnd);

      if (fetchedPage !== page) {
        setPage(fetchedPage);
      }

      if (data.filterOptions) {
        if (Array.isArray(data.filterOptions.assignees)) {
          setAvailableAssignees(data.filterOptions.assignees);
        }
        if (Array.isArray(data.filterOptions.sources)) {
          setAvailableSources(data.filterOptions.sources);
        }
      }

      if (data.quickViewCounts) {
        setQuickViewCounts(data.quickViewCounts);
      }

      if (data.kpis) {
        setKpis({
          openPipeline: data.kpis.openPipeline || 0,
          wonLeads: data.kpis.wonLeads || 0,
          dueToday: data.kpis.dueToday || 0,
          expectedRevenue: data.openPipelineValue ?? (data.kpis.expectedRevenue || 0),
          series: data.kpis.series,
        });
      }
    } catch (error: any) {
      if (currentRequestId !== requestIdRef.current) return;
      console.error("Error fetching leads:", error);
      setFetchError(error.message || "Unable to load leads");
      setLeads([]);
      setTotal(0);
      setTotalPages(1);
      setStartRecord(0);
      setEndRecord(0);
      setHasNextPage(false);
      setHasPreviousPage(false);
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, pageSize, sortBy, sortOrder, searchQuery, stageFilter, userFilter, sourceFilter, statusFilter, scopeFilter, startDate, endDate, quickView, identity.id]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Server-side leads dataset
  const displayedLeads = leads;

  // Expected Revenue / Pipeline Value Calculation
  const expectedRevenue = useMemo(() => {
    if (kpis.expectedRevenue && kpis.expectedRevenue > 0) return kpis.expectedRevenue;
    return leads.reduce((acc, l) => acc + (Number(l.totalAmount) || 0), 0);
  }, [kpis.expectedRevenue, leads]);

  // Action Handlers (with mandatory page reset to 1 on filter/search/sort/pageSize change)
  const handleSearchChange = (val: string) => {
    setSearchInput(val);
  };

  const handleStageChange = (val: string) => {
    setStageFilter(val);
    setPage(1);
    updateUrl({ stage: val, page: 1 });
  };

  const handleUserChange = (val: string) => {
    setUserFilter(val);
    setPage(1);
    updateUrl({ userId: val, page: 1 });
  };

  const handleSourceChange = (val: string) => {
    setSourceFilter(val);
    setPage(1);
    updateUrl({ source: val, page: 1 });
  };

  const handleStatusChange = (val: string) => {
    setStatusFilter(val);
    setPage(1);
    updateUrl({ status: val, page: 1 });
  };

  const handleScopeChange = (val: string) => {
    setScopeFilter(val);
    setPage(1);
    updateUrl({ scope: val, page: 1 });
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (val && endDate && val > endDate) {
      setDateRangeError("From date cannot be after To date.");
      return;
    }
    setDateRangeError(null);
    setPage(1);
    updateUrl({ startDate: val || null, page: 1 });
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    if (startDate && val && startDate > val) {
      setDateRangeError("From date cannot be after To date.");
      return;
    }
    setDateRangeError(null);
    setPage(1);
    updateUrl({ endDate: val || null, page: 1 });
  };

  const handleQuickViewChange = (view: string) => {
    setQuickView(view);
    setPage(1);
    updateUrl({ quickView: view === "all" ? null : view, page: 1 });
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setPage(1);
    updateUrl({ pageSize: newSize, page: 1 });
  };

  const handleSortChange = (col: string) => {
    let newOrder: "asc" | "desc" = "asc";
    if (sortBy === col) {
      newOrder = sortOrder === "asc" ? "desc" : "asc";
    }
    setSortBy(col);
    setSortOrder(newOrder);
    setPage(1);
    updateUrl({ sortBy: col, sortOrder: newOrder, page: 1 });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || loading) return;
    setPage(newPage);
    updateUrl({ page: newPage });
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
    stageFilter ||
    (userFilter && userFilter !== "all") ||
    sourceFilter ||
    statusFilter ||
    (scopeFilter && scopeFilter !== "all") ||
    startDate ||
    endDate ||
    (quickView && quickView !== "all")
  );

  const handleResetFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setStageFilter("");
    setUserFilter("");
    setSourceFilter("");
    setOfficeFilter("");
    setStatusFilter("");
    setScopeFilter("all");
    setStartDate("");
    setEndDate("");
    setDateRangeError(null);
    setQuickView("all");
    setPage(1);
    updateUrl({
      q: null,
      stage: null,
      userId: null,
      source: null,
      office: null,
      status: null,
      scope: null,
      startDate: null,
      endDate: null,
      quickView: null,
      page: 1,
    });
  };

  const doesLeadMatchCurrentFilters = useCallback(
    (lead: any): boolean => {
      if (!lead) return true;

      // 1. Stage filter
      if (stageFilter && stageFilter !== "") {
        const leadStage = (lead.stage || lead.status || "").toUpperCase();
        if (leadStage !== stageFilter.toUpperCase()) return false;
      }

      // 2. Assignee / user filter
      if (userFilter && userFilter !== "all" && userFilter !== "") {
        const targetUser = userFilter === "me" ? identity.id : userFilter;
        if (lead.assignedUserId !== targetUser && lead.assigned_user_id !== targetUser) return false;
      }

      // 3. Search query
      if (searchQuery && searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase().trim();
        const name = (lead.name || "").toLowerCase();
        const email = (lead.email || "").toLowerCase();
        const phone = (lead.contactNumber || lead.phone || "").toLowerCase();
        const company = (lead.companyName || lead.company || "").toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !phone.includes(q) && !company.includes(q)) {
          return false;
        }
      }

      // 4. Source filter
      if (sourceFilter && sourceFilter !== "") {
        const src = (lead.source || "").toLowerCase();
        if (!src.includes(sourceFilter.toLowerCase())) return false;
      }

      // 5. Status filter (active vs closed)
      if (statusFilter && statusFilter !== "") {
        const leadStage = (lead.stage || lead.status || "").toUpperCase();
        const isClosed = ["WON", "LOST", "CLOSED"].includes(leadStage);
        if (statusFilter === "active" && isClosed) return false;
        if (statusFilter === "closed" && !isClosed) return false;
      }

      // 6. Date filters
      if (startDate && startDate !== "") {
        const leadDate = new Date(lead.createdAt || lead.created_at || Date.now());
        const start = new Date(`${startDate}T00:00:00.000Z`);
        if (leadDate < start) return false;
      }
      if (endDate && endDate !== "") {
        const leadDate = new Date(lead.createdAt || lead.created_at || Date.now());
        const end = new Date(`${endDate}T23:59:59.999Z`);
        if (leadDate > end) return false;
      }

      return true;
    },
    [stageFilter, userFilter, searchQuery, sourceFilter, statusFilter, startDate, endDate, identity.id]
  );

  const toggleStar = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setStarredLeads((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSelectLead = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSelectedLeadIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };



  const handleDeleteLead = async (leadId: string) => {
    if (!confirm("Are you sure you want to delete this lead?")) return;
    try {
      await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      if (leads.length === 1 && page > 1) {
        const targetPage = page - 1;
        setPage(targetPage);
        updateUrl({ page: targetPage });
      } else {
        fetchLeads();
      }
    } catch (err) {
      console.error("Failed to delete lead", err);
    }
  };

  const handleOpenActionMenu = (e: React.MouseEvent<HTMLButtonElement>, lead: any) => {
    e.stopPropagation();
    if (actionMenuTarget && actionMenuTarget.lead.id === lead.id) {
      setActionMenuTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 216;
    const menuHeight = 145;

    let top = rect.bottom + 6;
    let left = rect.right - menuWidth;

    if (top + menuHeight > window.innerHeight - 12) {
      top = rect.top - menuHeight - 6;
    }
    if (left < 12) {
      left = 12;
    }

    setActionMenuTarget({ lead, top, left });
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val);
  };

  const getStageBadgeClass = (stage?: string) => {
    const st = (stage || "").toUpperCase().trim();
    if (st === "WON" || st === "CLOSED_WON" || st === "CONVERTED") return "badge-stage-emerald";
    if (st === "PROPOSAL" || st === "INTERESTED") return "badge-stage-purple";
    if (st === "NEW" || st === "QUALIFIED") return "badge-stage-blue";
    if (st === "FOLLOW_UP" || st === "CONTACTED" || st === "MEETING_SCHEDULED" || st === "ACTIVE") return "badge-stage-amber";
    if (st === "LOST" || st === "CLOSED_LOST" || st === "INACTIVE") return "badge-stage-red";
    return "badge-stage-blue";
  };

  // If Import Workspace is active, render it inline in the dashboard content area
  if (isImportOpen) {
    return (
      <div className="leads-page-container flex flex-col min-h-screen w-full max-w-none">
        <ImportLeadsModal
          isOpen={isImportOpen}
          onClose={() => setIsImportOpen(false)}
          onSuccessRefresh={() => {
            setIsImportOpen(false);
            fetchLeads();
          }}
          inline={true}
        />
      </div>
    );
  }

  return (
    <div className="leads-page-container flex flex-col min-h-screen w-full max-w-none gap-6">

      {/* 1. Header: Badge, Title, Count & Control Actions */}
      <div className={`flex flex-col ${shouldAnimateEntrance ? "dash-entrance-header" : ""}`}>
        {/* Row 1: PIPELINE CONTROL ROOM Badge */}
        <div className="mb-3.5">
          <span className="crm-badge-control-room">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            <span>PIPELINE CONTROL ROOM</span>
          </span>
        </div>

        {/* Row 2: Title/Count on Left, Action Groups on Right */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="crm-header-title">{scopeFilter === "mine" || scopeFilter === "created" || userFilter === "me" || userFilter === identity.id ? "Leads I Created" : "All Leads"}</h1>
            <span className="crm-header-count-pill">
              Total Count: <strong className="ml-1.5 text-[var(--text-primary,#0F172A)]">{total}</strong>
            </span>
          </div>

          {/* Control Actions Row Grouped Logically */}
          <div className="flex items-center gap-4 flex-wrap">
            {/* Action Group 1: View Controls */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Import Leads Button */}
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="crm-btn-secondary inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-500" />
                <span>Import</span>
              </button>

              {/* Export Dropdown Menu (Screenshot 2 behavior) */}
              <div className="relative inline-block text-left" ref={exportDropdownRef}>
                <button
                  type="button"
                  className={`crm-btn-secondary inline-flex items-center gap-1.5 ${exportDropdownOpen ? "active" : ""}`}
                  onClick={() => setExportDropdownOpen((prev) => !prev)}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-60 ml-0.5" />
                </button>

                {exportDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-56 bg-[var(--surface,#FFFFFF)] border border-[var(--border-color,#E2E8F0)] rounded-xl shadow-xl z-50 p-1.5 text-xs transition-all">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExportFormat("xlsx");
                        setExportDropdownOpen(false);
                        setIsExportOpen(true);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg flex items-center gap-2.5 font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[var(--text-primary,#0F172A)] hover:text-blue-600 transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Excel Workbook (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExportFormat("csv");
                        setExportDropdownOpen(false);
                        setIsExportOpen(true);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg flex items-center gap-2.5 font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[var(--text-primary,#0F172A)] hover:text-blue-600 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>CSV (.csv)</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`crm-btn-secondary ${showFilters ? "active" : ""}`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>
            </div>

            {/* Action Group 2: Primary Action */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="crm-btn-primary"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>New Lead</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 4 Stat Cards Row Matching Picture 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Leads */}
        <div
          className={`kpi-card ${shouldAnimateEntrance ? "dash-entrance-card" : ""}`}
          style={{ "--entrance-delay": `${getCardEntranceDelay(0, 50, 200)}ms` } as React.CSSProperties}
        >
          <div className="kpi-left-group">
            <div className="kpi-icon-box bg-emerald-500/10 text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
            <div className="kpi-body">
              <span className="kpi-label">TOTAL LEADS</span>
              <span className="kpi-value">{total}</span>
            </div>
          </div>
          <Sparkline
            data={kpis.series?.totalLeads}
            color="#10B981"
            ariaLabel="Total leads cumulative trend"
            seriesTitle="Total Leads"
          />
        </div>

        {/* Card 2: Open Pipeline */}
        <div
          className={`kpi-card ${shouldAnimateEntrance ? "dash-entrance-card" : ""}`}
          style={{ "--entrance-delay": `${getCardEntranceDelay(1, 50, 200)}ms` } as React.CSSProperties}
        >
          <div className="kpi-left-group">
            <div className="kpi-icon-box bg-blue-500/10 text-blue-400">
              <Layers className="w-5 h-5" />
            </div>
            <div className="kpi-body">
              <span className="kpi-label">OPEN PIPELINE</span>
              <span className="kpi-value">{kpis.openPipeline}</span>
            </div>
          </div>
          <Sparkline
            data={kpis.series?.openPipeline}
            color="#3B82F6"
            ariaLabel="Open pipeline cumulative trend"
            seriesTitle="Open Pipeline"
          />
        </div>

        {/* Card 3: Due Today */}
        <div
          className={`kpi-card ${shouldAnimateEntrance ? "dash-entrance-card" : ""}`}
          style={{ "--entrance-delay": `${getCardEntranceDelay(2, 50, 200)}ms` } as React.CSSProperties}
        >
          <div className="kpi-left-group">
            <div className="kpi-icon-box bg-amber-500/10 text-amber-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="kpi-body">
              <span className="kpi-label">DUE TODAY</span>
              <span className="kpi-value">{kpis.dueToday}</span>
            </div>
          </div>
          <Sparkline
            data={kpis.series?.dueToday}
            color="#F59E0B"
            ariaLabel="Due today follow-ups cumulative trend"
            seriesTitle="Due Today"
          />
        </div>

        {/* Card 4: Open Pipeline Value */}
        <div
          className={`kpi-card ${shouldAnimateEntrance ? "dash-entrance-card" : ""}`}
          style={{ "--entrance-delay": `${getCardEntranceDelay(3, 50, 200)}ms` } as React.CSSProperties}
        >
          <div className="kpi-left-group">
            <div className="kpi-icon-box bg-purple-500/10 text-purple-400">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="kpi-body">
              <span className="kpi-label" title="Unweighted sum of all open lead deal values">OPEN PIPELINE VALUE</span>
              <span className="kpi-value" style={{ color: "#C084FC" }}>{formatCurrency(expectedRevenue)}</span>
            </div>
          </div>
          <Sparkline
            data={kpis.series?.expectedRevenue}
            color="#A855F7"
            ariaLabel="Open pipeline value cumulative trend"
            seriesTitle="Open Pipeline Value"
          />
        </div>
      </div>

      {/* 2.5 Quick Lead Views Segmented Tabs */}
      <div className="crm-quick-views-container">
        <button
          type="button"
          onClick={() => handleQuickViewChange("all")}
          className={`crm-quick-view-btn ${quickView === "all" ? "active" : ""}`}
        >
          <span>All Leads</span>
          <span className="crm-quick-view-count">{quickViewCounts.all || total}</span>
        </button>
        <button
          type="button"
          onClick={() => handleQuickViewChange("overdue")}
          className={`crm-quick-view-btn ${quickView === "overdue" ? "active" : ""}`}
        >
          <span>Overdue</span>
          <span className="crm-quick-view-count">{quickViewCounts.overdue || 0}</span>
        </button>
        <button
          type="button"
          onClick={() => handleQuickViewChange("due_today")}
          className={`crm-quick-view-btn ${quickView === "due_today" ? "active" : ""}`}
        >
          <span>Due Today</span>
          <span className="crm-quick-view-count">{quickViewCounts.dueToday || 0}</span>
        </button>
        <button
          type="button"
          onClick={() => handleQuickViewChange("no_followup")}
          className={`crm-quick-view-btn ${quickView === "no_followup" ? "active" : ""}`}
        >
          <span>No Follow-up</span>
          <span className="crm-quick-view-count">{quickViewCounts.noFollowup || 0}</span>
        </button>
      </div>

      {/* 3. Primary Filter Toolbar */}
      <div className="crm-filter-toolbar">
        {/* Search Input */}
        <div className="crm-toolbar-search">
          <Search className="crm-toolbar-search-icon" />
          <input
            type="text"
            placeholder="Search leads..."
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="crm-toolbar-search-input"
          />
        </div>

        {/* Stage Dropdown */}
        <select
          value={stageFilter}
          onChange={(e) => handleStageChange(e.target.value)}
          className="crm-toolbar-select"
          aria-label="Filter by stage"
        >
          <option value="">Stage</option>
          <option value="NEW">New</option>
          <option value="CONTACTED">Contacted</option>
          <option value="INTERESTED">Interested</option>
          <option value="FOLLOW_UP">Follow-up</option>
          <option value="WON">Won</option>
          <option value="LOST">Lost</option>
        </select>

        {/* Assigned To Dropdown */}
        <select
          value={userFilter}
          onChange={(e) => handleUserChange(e.target.value)}
          className="crm-toolbar-select"
          aria-label="Filter by assignee"
        >
          <option value="">Assigned To</option>
          <option value="all">{identity?.role === "SUPER_ADMIN" ? "All Assignees" : "All Users"}</option>
          <option value="me">Assigned to Me</option>
          {availableAssignees.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>

        {/* Filters Toggle Button with Active Count Badge */}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`crm-btn-secondary inline-flex items-center gap-1.5 ${showFilters ? "active" : ""}`}
          title="Toggle secondary filters (Date range, Source, Status, Scope)"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Filters</span>
          {Boolean(
            (sourceFilter ? 1 : 0) +
            (statusFilter ? 1 : 0) +
            (scopeFilter && scopeFilter !== "all" ? 1 : 0) +
            (startDate || endDate ? 1 : 0)
          ) && (
            <span className="crm-filter-count-badge">
              {(sourceFilter ? 1 : 0) +
                (statusFilter ? 1 : 0) +
                (scopeFilter && scopeFilter !== "all" ? 1 : 0) +
                (startDate || endDate ? 1 : 0)}
            </span>
          )}
        </button>

        {/* Column Visibility Dropdown */}
        <div className="relative inline-block text-left" ref={columnsDropdownRef}>
          <button
            type="button"
            className={`crm-btn-secondary inline-flex items-center gap-1.5 ${columnsDropdownOpen ? "active" : ""}`}
            onClick={() => setColumnsDropdownOpen((prev) => !prev)}
            title="Select columns to show or hide"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Columns</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60 ml-0.5" />
          </button>

          {columnsDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-[var(--surface,#14161F)] border border-[var(--border-color,#262936)] rounded-xl shadow-xl z-50 p-2 text-xs">
              <div className="text-[11px] font-bold text-[var(--text-secondary,#94A3B8)] px-2 py-1 uppercase tracking-wider mb-1">
                Visible Columns
              </div>
              {[
                { key: "nextFollowUp" as const, label: "Next Follow-up" },
                { key: "assignedTo" as const, label: "Assigned To" },
                { key: "stage" as const, label: "Stage" },
                { key: "source" as const, label: "Source" },
                { key: "lastRemark" as const, label: "Last Remark" },
                { key: "totalAmount" as const, label: "Total Amount" },
                { key: "advanceAmount" as const, label: "Advance Amount" },
              ].map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[var(--border-color,#262936)]/50 cursor-pointer text-[var(--text-primary,#F5F6F8)]"
                >
                  <input
                    type="checkbox"
                    checked={visibleColumns[col.key]}
                    onChange={() => handleToggleColumn(col.key)}
                    className="rounded text-blue-500 focus:ring-blue-400"
                  />
                  <span>{col.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Density Toggle Button */}
        <button
          type="button"
          onClick={handleToggleDensity}
          className="crm-btn-secondary inline-flex items-center gap-1.5 text-xs font-medium"
          title={`Current density: ${density}. Click to switch to ${density === "comfortable" ? "compact" : "comfortable"}.`}
        >
          <span>{density === "comfortable" ? "Comfortable" : "Compact"}</span>
        </button>
      </div>

      {/* Secondary Filters Panel (when toggled open) */}
      {showFilters && (
        <div className="crm-secondary-filters-box">
          {/* Lead created date: From and To */}
          <div className="crm-filter-field-group">
            <span className="crm-filter-field-label">Lead Created Date</span>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <span className="text-[10px] text-[var(--text-secondary,#94A3B8)] font-semibold block mb-0.5">From</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="crm-toolbar-date w-full"
                  aria-label="Lead created date from"
                />
              </div>
              <div className="flex-1">
                <span className="text-[10px] text-[var(--text-secondary,#94A3B8)] font-semibold block mb-0.5">To</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="crm-toolbar-date w-full"
                  aria-label="Lead created date to"
                />
              </div>
            </div>
            {dateRangeError && (
              <span className="text-[11px] text-rose-500 font-semibold">{dateRangeError}</span>
            )}
          </div>

          {/* Source Dropdown */}
          <div className="crm-filter-field-group">
            <span className="crm-filter-field-label">Source</span>
            <select
              value={sourceFilter}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="crm-toolbar-select w-full"
              aria-label="Filter by source"
            >
              <option value="">All Sources</option>
              {availableSources.length > 0 ? (
                availableSources.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))
              ) : (
                <>
                  <option value="NFC">NFC Tap</option>
                  <option value="QR">QR Scan</option>
                  <option value="DIRECT">Direct</option>
                  <option value="MANUAL">Manual</option>
                </>
              )}
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="crm-filter-field-group">
            <span className="crm-filter-field-label">Status</span>
            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="crm-toolbar-select w-full"
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          {/* Scope Dropdown */}
          <div className="crm-filter-field-group">
            <span className="crm-filter-field-label">Scope</span>
            <select
              value={scopeFilter}
              onChange={(e) => handleScopeChange(e.target.value)}
              className="crm-toolbar-select w-full"
              aria-label="Filter by scope"
            >
              <option value="all">{identity?.role === "SUPER_ADMIN" ? "All Leads (Full Scope)" : "All Leads"}</option>
              <option value="mine">{identity?.role === "SUPER_ADMIN" ? "Leads I Created" : "My Leads"}</option>
            </select>
          </div>
        </div>
      )}

      {/* Active Filters Chips Row */}
      {hasActiveFilters && (
        <div className="crm-filter-chips-row">
          <span className="text-xs text-[var(--text-secondary,#94A3B8)] font-semibold mr-1">Active filters:</span>
          {searchQuery && (
            <span className="crm-filter-chip">
              <span>Search: &quot;{searchQuery}&quot;</span>
              <button
                type="button"
                onClick={() => { setSearchInput(""); setSearchQuery(""); updateUrl({ q: null, page: 1 }); }}
                className="crm-filter-chip-remove"
                aria-label="Remove search filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {stageFilter && (
            <span className="crm-filter-chip">
              <span>Stage: {stageFilter}</span>
              <button
                type="button"
                onClick={() => handleStageChange("")}
                className="crm-filter-chip-remove"
                aria-label="Remove stage filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {userFilter && userFilter !== "all" && (
            <span className="crm-filter-chip">
              <span>Assignee: {userFilter === "me" ? "Assigned to Me" : (availableAssignees.find(u => u.id === userFilter)?.name || userFilter)}</span>
              <button
                type="button"
                onClick={() => handleUserChange("")}
                className="crm-filter-chip-remove"
                aria-label="Remove assignee filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {sourceFilter && (
            <span className="crm-filter-chip">
              <span>Source: {sourceFilter}</span>
              <button
                type="button"
                onClick={() => handleSourceChange("")}
                className="crm-filter-chip-remove"
                aria-label="Remove source filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {statusFilter && (
            <span className="crm-filter-chip">
              <span>Status: {statusFilter === "active" ? "Active" : "Closed"}</span>
              <button
                type="button"
                onClick={() => handleStatusChange("")}
                className="crm-filter-chip-remove"
                aria-label="Remove status filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {scopeFilter && scopeFilter !== "all" && (
            <span className="crm-filter-chip">
              <span>Scope: {identity?.role === "SUPER_ADMIN" ? "Leads I Created" : "My Leads"}</span>
              <button
                type="button"
                onClick={() => handleScopeChange("all")}
                className="crm-filter-chip-remove"
                aria-label="Remove scope filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {(startDate || endDate) && (
            <span className="crm-filter-chip">
              <span>Created: {startDate || "Any"} to {endDate || "Any"}</span>
              <button
                type="button"
                onClick={() => { setStartDate(""); setEndDate(""); setDateRangeError(null); updateUrl({ startDate: null, endDate: null, page: 1 }); }}
                className="crm-filter-chip-remove"
                aria-label="Remove date filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {quickView && quickView !== "all" && (
            <span className="crm-filter-chip">
              <span>View: {quickView === "overdue" ? "Overdue" : quickView === "due_today" ? "Due Today" : "No Follow-up"}</span>
              <button
                type="button"
                onClick={() => handleQuickViewChange("all")}
                className="crm-filter-chip-remove"
                aria-label="Reset quick view"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          <button type="button" onClick={handleResetFilters} className="crm-filter-clear-all-btn">
            Clear all
          </button>
        </div>
      )}

      {/* 4. Desktop Table (>= 768px) AND Dedicated Standalone Mobile Lead Cards (< 768px) */}
      <div className={`w-full ${shouldAnimateEntrance ? "dash-entrance-panel" : ""}`} style={{ "--entrance-delay": "200ms" } as React.CSSProperties}>
        {/* Notice when created lead is hidden by active filters */}
        {filterNotice && filterNotice.show && (
          <div className="crm-filter-notice" role="alert">
            <div className="crm-filter-notice-content">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Lead created. Hidden by current filters</span>
            </div>
            <div className="crm-filter-notice-actions">
              <button
                type="button"
                onClick={() => {
                  setSelectedLeadId(filterNotice.leadId);
                  updateUrl({ leadId: filterNotice.leadId });
                }}
                className="crm-filter-notice-btn crm-filter-notice-view"
              >
                View lead
              </button>
              <button
                type="button"
                onClick={() => {
                  handleResetFilters();
                  setFilterNotice(null);
                }}
                className="crm-filter-notice-btn crm-filter-notice-clear"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => setFilterNotice(null)}
                className="crm-filter-notice-close"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        {/* DESKTOP / TABLET VIEW (>= 768px): Preserved Standard Data Table Card with Sticky Headers */}
        <div className="hidden md:block crm-table-card relative overflow-hidden">
          <div className="crm-table-scroll-container">
            <table className="crm-table">
              <thead>
                <tr>
                  {selectMode && <th style={{ width: 40 }}><input type="checkbox" /></th>}
                  <th style={{ minWidth: 320, width: 340 }}>LEAD NAME</th>
                  {visibleColumns.nextFollowUp && <th style={{ minWidth: 160 }}>NEXT FOLLOW-UP</th>}
                  {visibleColumns.assignedTo && <th style={{ minWidth: 170 }}>ASSIGNED TO</th>}
                  {visibleColumns.stage && <th>STAGE</th>}
                  {visibleColumns.source && <th>SOURCE</th>}
                  {visibleColumns.lastRemark && <th>LAST REMARK</th>}
                  {visibleColumns.totalAmount && (
                    <th
                      className="cursor-pointer hover:text-[var(--text-primary,#0F172A)] select-none"
                      onClick={() => handleSortChange("totalAmount")}
                    >
                      <div className="flex items-center space-x-1">
                        <span>TOTAL AMOUNT</span>
                        <ArrowUpDown className="w-3 h-3 text-[var(--text-secondary,#94A3B8)]" />
                      </div>
                    </th>
                  )}
                  {visibleColumns.advanceAmount && <th>ADVANCE AMOUNT</th>}
                  <th className="text-right">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {loading && leads.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center text-[var(--text-secondary,#94A3B8)] py-12">
                      <div className="flex justify-center items-center space-x-2">
                        <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                        <span>Loading leads...</span>
                      </div>
                    </td>
                  </tr>
                ) : fetchError ? (
                  <tr>
                    <td colSpan={10} className="crm-table-empty-cell text-center p-8">
                      <div className="flex flex-col items-center justify-center">
                        <AlertCircle className="w-8 h-8 text-rose-500 mb-2.5" />
                        <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mb-1">Unable to load leads</div>
                        <div className="text-xs text-[var(--text-secondary,#94A3B8)] mb-4">{fetchError}</div>
                        <button onClick={() => fetchLeads()} className="crm-btn-primary flex items-center gap-2">
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : displayedLeads.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="crm-table-empty-cell text-center text-[var(--text-secondary,#94A3B8)]">
                      <div className="flex flex-col items-center justify-center py-6">
                        <Users className="w-8 h-8 text-[var(--text-secondary,#94A3B8)] opacity-60 mb-2.5" />
                        <div className="text-sm font-semibold mb-1 text-[var(--text-primary,#0F172A)]">
                          {hasActiveFilters ? "No matching leads found." : "No leads yet."}
                        </div>
                        <div className="text-xs text-[var(--text-secondary,#64748B)] mb-3.5 max-w-sm">
                          {hasActiveFilters
                            ? "Try adjusting your search terms or clearing filters to see results."
                            : "Get started by adding your first lead or importing from a spreadsheet."}
                        </div>
                        {hasActiveFilters ? (
                          <button onClick={handleResetFilters} className="crm-btn-secondary">
                            Clear filters
                          </button>
                        ) : (
                          <button onClick={() => setIsAddOpen(true)} className="crm-btn-primary">
                            <Plus className="w-4 h-4" />
                            <span>New Lead</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedLeads.map((lead) => {
                    const isStarred = !!starredLeads[lead.id];
                    const isSelected = !!selectedLeadIds[lead.id];

                    return (
                      <tr
                        key={lead.id}
                        onClick={() => handleOpenLead(lead.id)}
                        className={`cursor-pointer group transition-colors crm-row-${density} ${isSelected ? "bg-emerald-500/5" : ""} ${highlightedLeadId === lead.id ? "bg-emerald-500/10 ring-1 ring-emerald-500/50" : ""}`}
                      >
                        {/* SELECT CHECKBOX */}
                        {selectMode && (
                          <td onClick={(e) => toggleSelectLead(e, lead.id)}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => { }}
                              className="rounded text-emerald-600 focus:ring-emerald-500"
                            />
                          </td>
                        )}

                        {/* LEAD NAME COLUMN */}
                        <td>
                          <LeadIdentityBlock
                            lead={lead}
                            isStarred={isStarred}
                            onToggleStar={toggleStar}
                          />
                        </td>

                        {/* NEXT FOLLOW-UP COLUMN */}
                        {visibleColumns.nextFollowUp && (
                          <td onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const fu = formatFollowUpReadable(lead.nextFollowUpAt, lead.nextFollowUpType, lead.nextFollowUpNote);
                              if (!fu.isScheduled) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenLead(lead.id, null, true)}
                                    className="crm-schedule-followup-btn"
                                    title="Schedule follow-up"
                                    aria-label={`Schedule follow-up for ${lead.name || "lead"}`}
                                  >
                                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                                    <span>Schedule follow-up</span>
                                  </button>
                                );
                              }
                              return (
                                <div
                                  className={`crm-followup-pill-box cursor-pointer ${fu.badgeClass}`}
                                  onClick={() => handleOpenLead(lead.id)}
                                  title={fu.fullTooltip}
                                  aria-label={fu.fullTooltip}
                                >
                                  <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                                  <div className="text-left">
                                    <div className="font-bold text-[11px] tracking-wider">
                                      {fu.badgeText}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-secondary,#94A3B8)] truncate max-w-[130px]">
                                      {lead.nextFollowUpNote || fu.subText || "Scheduled"}
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </td>
                        )}

                        {/* ASSIGNED TO COLUMN */}
                        {visibleColumns.assignedTo && (
                          <td>
                            <div
                              className="flex items-center space-x-2"
                              title={`${lead.assignedUserName || identity.name || "Unassigned"} (${lead.assignedUserEmail || identity.email})`}
                            >
                              <div className="w-7 h-7 rounded-full bg-[var(--input-bg,#F8FAFC)] border border-[var(--border-color,#E2E8F0)] text-[var(--text-primary,#0F172A)] font-bold text-xs flex items-center justify-center flex-shrink-0">
                                {(lead.assignedUserName || identity.name || "M").charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold text-xs text-[var(--text-primary,#0F172A)]">
                                  {lead.assignedUserName || identity.name || "Unassigned"}
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary,#94A3B8)] truncate max-w-[130px]">
                                  {lead.assignedUserEmail || identity.email}
                                </div>
                              </div>
                            </div>
                          </td>
                        )}

                        {/* STAGE COLUMN */}
                        {visibleColumns.stage && (
                          <td>
                            <span className={getStageBadgeClass(lead.stage || lead.status)}>
                              {lead.stage || lead.status || "NEW"}
                            </span>
                          </td>
                        )}

                        {/* SOURCE COLUMN */}
                        {visibleColumns.source && (
                          <td>
                            <LeadSourceBadge source={lead.source} />
                          </td>
                        )}

                        {/* LAST REMARK COLUMN */}
                        {visibleColumns.lastRemark && (
                          <td
                            className="text-[var(--text-secondary,#64748B)] text-xs font-medium max-w-[160px] truncate"
                            title={lead.lastRemark || "No remarks recorded"}
                          >
                            {lead.lastRemark || "—"}
                          </td>
                        )}

                        {/* TOTAL AMOUNT COLUMN */}
                        {visibleColumns.totalAmount && (
                          <td className="font-bold text-[var(--text-primary,#0F172A)]">
                            {lead.totalAmount ? formatCurrency(lead.totalAmount) : "₹0"}
                          </td>
                        )}

                        {/* ADVANCE AMOUNT COLUMN */}
                        {visibleColumns.advanceAmount && (
                          <td className="font-semibold text-[var(--text-secondary,#64748B)]">
                            {lead.advanceAmount ? formatCurrency(lead.advanceAmount) : "₹0"}
                          </td>
                        )}

                        {/* ACTIONS COLUMN */}
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => handleOpenActionMenu(e, lead)}
                            className="p-1.5 rounded-lg hover:bg-[var(--border-color,#E2E8F0)]/40 text-[var(--text-secondary,#64748B)] transition-colors focus:outline-none"
                            title="Actions menu"
                            aria-label="Actions menu"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* MOBILE VIEW (< 768px): Dedicated Standalone Lead Cards Collection */}
        <div className="block md:hidden">
          {loading && leads.length === 0 ? (
            /* Mobile Animated Skeletons */
            <div className="crm-mobile-leads-list">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="crm-mobile-lead-card animate-pulse flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
                      <div className="h-3 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
                    </div>
                  </div>
                  <div className="h-10 w-full bg-slate-200 dark:bg-slate-700 rounded-lg" />
                  <div className="h-11 w-full bg-slate-200 dark:bg-slate-700 rounded-lg" />
                </div>
              ))}
            </div>
          ) : fetchError ? (
            <div className="crm-mobile-lead-card text-center p-6">
              <div className="flex flex-col items-center justify-center">
                <AlertCircle className="w-8 h-8 text-rose-500 mb-2" />
                <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mb-1">Unable to load leads</div>
                <div className="text-xs text-[var(--text-secondary,#94A3B8)] mb-4">{fetchError}</div>
                <button onClick={() => fetchLeads()} className="crm-btn-primary min-h-[44px] flex items-center gap-2 justify-center w-full">
                  <RotateCcw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          ) : displayedLeads.length === 0 ? (
            <div className="crm-mobile-lead-card text-center p-8">
              <div className="flex flex-col items-center justify-center">
                <Users className="w-10 h-10 text-[var(--text-secondary,#94A3B8)] opacity-60 mb-3" />
                <div className="text-base font-bold text-[var(--text-primary,#0F172A)] mb-1">No leads found in this view</div>
                <div className="text-xs text-[var(--text-secondary,#64748B)] mb-4 max-w-xs">
                  Try adjusting your search terms or filters to find what you're looking for.
                </div>
                <div className="flex flex-col gap-2.5 w-full max-w-xs">
                  <button onClick={handleResetFilters} className="crm-btn-secondary min-h-[44px] justify-center w-full">
                    Clear filters
                  </button>
                  <button onClick={() => setIsAddOpen(true)} className="crm-btn-primary min-h-[44px] justify-center w-full">
                    <Plus className="w-4 h-4" />
                    <span>New Lead</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="crm-mobile-leads-list">
              {displayedLeads.map((lead) => {
                const isStarred = !!starredLeads[lead.id];
                const isSelected = !!selectedLeadIds[lead.id];
                const leadName = lead.name || "Unnamed Lead";
                const avatarLetter = leadName.charAt(0).toUpperCase();

                return (
                  <div
                    key={lead.id}
                    onClick={() => handleOpenLead(lead.id)}
                    className={`crm-mobile-lead-card ${isSelected ? "ring-2 ring-emerald-500 bg-emerald-500/5" : ""} ${highlightedLeadId === lead.id ? "ring-2 ring-emerald-400 bg-emerald-500/10" : ""}`}
                  >
                    {/* Header: Avatar, Name, Phone, Email, Company, Star, Actions Menu */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {selectMode && (
                          <div onClick={(e) => toggleSelectLead(e, lead.id)} className="pt-1 flex-shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => { }}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                            />
                          </div>
                        )}

                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-sm border border-emerald-400/20">
                          {avatarLetter}
                        </div>

                        {/* Lead Identity Details */}
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[15.5px] text-[var(--text-primary,#0F172A)] truncate leading-snug">
                            {leadName}
                          </div>

                          {lead.contactNumber && (
                            <div className="text-xs font-semibold text-[var(--text-secondary,#64748B)] dark:text-[#94A3B8] mt-0.5 flex items-center gap-1.5 truncate">
                              <Phone className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                              <span>{lead.contactNumber}</span>
                            </div>
                          )}

                          {lead.email && (
                            <div className="text-xs text-[var(--text-secondary,#64748B)] truncate mt-0.5">
                              {lead.email}
                            </div>
                          )}

                          {lead.companyName && (
                            <div className="text-[11px] text-[var(--text-secondary,#94A3B8)] truncate mt-0.5 font-medium uppercase tracking-wider">
                              {lead.companyName}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Star & Actions Menu Buttons */}
                      <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => toggleStar(e, lead.id)}
                          className="min-h-[44px] min-w-[44px] p-2 rounded-lg text-amber-400 hover:bg-amber-400/10 flex items-center justify-center transition-colors"
                          title={isStarred ? "Remove from favorites" : "Add to favorites"}
                          aria-label={isStarred ? "Remove from favorites" : "Add to favorites"}
                        >
                          <Star className={`w-4 h-4 ${isStarred ? "fill-amber-400 text-amber-400" : "text-slate-400"}`} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleOpenActionMenu(e, lead)}
                          className="min-h-[44px] min-w-[44px] p-2 rounded-lg text-[var(--text-secondary,#64748B)] hover:text-[var(--text-primary,#0F172A)] hover:bg-[var(--border-color,#E2E8F0)]/40 flex items-center justify-center transition-colors"
                          title="More actions"
                          aria-label="Open lead actions"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Badges & Total Amount Summary Row */}
                    <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-[var(--border-color,#E2E8F0)]/60 dark:border-white/5 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`${getStageBadgeClass(lead.stage || lead.status)} px-2.5 py-1 text-[10.5px] font-bold rounded-md uppercase tracking-wider`}>
                          {lead.stage || lead.status || "NEW"}
                        </span>

                        <LeadSourceBadge source={lead.source} />
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-[var(--text-secondary,#94A3B8)] block font-bold uppercase tracking-wider">Total</span>
                        <span className="font-extrabold text-sm text-[var(--text-primary,#0F172A)]">
                          {lead.totalAmount ? formatCurrency(lead.totalAmount) : "₹0"}
                        </span>
                      </div>
                    </div>

                    {/* Follow-Up Section Box */}
                    {(() => {
                      const fu = formatFollowUpReadable(lead.nextFollowUpAt, lead.nextFollowUpType, lead.nextFollowUpNote);
                      return fu.isScheduled ? (
                        <div
                          onClick={(e) => { e.stopPropagation(); handleOpenLead(lead.id); }}
                          className={`mt-3 p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer hover:border-blue-500/30 transition-colors ${fu.badgeClass}`}
                          title={fu.fullTooltip}
                          aria-label={fu.fullTooltip}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Calendar className="w-4 h-4 flex-shrink-0" />
                            <div className="min-w-0">
                              <div className="font-bold text-[11px] tracking-wider flex items-center gap-2 flex-wrap">
                                <span>{fu.badgeText}</span>
                                {lead.nextFollowUpType && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold uppercase">
                                    {lead.nextFollowUpType}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary,#64748B)] truncate max-w-[200px] mt-0.5">
                                {lead.nextFollowUpNote || fu.subText || "Scheduled"}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs font-bold text-blue-400 flex items-center gap-1 flex-shrink-0">
                            <span>Details</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleOpenLead(lead.id, null, true); }}
                            className="crm-schedule-followup-btn"
                            title="Schedule follow-up"
                          >
                            <Calendar className="w-3.5 h-3.5 text-blue-400" />
                            <span>Schedule follow-up</span>
                          </button>
                        </div>
                      );
                    })()}

                    {/* Mobile Touch Quick Action Bar (Call -> Save -> Chat -> Edit) */}
                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 mt-3 border-t border-[var(--border-color,#E2E8F0)]/60 dark:border-white/5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* 1. CALL */}
                      {(() => {
                        const norm = lead.contactNumber ? normalizePhoneNumber(lead.contactNumber) : null;
                        return norm?.isValid ? (
                          <a
                            href={norm.telLink}
                            className="crm-mobile-btn-call whitespace-nowrap"
                            title={`Call ${norm.displayFormatted || norm.normalized}`}
                            aria-label={`Call ${lead.name || "lead"}`}
                          >
                            <Phone className="w-4 h-4 shrink-0" />
                            <span>Call</span>
                          </a>
                        ) : (
                          <button disabled className="crm-mobile-btn-call opacity-40 cursor-not-allowed whitespace-nowrap">
                            <Phone className="w-4 h-4 shrink-0" />
                            <span>Call</span>
                          </button>
                        );
                      })()}

                      {/* 2. SAVE */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setContactSheetLead(lead);
                        }}
                        className="crm-mobile-btn-save-contact whitespace-nowrap"
                        title={`Save contact for ${lead.name || "lead"}`}
                        aria-label={`Save contact for ${lead.name || "lead"}`}
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>Save</span>
                      </button>

                      {/* 3. CHAT */}
                      {(() => {
                        const norm = lead.contactNumber ? normalizePhoneNumber(lead.contactNumber) : null;
                        return norm?.isValid ? (
                          <a
                            href={norm.waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="crm-mobile-btn-chat whitespace-nowrap"
                            title="WhatsApp chat"
                            aria-label={`Message ${lead.name || "lead"} on WhatsApp`}
                          >
                            <MessageSquare className="w-4 h-4 shrink-0" />
                            <span>Chat</span>
                          </a>
                        ) : lead.contactNumber ? (
                          <a
                            href={`https://wa.me/${lead.contactNumber.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="crm-mobile-btn-chat whitespace-nowrap"
                            title="WhatsApp chat"
                            aria-label={`Message ${lead.name || "lead"} on WhatsApp`}
                          >
                            <MessageSquare className="w-4 h-4 shrink-0" />
                            <span>Chat</span>
                          </a>
                        ) : (
                          <button disabled className="crm-mobile-btn-chat opacity-40 cursor-not-allowed whitespace-nowrap">
                            <MessageSquare className="w-4 h-4 shrink-0" />
                            <span>Chat</span>
                          </button>
                        );
                      })()}

                      {/* 4. EDIT */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingLead(lead);
                          setIsAddOpen(true);
                        }}
                        className="crm-mobile-btn-edit whitespace-nowrap"
                        title="Edit lead"
                        aria-label={`Edit ${lead.name || "lead"}`}
                      >
                        <Edit2 className="w-4 h-4 shrink-0" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Production Pagination Footer */}
        <div className="crm-pagination-footer mt-4 md:mt-0">
          {/* Display Range */}
          <div className="crm-pagination-info">
            Showing <strong>{startRecord}–{endRecord}</strong> of <strong>{total}</strong>
          </div>

          {/* Controls: Rows per page & Navigation buttons */}
          <div className="crm-pagination-controls">
            {/* Rows per page select */}
            <div className="crm-pagination-rows">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                disabled={loading}
                className="crm-pagination-select"
                aria-label="Rows per page"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            {/* Navigation buttons */}
            <div className="crm-pagination-nav">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={loading || !hasPreviousPage || page <= 1}
                className="crm-pagination-btn"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="crm-pagination-btn-text">Previous</span>
              </button>

              <span className="crm-pagination-page-indicator">
                Page <strong>{total === 0 ? 1 : page}</strong> of <strong>{total === 0 ? 1 : totalPages}</strong>
              </span>

              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={loading || !hasNextPage || page >= totalPages || total === 0}
                className="crm-pagination-btn"
                aria-label="Next page"
              >
                <span className="crm-pagination-btn-text">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Drawers */}
      <AddLeadDrawer
        isOpen={isAddOpen}
        mode="create"
        onClose={() => setIsAddOpen(false)}
        onSuccess={(newLead?: any) => {
          setIsAddOpen(false);
          fetchLeads();

          if (newLead?.id) {
            const matches = doesLeadMatchCurrentFilters(newLead);
            if (matches) {
              setHighlightedLeadId(newLead.id);
              setFilterNotice(null);
              setTimeout(() => setHighlightedLeadId(null), 5000);
            } else {
              setFilterNotice({
                show: true,
                leadId: newLead.id,
                leadName: newLead.name || "Lead",
              });
            }
          }
        }}
        identity={identity}
      />

      {editingLead && (
        <AddLeadDrawer
          isOpen={!!editingLead}
          mode="edit"
          leadData={editingLead}
          onClose={() => setEditingLead(null)}
          onSuccess={(savedLead?: any) => {
            setEditingLead(null);
            if (savedLead?.id) {
              setLeads((prev) =>
                prev.map((l) => (l.id === savedLead.id ? { ...l, ...savedLead } : l))
              );
            }
            fetchLeads();
            if (selectedLeadId) {
              const currentId = selectedLeadId;
              setSelectedLeadId(null);
              setTimeout(() => setSelectedLeadId(currentId), 50);
            }
          }}
          identity={identity}
        />
      )}

      {selectedLeadId && (
        <LeadDetailsDrawer
          leadId={selectedLeadId}
          followUpId={selectedFollowUpId}
          notificationId={selectedNotificationId}
          initialSchedule={openWithSchedule}
          onClose={() => {
            setSelectedLeadId(null);
            setSelectedFollowUpId(null);
            setSelectedNotificationId(null);
            setOpenWithSchedule(false);
            updateUrl({ leadId: null, followUpId: null, notificationId: null });
          }}
          onUpdated={() => fetchLeads()}
          onEditLead={(lead) => {
            setSelectedLeadId(null);
            setSelectedFollowUpId(null);
            setSelectedNotificationId(null);
            setOpenWithSchedule(false);
            updateUrl({ leadId: null, followUpId: null, notificationId: null });
            setEditingLead(lead);
          }}
        />
      )}

      {/* PORTAL ACTIONS MENU */}
      {actionMenuTarget && createPortal(
        <div
          className="fixed inset-0 z-[100] pointer-events-auto"
          onClick={() => setActionMenuTarget(null)}
        >
          <div
            style={{
              position: "fixed",
              top: `${actionMenuTarget.top}px`,
              left: `${actionMenuTarget.left}px`,
            }}
            className="w-[216px] bg-[#0B1528] border border-[#1E293B] shadow-2xl rounded-xl p-2 font-medium text-sm text-[#F1F5F9] animate-in fade-in zoom-in-95 duration-100"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const id = actionMenuTarget.lead.id;
                setActionMenuTarget(null);
                handleOpenLead(id);
              }}
              className="w-full h-10 px-3 hover:bg-[#1E293B] rounded-lg flex items-center gap-3 text-left transition-colors text-[#F1F5F9] focus:outline-none focus:bg-[#1E293B]"
            >
              <Eye className="w-4 h-4 text-blue-400" />
              <span>View Details</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const leadToEdit = actionMenuTarget.lead;
                setActionMenuTarget(null);
                setEditingLead(leadToEdit);
              }}
              className="w-full h-10 px-3 hover:bg-[#1E293B] rounded-lg flex items-center gap-3 text-left transition-colors text-[#F1F5F9] focus:outline-none focus:bg-[#1E293B]"
            >
              <Edit2 className="w-4 h-4 text-emerald-400" />
              <span>Edit Lead</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const targetLead = actionMenuTarget.lead;
                setActionMenuTarget(null);
                setContactSheetLead(targetLead);
              }}
              className="w-full h-10 px-3 hover:bg-[#1E293B] rounded-lg flex items-center gap-3 text-left transition-colors text-[#F1F5F9] focus:outline-none focus:bg-[#1E293B]"
            >
              <UserPlus className="w-4 h-4 text-cyan-400" />
              <span>Save Contact</span>
            </button>
            <div className="my-1 border-t border-[#1E293B]" />
            <button
              type="button"
              onClick={() => {
                const idToDelete = actionMenuTarget.lead.id;
                setActionMenuTarget(null);
                handleDeleteLead(idToDelete);
              }}
              className="w-full h-10 px-3 hover:bg-red-500/10 rounded-lg flex items-center gap-3 text-left transition-colors text-red-400 focus:outline-none focus:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4 text-red-400" />
              <span>Delete Lead</span>
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Lead Export Modal */}
      <LeadExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        initialFormat={selectedExportFormat}
        totalCount={total}
        activeFilters={{
          q: searchQuery,
          stage: stageFilter,
          userId: userFilter,
          source: sourceFilter,
          status: statusFilter,
          scope: scopeFilter,
          startDate,
          endDate,
          sortBy,
          sortOrder,
        }}
      />

      {/* Bulk Lead Import Modal */}
      <ImportLeadsModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccessRefresh={() => {
          fetchLeads();
        }}
      />

      {/* Lead Contact Card Sheet (Screenshot 3 experience) */}
      <LeadContactCardDrawer
        isOpen={!!contactSheetLead}
        onClose={() => setContactSheetLead(null)}
        lead={contactSheetLead}
        onToastFeedback={showToastNotification}
      />
    </div>
  );
}

export default function LeadsWorkspace(props: LeadsWorkspaceProps) {
  return (
    <Suspense fallback={
      <div className="p-8 text-center text-[var(--text-secondary,#94A3B8)]">
        <div className="flex justify-center items-center space-x-2">
          <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <span>Loading CRM Workspace...</span>
        </div>
      </div>
    }>
      <LeadsWorkspaceContent {...props} />
    </Suspense>
  );
}
