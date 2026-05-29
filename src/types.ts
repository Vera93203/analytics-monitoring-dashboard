export interface TrackedEvent {
  id: string;
  siteId: string;
  name: string;
  url: string;
  referrer: string;
  timestamp: Date;
  sessionId: string;
  userId: string;
  ip: string;
  userAgent: string;
  device: string;
  os: string;
  browser: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  properties: Record<string, any>;
}

export interface OverviewStats {
  pageviews: {
    current: number;
    previous: number;
    changePercent: number;
  };
  uniques: {
    current: number;
    previous: number;
    changePercent: number;
  };
  bounceRate: {
    current: number;
    previous: number;
    changePercent: number;
  };
  avgDuration: {
    current: number;
    previous: number;
    changePercent: number;
  };
}

export interface PageStats {
  url: string;
  views: number;
  uniques: number;
  avgTime: number; // in seconds
  exitRate: number; // percent 0-100
}

export interface FunnelStep {
  name: string;
  targetPath: string;
}

export interface FunnelStepWithStats {
  stepIndex: number;
  name: string;
  targetPath: string;
  count: number;
  percentageOfFirst: number; // % relative to first step
  conversionRate: number; // % relative to previous step
  dropOffRate: number; // % dropped off from previous step
}

export interface UserSession {
  id: string; // sessionId
  userId: string;
  os: string;
  browser: string;
  device: string;
  startedAt: string;
  duration: number; // seconds
  eventCount: number;
  views: string[];
}

export interface UserTimeline {
  userId: string;
  sessions: {
    sessionId: string;
    browser: string;
    os: string;
    device: string;
    startedAt: string;
    events: {
      id: string;
      name: string;
      url: string;
      timestamp: string;
      properties: Record<string, any>;
    }[];
  }[];
}

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}
