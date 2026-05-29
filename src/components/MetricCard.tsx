import React from "react";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { motion } from "motion/react";

interface MetricCardProps {
  id: string;
  title: string;
  value: string;
  change: number;
  suffix?: string;
  isBounceRate?: boolean;
}

export default function MetricCard({ id, title, value, change, suffix = "", isBounceRate = false }: MetricCardProps) {
  // For standard metrics, positive change is good (+% is green).
  // For bounce rate, negative change is good (-% is green, +% is red).
  const isPositive = isBounceRate ? change < 0 : change > 0;
  const isNeutral = change === 0;

  const colorClass = isNeutral
    ? "text-gray-400"
    : isPositive
    ? "text-emerald-500 bg-emerald-500/5 border-emerald-500/10"
    : "text-rose-500 bg-rose-500/5 border-rose-500/10";

  const trendIcon = isNeutral ? (
    <Minus className="w-3 h-3" />
  ) : isPositive ? (
    <ArrowUpRight className="w-3 h-3" />
  ) : (
    <ArrowDownRight className="w-3 h-3" />
  );

  return (
    <motion.div
      id={id}
      whileHover={{ y: -2 }}
      className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm transition-all"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono text-zinc-400 tracking-wider uppercase">{title}</span>
        <div className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${colorClass}`}>
          {trendIcon}
          <span>
            {isNeutral ? "" : change > 0 ? "+" : ""}
            {change}%
          </span>
        </div>
      </div>
      
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-3xl font-semibold tracking-tight text-white">{value}</span>
        {suffix && <span className="text-sm font-normal text-zinc-500 font-mono">{suffix}</span>}
      </div>

      <div className="mt-2 text-[10px] font-mono text-zinc-500">
        compared to previous period
      </div>
    </motion.div>
  );
}
