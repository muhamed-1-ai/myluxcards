import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidWhatsAppGroupUrl,
  normalizeWhatsAppGroupUrl,
  canonicalDedupeKey,
  cleanAccountsForType,
  cleanSocialAccounts,
  resolveLinkTiles,
  resolveAllCardSocialTiles,
  ORDERED_LINK_TYPES,
  SOCIAL_LINK_DEFINITIONS,
  MAX_URLS_PER_TYPE,
} from "../src/lib/socialLinks.ts";
import { cleanCardProfile, completeCardProfile } from "../src/lib/cards.ts";

test("1. WhatsApp Group definition and configuration", () => {
  assert.equal(MAX_URLS_PER_TYPE, 3);
  assert.ok(ORDERED_LINK_TYPES.includes("WhatsApp Group"), "ORDERED_LINK_TYPES must include WhatsApp Group");

  const def = SOCIAL_LINK_DEFINITIONS["WhatsApp Group"];
  assert.ok(def, "SOCIAL_LINK_DEFINITIONS must have entry for WhatsApp Group");
  assert.equal(def.key, "WhatsApp Group");
  assert.equal(def.label, "WhatsApp Group");
  assert.equal(def.brand, "whatsapp");
  assert.equal(def.defaultLabel, "Join WhatsApp Group");
  assert.equal(def.placeholder, "https://chat.whatsapp.com/INVITE_CODE");
  assert.ok(def.hint && def.hint.includes("chat.whatsapp.com"), "Must provide helpful hint with example URL");
});

test("2. Strict URL validation: valid invite codes, HTTPS, exact domain", () => {
  // Valid invite formats
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/L5bZ8uYV28g70kABCD12"), true);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/invite/L5bZ8uYV28g70kABCD12"), true);
  assert.equal(isValidWhatsAppGroupUrl("chat.whatsapp.com/L5bZ8uYV28g70kABCD12"), true);
  assert.equal(isValidWhatsAppGroupUrl("https://CHAT.WHATSAPP.COM/AbCdEf123"), true);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/AbCdEf123/"), true);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/AbCdEf123?context=vip_share"), true);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/AbCd_Ef-123"), true);

  // Invalid: Plain HTTP rejected (HTTPS only)
  assert.equal(isValidWhatsAppGroupUrl("http://chat.whatsapp.com/L5bZ8uYV28g70kABCD12"), false);

  // Invalid: Lookalike and attacker domains rejected
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com.attacker.com/L5bZ8uYV28g70kABCD12"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat-whatsapp.com/L5bZ8uYV28g70kABCD12"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.co/L5bZ8uYV28g70kABCD12"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://fakechat.whatsapp.com/L5bZ8uYV28g70kABCD12"), false);

  // Invalid: Non-chat WhatsApp URLs (direct chat / wa.me / marketing pages)
  assert.equal(isValidWhatsAppGroupUrl("https://wa.me/1234567890"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://api.whatsapp.com/send?phone=12345"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://www.whatsapp.com/channel/0029Va"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://whatsapp.com"), false);

  // Invalid: Embedded credentials
  assert.equal(isValidWhatsAppGroupUrl("https://user:pass@chat.whatsapp.com/L5bZ8uYV28g70kABCD12"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://attacker@chat.whatsapp.com/L5bZ8uYV28g70kABCD12"), false);

  // Invalid: Non-standard ports
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com:8080/L5bZ8uYV28g70kABCD12"), false);

  // Invalid: Empty or invalid path
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/invite"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/invite/"), false);
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/a/b/c"), false);

  // Invalid: Invalid characters in code
  assert.equal(isValidWhatsAppGroupUrl("https://chat.whatsapp.com/<script>alert(1)</script>"), false);
  assert.equal(isValidWhatsAppGroupUrl("javascript:alert(1)"), false);
  assert.equal(isValidWhatsAppGroupUrl(""), false);
});

