import { Megaphone, Star } from 'lucide-react'
import { Badge, BranchTag } from './ui'

export default function EventBadge({ event: e }) {
  if (e.kind === 'main')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-flame-400 px-2 py-0.5 text-[11px] font-bold text-altar-900">
        <Star className="h-3 w-3 fill-current" /> Main event
      </span>
    )
  if (e.kind === 'crusade')
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-scripture-600 px-2 py-0.5 text-[11px] font-bold text-white">
          <Megaphone className="h-3 w-3" /> Crusade
        </span>
        <BranchTag id={e.branch_id} />
      </span>
    )
  return e.all_branches ? <Badge tone="altar">All branches</Badge> : <BranchTag id={e.branch_id} />
}
