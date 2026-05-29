import fs from "fs";
import path from "path";
import { TrackedEvent, OverviewStats, PageStats, FunnelStepWithStats, UserSession, UserTimeline } from "../types.js";

// Database store path
const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "analytics_db.json");

// Ensure data directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

// Global In-Memory Store
let events: TrackedEvent[] = [];

// Redis-style Cache Store with TTL tracking
interface CacheEntry {
  value: any;
  expiresAt: number;
}
const redisCache = new Map<string, CacheEntry>();

export function getCachedValue(key: string): any | null {
  const entry = redisCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    redisCache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedValue(key: string, value: any, ttlSeconds: number = 300): void {
  redisCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

// Queue for BullMQ-like Ingestion Pipeline
let ingestQueue: any[] = [];
let isProcessingQueue = false;
const BATCH_SIZE = 1000;
const FLUSH_INTERVAL_MS = 2000;

// Broadcaster for Realtime SSE updates
type SSEClient = (data: any) => void;
const sseClients = new Set<SSEClient>();

export function registerSSEClient(client: SSEClient): () => void {
  sseClients.add(client);
  // Send initial live pulse
  client({ type: "pulse", timestamp: new Date().toISOString(), liveCount: getLiveVisitorCount() });
  return () => {
    sseClients.delete(client);
  };
}

export function broadcastSSE(type: string, data: any) {
  const payload = {
    type,
    timestamp: new Date().toISOString(),
    liveCount: getLiveVisitorCount(),
    ...data,
  };
  sseClients.forEach((client) => {
    try {
      client(payload);
    } catch (e) {
      // client connection likely dead
    }
  });
}

export function getLiveVisitorCount(): number {
  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  const activeUsers = new Set<string>();
  for (let i = events.length - 1; i >= 0; i--) {
    const t = new Date(events[i].timestamp).getTime();
    if (t < fiveMinutesAgo) break; // events are chronological
    activeUsers.add(events[i].sessionId);
  }
  return activeUsers.size || 1; // Default to at least 1 (the current viewer)
}

// Ingest Worker triggering on schedule/flush
export function enqueueEvent(raw: any) {
  ingestQueue.push(raw);
  
  if (ingestQueue.length >= BATCH_SIZE) {
    flushIngestQueue();
  }
}

// Set up periodic queue flusher
setInterval(() => {
  if (ingestQueue.length > 0) {
    flushIngestQueue();
  }
}, FLUSH_INTERVAL_MS);

function flushIngestQueue() {
  if (isProcessingQueue) return;
  isProcessingQueue = true;

  const batch = ingestQueue.splice(0, BATCH_SIZE);
  const processedEvents: TrackedEvent[] = [];

  for (const raw of batch) {
    try {
      // Validate tracking event payload
      if (!raw.n || !raw.u) continue;

      // Extract User Agent metadata
      const ua = raw.ua || "Mozilla/5.0 (Unknown)";
      const { browser, os, device } = parseUserAgent(ua);

      const event: TrackedEvent = {
        id: raw.id || Math.random().toString(36).substring(2, 15),
        siteId: raw.siteId || "default",
        name: raw.n,
        url: raw.u,
        referrer: raw.r || "",
        timestamp: raw.t ? new Date(raw.t) : new Date(),
        sessionId: raw.sid || "session_unknown",
        userId: raw.uid || "user_anonymous",
        ip: raw.ip || "127.0.0.1",
        userAgent: ua,
        device,
        os,
        browser,
        utmSource: raw.utm_s || undefined,
        utmMedium: raw.utm_m || undefined,
        utmCampaign: raw.utm_c || undefined,
        properties: raw.p || {},
      };

      processedEvents.push(event);
    } catch (e) {
      console.error("Failed to parse event in batch:", e);
    }
  }

  if (processedEvents.length > 0) {
    // Binary insert to maintain sorted order by timestamp
    processedEvents.forEach((ev) => {
      // Find position using simple binary search or simple push and sort if needed
      // Since it's generally chronological, we can keep events list chronological
      events.push(ev);
    });
    
    // Ensure array is strictly sorted chronologically
    events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Save database backup
    saveDatabase();

    // Broadcast SSE realtime update
    broadcastSSE("events", {
      newEvents: processedEvents.slice(-10).map(e => ({
        id: e.id,
        name: e.name,
        url: e.url,
        timestamp: e.timestamp.toISOString(),
        browser: e.browser,
        device: e.device,
        os: e.os,
        userId: e.userId,
        utmSource: e.utmSource,
      })),
      liveCount: getLiveVisitorCount(),
    });
  }

  isProcessingQueue = false;
}

// User-Agent Parsing logic
function parseUserAgent(ua: string) {
  let browser = "Chrome";
  let os = "Windows";
  let device = "Desktop";

  const lower = ua.toLowerCase();
  
  // Device Detection
  if (lower.includes("mobi") || lower.includes("android") || lower.includes("iphone")) {
    device = "Mobile";
  } else if (lower.includes("tablet") || lower.includes("ipad")) {
    device = "Tablet";
  }

  // OS Detection
  if (lower.includes("iphone") || lower.includes("ipad") || lower.includes("ipod")) {
    os = "iOS";
  } else if (lower.includes("mac os") || lower.includes("macintosh")) {
    os = "macOS";
  } else if (lower.includes("android")) {
    os = "Android";
  } else if (lower.includes("linux")) {
    os = "Linux";
  }

  // Browser Detection
  if (lower.includes("firefox")) {
    browser = "Firefox";
  } else if (lower.includes("edg")) {
    browser = "Edge";
  } else if (lower.includes("safari") && !lower.includes("chrome") && !lower.includes("chromium")) {
    browser = "Safari";
  } else if (lower.includes("opr") || lower.includes("opera")) {
    browser = "Opera";
  }

  return { browser, os, device };
}

// Persistent Storage loading/saving
function saveDatabase() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(events, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save database to disk:", err);
  }
}

export function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      const loaded: any[] = JSON.parse(content);
      events = loaded.map((ev) => ({
        ...ev,
        timestamp: new Date(ev.timestamp),
      }));
      console.log(`Loaded ${events.length} events from database.`);
    } else {
      console.log("No existing database. Seeding data...");
      seedDatabase();
    }
  } catch (err) {
    console.error("Database loading exception, starting fresh:", err);
    seedDatabase();
  }
}

