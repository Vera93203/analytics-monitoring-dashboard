import React, { useState, useEffect } from "react";
import { FunnelStep, FunnelStepWithStats } from "../types.js";
import { Plus, Trash2, RotateCcw, AlertTriangle, CheckCircle, RefreshCcw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface FunnelViewerProps {
  id: string;
  startDate: string;
  endDate: string;
}

const DEFAULT_FUNNEL_STEPS: FunnelStep[] = [
  { name: "Step 1: Landed on site", targetPath: "/" },
  { name: "Step 2: Checked pricing details", targetPath: "/pricing" },
  { name: "Step 3: Navigated to register", targetPath: "/signup" },
  { name: "Step 4: Touched checkout terminal", targetPath: "/checkout" },
  { name: "Step 5: Purchase transaction complete", targetPath: "/success" }
];

export default function FunnelViewer({ id, startDate, endDate }: FunnelViewerProps) {
  const [steps, setSteps] = useState<FunnelStep[]>(DEFAULT_FUNNEL_STEPS);
  const [funnelStats, setFunnelStats] = useState<FunnelStepWithStats[]>([]);
  const [newStepName, setNewStepName] = useState("");
  const [newStepPath, setNewStepPath] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Fetch funnel statistics based on steps and date range
  const calculateFunnel = async (currentSteps: FunnelStep[]) => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const response = await fetch("/api/analytics/funnels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          steps: currentSteps
        })
      });

      if (!response.ok) {
        throw new Error("Unable to parse conversion funnel counts");
      }

      const resData = await response.json();
      setFunnelStats(resData);
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to calculate conversions standard");
    } finally {
      setIsLoading(false);
    }
  };

  // Run on mount or search parameter variation
  useEffect(() => {
    calculateFunnel(steps);
  }, [startDate, endDate]);

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStepName.trim() || !newStepPath.trim()) return;

    // Normalize path
    let formattedPath = newStepPath.trim();
    if (!formattedPath.startsWith("/")) {
      formattedPath = "/" + formattedPath;
    }

    const updated = [
      ...steps,
      { name: `Step ${steps.length + 1}: ${newStepName.trim()}`, targetPath: formattedPath }
    ];

    setSteps(updated);
    setNewStepName("");
    setNewStepPath("");
    calculateFunnel(updated);
  };

  const handleRemoveStep = (idx: number) => {
    const filtered = steps.filter((_, i) => i !== idx);
    // Re-index names to maintain standard labels
    const reindexed = filtered.map((item, i) => {
      const cleanName = item.name.replace(/^Step \d+:\s*/, "");
      return {
        name: `Step ${i + 1}: ${cleanName}`,
        targetPath: item.targetPath
      };
    });

    setSteps(reindexed);
    calculateFunnel(reindexed);
  };

  const handleResetToDefault = () => {
    setSteps(DEFAULT_FUNNEL_STEPS);
    calculateFunnel(DEFAULT_FUNNEL_STEPS);
  };

  return (
    <div id={id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 mt-6 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-sm font-semibold text-white">Interactive Funnel Conversions</h3>
          <p className="text-xs text-zinc-400 mt-1">
            Build and measure sequential micro-conversions. Trace drop-offs, user leaks, and checkout completion.
          </p>
        </div>

        <button
          onClick={() => calculateFunnel(steps)}
          disabled={isLoading}
          className="px-3.5 py-1.5 self-start text-xs border border-zinc-700 bg-zinc-950 text-white rounded-lg hover:bg-zinc-850 flex items-center gap-1.5 font-medium disabled:opacity-50"
        >
          <RefreshCcw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
          Recalculate
        </button>
      </div>

      {errorMsg && (
        <div className="mb-5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid of calculations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Step Manager Builder (Column Left) */}
        <div className="lg:col-span-4 bg-zinc-950/40 p-5 rounded-xl border border-zinc-850">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-mono font-bold tracking-wider text-zinc-400 uppercase">Define Steps</h4>
            <button
              onClick={handleResetToDefault}
              className="text-[10px] font-mono text-zinc-500 hover:text-white flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset defaults
            </button>
          </div>

          {/* Steps list */}
          <div className="space-y-2 mb-5">
            {steps.map((item, idx) => (
              <div 
                key={idx} 
                className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 group"
              >
                <div className="overflow-hidden pr-2">
                  <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                  <div className="text-[10px] font-mono text-emerald-400 bg-emerald-500/5 px-1 px-1.5 py-0.5 rounded border border-emerald-500/10 inline-block mt-1">
                    {item.targetPath}
                  </div>
                </div>
                {steps.length > 2 && (
                  <button
                    onClick={() => handleRemoveStep(idx)}
                    className="text-zinc-500 hover:text-rose-400 p-1.5 hover:bg-zinc-850 rounded transition-colors self-start"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Form to append new step */}
          <form onSubmit={handleAddStep} className="border-t border-zinc-850 pt-4 space-y-3">
            <h5 className="text-[10px] font-mono font-medium text-zinc-500 uppercase">Append Funnel Action</h5>
            
            <div>
              <input
                type="text"
                placeholder="e.g. Visited FAQ Page"
                value={newStepName}
                onChange={(e) => setNewStepName(e.target.value)}
                className="w-full text-xs text-white bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 focus:outline-none focus:border-zinc-700"
                required
              />
            </div>
            
            <div>
              <input
                type="text"
                placeholder="e.g. /faq"
                value={newStepPath}
                onChange={(e) => setNewStepPath(e.target.value)}
                className="w-full text-xs text-white font-mono bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 focus:outline-none focus:border-zinc-700"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 font-sans"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insert Funnel Step</span>
            </button>
          </form>
        </div>

        {/* Funnel Dropoff Visualization (Column Right) */}
        <div className="lg:col-span-8 flex flex-col justify-center">
          {isLoading ? (
            <div className="h-48 flex items-center justify-center">
              <div className="text-zinc-500 text-xs font-mono animate-pulse">Calculating complex conversion tracks...</div>
            </div>
          ) : funnelStats.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center border border-dashed border-zinc-800 rounded-xl p-8">
              <p className="text-zinc-500 text-xs font-mono text-center">No statistical values analyzed. Ensure steps are valid.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {funnelStats.map((item, idx) => {
                const isFinal = idx === funnelStats.length - 1;
                
                return (
                  <div key={idx} className="relative">
                    {/* Progress Card */}
                    <div className="bg-zinc-950/60 border border-zinc-850 rounded-xl p-4 flex items-center justify-between relative overflow-hidden z-10 transition-all hover:border-zinc-750">
                      
                      {/* Left Block */}
                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono font-bold flex items-center justify-center text-zinc-400">
                            {item.stepIndex}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">{item.name}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 mt-1 pl-7 font-mono truncate">
                          Path: {item.targetPath}
                        </div>
                      </div>

                      {/* Bar and percentages mapping */}
                      <div className="flex items-center gap-6 flex-shrink-0">
                        {/* Users Count */}
                        <div className="text-right">
                          <div className="text-xs font-semibold text-white font-mono">{item.count.toLocaleString()}</div>
                          <div className="text-[10px] text-zinc-500 font-mono">uniques</div>
                        </div>

                        {/* Drop-off relative stats bar */}
                        <div className="w-[120px] text-right">
                          <div className="text-xs font-mono font-bold text-white mb-1">
                            {item.percentageOfFirst}%
                          </div>
                          
                          {/* Relative micro-bar */}
                          <div className="w-full bg-zinc-900 rounded-full h-1.5 border border-zinc-800 overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${item.percentageOfFirst}%` }}
                              transition={{ duration: 0.5, delay: idx * 0.05 }}
                              className="h-full bg-emerald-500 rounded-full"
                            />
                          </div>
                          <div className="text-[9px] text-zinc-500 font-mono">of original</div>
                        </div>
                      </div>
                    </div>

                    {/* Step Transition Connector showing conversion dropoff rate */}
                    {!isFinal && (
                      <div className="flex justify-between items-center px-12 py-1.5 text-[10px] font-mono relative">
                        {/* Vertical connection vector dashes */}
                        <div className="absolute left-[26px] top-0 bottom-0 w-0.5 border-l border-dashed border-zinc-800" />
                        
                        <div className="flex items-center gap-3.5 pl-4 bg-zinc-900/30 py-1.5 rounded-r-lg border-l border-emerald-500">
                          <span className="text-emerald-400 font-semibold">{item.conversionRate}% conversion rate</span>
                          <span className="text-zinc-500">|</span>
                          <span className="text-rose-400/90">{item.dropOffRate}% dropped off</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Conversion summary widget */}
              <div className="mt-6 flex items-center justify-between p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-sans text-emerald-300">
                    Net Funnel Conversion: <strong>{funnelStats[funnelStats.length - 1]?.percentageOfFirst}%</strong> of total visitors purchased.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
