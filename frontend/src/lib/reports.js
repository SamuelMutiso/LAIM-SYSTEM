import { Boxes, Building2, CalendarRange, Coins, HandCoins, Home, Layers, ListChecks, Network, UserRoundCog, Users, Wallet } from 'lucide-react'

export const REPORT_GROUPS = [
  {
    title: 'People',
    items: [
      { kind: 'members', title: 'Members', desc: 'Everyone on the register — contacts, age group, home church, departments and status.', icon: Users },
      { kind: 'leadership', title: 'Leadership', desc: 'Every leader with their role, phone and group.', icon: UserRoundCog },
      { kind: 'home-churches', title: 'Home churches', desc: 'Each home church with its leader, assistant, venue and number of members.', icon: Home },
      { kind: 'departments', title: 'Departments', desc: 'Each department with its leader, members and when it last reported.', icon: Network },
    ],
  },
  {
    title: 'Giving',
    items: [
      { kind: 'tithe', title: 'Tithe — every entry', desc: 'Date, member, method and M-Pesa code or bank reference for each tithe.', icon: Wallet, dated: true },
      { kind: 'tithe-by-member', title: 'Tithe — by member', desc: 'How many times each member gave and their total for the period.', icon: ListChecks, dated: true },
      { kind: 'offering', title: 'Offering', desc: 'Every service with notes and coins counted, M-Pesa, bank and totals.', icon: Coins, dated: true },
      { kind: 'pledges', title: 'Pledges', desc: 'Each pledge with amount, paid so far, balance and status.', icon: HandCoins, dated: true },
      { kind: 'building-fund', title: 'Building fund', desc: 'Every gift to the building fund with method and reference.', icon: Building2, dated: true },
    ],
  },
  {
    title: 'Church',
    items: [
      { kind: 'home-church-reports', title: 'Home church reports', desc: 'Thursday reports — preacher, worship leader, attendance, visitors and offering.', icon: CalendarRange, dated: true },
      { kind: 'department-reports', title: 'Department reports', desc: 'Activities and reports filed by each department.', icon: Layers, dated: true },
      { kind: 'inventory', title: 'Inventory', desc: 'Every instrument and item — quantity, condition and who is in charge.', icon: Boxes },
    ],
  },
]

export const reportByKind = (kind) => REPORT_GROUPS.flatMap((g) => g.items).find((r) => r.kind === kind)

export const REPORT_CARD = {
  members: { main: 'Full name', sub: ['Group', 'Branch'], side: 'Phone' },
  leadership: { main: 'Name', sub: ['Role', 'Branch'], side: 'Phone' },
  'home-churches': { main: 'Home church', sub: ['Leader', 'Branch'], side: 'Members' },
  departments: { main: 'Department', sub: ['Leader', 'Branch'], side: 'Members' },
  tithe: { main: 'Member', sub: ['Date', 'Branch'], side: 'Amount (KSh)' },
  'tithe-by-member': { main: 'Member', sub: ['Branch'], side: 'Total (KSh)' },
  offering: { main: 'Service', sub: ['Date', 'Branch'], side: 'Total (KSh)' },
  pledges: { main: 'Member', sub: ['Status', 'Branch'], side: 'Balance (KSh)' },
  'building-fund': { main: 'Given by', sub: ['Date', 'Branch'], side: 'Amount (KSh)' },
  'home-church-reports': { main: 'Home church', sub: ['Date', 'Branch'], side: 'Total present' },
  'department-reports': { main: 'Title', sub: ['Department', 'Date'], side: 'Branch' },
  inventory: { main: 'Item', sub: ['Category', 'Branch'], side: 'Quantity' },
}