// Seeder logic to create 30 days of pristine analytics data
function seedDatabase() {
  const seededEvents: TrackedEvent[] = [];
  const now = Date.now();
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;
  const startLocalTime = now - thirtyDays;

  // Let's model high-fidelity traffic sources
  const referrers = [
    { name: "https://t.co/vsd987", ref: "Twitter / X", weight: 0.15 },
    { name: "https://news.ycombinator.com/item?id=432921", ref: "Hacker News", weight: 0.1 },
    { name: "https://github.com/trending", ref: "GitHub", weight: 0.2 },
    { name: "https://www.google.com/search?q=analytics", ref: "Google Search", weight: 0.4 },
    { name: "", ref: "Direct Traffic", weight: 0.15 }
  ];

  const utmTags = [
    { utm_s: "newsletter", utm_m: "email", utm_c: "may_prod_update", weight: 0.3 },
    { utm_s: "google", utm_m: "cpc", utm_c: "saas_intent", weight: 0.4 },
    { utm_s: "linkedin", utm_m: "social", utm_c: "hiring_post", weight: 0.3 }
  ];

  const browsersList = ["Chrome", "Safari", "Firefox", "Edge"];
  const osList = ["macOS", "Windows", "Linux", "iOS", "Android"];
  const deviceList = ["Desktop", "Mobile", "Tablet"];

  const paths = [
    { path: "/", name: "Landing Page", viewWeight: 1.0 },
    { path: "/docs", name: "Documentation", viewWeight: 0.5 },
    { path: "/pricing", name: "Pricing", viewWeight: 0.4 },
    { path: "/signup", name: "Signup Step", viewWeight: 0.2 },
    { path: "/checkout", name: "Checkout Form", viewWeight: 0.1 },
    { path: "/success", name: "Order Complete", viewWeight: 0.05 }
  ];

  // We want to simulate a realistic weekly oscillation (valleys on weekends, peaks on mid-week)
  for (let d = 0; d < 30; d++) {
    const dayStart = startLocalTime + d * 24 * 60 * 60 * 1000;
    const dayOfWeek = new Date(dayStart).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    // Scale daily volume: weekend is 40% of normal traffic
    const scaleFactor = isWeekend ? 0.4 : 1.0;
    // Generate between 100 and 180 sessions per day
    const sessionCount = Math.floor((100 + Math.random() * 80) * scaleFactor);

    for (let s = 0; s < sessionCount; s++) {
      const sessionId = `sess_${d}_${s}_${Math.random().toString(36).substring(2, 6)}`;
      const userId = `usr_${d}_${s % 30}_${Math.random().toString(36).substring(2, 6)}`;
      
      // Determine session attributes
      const refIdx = getWeightedIndex(referrers.map(r => r.weight));
      const chosenReferrer = referrers[refIdx];

      let utm: any = {};
      if (Math.random() < 0.25) { // 25% UTM attribution
        const utmIdx = getWeightedIndex(utmTags.map(u => u.weight));
        utm = utmTags[utmIdx];
      }

      const isMobile = Math.random() < 0.4;
      const device = isMobile ? (Math.random() < 0.8 ? "Mobile" : "Tablet") : "Desktop";
      const os = isMobile ? (Math.random() < 0.55 ? "iOS" : "Android") : (Math.random() < 0.6 ? "macOS" : (Math.random() < 0.3 ? "Windows" : "Linux"));
      const browser = isMobile ? "Safari" : browsersList[Math.floor(Math.random() * browsersList.length)];

      // Determine how far this user goes in the funnel
      // 40% Bounce immediately (only Page 1)
      // 30% Go to Pricing / Docs (Page 1 -> Page 2)
      // 15% Sign up (Page 1 -> Page 2 -> Page 3 -> Page 4)
      // 10% Enter checkout (Page 1 -> Page 2 -> Page 3 -> Page 4 -> Page 5)
      // 5% Purchase (Complete success)
      const rng = Math.random();
      let stepsToTake = 1;
      if (rng > 0.4 && rng <= 0.7) stepsToTake = 2; // landing page + pricing/docs
      else if (rng > 0.7 && rng <= 0.85) stepsToTake = 4; // land -> pricing -> signup -> success
      else if (rng > 0.85 && rng <= 0.95) stepsToTake = 5; // to checkout
      else if (rng > 0.95) stepsToTake = 6; // complete transaction

      let sessionTimeCursor = dayStart + Math.floor(Math.random() * 24 * 60 * 60 * 1000);

      const sessionPaths: string[] = [];
      if (stepsToTake >= 1) sessionPaths.push("/");
      if (stepsToTake >= 2) sessionPaths.push(Math.random() < 0.65 ? "/pricing" : "/docs");
      if (stepsToTake >= 3 || stepsToTake >= 4) {
        // Doc viewers don't always signup. Let's redirect Doc viewers
        sessionPaths.push("/signup");
      }
      if (stepsToTake >= 5) {
        sessionPaths.push("/checkout");
      }
      if (stepsToTake >= 6) {
        sessionPaths.push("/success");
      }

      for (let pIdx = 0; pIdx < sessionPaths.length; pIdx++) {
        const pathSlug = sessionPaths[pIdx];
        const pageMeta = paths.find(p => p.path === pathSlug) || paths[0];

        // Unique Event ID
        const eventId = `ev_${Math.random().toString(36).substring(2, 10)}`;
        
        seededEvents.push({
          id: eventId,
          siteId: "default",
          name: "pageview",
          url: `https://analytics.example.com${pathSlug}`,
          referrer: pIdx === 0 ? chosenReferrer.name : `https://analytics.example.com${sessionPaths[pIdx - 1]}`,
          timestamp: new Date(sessionTimeCursor),
          sessionId,
          userId,
          ip: `192.168.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`,
          userAgent: `Mozilla/5.0 (${os}; ${device}) AppleWebKit/537.36 (KHTML, like Firefox78)`,
          device,
          os,
          browser,
          utmSource: pIdx === 0 ? utm.utm_s : undefined,
          utmMedium: pIdx === 0 ? utm.utm_m : undefined,
          utmCampaign: pIdx === 0 ? utm.utm_c : undefined,
          properties: {}
        });

        // Simulating 50% chance of triggering a custom interaction event on Landing/Pricing pages
        if (pathSlug === "/" && Math.random() < 0.4) {
          sessionTimeCursor += Math.floor(Math.random() * 10000) + 1000; // scroll down 2-10s
          seededEvents.push({
            id: `ev_scroll_${Math.random().toString(36).substring(2, 10)}`,
            siteId: "default",
            name: "interactive_scroll",
            url: `https://analytics.example.com${pathSlug}`,
            referrer: pIdx === 0 ? chosenReferrer.name : `https://analytics.example.com${sessionPaths[pIdx - 1]}`,
            timestamp: new Date(sessionTimeCursor),
            sessionId,
            userId,
            ip: `192.168.1.1`,
            userAgent: `Mozilla/5.0`,
            device,
            os,
            browser,
            properties: { scrollDepth: "50%" }
          });
        }

        if (pathSlug === "/pricing" && Math.random() < 0.5) {
          sessionTimeCursor += Math.floor(Math.random() * 8000) + 500;
          seededEvents.push({
            id: `ev_click_${Math.random().toString(36).substring(2, 10)}`,
            siteId: "default",
            name: "pricing_tier_click",
            url: `https://analytics.example.com${pathSlug}`,
            referrer: `https://analytics.example.com/`,
            timestamp: new Date(sessionTimeCursor),
            sessionId,
            userId,
            ip: `192.168.1.1`,
            userAgent: `Mozilla/5.0`,
            device,
            os,
            browser,
            properties: { tier: Math.random() < 0.7 ? "Pro Plan" : "Enterprise Plan" }
          });
        }

        // Advance cursor time spent on page between 15 seconds to 3 minutes
        sessionTimeCursor += Math.floor(Math.random() * 165000) + 15000;
      }
    }
  }

  events = seededEvents;
  events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  saveDatabase();
  console.log(`Seeded ${events.length} events successfully.`);
}