test("3. URL normalization: case preservation of code and query params", () => {
  // Preserves exact case of invite code
  const norm1 = normalizeWhatsAppGroupUrl("https://chat.whatsapp.com/AbCdEfGhIj123");
  assert.equal(norm1, "https://chat.whatsapp.com/AbCdEfGhIj123");

  // Prepends https:// when omitted
  const norm2 = normalizeWhatsAppGroupUrl("chat.whatsapp.com/AbCdEfGhIj123");
  assert.equal(norm2, "https://chat.whatsapp.com/AbCdEfGhIj123");

  // Strips trailing slash
  const norm3 = normalizeWhatsAppGroupUrl("https://chat.whatsapp.com/AbCdEfGhIj123/");
  assert.equal(norm3, "https://chat.whatsapp.com/AbCdEfGhIj123");

  // Preserves /invite/ path structure if present
  const normInvite = normalizeWhatsAppGroupUrl("https://chat.whatsapp.com/invite/AbCdEfGhIj123");
  assert.equal(normInvite, "https://chat.whatsapp.com/invite/AbCdEfGhIj123");

  // Preserves query parameters
  const normQuery = normalizeWhatsAppGroupUrl("https://chat.whatsapp.com/AbCdEfGhIj123?context=member_invite&src=qr");
  assert.equal(normQuery, "https://chat.whatsapp.com/AbCdEfGhIj123?context=member_invite&src=qr");

  // Lowercases host only, preserves code case
  const normHost = normalizeWhatsAppGroupUrl("https://CHAT.WHATSAPP.COM/AbCdEfGhIj123");
  assert.equal(normHost, "https://chat.whatsapp.com/AbCdEfGhIj123");
});

test("4. Duplicate detection and deduplication", () => {
  // Same code with query param or trailing slash deduplicates
  const key1 = canonicalDedupeKey("WhatsApp Group", "https://chat.whatsapp.com/AbCdEfGhIj123");
  const key2 = canonicalDedupeKey("WhatsApp Group", "https://chat.whatsapp.com/AbCdEfGhIj123/");
  const key3 = canonicalDedupeKey("WhatsApp Group", "https://chat.whatsapp.com/invite/AbCdEfGhIj123");
  const key4 = canonicalDedupeKey("WhatsApp Group", "chat.whatsapp.com/AbCdEfGhIj123?context=123");

  assert.equal(key1, "chat.whatsapp.com/AbCdEfGhIj123");
  assert.equal(key2, key1);
  assert.equal(key3, key1);
  assert.equal(key4, key1);

  // Different code creates distinct dedupe key
  const keyOther = canonicalDedupeKey("WhatsApp Group", "https://chat.whatsapp.com/DifferentCode999");
  assert.notEqual(keyOther, key1);

  // cleanAccountsForType discards duplicates
  const rawDuplicates = [
    { url: "https://chat.whatsapp.com/AbCdEfGhIj123", name: "First Entry" },
    { url: "https://chat.whatsapp.com/AbCdEfGhIj123/", name: "Duplicate Entry" },
    { url: "chat.whatsapp.com/AbCdEfGhIj123?source=web", name: "Third Duplicate" },
  ];
  const cleaned = cleanAccountsForType("WhatsApp Group", rawDuplicates);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].name, "First Entry");
  assert.equal(cleaned[0].url, "https://chat.whatsapp.com/AbCdEfGhIj123");
});

test("5. Multi-URL limits: up to 3 links accepted, 4th link rejected", () => {
  const fourLinks = [
    { url: "https://chat.whatsapp.com/GroupCodeOne1111", name: "Group 1" },
    { url: "https://chat.whatsapp.com/GroupCodeTwo2222", name: "Group 2" },
    { url: "https://chat.whatsapp.com/GroupCodeThree333", name: "Group 3" },
    { url: "https://chat.whatsapp.com/GroupCodeFour4444", name: "Group 4" },
  ];

  const cleaned = cleanAccountsForType("WhatsApp Group", fourLinks);
  assert.equal(cleaned.length, 3, "Must enforce maximum 3 accounts");
  assert.equal(cleaned[0].name, "Group 1");
  assert.equal(cleaned[1].name, "Group 2");
  assert.equal(cleaned[2].name, "Group 3");
  assert.ok(!cleaned.some((a) => a.name === "Group 4"), "4th link must be rejected");
});

