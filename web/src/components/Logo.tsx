import { LOGO } from '../config'
import './Logo.css'

export function Logo() {
  return (
    <div className="logo">
      <a className="logo-link" href={LOGO.href} target="_blank" rel="noopener noreferrer">
        <img className="logo-image" src={LOGO.src} alt={LOGO.alt} />
      </a>
    </div>
  )
}
