import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { formatFollowUpReadable } from "../src/lib/leadFollowUpFormat.ts";

test("CRM Leads UX Improvements - formatFollowUpReadable helper", async (t) => {
  await t.test("returns Schedule follow-up when scheduledAt is missing or null", () => {
    const res1 = formatFollowUpReadable(null);
    assert.equal(res1.isScheduled, false);
    assert.equal(res1.badgeText, "Schedule follow-up");
    assert.equal(res1.badgeClass, "");

    const res2 = formatFollowUpReadable(undefined);
    assert.equal(res2.isScheduled, false);
    assert.equal(res2.badgeText, "Schedule follow-up");
  });

  await t.test("returns Schedule follow-up for invalid date strings", () => {
    const res = formatFollowUpReadable("invalid-date-xyz");
    assert.equal(res.isScheduled, false);
    assert.equal(res.badgeText, "Schedule follow-up");
  });

  await t.test("formats distant follow-up dates (e.g. year 2222) with warning indicator", () => {
    const distantDate = new Date("2222-02-22T10:00:00.000Z").toISOString();
    const res = formatFollowUpReadable(distantDate, "CALL", "Distant demo");
    assert.equal(res.isScheduled, true);
    assert.ok(res.badgeText.includes("2222"), "Badge text should mention year 2222");
    assert.ok(res.badgeText.includes("⚠️"), "Badge text should contain warning emoji");
    assert.equal(res.badgeClass, "crm-followup-badge-distant");
    assert.ok(res.fullTooltip.includes("Distant follow-up"));
  });

  await t.test("formats overdue dates with readable days label and restrained styling", () => {
    // 2 days ago
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const res = formatFollowUpReadable(twoDaysAgo, "CALL", "Overdue client check");
    assert.equal(res.isScheduled, true);
    assert.ok(res.badgeText.startsWith("Overdue"), `Expected overdue badge text, got ${res.badgeText}`);
    assert.equal(res.badgeClass, "crm-followup-badge-overdue");
  });

  await t.test("formats tomorrow dates with readable tomorrow label", () => {
    // Tomorrow at 10:00 AM
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 10, 0, 0);
    const res = formatFollowUpReadable(tomorrow.toISOString(), "MEETING", "Project kickoff");
    assert.equal(res.isScheduled, true);
    assert.ok(res.badgeText.startsWith("Tomorrow"), `Expected tomorrow label, got ${res.badgeText}`);
    assert.equal(res.badgeClass, "crm-followup-badge-tomorrow");
  });
});

test("CRM Leads UX Improvements - File and architectural contract tests", async (t) => {
  await t.test("Search API supports quickView and date range validation", () => {
    const apiRoutePath = path.resolve("src/app/api/leads/search/route.ts");
    const content = fs.readFileSync(apiRoutePath, "utf-8");

    assert.ok(content.includes('searchParams.get("quickView")'), "quickView param read in API");
    assert.ok(content.includes("viewCountsQuery"), "viewCounts calculated via SQL");
    assert.ok(content.includes("quickViewCounts"), "quickViewCounts included in response");
    assert.ok(content.includes("From date cannot be after To date"), "From-after-To validation present");
    assert.ok(content.includes("openPipelineValue"), "openPipelineValue included in response");
  });

  await t.test("LeadsWorkspace renders Quick Views bar, honest metrics, and column toggles", () => {
    const wsPath = path.resolve("src/components/leads/LeadsWorkspace.tsx");
    const content = fs.readFileSync(wsPath, "utf-8");

    assert.ok(content.includes("crm-quick-views-container"), "Quick views bar rendered");
    assert.ok(content.includes("OPEN PIPELINE VALUE"), "Expected Revenue renamed to Open Pipeline Value");
    assert.ok(content.includes("crm-schedule-followup-btn"), "Schedule follow-up button rendered for unscheduled leads");
    assert.ok(content.includes("crm-table-scroll-container"), "Sticky table scrolling container present");
    assert.ok(content.includes("visibleColumns"), "Column visibility state present");
    assert.ok(content.includes("density"), "Row density state present");
    assert.ok(content.includes("zappit_crm_cols_"), "Column preferences stored in localStorage");
    assert.ok(content.includes("zappit_crm_density_"), "Density preferences stored in localStorage");
    assert.ok(content.includes("crm-filter-chips-row"), "Active filter chips row present");
  });

  await t.test("Heading and breadcrumb are dynamically synced to view scope", () => {
    const wsPath = path.resolve("src/components/leads/LeadsWorkspace.tsx");
    const wsContent = fs.readFileSync(wsPath, "utf-8");
    assert.ok(
      wsContent.includes('scopeFilter === "mine" || scopeFilter === "created" || userFilter === "me"') &&
      wsContent.includes('"Leads I Created"') &&
      wsContent.includes('"All Leads"'),
      "LeadsWorkspace heading matches scope"
    );

    const demoPath = path.resolve("src/app/dashboard/DashboardDemo.tsx");
    const demoContent = fs.readFileSync(demoPath, "utf-8");
    assert.ok(
      demoContent.includes('searchParams.get("scope") === "mine"') &&
      demoContent.includes('"Leads I Created"') &&
      demoContent.includes('"All Leads"'),
      "DashboardDemo breadcrumb matches scope"
    );
  });

  await t.test("Leads CSS enforces sans-serif font and styling overrides", () => {
    const cssPath = path.resolve("src/app/dashboard/leads/leads.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");

    assert.ok(cssContent.includes(".crm-header-title"), "crm-header-title class present");
    assert.ok(cssContent.includes("Outfit") || cssContent.includes("Inter"), "crm-header-title uses sans-serif font");
    assert.ok(cssContent.includes(".crm-quick-views-container"), "crm-quick-views-container class present");
    assert.ok(cssContent.includes(".crm-schedule-followup-btn"), "crm-schedule-followup-btn class present");
    assert.ok(cssContent.includes(".crm-table-scroll-container"), "crm-table-scroll-container class present");
  });

  await t.test("Subtler globe background opacity configured", () => {
    const dashCssPath = path.resolve("src/app/dashboard/dashboard.css");
    const dashCssContent = fs.readFileSync(dashCssPath, "utf-8");

    assert.ok(dashCssContent.includes("opacity: 0.08"), "Globe opacity 0.08 in dark mode");
    assert.ok(dashCssContent.includes("opacity: 0.02"), "Globe opacity 0.02 in light mode");
  });
});
