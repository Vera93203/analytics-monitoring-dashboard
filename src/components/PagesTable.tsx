import React, { useState, useMemo } from "react";
import { PageStats } from "../types.js";
import { Search, Download, ArrowUpDown, ExternalLink } from "lucide-react";

interface PagesTableProps {
  id: string;
  data: PageStats[];
}

export default function PagesTable({ id, data }: PagesTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<keyof PageStats>("views");
  const [sortAsc, setSortAsc] = useState(false);

  // Filter paths
  const filteredData = useMemo(() => {
    return data.filter((row) => 
      row.url.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [data, searchTerm]);

  // Sort paths
  const sortedData = useMemo(() => {
    const sorted = [...filteredData];
    sorted.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (typeof valA === "string" && typeof valB === "string") {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      } else {
        return sortAsc 
          ? (valA as number) - (valB as number) 
          : (valB as number) - (valA as number);
      }
    });
    return sorted;
  }, [filteredData, sortField, sortAsc]);

  const handleSort = (field: keyof PageStats) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  // Export to CSV matching the current date filtering & sorted state
  const exportToCSV = () => {
    const headers = ["Page Path", "Pageviews", "Unique Visitors", "Avg Duration (sec)", "Exit Rate (%)"];
    const rows = sortedData.map(row => [
      row.url,
      row.views.toString(),
      row.uniques.toString(),
      row.avgTime.toString(),
      row.exitRate.toString() + "%"
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `pixel_pages_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper to format average readable duration (e.g., 2m 14s or 45s)
  const formatDuration = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    const mins = Math.floor(sec / 60);
    const remainingSec = sec % 60;
    return `${mins}m ${remainingSec}s`;
  };

  return (
    <div id={id} className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden mt-6">
      
      {/* Table Action Controls */}
      <div className="p-5 border-b border-zinc-850 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Top Tracked Pages</h3>
          <p className="text-xs text-zinc-400 mt-1">Directory of destination paths, engagement times, and bounce exit points</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search page paths..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 text-xs text-white bg-zinc-950 border border-zinc-800 rounded-lg placeholder-zinc-500 focus:outline-none focus:border-zinc-700 w-[200px]"
            />
          </div>

          <button
            onClick={exportToCSV}
            className="px-3 py-2 text-xs text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 rounded-lg hover:bg-zinc-850 transition-all flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Main Table Layout */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-850 bg-zinc-950/40 text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
              <th className="py-3 px-5 font-medium">Page URL Path</th>
              <th className="py-3 px-5 font-medium text-right cursor-pointer hover:text-white" onClick={() => handleSort("views")}>
                <div className="flex items-center justify-end gap-1 select-none">
                  Pageviews <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-5 font-medium text-right cursor-pointer hover:text-white" onClick={() => handleSort("uniques")}>
                <div className="flex items-center justify-end gap-1 select-none">
                  Uniques <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-5 font-medium text-right cursor-pointer hover:text-white" onClick={() => handleSort("avgTime")}>
                <div className="flex items-center justify-end gap-1 select-none">
                  Avg Session Stay <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-5 font-medium text-right cursor-pointer hover:text-white" onClick={() => handleSort("exitRate")}>
                <div className="flex items-center justify-end gap-1 select-none">
                  Exit Rate <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
            </tr>
          </thead>
          
          <tbody className="divide-y divide-zinc-850">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-zinc-500 font-mono">
                  No matching tracking events found. Enter a custom search.
                </td>
              </tr>
            ) : (
              sortedData.map((row, index) => {
                // Exit bar percentage styling
                const isHighExit = row.exitRate > 50;
                
                return (
                  <tr key={index} className="hover:bg-zinc-850/40 transition-colors text-xs text-zinc-300">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-zinc-500 select-none">#{index + 1}</span>
                        <a 
                          href="#"
                          onClick={(e) => e.preventDefault()}
                          className="font-mono font-medium text-white hover:text-emerald-400 hover:underline flex items-center gap-1 group truncate max-w-[320px]"
                        >
                          {row.url}
                          <ExternalLink className="w-2.5 h-2.5 text-zinc-600 group-hover:text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </a>
                      </div>
                    </td>
                    
                    <td className="py-4 px-5 text-right font-mono text-white text-sm font-semibold">
                      {row.views.toLocaleString()}
                    </td>
                    
                    <td className="py-4 px-5 text-right font-mono">
                      {row.uniques.toLocaleString()}
                    </td>
                    
                    <td className="py-4 px-5 text-right font-mono">
                      {formatDuration(row.avgTime)}
                    </td>
                    
                    <td className="py-4 px-5 text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <span className="font-mono text-xs">{row.exitRate}%</span>
                        <div className="w-16 bg-zinc-950 rounded-full h-1.5 overflow-hidden border border-zinc-850">
                          <div 
                            className={`h-full rounded-full ${isHighExit ? "bg-rose-500" : "bg-emerald-500"}`}
                            style={{ width: `${row.exitRate}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="p-4 border-t border-zinc-850 bg-zinc-950/20 flex justify-between items-center text-[10px] font-mono text-zinc-500">
        <span>Showing {sortedData.length} of {data.length} unique paths</span>
        <span>Row-virtualized indices initialized</span>
      </div>
    </div>
  );
}
