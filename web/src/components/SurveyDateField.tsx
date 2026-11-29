import { useRef } from 'react'
import { formatDate } from '../surveyDate'
import './SurveyDateField.css'

export function SurveyDateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const pickerRef = useRef<HTMLInputElement>(null)
  const openPicker = () => {
    if (navigator.userActivation?.isActive === false) return
    pickerRef.current?.showPicker?.()
  }

  return (
    <label className="field">
      Mõõdistamise kuupäev
      <span className="date-field">
        <input
          className="input date-input"
          type="text"
          readOnly
          value={formatDate(value)}
          placeholder="pp.kk.aaaa"
          onFocus={openPicker}
          onClick={openPicker}
          aria-label="Mõõdistamise kuupäev"
        />
        <input
          ref={pickerRef}
          className="date-picker"
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          tabIndex={-1}
          aria-hidden="true"
        />
        {value && (
          <button
            type="button"
            className="date-clear"
            aria-label="Eemalda mõõdistamise kuupäev"
            onClick={() => onChange('')}
          >
            ×
          </button>
        )}
      </span>
    </label>
  )
}
