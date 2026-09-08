/** Subtle burger / pizza line sketches for section backgrounds */
export function BurgerSketch({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden>
      <path d="M40 95c0-28 27-48 60-48s60 20 60 48H40z" stroke="currentColor" strokeWidth="3" />
      <path d="M35 105h130v12H35z" stroke="currentColor" strokeWidth="3" />
      <path d="M38 128h124c2 18-26 32-62 32s-64-14-62-32z" stroke="currentColor" strokeWidth="3" />
      <path d="M55 72c8-2 12 6 20 4M95 62c6 0 10 8 18 6M130 72c5-1 9 5 15 3" stroke="currentColor" strokeWidth="2" />
      <path d="M45 118h110" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function PizzaSketch({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden>
      <path d="M100 30l70 130H30L100 30z" stroke="currentColor" strokeWidth="3" />
      <path d="M100 55l48 90H52l48-90z" stroke="currentColor" strokeWidth="2" />
      <circle cx="88" cy="100" r="6" stroke="currentColor" strokeWidth="2" />
      <circle cx="112" cy="115" r="5" stroke="currentColor" strokeWidth="2" />
      <circle cx="95" cy="135" r="5" stroke="currentColor" strokeWidth="2" />
      <path d="M100 70v100M70 125l60-20" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function PreparingFoodSketch({ className = '' }: { className?: string }) {
  return (
    <div className={`food-prep-scene ${className}`} aria-hidden>
      <span className="steam steam-1" />
      <span className="steam steam-2" />
      <span className="steam steam-3" />

      <div className="food-prep-plate">
        <div className="food-prep-burger">
          <span className="bun bun-top" />
          <span className="lettuce" />
          <span className="patty" />
          <span className="bun bun-bottom" />
        </div>
        <div className="food-prep-pizza">
          <span className="pizza-slice slice-1" />
          <span className="pizza-slice slice-2" />
          <span className="pizza-slice slice-3" />
        </div>
      </div>
    </div>
  );
}