function getWeightedIndex(weights: number[]): number {
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

// -------------------------------------------------------------
// ANALYTICS QUERIES (with Cache-aside)
// -------------------------------------------------------------

export function queryOverviewStats(startDateStr: string, endDateStr: string): OverviewStats {
  const cacheKey = `overview_${startDateStr}_${endDateStr}`;
  const cached = getCachedValue(cacheKey);
  if (cached) return cached;

  const start = new Date(`${startDateStr}T00:00:00Z`).getTime();
  const end = new Date(`${endDateStr}T23:59:59Z`).getTime();
  const rangeMs = end - start;
  
  // Calculate previous interval bounds for period-over-period scaling
  const prevStart = start - rangeMs - 1000;
  const prevEnd = start - 1000;

  const currentEvents = events.filter((ev) => {
    const t = ev.timestamp.getTime();
    return t >= start && t <= end;
  });

  const previousEvents = events.filter((ev) => {
    const t = ev.timestamp.getTime();
    return t >= prevStart && t <= prevEnd;
  });

  // Calculate metrics
  const currStats = calculateBasicMetrics(currentEvents);
  const prevStats = calculateBasicMetrics(previousEvents);

  const res: OverviewStats = {
    pageviews: {
      current: currStats.pageviews,
      previous: prevStats.pageviews,
      changePercent: calculateChangePercent(currStats.pageviews, prevStats.pageviews),
    },
    uniques: {
      current: currStats.uniques,
      previous: prevStats.uniques,
      changePercent: calculateChangePercent(currStats.uniques, prevStats.uniques),
    },
    bounceRate: {
      current: Math.round(currStats.bounceRate * 10) / 10,
      previous: Math.round(prevStats.bounceRate * 10) / 10,
      changePercent: Math.round((currStats.bounceRate - prevStats.bounceRate) * 10) / 10, // absolute diff in percentage
    },
    avgDuration: {
      current: Math.round(currStats.avgDuration),
      previous: Math.round(prevStats.avgDuration),
      changePercent: calculateChangePercent(currStats.avgDuration, prevStats.avgDuration),
    },
  };

  setCachedValue(cacheKey, res, 60); // 1-minute TTL cache
  return res;
}

function calculateBasicMetrics(evs: TrackedEvent[]) {
  const pageviews = evs.filter((e) => e.name === "pageview").length;
  
  const uniqueUsers = new Set<string>();
  evs.forEach((e) => uniqueUsers.add(e.userId));
  const uniques = uniqueUsers.size;

  // Session aggregate counts to compute bounces and duration
  const sessionDurations: Record<string, { first: number; last: number; count: number }> = {};
  
  evs.forEach((e) => {
    const t = e.timestamp.getTime();
    if (!sessionDurations[e.sessionId]) {
      sessionDurations[e.sessionId] = { first: t, last: t, count: 0 };
    }
    const s = sessionDurations[e.sessionId];
    if (t < s.first) s.first = t;
    if (t > s.last) s.last = t;
    if (e.name === "pageview") {
      s.count += 1;
    }
  });

  const sessions = Object.values(sessionDurations);
  const totalSessions = sessions.length;

  let bounces = 0;
  let totalDurationsSec = 0;

  sessions.forEach((s) => {
    if (s.count <= 1) {
      bounces += 1;
    }
    const sessionLengthSec = (s.last - s.first) / 1000;
    totalDurationsSec += sessionLengthSec;
  });

  const bounceRate = totalSessions > 0 ? (bounces / totalSessions) * 100 : 0;
  const avgDuration = totalSessions > 0 ? totalDurationsSec / totalSessions : 0;

  return {
    pageviews,
    uniques,
    bounceRate,
    avgDuration,
  };
}

function calculateChangePercent(cur: number, prev: number): number {
  if (prev === 0) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

// Hourly / Daily aggregated time-series data
export function queryTimelineData(startDateStr: string, endDateStr: string) {
  const cacheKey = `timeline_${startDateStr}_${endDateStr}`;
  const cached = getCachedValue(cacheKey);
  if (cached) return cached;

  const start = new Date(`${startDateStr}T00:00:00Z`).getTime();
  const end = new Date(`${endDateStr}T23:59:59Z`).getTime();

  // Pick aggregation buckets depending on date-range depth
  const rangeDays = (end - start) / (24 * 60 * 60 * 1000);
  const bucketByDay = rangeDays > 2;

  // Key format helper
  const getKey = (d: Date) => {
    if (bucketByDay) {
      return d.toISOString().split("T")[0]; // YYYY-MM-DD
    } else {
      const h = d.toISOString().split("T")[1].substring(0, 2);
      return `${d.toISOString().split("T")[0]} ${h}:00`; // YYYY-MM-DD HH:00
    }
  };

  const currentEvents = events.filter((ev) => {
    const t = ev.timestamp.getTime();
    return t >= start && t <= end;
  });

  const timelineMap = new Map<string, { pageviews: number; uniques: Set<string>; customEvents: number }>();

  // Fill empty intervals to ensure chart continuous scale
  let cursor = start;
  const stepSize = bucketByDay ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
  while (cursor <= end) {
    const dtKey = getKey(new Date(cursor));
    timelineMap.set(dtKey, { pageviews: 0, uniques: new Set<string>(), customEvents: 0 });
    cursor += stepSize;
  }

  currentEvents.forEach((ev) => {
    const key = getKey(ev.timestamp);
    let entry = timelineMap.get(key);
    if (!entry) {
      entry = { pageviews: 0, uniques: new Set<string>(), customEvents: 0 };
      timelineMap.set(key, entry);
    }
    if (ev.name === "pageview") {
      entry.pageviews += 1;
    } else {
      entry.customEvents += 1;
    }
    entry.uniques.add(ev.userId);
  });

  const result = Array.from(timelineMap.entries()).map(([timeLabel, entry]) => ({
    time: timeLabel,
    pageviews: entry.pageviews,
    uniques: entry.uniques.size,
    customEvents: entry.customEvents,
  }));

  setCachedValue(cacheKey, result, 60);
  return result;
}

// TOP PAGES TABLE WITH VIEWS, UNIQUES, AVG TIME AND EXIT RATE
export function queryTopPages(startDateStr: string, endDateStr: string): PageStats[] {
  const cacheKey = `pages_${startDateStr}_${endDateStr}`;
  const cached = getCachedValue(cacheKey);
  if (cached) return cached;

  const start = new Date(`${startDateStr}T00:00:00Z`).getTime();
  const end = new Date(`${endDateStr}T23:59:59Z`).getTime();

  // filter events
  const currentEvents = events.filter((ev) => {
    const t = ev.timestamp.getTime();
    return t >= start && t <= end;
  });

  const pageviews = currentEvents.filter((e) => e.name === "pageview");

  // Track page-level stats
  const pageStatsMap = new Map<string, {
    views: number;
    uniques: Set<string>;
    totalTimeSpentSec: number;
    exitCount: number;
    visitsCount: number;
  }>();

  // Group events by session, sorted chronologically to compute durations and exits
  const sessionPages: Record<string, TrackedEvent[]> = {};
  currentEvents.forEach((e) => {
    if (!sessionPages[e.sessionId]) {
      sessionPages[e.sessionId] = [];
    }
    sessionPages[e.sessionId].push(e);
  });

  Object.entries(sessionPages).forEach(([sessionId, sEvents]) => {
    // Sort chronologically inside session
    sEvents.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const sessionPageviews = sEvents.filter((e) => e.name === "pageview");

    sessionPageviews.forEach((pEv, idx) => {
      const url = pEv.url;
      if (!pageStatsMap.has(url)) {
        pageStatsMap.set(url, { views: 0, uniques: new Set(), totalTimeSpentSec: 0, exitCount: 0, visitsCount: 0 });
      }
      const pStats = pageStatsMap.get(url)!;
      pStats.views += 1;
      pStats.uniques.add(pEv.userId);
      pStats.visitsCount += 1;

      // Exit Rate detection: Is this the final pageview in the session?
      const isLastPageview = idx === sessionPageviews.length - 1;
      if (isLastPageview) {
        pStats.exitCount += 1;
      }

      // Average Time Spent Calculation: difference with the next event inside the session (including custom events)
      if (idx < sessionPageviews.length - 1) {
        const nextTime = sessionPageviews[idx + 1].timestamp.getTime();
        const durationSec = Math.max(0, (nextTime - pEv.timestamp.getTime()) / 1000);
        pStats.totalTimeSpentSec += Math.min(300, durationSec); // Cap duration per pageview at 5 mins to filter browser-idle outliers
      } else {
        // Assume default exit stay duration of 15 seconds
        pStats.totalTimeSpentSec += 15;
      }
    });
  });

  const pageStatsList: PageStats[] = Array.from(pageStatsMap.entries()).map(([url, s]) => {
    return {
      url: url.replace(/^https?:\/\/[^\/]+/, "") || "/", // Make paths human readable
      views: s.views,
      uniques: s.uniques.size,
      avgTime: s.visitsCount > 0 ? Math.round(s.totalTimeSpentSec / s.visitsCount) : 0,
      exitRate: s.visitsCount > 0 ? Math.round((s.exitCount / s.visitsCount) * 100) : 0,
    };
  });

  // Sort by pageviews descending
  pageStatsList.sort((a, b) => b.views - a.views);

  setCachedValue(cacheKey, pageStatsList, 60);
  return pageStatsList;
}

// FUNNEL STATISTICS EVALUATOR
export function queryFunnelStats(
  steps: { name: string; targetPath: string }[],
  startDateStr: string,
  endDateStr: string
): FunnelStepWithStats[] {
  const start = new Date(`${startDateStr}T00:00:00Z`).getTime();
  const end = new Date(`${endDateStr}T23:59:59Z`).getTime();

  // Filter site traffic in interval
  const currentEvents = events.filter((ev) => {
    const t = ev.timestamp.getTime();
    return t >= start && t <= end && ev.name === "pageview";
  });

  // Group events by users to find funnel progress
  const userPageviews: Record<string, { path: string; timestamp: number }[]> = {};
  currentEvents.forEach((ev) => {
    const cleanPath = ev.url.replace(/^https?:\/\/[^\/]+/, "") || "/";
    if (!userPageviews[ev.userId]) {
      userPageviews[ev.userId] = [];
    }
    userPageviews[ev.userId].push({ path: cleanPath, timestamp: ev.timestamp.getTime() });
  });

  // For each user, analyze sequential progressive steps completed
  const stepCounts = new Array(steps.length).fill(0);

  Object.values(userPageviews).forEach((pvList) => {
    // Sort pageviews user made chronologically
    pvList.sort((a, b) => a.timestamp - b.timestamp);

    let currentStepSearchIndex = 0;
    let lastMatchedTimestamp = 0;

    for (const pv of pvList) {
      if (currentStepSearchIndex >= steps.length) break;

      const stepTarget = steps[currentStepSearchIndex].targetPath;
      // Match path name ignoring trailing slashes
      const isMatch = pv.path === stepTarget || 
                      (pv.path.endsWith("/") && pv.path.slice(0, -1) === stepTarget) ||
                      (stepTarget.endsWith("/") && stepTarget.slice(0, -1) === pv.path);

      if (isMatch && pv.timestamp >= lastMatchedTimestamp) {
        stepCounts[currentStepSearchIndex] += 1;
        lastMatchedTimestamp = pv.timestamp;
        currentStepSearchIndex += 1; // User qualified for next step, keep monitoring
      }
    }
  });

  const firstStepCount = stepCounts[0] || 0;

  return steps.map((step, idx) => {
    const count = stepCounts[idx] || 0;
    const prevCount = idx > 0 ? stepCounts[idx - 1] : count;

    const percentageOfFirst = firstStepCount > 0 ? Math.round((count / firstStepCount) * 100) : 0;
    const conversionRate = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;
    const dropOffRate = 100 - conversionRate;

    return {
      stepIndex: idx + 1,
      name: step.name,
      targetPath: step.targetPath,
      count,
      percentageOfFirst,
      conversionRate: idx === 0 ? 100 : conversionRate,
      dropOffRate: idx === 0 ? 0 : dropOffRate,
    };
  });
}

// USER EXPLORER: GROUPS EVENTS INTO DETAILED USER AND SESSION LOGS
export function queryUserExplorer(): UserTimeline[] {
  const cacheKey = `user_explorer`;
  const cached = getCachedValue(cacheKey);
  if (cached) return cached;

  // Let's take the last 50 distinct users for timeline rendering to keep performance optimal
  const userTimelines: Record<string, {
    sessionId: string;
    browser: string;
    os: string;
    device: string;
    startedAt: string;
    events: { id: string; name: string; url: string; timestamp: string; properties: Record<string, any> }[];
  }[]> = {};

  // Sort events reverse chronologically to show fresh telemetry first
  const sortedEvents = [...events].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  sortedEvents.forEach((ev) => {
    const uId = ev.userId;
    if (!userTimelines[uId]) {
      userTimelines[uId] = [];
    }

    let session = userTimelines[uId].find(s => s.sessionId === ev.sessionId);
    if (!session) {
      session = {
        sessionId: ev.sessionId,
        browser: ev.browser || "Chrome",
        os: ev.os || "macOS",
        device: ev.device || "Desktop",
        startedAt: ev.timestamp.toISOString(),
        events: []
      };
      userTimelines[uId].push(session);
    }

    session.events.push({
      id: ev.id,
      name: ev.name,
      url: ev.url.replace(/^https?:\/\/[^\/]+/, "") || "/",
      timestamp: ev.timestamp.toISOString(),
      properties: ev.properties || {},
    });
  });

  const result: UserTimeline[] = Object.entries(userTimelines).map(([userId, sessions]) => {
    // Sort sessions in ascending order for nested timeline, but keep users sorted by newest session first
    sessions.forEach((s) => {
      s.events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    });
    return {
      userId,
      sessions: sessions.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
    };
  });

  // Sort users by their most recent activity timestamp
  result.sort((a, b) => {
    const tA = a.sessions[0] ? new Date(a.sessions[0].startedAt).getTime() : 0;
    const tB = b.sessions[0] ? new Date(b.sessions[0].startedAt).getTime() : 0;
    return tB - tA;
  });

  // Slice results
  const slicedResult = result.slice(0, 100);

  setCachedValue(cacheKey, slicedResult, 10); // Cache for 10 seconds only
  return slicedResult;
}

// Pre-load database on startup
loadDatabase();
