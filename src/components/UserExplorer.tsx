import React, { useState, useMemo } from "react";
import { UserTimeline } from "../types.js";
import { Search, ChevronRight, Monitor, Laptop, Globe, Calendar, Clock, Crosshair, HelpCircle, Download } from "lucide-react";
import { format, parseISO } from "date-fns";

interface UserExplorerProps {
  id: string;
  users: UserTimeline[];
}

export default function UserExplorer({ id, users }: UserExplorerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserTimeline | null>(null);

  // Search Filter
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchUserId = u.userId.toLowerCase().includes(searchTerm.toLowerCase());
      const matchBrowser = u.sessions.some(s => 
        s.browser.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.os.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.device.toLowerCase().includes(searchTerm.toLowerCase())
      );
      return matchUserId || matchBrowser;
    });
  }, [users, searchTerm]);

  // Export Users to CSV
  const exportUsersToCSV = () => {
    const headers = ["User ID", "Total Sessions", "Device", "OS", "Browser", "Started At"];
    const rows = filteredUsers.map(u => [
      u.userId,
      u.sessions.length.toString(),
      u.sessions[0]?.device || "Unknown",
      u.sessions[0]?.os || "Unknown",
      u.sessions[0]?.browser || "Unknown",
      u.sessions[0] ? format(parseISO(u.sessions[0].startedAt), "yyyy-MM-dd HH:mm") : "Unknown"
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `pixel_users_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getDeviceIcon = (device: string) => {
    if (device.toLowerCase() === "desktop") return <Laptop className="w-3.5 h-3.5 text-blue-400" />;
    return <Monitor className="w-3.5 h-3.5 text-emerald-400" />;
  };

  return (
    <div id={id} className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
      
      {/* Left Block: Search and Active Users feed */}
      <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden flex flex-col h-[650px]">
        <div className="p-5 border-b border-zinc-850 bg-zinc-950/40">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Anonymous User Explorer</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">Individual session navigation trails and tech stacks</p>
            </div>
            <button
              onClick={exportUsersToCSV}
              className="px-2.5 py-1.5 text-[10px] text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 rounded-lg hover:bg-zinc-850 transition-all flex items-center gap-1 font-mono"
            >
              <Download className="w-3 h-3" />
              CSV
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search user ID, OS, browser..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs text-white bg-zinc-950 border border-zinc-800 rounded-lg placeholder-zinc-500 focus:outline-none focus:border-zinc-700"
            />
          </div>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-850 bg-zinc-900">
          {filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500 font-mono">
              No matching user signatures tracked.
            </div>
          ) : (
            filteredUsers.map((user) => {
              const active = selectedUser?.userId === user.userId;
              const mainSession = user.sessions[0];
              const totalEvents = user.sessions.reduce((acc, s) => acc + s.events.length, 0);
              
              let signupTime = "Unknown";
              if (mainSession) {
                try {
                  signupTime = format(parseISO(mainSession.startedAt), "MMM dd, HH:mm");
                } catch {}
              }

              return (
                <div
                  key={user.userId}
                  onClick={() => setSelectedUser(user)}
                  className={`p-4 transition-colors cursor-pointer text-left flex items-center justify-between ${
                    active ? "bg-zinc-800" : "hover:bg-zinc-850/50"
                  }`}
                >
                  <div className="min-w-0 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="font-mono text-xs font-semibold text-white truncate max-w-[150px] md:max-w-[180px]">
                        {user.userId}
                      </span>
                    </div>

                    {/* Metadata tags */}
                    <div className="flex items-center gap-2.5 text-[10px] text-zinc-400 font-mono mt-1.5">
                      <span className="flex items-center gap-1">
                        {mainSession && getDeviceIcon(mainSession.device)}
                        {mainSession?.os}
                      </span>
                      <span>•</span>
                      <span>{mainSession?.browser}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <span className="inline-block text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-zinc-950 text-zinc-400 border border-zinc-800">
                        {totalEvents} metrics
                      </span>
                      <div className="text-[9px] text-zinc-500 font-mono mt-1">{signupTime}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Block: Selected User Detailed Timeline */}
      <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-xl flex flex-col h-[650px] overflow-hidden">
        {selectedUser ? (
          <div className="flex flex-col h-full">
            
            {/* Expanded Header */}
            <div className="p-5 border-b border-zinc-850 bg-zinc-950/20 text-left">
              <div className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">User Details Log</div>
              <h3 className="text-sm font-mono font-semibold text-white mt-1 select-all">{selectedUser.userId}</h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 text-[11px] font-mono bg-zinc-950 p-3 rounded-lg border border-zinc-850">
                <div>
                  <div className="text-zinc-500">First Capture</div>
                  <div className="text-zinc-300 mt-0.5 truncate">
                    {selectedUser.sessions[selectedUser.sessions.length - 1] 
                      ? format(parseISO(selectedUser.sessions[selectedUser.sessions.length - 1].startedAt), "yyyy-MM-dd") 
                      : "Unknown"}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500">Browsers Analyzed</div>
                  <div className="text-zinc-300 mt-0.5">{selectedUser.sessions[0]?.browser || "Chrome"}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Total Visits</div>
                  <div className="text-zinc-300 mt-0.5 font-bold text-emerald-400">{selectedUser.sessions.length} sessions</div>
                </div>
                <div>
                  <div className="text-zinc-500 font-mono">Platform OS</div>
                  <div className="text-zinc-300 mt-0.5">{selectedUser.sessions[0]?.os || "macOS"} ({selectedUser.sessions[0]?.device || "Desktop"})</div>
                </div>
              </div>
            </div>

            {/* Scrollable Timeline */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-zinc-900">
              {selectedUser.sessions.map((session, sIdx) => {
                let sessionDateLabel = "Session started";
                try {
                  sessionDateLabel = format(parseISO(session.startedAt), "MMMM dd, yyyy 'at' HH:mm:ss 'UTC'");
                } catch {}

                return (
                  <div key={session.sessionId} className="border-l-2 border-zinc-800 pl-4 relative text-left">
                    {/* Timestamp Dot */}
                    <div className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-zinc-900 absolute -left-[7px] top-1.5 shadow" />

                    {/* Session Sub-header */}
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-white mb-3">
                      <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{sessionDateLabel}</span>
                      <span className="text-[10px] font-normal text-zinc-500">(Session ID: {session.sessionId})</span>
                    </div>

                    {/* Timeline Event list inside session */}
                    <div className="space-y-3.5 ml-2">
                      {session.events.map((ev) => {
                        let evTime = "00:00";
                        try {
                          evTime = format(parseISO(ev.timestamp), "HH:mm:ss");
                        } catch {}

                        const isPageview = ev.name === "pageview";
                        const customProperties = ev.properties && Object.keys(ev.properties).length > 0;

                        return (
                          <div 
                            key={ev.id} 
                            className="bg-zinc-950/60 rounded-lg p-3 border border-zinc-850 hover:border-zinc-800 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border leading-none ${
                                    isPageview 
                                      ? "bg-blue-500/5 text-blue-400 border-blue-500/10" 
                                      : "bg-amber-500/5 text-amber-400 border-amber-500/10"
                                  }`}>
                                    {ev.name.replace(/_/g, " ")}
                                  </span>
                                  <span className="font-mono text-zinc-300 text-xs font-bold truncate max-w-[280px]">
                                    {ev.url}
                                  </span>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-zinc-500 flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                {evTime}
                              </span>
                            </div>

                            {/* Detailed properties snippet if they exist */}
                            {customProperties && (
                              <div className="mt-2 text-[10px] font-mono bg-zinc-900 p-2 rounded text-zinc-400 border border-zinc-850/50">
                                <div className="text-[9px] text-zinc-500 uppercase tracking-wider mb-1 font-bold">Metadata Payload</div>
                                <div className="grid grid-cols-2 gap-2">
                                  {Object.entries(ev.properties).map(([key, val]) => (
                                    <div key={key}>
                                      <span className="text-zinc-500">{key}:</span> <span className="text-emerald-400">{JSON.stringify(val)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-zinc-800 rounded-xl m-8 p-10 bg-zinc-950/20">
            <Crosshair className="w-8 h-8 text-zinc-600 mb-3 animate-pulse" />
            <p className="text-zinc-400 text-sm font-semibold">No details activated</p>
            <p className="text-zinc-500 text-xs font-mono text-center mt-2 max-w-sm">
              Double-click or select an anonymous profile signature in the left panel to examine full chronological session telemetry.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