test("6. Tile resolution and display names", () => {
  // Case A: 1 link, no custom name -> default label "Join WhatsApp Group"
  const singleNoCustom = resolveLinkTiles("WhatsApp Group", [
    { url: "https://chat.whatsapp.com/L5bZ8uYV28g70kABCD12" },
  ]);
  assert.equal(singleNoCustom.length, 1);
  assert.equal(singleNoCustom[0].name, "Join WhatsApp Group");
  assert.equal(singleNoCustom[0].brand, "whatsapp");
  assert.equal(singleNoCustom[0].ariaLabel, "Join WhatsApp Group");
  assert.equal(singleNoCustom[0].key, "whatsapp-group-0");
  assert.equal(singleNoCustom[0].url, "https://chat.whatsapp.com/L5bZ8uYV28g70kABCD12");

  // Case B: 1 link, custom name -> custom name displayed
  const singleWithCustom = resolveLinkTiles("WhatsApp Group", [
    { url: "https://chat.whatsapp.com/L5bZ8uYV28g70kABCD12", name: "VIP Community" },
  ]);
  assert.equal(singleWithCustom.length, 1);
  assert.equal(singleWithCustom[0].name, "VIP Community");
  assert.equal(singleWithCustom[0].brand, "whatsapp");
  assert.equal(singleWithCustom[0].ariaLabel, "VIP Community on WhatsApp");
  assert.equal(singleWithCustom[0].key, "whatsapp-group-0");

  // Case C: 3 links with custom names -> distinct tiles, correct keys
  const threeCustom = resolveLinkTiles("WhatsApp Group", [
    { url: "https://chat.whatsapp.com/CodeAlpha11111111", name: "Wholesale Buyers" },
    { url: "https://chat.whatsapp.com/CodeBeta222222222", name: "Beta Testers" },
    { url: "https://chat.whatsapp.com/CodeGamma33333333", name: "VIP Lounge" },
  ]);
  assert.equal(threeCustom.length, 3);
  assert.equal(threeCustom[0].name, "Wholesale Buyers");
  assert.equal(threeCustom[0].key, "whatsapp-group-0");
  assert.equal(threeCustom[1].name, "Beta Testers");
  assert.equal(threeCustom[1].key, "whatsapp-group-1");
  assert.equal(threeCustom[2].name, "VIP Lounge");
  assert.equal(threeCustom[2].key, "whatsapp-group-2");
  for (const t of threeCustom) {
    assert.equal(t.brand, "whatsapp");
  }

  // Case D: Multiple links without custom names -> numbered fallback
  const multiNoCustom = resolveLinkTiles("WhatsApp Group", [
    { url: "https://chat.whatsapp.com/CodeAlpha11111111" },
    { url: "https://chat.whatsapp.com/CodeBeta222222222" },
  ]);
  assert.equal(multiNoCustom.length, 2);
  assert.equal(multiNoCustom[0].name, "Join WhatsApp Group 1");
  assert.equal(multiNoCustom[1].name, "Join WhatsApp Group 2");
  assert.equal(multiNoCustom[0].key, "whatsapp-group-0");
  assert.equal(multiNoCustom[1].key, "whatsapp-group-1");
});

