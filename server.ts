import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { 
  enqueueEvent, 
  queryOverviewStats, 
  queryTimelineData, 
  queryTopPages, 
  queryFunnelStats, 
  queryUserExplorer,
  registerSSEClient,
  getLiveVisitorCount
} from "./src/server/db.js";
import { trackingScript } from "./src/server/tracker.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // In production, trust reverse proxy header (Nginx / Cloud Run) for accurate IP tracking
  app.set("trust proxy", true);

  // Parse JSON payloads
  app.use(express.json({ limit: "1mb" }));
  
  // Custom Raw text parser for navigator.sendBeacon where Content-Type is text/plain or raw Blob types
  app.use(express.text({ type: "*/*", limit: "1mb" }));

  // Serve vanilla browser tracker file
  app.get("/tracker.js", (req, res) => {
    res.set("Content-Type", "application/javascript");
    res.send(trackingScript);
  });

  // POST /collect - High-perf web vitals / tracking collector ingestion
  app.post("/api/collect", (req, res) => {
    let payload;
    try {
      if (typeof req.body === "object") {
        payload = req.body;
      } else if (typeof req.body === "string" && req.body.trim()) {
        payload = JSON.parse(req.body);
      }
    } catch (e) {
      // payload not json, fail silently to prevent browser logs
      return res.status(400).json({ error: "Invalid payload format" });
    }

    if (!payload || !payload.n || !payload.u) {
      return res.status(400).json({ error: "Missing required properties" });
    }

    // Attach server context (IP Address, User-Agent backfill if needed)
    payload.ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "127.0.0.1";
    if (Array.isArray(payload.ip)) {
      payload.ip = payload.ip[0];
    }
    if (payload.ip.startsWith("::ffff:")) {
      payload.ip = payload.ip.substring(7);
    }
    payload.ua = payload.ua || req.headers["user-agent"] || "Mozilla/5.0";

    // Enqueue for microbatch insertion
    enqueueEvent(payload);

    // 202 Accepted is standard for decoupled ingestion pipelines
    res.status(202).json({ status: "queued" });
  });

  // REALTIME SERVER-SENT EVENTS (SSE) ROUTER
  app.get("/api/live", (req, res) => {
    // Write standard SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no", // bypass NGINX proxy buffering
    });

    // Write initial heartbeat
    res.write("data: " + JSON.stringify({ type: "connect", message: "Live connection established" }) + "\n\n");

    const sendData = (payload: any) => {
      res.write("data: " + JSON.stringify(payload) + "\n\n");
    };

    // Subscribe to SSE active emitter
    const unsubscribe = registerSSEClient(sendData);

    // Keep SSE connection alive with an active ping heartbeat every 15 seconds
    const heartbeat = setInterval(() => {
      res.write("data: " + JSON.stringify({ type: "heartbeat" }) + "\n\n");
    }, 15000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // API ROUTE: Analytics core overview cards over DateRange selection
  app.get("/api/analytics/overview", (req, res) => {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Missing startDate or endDate parameter" });
    }

    try {
      const stats = queryOverviewStats(startDate as string, endDate as string);
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // API ROUTE: Get continuous pre-aggregated stats for chronological rendering
  app.get("/api/analytics/timeline", (req, res) => {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Missing startDate or endDate parameter" });
    }

    try {
      const d = queryTimelineData(startDate as string, endDate as string);
      res.json(d);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // API ROUTE: Pages stats
  app.get("/api/analytics/pages", (req, res) => {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Missing startDate or endDate parameter" });
    }

    try {
      const data = queryTopPages(startDate as string, endDate as string);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // API ROUTE: Multi-step funnels mapping with sequence conversion metrics
  app.post("/api/analytics/funnels", (req, res) => {
    const { startDate, endDate, steps } = req.body;
    if (!startDate || !endDate || !steps || !Array.isArray(steps)) {
      return res.status(400).json({ error: "Missing startDate, endDate or steps array" });
    }

    try {
      const data = queryFunnelStats(steps, startDate, endDate);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // API ROUTE: User explorer grouping logs by session timelines
  app.get("/api/analytics/users", (req, res) => {
    try {
      const trackers = queryUserExplorer();
      res.json(trackers);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // DEMO SIMULATOR API: Handy simulator endpoint to generate custom demo events asynchronously!
  app.post("/api/simulator/trigger", (req, res) => {
    const { name, path: pagePath, currentUrl } = req.body;
    const names = ["pageview", "pricing_tier_click", "docs_navigation", "signup_submit", "checkout_stripe_complete", "interactive_scroll"];
    const endpoints = [
      "/",
      "/docs",
      "/pricing",
      "/signup",
      "/checkout",
      "/success"
    ];

    const randomName = name || names[Math.floor(Math.random() * names.length)];
    const randomPath = pagePath || endpoints[Math.floor(Math.random() * endpoints.length)];
    const uid = "usr_demo_" + Math.random().toString(36).substring(2, 6);
    const sid = "sess_demo_" + Math.random().toString(36).substring(2, 6);

    const mockObj = {
      n: randomName,
      u: currentUrl || `https://analytics.example.com${randomPath}`,
      r: "https://t.co/landing",
      uid,
      sid,
      ua: navigator?.userAgent || "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      utm_s: "social_simulator",
      utm_m: "live_feed",
      utm_c: "demo_pulse",
      t: new Date().toISOString()
    };

    enqueueEvent(mockObj);
    res.json({ success: true, message: "Registered demo event simulation", data: mockObj });
  });

  // FRONTEND SERVER / INTEGRATION MIDDLEWARES
  if (process.env.NODE_ENV !== "production") {
    // Connect Development Vite Server Middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve Static Production build assets built via npm run build
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // PORT bindings
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server executing successfully under sandbox port ${PORT}`);
  });
}

startServer();
