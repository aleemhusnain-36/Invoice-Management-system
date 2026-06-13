import { useId, useState } from 'react'

type Props = {
  label: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  autoComplete?: string
  id?: string
}

export default function PasswordField({ label, value, onChange, required, autoComplete, id }: Props) {
  const [show, setShow] = useState(false)
  const uid = useId()
  const inputId = id ?? `password-${uid}`

  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <div className="password-field-row">
        <input
          id={inputId}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          autoComplete={autoComplete}
          className="password-field-input"
        />
        <button
          type="button"
          className="password-show-btn"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  )
}
