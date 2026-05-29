import React, { useState, useEffect, useCallback } from "react";
import { format, subDays, parseISO } from "date-fns";
import { 
  BarChart3, 
  Eye, 
  Users, 
  Clock, 
  ArrowRight, 
  Terminal, 
  Layers, 
  Code2, 
  RefreshCcw, 
  AlertCircle,
  Copy,
  Check
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import MetricCard from "./components/MetricCard.js";
import AnalyticsChart from "./components/AnalyticsChart.js";
import PagesTable from "./components/PagesTable.js";
import FunnelViewer from "./components/FunnelViewer.js";
import UserExplorer from "./components/UserExplorer.js";
import LiveTicker from "./components/LiveTicker.js";
import { OverviewStats, PageStats, UserTimeline } from "./types.js";

type TabId = "overview" | "pages" | "funnels" | "users" | "setup";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  
  // Date range selectors calculated using date-fns
  const [datePreset, setDatePreset] = useState<"7" | "14" | "30">("7");
  const [startDate, setStartDate] = useState(() => format(subDays(new Date(), 7), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(() => format(new Date(), "yyyy-MM-dd"));

  // State caches for metrics
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [pages, setPages] = useState<PageStats[]>([]);
  const [users, setUsers] = useState<UserTimeline[]>([]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [clipbAction, setClipbAction] = useState(false);

  // Auto-fill active preset parameters using date-fns
  useEffect(() => {
    const days = parseInt(datePreset, 10);
    const start = format(subDays(new Date(), days), "yyyy-MM-dd");
    const end = format(new Date(), "yyyy-MM-dd");
    setStartDate(start);
    setEndDate(end);
  }, [datePreset]);

  // Primary loader function
  const fetchDashboardMetrics = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const qParams = `startDate=${startDate}&endDate=${endDate}`;
      
      const [overviewRes, timelineRes, pagesRes, usersRes] = await Promise.all([
        fetch(`/api/analytics/overview?${qParams}`).then((r) => r.json()),
        fetch(`/api/analytics/timeline?${qParams}`).then((r) => r.json()),
        fetch(`/api/analytics/pages?${qParams}`).then((r) => r.json()),
        fetch("/api/analytics/users").then((r) => r.json())
      ]);

      if (overviewRes.error || timelineRes.error || pagesRes.error || usersRes.error) {
        throw new Error("Missing parameters inside aggregation pipeline");
      }

      setOverview(overviewRes);
      setTimeline(timelineRes);
      setPages(pagesRes);
      setUsers(usersRes);
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || "Could not synchronize server analytics. Please retry.");
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate]);

  // Trigger metrics reload on filter adjustments
  useEffect(() => {
    fetchDashboardMetrics();
  }, [fetchDashboardMetrics]);

  // Format active date-range labels cleanly with date-fns
  const displayRangeLabel = () => {
    try {
      const sLabel = format(parseISO(startDate), "MMM dd, yyyy");
      const eLabel = format(parseISO(endDate), "MMM dd, yyyy");
      return `${sLabel} - ${eLabel}`;
    } catch {
      return `${startDate} - ${endDate}`;
    }
  };

  // Tracking setup copy script text
  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "https://analytics.example.com";
  const setupSnippet = `<!-- PixelAnalytics Async Tracking Code Snippet -->
<script
  async
  defer
  data-site-id="my-custom-saas-app"
  data-endpoint="${currentOrigin}/api/collect"
  src="${currentOrigin}/tracker.js"
></script>`;

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(setupSnippet);
    setClipbAction(true);
    setTimeout(() => setClipbAction(false), 2000);
  };

  // Format session durations readable (e.g., 2m 14s)
  const formatDurationValue = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return "0s";
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const mins = Math.floor(seconds / 60);
    const remainingSecs = Math.round(seconds % 60);
    return `${mins}m ${remainingSecs}s`;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-emerald-500/20 selection:text-emerald-300">
      
      {/* Upper Navigation Header */}
      <header className="border-b border-zinc-850 bg-zinc-900/60 sticky top-0 backdrop-blur z-30">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center p-1 border border-emerald-500/20 shadow shadow-emerald-500/20">
              <BarChart3 className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-white">PixelAnalytics</span>
              <span className="text-[10px] font-mono text-zinc-500 font-medium ml-1.5 px-1.5 py-0.5 bg-zinc-950 border border-zinc-850 rounded">V1.2.0</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            {/* Live Indicator tag */}
            <span className="text-zinc-500 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Ingestion online
            </span>
          </div>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 py-8">
        
        {/* Workspace Controls (Date selector and Visual Tabs) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-zinc-850 mb-8">
          
          {/* Tabs switch */}
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 self-start overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveTab("overview")}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "overview" ? "bg-zinc-850 text-white shadow" : "text-zinc-400 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Overview
            </button>
            <button
              onClick={() => setActiveTab("pages")}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "pages" ? "bg-zinc-850 text-white shadow" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Paths
            </button>
            <button
              onClick={() => setActiveTab("funnels")}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "funnels" ? "bg-zinc-850 text-white shadow" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Funnels
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "users" ? "bg-zinc-850 text-white shadow" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Explorer
            </button>
            <button
              onClick={() => setActiveTab("setup")}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "setup" ? "bg-zinc-850 text-white shadow" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Setup Snippet
            </button>
          </div>

          {/* Date range selection */}
          <div className="flex items-center gap-3.5 self-start md:self-auto">
            {/* Quick Presets */}
            <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-1 rounded-lg">
              <button
                onClick={() => setDatePreset("7")}
                className={`px-2.5 py-1 text-[10px] font-mono rounded ${
                  datePreset === "7" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                7d
              </button>
              <button
                onClick={() => setDatePreset("14")}
                className={`px-2.5 py-1 text-[10px] font-mono rounded ${
                  datePreset === "14" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                14d
              </button>
              <button
                onClick={() => setDatePreset("30")}
                className={`px-2.5 py-1 text-[10px] font-mono rounded ${
                  datePreset === "30" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                30d
              </button>
            </div>

            {/* Range Text Label */}
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono select-none px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg">
              <span>{displayRangeLabel()}</span>
            </div>

            {/* Refresh Action */}
            <button
              onClick={fetchDashboardMetrics}
              disabled={isLoading}
              className="p-2 border border-zinc-800 rounded-lg bg-zinc-900 hover:bg-zinc-850 transition-colors text-zinc-400 hover:text-white disabled:opacity-50"
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>

        </div>

        {errorMsg && (
          <div className="mb-6 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs px-4 py-3 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Master layout panel: Primary Content block (Left or Middle) + SSE Live Feed widget (Right pane) */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 items-start">
          
          {/* Active Tab rendering space -- occupying 3/4 xl columns */}
          <div className="xl:col-span-3">
            <AnimatePresence mode="wait">
              
              {/* Tab 1: OVERVIEW SUMMARY & GRAPH */}
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-6 text-left"
                >
                  {/* Metric summary boxes */}
                  {overview ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <MetricCard
                        id="card_pageviews"
                        title="Aggregated Views"
                        value={overview.pageviews.current.toLocaleString()}
                        change={overview.pageviews.changePercent}
                      />
                      <MetricCard
                        id="card_uniques"
                        title="Unique Visitors"
                        value={overview.uniques.current.toLocaleString()}
                        change={overview.uniques.changePercent}
                      />
                      <MetricCard
                        id="card_bounce"
                        title="Bounce Out Rate"
                        value={`${overview.bounceRate.current}%`}
                        change={overview.bounceRate.changePercent}
                        isBounceRate={true}
                      />
                      <MetricCard
                        id="card_stay"
                        title="Avg Session Stay"
                        value={formatDurationValue(overview.avgDuration.current)}
                        change={overview.avgDuration.changePercent}
                      />
                    </div>
                  ) : (
                    <div className="h-28 grid grid-cols-4 gap-4">
                      <div className="bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse col-span-1" />
                      <div className="bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse col-span-1" />
                      <div className="bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse col-span-1" />
                      <div className="bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse col-span-1" />
                    </div>
                  )}

                  {/* Primary Chart */}
                  {timeline.length > 0 ? (
                    <AnalyticsChart id="main_timeline_chart" data={timeline} />
                  ) : (
                    <div className="h-[360px] bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse flex items-center justify-center">
                      <span className="text-zinc-500 text-xs font-mono">Aggregating timeline streams...</span>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Tab 2: TOP PATHS */}
              {activeTab === "pages" && (
                <motion.div
                  key="pages"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="text-left"
                >
                  <PagesTable id="pages_report_table" data={pages} />
                </motion.div>
              )}

              {/* Tab 3: SEQUENCE CONVERSIONS / FUNNELS */}
              {activeTab === "funnels" && (
                <motion.div
                  key="funnels"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="text-left"
                >
                  <FunnelViewer id="funnel_container" startDate={startDate} endDate={endDate} />
                </motion.div>
              )}

              {/* Tab 4: USER CHRONOLOGY EXPLORER */}
              {activeTab === "users" && (
                <motion.div
                  key="users"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="text-left"
                >
                  <UserExplorer id="users_matrix_panel" users={users} />
                </motion.div>
              )}

              {/* Tab 5: HOW TO INSTALL SETUP SLIDE */}
              {activeTab === "setup" && (
                <motion.div
                  key="setup"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="text-left"
                >
                  <div id="setup_instructions_panel" className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                    <h3 className="text-sm font-semibold text-white">How to Install standard tracker script</h3>
                    <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
                      Integrate this single-node asynchronous tracker script into your product headers.
                      No dependencies, less than 2KB gzipped, and handles pop-state listening hooks automatically.
                    </p>

                    {/* Styled Terminal Block */}
                    <div className="mt-6 bg-zinc-950 rounded-xl overflow-hidden border border-zinc-850">
                      <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-850 bg-zinc-900/40 text-xs text-zinc-400 font-mono">
                        <span className="flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-zinc-500" />
                          header_integration.html
                        </span>

                        <button
                          onClick={handleCopyToClipboard}
                          className="px-2 py-1 hover:text-white rounded flex items-center gap-1 bg-zinc-900 hover:bg-zinc-850 transition-colors text-[10px]"
                        >
                          {clipbAction ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                              <span>Copy code</span>
                            </>
                          )}
                        </button>
                      </div>

                      <pre className="p-4 overflow-x-auto text-left text-xs font-mono text-emerald-400 bg-zinc-950/80 leading-relaxed scrollbar-thin">
                        <code>{setupSnippet}</code>
                      </pre>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 font-mono text-[11px] border-t border-zinc-850 pt-6 text-zinc-400">
                      <div>
                        <h4 className="text-xs font-semibold text-white font-sans flex items-center gap-1.5 mb-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> API SDK reference
                        </h4>
                        <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                          Once loaded, our SDK registers a globally synchronized client instance at <code>window.pa</code>. You can trigger custom action logs in response to buttons or interactions:
                        </p>
                        
                        <div className="bg-zinc-950 p-3 rounded-lg border border-zinc-850 text-amber-400 mt-3 select-all truncate">
                          pa.track("clicked_cta", &#123; label: "signup" &#125;)
                        </div>
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold text-white font-sans flex items-center gap-1.5 mb-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Automated Discovery
                        </h4>
                        <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                          PixelAnalytics tracks basic parameters autonomously:
                        </p>
                        <ul className="list-disc pl-5 mt-2 space-y-1 font-sans text-xs">
                          <li>Document Referer details</li>
                          <li>UTM campaign definitions</li>
                          <li>OS, Browser engine, and device screen scale ratios</li>
                          <li>Clean session cookies mapped to tab instances</li>
                        </ul>
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Sidebar Widget: REALTIME COUNTS & STREAMING LOG Ticker -- occupies 1/4 columns */}
          <div className="xl:col-span-1">
            <LiveTicker id="sidebar_live_feed" onEventReceived={fetchDashboardMetrics} />
          </div>

        </div>

      </main>

      {/* Humble outer margin footer */}
      <footer className="border-t border-zinc-850 mt-16 py-8 text-center text-xs font-mono text-zinc-500 bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4">
          <p>© {new Date().getFullYear()} PixelAnalytics Platform. Locally containerized within sandboxed environments.</p>
        </div>
      </footer>
    </div>
  );
}
