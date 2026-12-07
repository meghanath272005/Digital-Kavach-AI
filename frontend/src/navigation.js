import {
  Activity, BookOpen, CircleHelp, Flag, Fingerprint, Image, LayoutDashboard,
  Link2, MessageSquareWarning, Sparkles, UserRoundSearch,
} from 'lucide-react'

export const pages = [
  { path: '/', title: 'Dashboard', icon: LayoutDashboard },
  { path: '/identity', title: 'Digital Identity', icon: Fingerprint, tone: 'amber', status: 'simulated', description: 'Create a demo identity and see how pseudonymous verification could work.' },
  { path: '/accounts', title: 'Linked Accounts', icon: Link2, tone: 'violet', status: 'simulated', description: 'Link legitimate accounts and create a different token for each platform.' },
  { path: '/profile', title: 'Fake Profile Checker', icon: UserRoundSearch, tone: 'violet', status: 'rule', description: 'Check profile details for impersonation clues and see which rules matched.' },
  { path: '/image', title: 'Image Analysis', icon: Image, tone: 'teal', status: 'working', description: 'Inspect metadata, compression patterns and other file-level clues.' },
  { path: '/scam', title: 'Scam Message Detector', icon: MessageSquareWarning, tone: 'amber', status: 'rule', description: 'Check texts and emails for signs of phishing, payment requests and more.' },
  { path: '/report', title: 'Report Impersonation', icon: Flag, tone: 'rose', status: 'simulated', description: 'Prepare a local demo report and track it with a reference number.' },
  { path: '/safety', title: 'Safety Recommendations', icon: BookOpen, tone: 'teal', status: 'working', description: 'Learn safer habits and find official reporting channels.' },
  { path: '/how', title: 'How the Demo Works', icon: CircleHelp },
  { path: '/future', title: 'Future Development', icon: Sparkles },
]

export const activityIcon = Activity
export const statusLabels = {
  working: 'Working feature',
  rule: 'Rule-based demo',
  simulated: 'Simulated workflow',
  future: 'Future development',
}
