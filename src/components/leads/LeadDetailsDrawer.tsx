"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Star,
  Phone,
  Mail,
  Building,
  MapPin,
  Calendar,
  MessageSquare,
  Edit2,
  Clock,
  UserCheck,
  Tag,
  DollarSign,
  AlertCircle,
  RefreshCw,
  Plus,
  Send,
  CheckCircle,
  ChevronRight,
  Info,
  UserPlus
} from "lucide-react";
import LeadSourceBadge from "./LeadSourceBadge";
import "./lead-drawer.css";
import { FollowUpType, normalizeFollowUpType } from "@/lib/follow-up-types";
import { exportLeadContact } from "@/lib/contactExport";
import { normalizePhoneNumber } from "@/lib/phone";
import { findCountryByPhone } from "@/lib/countries";

interface NextFollowUpData {
  id: string;
  scheduledAt: string;
  note?: string | null;
  status?: string;
  type?: string;
}

interface ActivityData {
  id: string;
  type: string;
  description: string | null;
  fromValue?: string | null;
  toValue?: string | null;
  occurredAt: string;
}

interface LeadData {
  id: string;
  name: string;
  companyName?: string | null;
  contactNumber: string;
  email?: string | null;
  address?: string | null;
  status: string;
  stage?: string;
  source?: string | null;
  createdAt: string;
  updatedAt: string;
  firstSubmittedAt?: string | null;
  lastSubmittedAt?: string | null;
  submissionCount?: number;
  lastRemark?: string | null;
  totalAmount?: number;
  advanceAmount?: number;
  expectedRevenue?: number;
  assignedUserId?: string | null;
  assignedUserName?: string | null;
  assignedUserEmail?: string | null;
  createdByName?: string | null;
  createdByEmail?: string | null;
  profileImage?: string | null;
  nextFollowUp?: NextFollowUpData | null;
  followUps?: NextFollowUpData[];
  activities?: ActivityData[];
  customFields?: Record<string, string>;
  isStarred?: boolean;
  paymentInformation?: any;
  products?: any[];
}

interface LeadDetailsDrawerProps {
  leadId: string | null;
  followUpId?: string | null;
  notificationId?: string | null;
  initialSchedule?: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onEditLead?: (lead: LeadData) => void;
}

