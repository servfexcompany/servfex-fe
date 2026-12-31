export function NewYearLanding({ onContinue }) {
  return (
    <main className="ny-landing">
      <div className="ny-card">
        <img className="ny-logo" src="/servfex-logo.png" alt="servfex" />
        <p className="ny-brand">servfex</p>
        <p className="ny-wish">Happy New Year</p>
        <h1>2027</h1>
        <p className="ny-tag">every service. one platform</p>
        <button className="ny-cta" type="button" onClick={onContinue}>Explore services</button>
      </div>
    </main>
  )
}
