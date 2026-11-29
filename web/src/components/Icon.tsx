import { icon } from '../dom'
import './Icon.css'

export function Icon({ svg, className }: { svg: string; className: string }) {
  return <span className="icon-host" dangerouslySetInnerHTML={{ __html: icon(svg, className) }} />
}