test("7. Full profile resolution: resolveAllCardSocialTiles order and independence", () => {
  const card = {
    social: {
      Instagram: "https://instagram.com/mybrand",
      WhatsApp: "https://wa.me/919876543210", // direct chat
      Twitter: "https://twitter.com/myhandle",
    },
    socialAccounts: {
      "WhatsApp Group": [
        { url: "https://chat.whatsapp.com/CommunityInvite1", name: "Official Community" },
        { url: "https://chat.whatsapp.com/DiscussionsInvite2", name: "Open Discussions" },
      ],
    },
  };

  const tiles = resolveAllCardSocialTiles(card);
  const wagTiles = tiles.filter((t) => t.key.startsWith("whatsapp-group"));
  assert.equal(wagTiles.length, 2);
  assert.equal(wagTiles[0].name, "Official Community");
  assert.equal(wagTiles[0].url, "https://chat.whatsapp.com/CommunityInvite1");
  assert.equal(wagTiles[0].brand, "whatsapp");
  assert.equal(wagTiles[1].name, "Open Discussions");
  assert.equal(wagTiles[1].url, "https://chat.whatsapp.com/DiscussionsInvite2");
  assert.equal(wagTiles[1].brand, "whatsapp");

  // Direct WhatsApp remains completely distinct
  assert.equal(card.social.WhatsApp, "https://wa.me/919876543210");
  const igTile = tiles.find((t) => t.brand === "instagram");
  assert.ok(igTile, "Instagram tile must still be present");
});

test("8. cleanCardProfile persistence, normalization, and direct WhatsApp independence", () => {
  const rawCard = {
    id: "test-card-1",
    name: "Business Card",
    slug: "business-card",
    whatsapp: "+919876543210", // Direct WhatsApp phone
    social: {
      WhatsApp: "https://wa.me/919876543210", // Direct WhatsApp chat
      Instagram: "https://instagram.com/business",
    },
    socialAccounts: {
      "WhatsApp Group": [
        { url: "https://chat.whatsapp.com/INVITE_ONE_12345", name: "VIP Chat" },
        { url: "https://chat.whatsapp.com/INVITE_TWO_67890", name: "General Chat" },
        { url: "https://chat.whatsapp.com/INVITE_THREE_9999", name: "Announcements" },
        { url: "https://chat.whatsapp.com/INVITE_FOUR_0000", name: "Should be dropped" },
      ],
    },
  };

  const cleaned = cleanCardProfile(rawCard);

  // 1. WhatsApp Group accounts cleaned and limited to 3
  const wagAccounts = cleaned.socialAccounts?.["WhatsApp Group"];
  assert.ok(Array.isArray(wagAccounts));
  assert.equal(wagAccounts.length, 3);
  assert.equal(wagAccounts[0].name, "VIP Chat");
  assert.equal(wagAccounts[0].url, "https://chat.whatsapp.com/INVITE_ONE_12345");
  assert.equal(wagAccounts[1].name, "General Chat");
  assert.equal(wagAccounts[2].name, "Announcements");

  // 2. Primary WhatsApp Group synced to social["WhatsApp Group"]
  assert.equal(cleaned.social["WhatsApp Group"], "https://chat.whatsapp.com/INVITE_ONE_12345");

  // 3. Direct WhatsApp phone and wa.me link are completely preserved and untouched!
  assert.equal(cleaned.whatsapp, "9876543210");
  assert.equal(cleaned.social.WhatsApp, "https://wa.me/919876543210");

  // 4. Other socials untouched
  assert.equal(cleaned.social.Instagram, "https://instagram.com/business");

  // 5. Deletion persistence: removing WhatsApp Group accounts leaves it empty
  const emptiedCard = {
    ...cleaned,
    socialAccounts: {
      ...cleaned.socialAccounts,
      "WhatsApp Group": [],
    },
  };
  const reCleaned = cleanCardProfile(emptiedCard);
  assert.deepEqual(reCleaned.socialAccounts?.["WhatsApp Group"], []);
  assert.equal(reCleaned.social["WhatsApp Group"], "");
  // Direct WhatsApp STILL preserved
  assert.equal(reCleaned.whatsapp, "9876543210");
  assert.equal(reCleaned.social.WhatsApp, "https://wa.me/919876543210");
});
