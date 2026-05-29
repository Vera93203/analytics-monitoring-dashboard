import React, { useState } from "react";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid,
  Legend
} from "recharts";
import { format, parseISO } from "date-fns";
import { Eye, Users, Layers, Activity } from "lucide-react";

interface TimelineData {
  time: string;
  pageviews: number;
  uniques: number;
  customEvents: number;
}

interface AnalyticsChartProps {
  id: string;
  data: TimelineData[];
}

export default function AnalyticsChart({ id, data }: AnalyticsChartProps) {
  const [metric, setMetric] = useState<"all" | "pageviews" | "uniques" | "customEvents">("all");

  // Format Dates on horizontal axis cleanly with date-fns
  const formatXAxis = (tickItem: string) => {
    try {
      if (tickItem.includes(":00")) {
        // Hourly representation
        const [day, hour] = tickItem.split(" ");
        return `${hour}`;
      }
      return format(parseISO(tickItem), "MMM dd");
    } catch {
      return tickItem;
    }
  };

  const formatTooltipDate = (label: string) => {
    try {
      if (label.includes(":00")) {
        return format(parseISO(label.replace(" ", "T") + ":00Z"), "MMM dd, yyyy HH:mm 'UTC'");
      }
      return format(parseISO(label), "MMMM dd, yyyy");
    } catch {
      return label;
    }
  };

  // Perform windowing: if data contains > 40 data points, sample it to protect rendering lag
  const windowedData = React.useMemo(() => {
    if (data.length <= 40) return data;
    const skipStep = Math.ceil(data.length / 30);
    return data.filter((_, idx) => idx % skipStep === 0);
  }, [data]);

  return (
    <div id={id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-sm font-semibold text-white">Traffic Analysis Stream</h3>
          <p className="text-xs text-zinc-400 mt-1">Timeline of clicks, pageviews, and visitor growth</p>
        </div>

        <div className="flex items-center gap-1.5 bg-zinc-950 p-1.5 rounded-lg border border-zinc-850 self-start">
          <button
            onClick={() => setMetric("all")}
            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-1.5 ${
              metric === "all" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            All
          </button>
          <button
            onClick={() => setMetric("pageviews")}
            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-1.5 ${
              metric === "pageviews" ? "bg-zinc-800 text-white animate-pulse-once" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-blue-400" />
            Views
          </button>
          <button
            onClick={() => setMetric("uniques")}
            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-1.5 ${
              metric === "uniques" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-violet-400" />
            Uniques
          </button>
          <button
            onClick={() => setMetric("customEvents")}
            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center gap-1.5 ${
              metric === "customEvents" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-amber-500" />
            Interactions
          </button>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={windowedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorPageviews" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorUniques" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#a78bfa" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorCustom" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
              </linearGradient>
            </defs>
            
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272a" />
            
            <XAxis 
              dataKey="time" 
              tickFormatter={formatXAxis} 
              stroke="#52525b"
              tickLine={false}
              axisLine={false}
              style={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
            />
            
            <YAxis 
              stroke="#52525b"
              tickLine={false}
              axisLine={false}
              style={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
            />
            
            <Tooltip
              contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "8px" }}
              labelStyle={{ fontSize: 11, fontFamily: "var(--font-sans)", color: "#ffffff", fontWeight: 600, marginBottom: "4px" }}
              itemStyle={{ fontSize: 11, color: "#a1a1aa" }}
              labelFormatter={formatTooltipDate}
            />

            <Legend 
              verticalAlign="bottom" 
              height={36} 
              iconSize={8}
              iconType="circle"
              wrapperStyle={{ fontSize: 11, fontFamily: "var(--font-mono)", paddingTop: "14px" }}
            />

            {(metric === "all" || metric === "pageviews") && (
              <Area
                name="Pageviews"
                type="monotone"
                dataKey="pageviews"
                stroke="#3b82f6"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorPageviews)"
              />
            )}

            {(metric === "all" || metric === "uniques") && (
              <Area
                name="Unique Visitors"
                type="monotone"
                dataKey="uniques"
                stroke="#a78bfa"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorUniques)"
              />
            )}

            {(metric === "all" || metric === "customEvents") && (
              <Area
                name="Custom Interactions"
                type="monotone"
                dataKey="customEvents"
                stroke="#f59e0b"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorCustom)"
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
