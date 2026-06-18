export type CandidateStatus =
  | "待筛选"
  | "初筛通过"
  | "技术面"
  | "HR面"
  | "Offer"
  | "入职"
  | "淘汰"

export interface Candidate {
  recordId: string
  candidateId: string
  name: string | null
  position: string | null
  phone: string | null
  email: string | null
  skills: string[]
  resumeSource: string
  resumeUrl?: string | null
  platformChatUrl?: string | null
  status: CandidateStatus
  matchScore?: number | null
  priority?: string | null
  rejectReason?: string | null
  createdAt: number
}

export interface Interview {
  recordId: string
  interviewId?: string
  interviewerName?: string
  interviewerOpenId?: string
  interviewTime?: number
  interviewStatus?: string
  reviewResult?: string | null
  reviewContent?: string
  meetingUrl?: string | null
  exceptionType?: string | null
  exceptionStatus?: string | null
  escalationLevel?: number | null
  exceptionNote?: string | null
}

export interface Referral {
  referrerName: string
  referrerOpenId: string
  referralTime: number
  currentStatus: string
}

export interface UpcomingInterview {
  interviewRecordId: string
  candidateId: string
  candidateRecordId?: string
  candidateName: string
  position: string
  interviewerName: string
  interviewTime: number
  interviewStatus: string
  meetingUrl?: string | null
}

export interface MeetingLinkResult {
  clipboardText: string
  fromCache: boolean
  meeting: {
    url: string
    meetingNo: string
    password?: string
    appLink: string
  }
}

export interface FunnelStats {
  resume: number
  screen: number
  interview: number
  offer: number
  onboard: number
}

export interface ChannelStatRow {
  channel: string
  resume: number
  screen: number
  interview: number
  offer: number
  onboard: number
  screenRate: number
  interviewRate: number
  offerRate: number
  onboardRate: number
}

export interface ChannelStatsResult {
  items: ChannelStatRow[]
  total: ChannelStatRow
}

export interface DashboardFilters {
  position?: string
  startTime?: number
  endTime?: number
  search?: string
}

export type UpcomingPeriod = "today" | "week"