export default function LeadDetailsDrawer({
  leadId,
  followUpId,
  notificationId,
  initialSchedule,
  onClose,
  onUpdated,
  onEditLead,
}: LeadDetailsDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const [lead, setLead] = useState<LeadData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "activity">("overview");
  const [isStarred, setIsStarred] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!leadId) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [leadId]);

  // Scheduling follow-up state
  const [isScheduling, setIsScheduling] = useState(Boolean(initialSchedule));
  const [scheduledDateTime, setScheduledDateTime] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [followUpType, setFollowUpType] = useState("CALL");
  const [schedulingLoading, setSchedulingLoading] = useState(false);
  const [schedulingError, setSchedulingError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSchedule) {
      setIsScheduling(true);
    }
  }, [initialSchedule, leadId]);

  // Fetch lead details from API
  const fetchLeadDetails = useCallback(async () => {
    if (!leadId) {
      setLead(null);
      return;
    }
    setLoading(true);
    setError(null);
    setIsNotFound(false);
    try {
      const res = await fetch(`/api/leads/${leadId}`);
      if (res.status === 404) {
        setIsNotFound(true);
        setError("This lead is no longer available in your workspace.");
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || `Failed to fetch lead details (${res.status})`);
      }
      const data = await res.json();
      if (data.lead) {
        setLead(data.lead);
        setIsStarred(!!data.lead.isStarred);

        // Only mark notification as read upon a strictly successful fetch!
        if (notificationId) {
          fetch("/api/notifications", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: notificationId }),
          }).catch(() => { });
        }
      } else {
        throw new Error("Lead record not returned.");
      }
    } catch (err: any) {
      console.error("[LeadDetailsDrawer] Fetch error:", err);
      setError(err.message || "Failed to load lead details.");
    } finally {
      setLoading(false);
    }
  }, [leadId, notificationId]);

  useEffect(() => {
    fetchLeadDetails();
  }, [fetchLeadDetails]);

  // Lock body scroll while drawer is open & handle Escape key
  useEffect(() => {
    if (!leadId) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [leadId, onClose]);

  // Toggle favorite star
  const handleToggleStar = () => {
    setIsStarred((prev) => !prev);
    if (leadId) {
      try {
        const saved = JSON.parse(localStorage.getItem("zappit_starred_leads") || "{}");
        saved[leadId] = !isStarred;
        localStorage.setItem("zappit_starred_leads", JSON.stringify(saved));
      } catch (e) {
        // silent catch
      }
    }
  };

  // Schedule follow-up submit
  const handleScheduleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadId || !scheduledDateTime) {
      setSchedulingError("Please select a date and time.");
      return;
    }

    setSchedulingLoading(true);
    setSchedulingError(null);

    try {
      const cleanType = normalizeFollowUpType(followUpType);
      const res = await fetch(`/api/leads/${leadId}/follow-ups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: new Date(scheduledDateTime).toISOString(),
          type: cleanType,
          followUpType: cleanType,
          note: followUpNote.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to schedule follow-up.");
      }

      setIsScheduling(false);
      setScheduledDateTime("");
      setFollowUpNote("");
      fetchLeadDetails();
      onUpdated();

      // Notify reminder controller across all tabs immediately
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        try {
          const ch = new BroadcastChannel("zappit_reminders_sync");
          ch.postMessage({ type: "REFRESH_REMINDERS" });
          ch.close();
        } catch {
          // ignore
        }
      }
      try {
        localStorage.setItem("zappit_last_reminder_action", `refresh:${Date.now()}`);
      } catch {
        // ignore
      }
    } catch (err: any) {
      setSchedulingError(err.message || "Could not schedule follow-up.");
    } finally {
      setSchedulingLoading(false);
    }
  };

  const highlightedFollowUp = useMemo(() => {
    if (!followUpId || !lead) return null;
    if (lead.followUps && Array.isArray(lead.followUps)) {
      const match = lead.followUps.find((f) => f.id === followUpId);
      if (match) return match;
    }
    if (lead.nextFollowUp && lead.nextFollowUp.id === followUpId) {
      return lead.nextFollowUp;
    }
    return null;
  }, [followUpId, lead]);

  if (!leadId || !mounted) return null;

  // Helper formatting routines
  const leadName = lead?.name || "Adhil mohammed";
  const avatarLetter = leadName.trim().charAt(0).toUpperCase() || "A";
  const companyName = lead?.companyName || null;
  const stage = (lead?.stage || lead?.status || "ZAPPIT").toUpperCase();

  const formatCurrency = (amount?: number) => {
    const val = amount !== undefined && amount !== null ? amount : 0;
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "18 Sept 2026, 12:15 PM";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
        ", " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    } catch {
      return dateStr;
    }
  };

  // Follow up due status determination
  const getFollowUpStatusPill = (nextFu?: NextFollowUpData | null) => {
    if (!nextFu || !nextFu.scheduledAt) return null;
    const fuDate = new Date(nextFu.scheduledAt);
    const now = new Date();
    const isToday =
      fuDate.getDate() === now.getDate() &&
      fuDate.getMonth() === now.getMonth() &&
      fuDate.getFullYear() === now.getFullYear();

    const isOverdue = fuDate < now && !isToday;
    const timeStr = fuDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

    if (isToday) {
      return { label: `DUE TODAY ${timeStr}` };
    } else if (isOverdue) {
      return { label: `OVERDUE ${fuDate.toLocaleDateString("en-IN", { month: "short", day: "numeric" })}` };
    } else {
      return { label: `UPCOMING ${fuDate.toLocaleDateString("en-IN", { month: "short", day: "numeric" })} ${timeStr}` };
    }
  };

  const followUpPill = getFollowUpStatusPill(lead?.nextFollowUp);

  return createPortal(
    <div className="lead-drawer-container">
      {/* Dark Blurred Backdrop */}
      <div
        className="lead-drawer-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Scoped Panel Container with Dual Light & Dark Theme Support */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Lead details for ${leadName}`}
        className="lead-drawer-panel"
      >
        {/* Loading Skeleton */}
        {loading && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ padding: 24, borderBottom: "1px solid var(--ld-card-border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ width: 54, height: 54, borderRadius: "50%", backgroundColor: "var(--ld-card-border)" }} className="animate-pulse" />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ width: 100, height: 12, backgroundColor: "var(--ld-card-border)", borderRadius: 4 }} className="animate-pulse" />
                  <div style={{ width: 160, height: 20, backgroundColor: "var(--ld-card-border)", borderRadius: 4 }} className="animate-pulse" />
                </div>
              </div>
              <button onClick={onClose} className="lead-drawer-icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <div style={{ flex: 1, padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ height: 110, backgroundColor: "var(--ld-card-bg)", borderRadius: 16 }} className="animate-pulse" />
              <div style={{ height: 110, backgroundColor: "var(--ld-card-bg)", borderRadius: 16 }} className="animate-pulse" />
              <div style={{ height: 90, backgroundColor: "var(--ld-card-bg)", borderRadius: 16 }} className="animate-pulse" />
            </div>
          </div>
        )}

        {/* Inaccessible / Deleted Lead State */}
        {!loading && isNotFound && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", backgroundColor: "rgba(239, 68, 68, 0.12)", color: "#EF4444", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--ld-text-title)", marginBottom: 8 }}>
              This lead is no longer available
            </h3>
            <p style={{ fontSize: 13, color: "var(--ld-text-muted)", maxWidth: 360, lineHeight: 1.5, marginBottom: 24 }}>
              The requested lead could not be found or you do not have permission to access it in this workspace. It may have been deleted or archived.
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                type="button"
                onClick={fetchLeadDetails}
                disabled={loading}
                className="lead-drawer-edit-btn"
                style={{ height: 40, width: "auto", padding: "0 18px", fontSize: 13 }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Retry
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{ height: 40, padding: "0 18px", border: "1px solid var(--ld-card-border)", borderRadius: 10, background: "transparent", color: "var(--ld-text-body)", cursor: "pointer", fontWeight: 600, fontSize: 13 }}
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* General Error State */}
        {!loading && !isNotFound && error && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", backgroundColor: "rgba(245, 158, 11, 0.15)", color: "#F59E0B", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--ld-text-title)", marginBottom: 8 }}>
              Failed to load lead
            </h3>
            <p style={{ fontSize: 13, color: "var(--ld-text-muted)", maxWidth: 360, lineHeight: 1.5, marginBottom: 24 }}>
              {error}
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                type="button"
                onClick={fetchLeadDetails}
                disabled={loading}
                className="lead-drawer-edit-btn"
                style={{ height: 40, width: "auto", padding: "0 18px", fontSize: 13 }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Retry
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{ height: 40, padding: "0 18px", border: "1px solid var(--ld-card-border)", borderRadius: 10, background: "transparent", color: "var(--ld-text-body)", cursor: "pointer", fontWeight: 600, fontSize: 13 }}
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Full Content */}
        {!loading && !error && !isNotFound && lead && (
          <>
            {/* 1. FIXED HEADER */}
            <header className="lead-drawer-header">
              <div className="lead-drawer-identity-row">
                <div className="lead-drawer-avatar-wrap">
                  {lead.profileImage ? (
                    <img src={lead.profileImage} alt={leadName} className="lead-drawer-avatar" />
                  ) : (
                    <div className="lead-drawer-avatar">{avatarLetter}</div>
                  )}

                  <div className="lead-drawer-title-block">
                    <span className="lead-drawer-kicker">LEAD DETAILS</span>
                    <h2 className="lead-drawer-name">{leadName}</h2>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                      <span className="lead-drawer-badge">
                        {companyName || stage || "ZAPPIT"}
                      </span>
                      <LeadSourceBadge source={lead.source} compact />
                    </div>
                  </div>
                </div>

                <div className="lead-drawer-header-actions">
                  <button
                    type="button"
                    onClick={handleToggleStar}
                    title={isStarred ? "Starred lead" : "Star lead"}
                    className="lead-drawer-icon-btn"
                  >
                    <Star className={`w-5 h-5 ${isStarred ? "text-amber-400 fill-amber-400" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    title="Close drawer"
                    className="lead-drawer-icon-btn"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Segmented Tabs (Overview / Activity) */}
              <nav aria-label="Lead Detail Tabs">
                <div className="lead-drawer-tabs-track">
                  <button
                    type="button"
                    onClick={() => setActiveTab("overview")}
                    className={`lead-drawer-tab-btn ${activeTab === "overview" ? "active" : ""}`}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("activity")}
                    className={`lead-drawer-tab-btn ${activeTab === "activity" ? "active" : ""}`}
                  >
                    Activity
                  </button>
                </div>
              </nav>
            </header>

            {/* 2. FLEXIBLE SCROLLABLE CONTENT BODY */}
            <main className="lead-drawer-body">
              {activeTab === "overview" && (
                <>
                  {/* TARGETED FOLLOW-UP BANNER */}
                  {followUpId && (
                    <div
                      style={{
                        marginBottom: 16,
                        padding: "14px 16px",
                        borderRadius: 14,
                        background: "linear-gradient(135deg, rgba(0, 102, 255, 0.15) 0%, rgba(0, 229, 255, 0.15) 100%)",
                        border: "1.5px solid rgba(0, 229, 255, 0.5)",
                        boxShadow: "0 4px 20px rgba(0, 102, 255, 0.15)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              letterSpacing: "0.08em",
                              textTransform: "uppercase",
                              color: "#168BFF",
                              backgroundColor: "#14263A",
                              padding: "3px 8px",
                              borderRadius: 6,
                            }}
                          >
                            TARGETED FOLLOW-UP
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--ld-text-title)" }}>
                            {highlightedFollowUp ? `${highlightedFollowUp.type || "CALL"} • ${formatDate(highlightedFollowUp.scheduledAt)}` : `Follow-up Selected`}
                          </span>
                        </div>
                        {highlightedFollowUp?.status && (
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 6,
                              background: highlightedFollowUp.status === "SCHEDULED" ? "rgba(245, 158, 11, 0.2)" : "rgba(16, 185, 129, 0.2)",
                              color: highlightedFollowUp.status === "SCHEDULED" ? "#F59E0B" : "#10B981",
                            }}
                          >
                            {highlightedFollowUp.status}
                          </span>
                        )}
                      </div>
                      {highlightedFollowUp?.note && (
                        <div style={{ fontSize: 13, color: "var(--ld-text-body)", lineHeight: 1.4 }}>
                          "{highlightedFollowUp.note}"
                        </div>
                      )}
                    </div>
                  )}

                  {/* CARD 1: CONTACT */}
                  <section className="lead-drawer-card">
                    <h3 className="lead-drawer-card-title">CONTACT</h3>

                    {/* Email */}
                    <div className="lead-drawer-contact-row">
                      <Mail className="lead-drawer-contact-icon" />
                      {lead.email ? (
                        <a href={`mailto:${lead.email}`}>{lead.email}</a>
                      ) : (
                        <span style={{ color: "var(--ld-text-muted)" }}>No email provided</span>
                      )}
                    </div>

                    {/* Phone & Inline Actions */}
                    {(() => {
                      const norm = normalizePhoneNumber(lead.contactNumber);
                      const countryMatch = findCountryByPhone(lead.contactNumber);
                      const resolvedIso = countryMatch ? countryMatch.country.code : "IN";
                      return (
                        <div className="lead-drawer-phone-row">
                          <Phone className="lead-drawer-contact-icon" />
                          <span className="lead-drawer-phone-prefix">{resolvedIso}</span>
                          <span className="lead-drawer-phone-number">
                            {norm.isValid ? (norm.displayFormatted || norm.normalized) : (lead.contactNumber || "No contact number")}
                          </span>

                          {/* WhatsApp Green Icon Circle */}
                          <a
                            href={norm.isValid ? norm.waLink : (lead.contactNumber ? `https://wa.me/${lead.contactNumber.replace(/[^0-9]/g, "")}` : undefined)}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            className={`lead-drawer-wa-btn ${!norm.isValid && !lead.contactNumber ? "opacity-40 pointer-events-none" : ""}`}
                          >
                            <MessageSquare className="w-3.5 h-3.5 fill-current" />
                          </a>
                          {/* Call Button */}
                          <a
                            href={norm.isValid ? norm.telLink : undefined}
                            title="Call"
                            className={`lead-drawer-call-btn ${!norm.isValid ? "opacity-40 pointer-events-none" : ""}`}
                          >
                            <Phone className="w-3.5 h-3.5 fill-current" />
                            <span>Call</span>
                          </a>
                          {/* Save Contact Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              exportLeadContact({
                                id: lead.id,
                                name: lead.name,
                                contactNumber: lead.contactNumber,
                                email: lead.email,
                                companyName: lead.companyName,
                                address: lead.address,
                              });
                            }}
                            title="Save Contact"
                            aria-label={`Save contact for ${lead.name || "lead"}`}
                            className="lead-drawer-call-btn"
                            style={{ background: "rgba(0, 102, 255, 0.12)", color: "#0066FF", borderColor: "rgba(0, 102, 255, 0.3)" }}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      );
                    })()}

                    {/* Business */}
                    <div className="lead-drawer-contact-row">
                      <Building className="lead-drawer-contact-icon" />
                      <span className="font-semibold">
                        {companyName || "Personal Lead"}
                      </span>
                    </div>

                    {/* Location / Address */}
                    <div className="lead-drawer-contact-row" style={{ alignItems: "flex-start" }}>
                      <MapPin className="lead-drawer-contact-icon" style={{ marginTop: 2 }} />
                      <span className="font-medium">
                        {lead.address || "No address provided"}
                      </span>
                    </div>
                  </section>

                  {/* CARD 2: NEXT FOLLOW-UP */}
                  <section
                    className="lead-drawer-card"
                    style={followUpId ? { border: "1.5px solid #168BFF", boxShadow: "0 0 16px rgba(22, 139, 255, 0.2)" } : undefined}
                  >
                    <h3 className="lead-drawer-card-title">
                      NEXT FOLLOW-UP {followUpId && <span style={{ color: "#168BFF", fontSize: 11, fontWeight: 700, marginLeft: 6 }}>• HIGHLIGHTED</span>}
                    </h3>

                    {highlightedFollowUp && highlightedFollowUp.id !== lead.nextFollowUp?.id && (
                      <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: "#14263A", border: "1px dashed rgba(22, 139, 255, 0.4)" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#168BFF", marginBottom: 4, textTransform: "uppercase" }}>
                          Targeted Follow-up ({highlightedFollowUp.status || "SCHEDULED"})
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ld-text-title)" }}>
                          {formatDate(highlightedFollowUp.scheduledAt)} • {highlightedFollowUp.type || "CALL"}
                        </div>
                        {highlightedFollowUp.note && (
                          <div style={{ fontSize: 12, color: "var(--ld-text-muted)", marginTop: 4 }}>
                            {highlightedFollowUp.note}
                          </div>
                        )}
                      </div>
                    )}

                    {followUpPill ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className="lead-drawer-followup-pill">
                            <Calendar className="w-4 h-4" />
                            <span>{followUpPill.label}</span>
                          </div>
                          <a
                            href={normalizePhoneNumber(lead.contactNumber || "919744850272").waLink}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            className="lead-drawer-wa-btn"
                            style={{ width: 32, height: 32 }}
                          >
                            <MessageSquare className="w-4 h-4 fill-current" />
                          </a>
                        </div>

                        <div style={{ fontSize: 13, fontWeight: 700, paddingTop: 2 }}>
                          Type: <span style={{ textTransform: "uppercase" }}>{lead.nextFollowUp?.type || "CALL"}</span>
                        </div>

                        <div className="lead-drawer-inset-box">
                          {lead.nextFollowUp?.note || "helkooo"}
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <span className="lead-drawer-pipeline-label">No follow-up scheduled</span>
                          <button
                            type="button"
                            onClick={() => setIsScheduling(true)}
                            className="lead-drawer-wa-btn"
                            style={{ width: "auto", height: 32, padding: "0 12px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}
                          >
                            + Schedule follow-up
                          </button>
                        </div>
                      </div>
                    )}

                    {isScheduling && (
                      <form onSubmit={handleScheduleFollowUpSubmit} style={{ marginTop: 8, padding: 14, backgroundColor: "var(--ld-inset-bg)", borderRadius: 12, border: "1px solid var(--ld-card-border)", display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "var(--ld-text-title)" }}>
                          <span>Schedule Follow-Up</span>
                          <button type="button" onClick={() => setIsScheduling(false)} className="lead-drawer-icon-btn" style={{ width: 24, height: 24 }}>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {schedulingError && <div style={{ color: "#EF4444", fontSize: 12 }}>{schedulingError}</div>}
                        {Boolean(scheduledDateTime && !isNaN(new Date(scheduledDateTime).getTime()) && new Date(scheduledDateTime).getFullYear() > 2035) && (
                          <div style={{ color: "#F59E0B", fontSize: 12, display: "flex", alignItems: "center", gap: 5, padding: "4px 8px", backgroundColor: "rgba(245, 158, 11, 0.1)", borderRadius: 6, border: "1px solid rgba(245, 158, 11, 0.25)" }}>
                            <span>⚠️</span>
                            <span>Note: Date is set unusually far in the future ({new Date(scheduledDateTime).getFullYear()}).</span>
                          </div>
                        )}
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 8 }}>
                          <input
                            type="datetime-local"
                            value={scheduledDateTime}
                            onChange={(e) => setScheduledDateTime(e.target.value)}
                            required
                            style={{ width: "100%", height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid var(--ld-card-border)", backgroundColor: "var(--ld-panel-bg)", color: "var(--ld-text-title)", fontSize: 13 }}
                          />
                          <select
                            value={followUpType}
                            onChange={(e) => setFollowUpType(e.target.value)}
                            style={{ width: "100%", height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid var(--ld-card-border)", backgroundColor: "var(--ld-panel-bg)", color: "var(--ld-text-title)", fontSize: 13 }}
                          >
                            <option value="CALL">Call</option>
                            <option value="MEETING">Meeting</option>
                            <option value="EMAIL">Email</option>
                            <option value="WHATSAPP">WhatsApp</option>
                            <option value="DEMO">Demo</option>
                          </select>
                        </div>
                        <textarea
                          placeholder="Follow-up note..."
                          value={followUpNote}
                          onChange={(e) => setFollowUpNote(e.target.value)}
                          rows={2}
                          style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid var(--ld-card-border)", backgroundColor: "var(--ld-panel-bg)", color: "var(--ld-text-title)", fontSize: 13 }}
                        />
                        <button type="submit" disabled={schedulingLoading} className="lead-drawer-edit-btn" style={{ height: 36, fontSize: 13 }}>
                          {schedulingLoading ? "Scheduling..." : "Save Follow-up"}
                        </button>
                      </form>
                    )}
                  </section>

                  {/* CARD 3: REMARKS */}
                  <section className="lead-drawer-card">
                    <h3 className="lead-drawer-card-title">REMARKS</h3>
                    <div className="lead-drawer-inset-box">
                      {lead.lastRemark || "No remarks available."}
                    </div>
                  </section>

                  {/* CARD 4: ADVANCED FIELDS */}
                  <section className="lead-drawer-card">
                    <h3 className="lead-drawer-card-title">ADVANCED FIELDS</h3>
                    {(() => {
                      const detailed = (lead as any).customFieldsDetailed;
                      const rawMap = lead.customFields || (lead as any).customFieldValues || {};

                      if (Array.isArray(detailed) && detailed.length > 0) {
                        return (
                          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {detailed.map((item: any) => {
                              let displayVal = item.value;
                              if (displayVal === null || displayVal === undefined) return null;
                              if (typeof displayVal === "boolean") displayVal = displayVal ? "Yes" : "No";
                              if (Array.isArray(displayVal)) displayVal = displayVal.join(", ");
                              if (typeof displayVal === "object" && displayVal !== null) {
                                if (displayVal.url) {
                                  return (
                                    <div key={item.fieldDefinitionId || item.fieldName} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
                                      <span className="lead-drawer-pipeline-label">{item.fieldName}</span>
                                      <a href={displayVal.url} target="_blank" rel="noreferrer" style={{ color: "#3B82F6", textDecoration: "underline", fontWeight: 600 }}>
                                        📁 {displayVal.name || "Download File"}
                                      </a>
                                    </div>
                                  );
                                }
                                displayVal = JSON.stringify(displayVal);
                              }

                              return (
                                <div key={item.fieldDefinitionId || item.fieldName} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
                                  <span className="lead-drawer-pipeline-label">{item.fieldName}</span>
                                  <span className="lead-drawer-pipeline-val" style={{ fontWeight: 600 }}>{String(displayVal)}</span>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      const entries = Object.entries(rawMap).filter(([_, v]) => v !== null && v !== undefined && v !== "");
                      if (entries.length > 0) {
                        return (
                          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {entries.map(([k, v]) => {
                              let valStr = typeof v === "object" ? JSON.stringify(v) : String(v);
                              return (
                                <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
                                  <span className="lead-drawer-pipeline-label">{k}</span>
                                  <span className="lead-drawer-pipeline-val" style={{ fontWeight: 600 }}>{valStr}</span>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      return (
                        <span className="lead-drawer-pipeline-label" style={{ fontSize: 13 }}>No custom fields configured.</span>
                      );
                    })()}
                  </section>

                  {/* CARD 5: PIPELINE */}
                  <section className="lead-drawer-card">
                    <h3 className="lead-drawer-card-title">PIPELINE</h3>
                    <div className="lead-drawer-pipeline-list">
                      {/* Assigned to */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Assigned to</span>
                        <div style={{ textAlign: "right" }}>
                          <div className="lead-drawer-pipeline-val">
                            <span>{lead.assignedUserName || "Adhil"}</span>
                            <div className="lead-drawer-user-pill">
                              {(lead.assignedUserName || "A").charAt(0).toUpperCase()}
                            </div>
                          </div>
                          <div style={{ fontSize: 11, color: "var(--ld-text-subtle)", fontWeight: 400 }}>
                            {lead.assignedUserEmail || "adhilmohammedo.v0@gmail.com"}
                          </div>
                        </div>
                      </div>

                      {/* Life cycle */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Life cycle</span>
                        <span className="lead-drawer-pipeline-val">
                          {lead.stage ? lead.stage.toLowerCase() : "contacted"}
                        </span>
                      </div>

                      {/* Source */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Source</span>
                        <span className="lead-drawer-pipeline-val">
                          {lead.source ? lead.source.toLowerCase() : "direct"}
                        </span>
                      </div>

                      {/* Created */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Created</span>
                        <span className="lead-drawer-pipeline-val">
                          {formatDate(lead.createdAt)}
                        </span>
                      </div>

                      {/* Last updated */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Last updated</span>
                        <span className="lead-drawer-pipeline-val">
                          {formatDate(lead.updatedAt)}
                        </span>
                      </div>

                      {/* Created by */}
                      <div className="lead-drawer-pipeline-row">
                        <span className="lead-drawer-pipeline-label">Created by</span>
                        <span className="lead-drawer-pipeline-val">
                          {lead.createdByName || "adhil"}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* CARD 6: PAYMENT & REVENUE */}
                  <section className="lead-drawer-card">
                    <h3 className="lead-drawer-card-title">PAYMENT & REVENUE</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      <div className="lead-drawer-revenue-wrap">
                        <div className="lead-drawer-revenue-icon">₹</div>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span className="lead-drawer-pipeline-label" style={{ fontSize: 12 }}>Total Amount</span>
                          <span className="lead-drawer-revenue-val">
                            {formatCurrency(lead.totalAmount || lead.expectedRevenue || 0)}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div style={{ padding: "8px 12px", borderRadius: 10, background: "var(--ld-inset-bg)", border: "1px solid var(--ld-card-border)" }}>
                          <div style={{ fontSize: 11, color: "var(--ld-text-subtle)", fontWeight: 600 }}>ADVANCE PAID</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "#10B981", marginTop: 2 }}>{formatCurrency(lead.advanceAmount || 0)}</div>
                        </div>
                        <div style={{ padding: "8px 12px", borderRadius: 10, background: "var(--ld-inset-bg)", border: "1px solid var(--ld-card-border)" }}>
                          <div style={{ fontSize: 11, color: "var(--ld-text-subtle)", fontWeight: 600 }}>BALANCE DUE</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: ((lead.totalAmount || lead.expectedRevenue || 0) - (lead.advanceAmount || 0)) < 0 ? "#10B981" : "#F59E0B", marginTop: 2 }}>
                            {(() => {
                              const balance = (lead.totalAmount || lead.expectedRevenue || 0) - (lead.advanceAmount || 0);
                              return balance < 0 ? `-${formatCurrency(Math.abs(balance))}` : formatCurrency(balance);
                            })()}
                          </div>
                        </div>
                      </div>

                      {/* Advance Records Breakdown */}
                      {lead.paymentInformation?.advanceRecords && Array.isArray(lead.paymentInformation.advanceRecords) && lead.paymentInformation.advanceRecords.length > 0 && (
                        <div style={{ borderTop: "1px solid var(--ld-card-border)", paddingTop: 10, marginTop: 4, display: "flex", flexDirection: "column", gap: 6 }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--ld-text-subtle)", textTransform: "uppercase" }}>
                            Advance Records ({lead.paymentInformation.advanceRecords.length})
                          </div>
                          {lead.paymentInformation.advanceRecords.map((r: any) => {
                            const isPending = r.status === "REQUESTED";
                            return (
                              <div
                                key={r.id || r.amount}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  padding: "6px 10px",
                                  borderRadius: 8,
                                  backgroundColor: "var(--ld-inset-bg)",
                                  border: "1px solid var(--ld-card-border)",
                                  fontSize: 12,
                                }}
                              >
                                <div>
                                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ fontWeight: 700, color: "var(--ld-text-title)" }}>
                                      {formatCurrency(r.amount || 0)}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: 9.5,
                                        fontWeight: 700,
                                        padding: "1px 6px",
                                        borderRadius: 4,
                                        backgroundColor: isPending ? "rgba(245, 158, 11, 0.15)" : "rgba(16, 185, 129, 0.15)",
                                        color: isPending ? "#F59E0B" : "#10B981",
                                      }}
                                    >
                                      {isPending ? "REQUESTED" : "RECEIVED"}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: 11, color: "var(--ld-text-muted)", marginTop: 2 }}>
                                    {r.note || "Recorded advance"} • {r.createdAt}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </section>
                </>
              )}

              {/* ACTIVITY TAB */}
              {activeTab === "activity" && (
                <section className="lead-drawer-card">
                  <h3 className="lead-drawer-card-title">ACTIVITY TIMELINE</h3>
                  {lead.activities && lead.activities.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {lead.activities.map((act) => (
                        <div key={act.id} style={{ fontSize: 13, borderBottom: "1px solid var(--ld-card-border)", paddingBottom: 8 }}>
                          <div style={{ fontWeight: 700, color: "var(--ld-text-title)" }}>{act.type}</div>
                          <div style={{ color: "var(--ld-text-body)" }}>{act.description || "Activity recorded"}</div>
                          <div style={{ fontSize: 11, color: "var(--ld-text-subtle)" }}>{formatDate(act.occurredAt)}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="lead-drawer-inset-box" style={{ textAlign: "center" }}>
                      No activity records available.
                    </div>
                  )}
                </section>
              )}
            </main>

            {/* 3. FIXED FOOTER */}
            <footer className="lead-drawer-footer">
              <button
                type="button"
                onClick={() => {
                  if (onEditLead && lead) {
                    onEditLead(lead);
                  }
                }}
                className="lead-drawer-edit-btn"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit lead</span>
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>,
    document.body
  );
}
