import { useRef } from 'react'

export default function InputOTP({ length = 6, value = '', onChange, autoFocus = false }) {
  const inputRef = useRef(null)
  const digits = String(value || '').replace(/\D/g, '').slice(0, length)
  const activeIndex = Math.min(digits.length, length - 1)

  function update(next) {
    onChange?.(String(next || '').replace(/\D/g, '').slice(0, length))
  }

  return (
    <div
      className="otp-input"
      style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        className="otp-input-native"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        maxLength={length}
        value={digits}
        aria-label="One time code"
        onChange={(e) => update(e.target.value)}
      />
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          className={`otp-slot${digits[index] ? ' filled' : ''}${index === activeIndex && digits.length < length ? ' on' : ''}`}
        >
          {digits[index] || ''}
        </span>
      ))}
    </div>
  )
}
