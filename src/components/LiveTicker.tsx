import React, { useState, useEffect, useRef } from "react";
import { Activity, Play, Radio, Users, CheckCircle, Smartphone, Globe, Layers, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LiveLog {
  id: string;
  name: string;
  url: string;
  timestamp: string;
  browser?: string;
  os?: string;
  device?: string;
  utmSource?: string;
}

interface LiveTickerProps {
  id: string;
  onEventReceived?: () => void; // Trigger callback to refresh parent metrics
}

export default function LiveTicker({ id, onEventReceived }: LiveTickerProps) {
  const [liveCount, setLiveCount] = useState(3);
  const [liveEvents, setLiveEvents] = useState<LiveLog[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [isSimulating, setIsSimulating] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  // Set up SSE EventStream subscription
  useEffect(() => {
    setConnectionStatus("connecting");
    const es = new EventSource("/api/live");
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnectionStatus("connected");
    };

    es.onerror = () => {
      setConnectionStatus("disconnected");
    };

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        
        if (payload.type === "pulse" || payload.type === "events") {
          if (payload.liveCount !== undefined) {
            setLiveCount(payload.liveCount);
          }
        }

        if (payload.type === "events" && payload.newEvents) {
          setLiveEvents((prev) => {
            const merged = [...payload.newEvents, ...prev];
            // Enforce ring-buffer cap of 30 items
            return merged.slice(0, 30);
          });

          // Flash notification
          const newest = payload.newEvents[payload.newEvents.length - 1];
          if (newest) {
            setNotification(`Live Action: ${newest.name.replace(/_/g, " ")} on '${newest.url}'`);
            setTimeout(() => setNotification(null), 3000);
          }

          // Trigger parent metric reload
          if (onEventReceived) {
            onEventReceived();
          }
        }
      } catch (err) {
        console.error("Failed to parse SSE payload string:", err);
      }
    };

    return () => {
      es.close();
    };
  }, [onEventReceived]);

  // Demo simulator trigger: commands express server to mock and upload a web-activity packet
  const triggerSimulator = async (eventType: string, targetPath: string) => {
    setIsSimulating(true);
    try {
      const response = await fetch("/api/simulator/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: eventType,
          path: targetPath,
          currentUrl: `https://analytics.example.com${targetPath}`
        })
      });

      if (response.ok) {
        // SSE will catch and push this back down to the UI
      }
    } catch (e) {
      console.error("Simulator error firing", e);
    } finally {
      setTimeout(() => setIsSimulating(false), 500);
    }
  };

  return (
    <div id={id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm overflow-hidden">
      
      {/* Live active widget row */}
      <div className="flex items-center justify-between border-b border-zinc-850 pb-4 mb-4">
        <div className="flex items-center gap-2">
          <div className="relative flex h-2.5 w-2.5">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              connectionStatus === "connected" ? "bg-emerald-400" : "bg-rose-400"
            }`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
              connectionStatus === "connected" ? "bg-emerald-500" : "bg-rose-500"
            }`}></span>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white">Live Monitoring Stream</h4>
            <div className="text-[10px] text-zinc-500 font-mono flex items-center gap-1.5 uppercase mt-0.5">
              <span>Channel: {connectionStatus}</span>
            </div>
          </div>
        </div>

        {/* Live Visitor Bubble */}
        <div className="flex items-center gap-2 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
          <Users className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-xs font-mono font-bold text-emerald-400">{liveCount}</span>
          <span className="text-[9px] font-semibold text-emerald-300 tracking-wide uppercase">live</span>
        </div>
      </div>

      {/* Simulator Actions Console */}
      <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850 mb-4 text-left">
        <h5 className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
          <Play className="w-3 h-3 text-emerald-500 fill-emerald-500" /> Web Event Simulator
        </h5>
        
        <p className="text-[10px] text-zinc-500 mt-1">
          Perform a manual test on the web visitor queue. Click an action to simulate synthetic page transitions or checkout completions instantly.
        </p>
        
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3">
          <button
            onClick={() => triggerSimulator("pageview", "/")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white rounded text-[10px] font-mono hover:bg-zinc-850 transition-all flex items-center gap-1"
          >
            <Smartphone className="w-2.5 h-2.5" />
            /landing
          </button>
          
          <button
            onClick={() => triggerSimulator("pageview", "/pricing")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white rounded text-[10px] font-mono hover:bg-zinc-850 transition-all flex items-center gap-1"
          >
            <Smartphone className="w-2.5 h-2.5" />
            /pricing
          </button>
          
          <button
            onClick={() => triggerSimulator("pricing_tier_click", "/pricing")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 text-amber-450 hover:text-white rounded text-[10px] font-mono hover:bg-zinc-850 transition-all flex items-center gap-1 text-amber-400 border-amber-500/10"
          >
            <Layers className="w-2.5 h-2.5" />
            click_pro
          </button>

          <button
            onClick={() => triggerSimulator("pageview", "/signup")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white rounded text-[10px] font-mono hover:bg-zinc-850 transition-all flex items-center gap-1"
          >
            <Smartphone className="w-2.5 h-2.5" />
            /signup
          </button>

          <button
            onClick={() => triggerSimulator("pageview", "/checkout")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white rounded text-[10px] font-mono hover:bg-zinc-850 transition-all flex items-center gap-1"
          >
            <Smartphone className="w-2.5 h-2.5" />
            /checkout
          </button>

          <button
            onClick={() => triggerSimulator("pageview", "/success")}
            disabled={isSimulating}
            className="px-2.5 py-1.5 bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 hover:text-white rounded text-[10px] font-mono hover:bg-emerald-900/10 transition-all flex items-center gap-1"
          >
            <CheckCircle className="w-2.5 h-2.5" />
            /success (buy)
          </button>
        </div>
      </div>

      {/* Floating active visual alerts */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.95 }}
            className="mb-3.5 bg-zinc-950 px-3.5 py-2 rounded-lg text-[10px] font-semibold text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5 text-left"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse-once" />
            <span className="truncate flex-1">{notification}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Rolling Ticker logs */}
      <div className="h-[250px] overflow-y-auto space-y-1.5 text-left pr-1 select-none">
        {liveEvents.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
            <Radio className="w-5 h-5 text-zinc-600 mb-2 animate-pulse" />
            <span className="text-[10px] font-mono">Listening for new browser actions...</span>
            <span className="text-[9px] text-zinc-650 mt-1 max-w-xs">Use the simulator panel above or refresh this page to register direct hits!</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {liveEvents.map((log) => {
              const cleanPath = log.url.replace(/^https?:\/\/[^\/]+/, "") || "/";
              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-2.5 rounded-lg border border-zinc-850/50 bg-zinc-950/30 flex items-center justify-between text-[11px] font-mono hover:bg-zinc-800 transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[9px] px-1.5 py-0.5 rounded leading-none border font-bold ${
                        log.name === "pageview" ? "bg-blue-900/10 text-blue-400 border-blue-500/10" : "bg-amber-900/10 text-amber-400 border-amber-500/10"
                      }`}>
                        {log.name.toLowerCase()}
                      </span>
                      <span className="text-zinc-200 truncate max-w-[130px] font-medium" title={log.url}>
                        {cleanPath}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-[9px] text-zinc-500">
                      <span>{log.os || "macOS"}</span>
                      <span>•</span>
                      <span>{log.browser || "Chrome"}</span>
                      {log.utmSource && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-500">utm:{log.utmSource}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <span className="text-[9px] text-zinc-500 flex-shrink-0 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

    </div>
  );
}
