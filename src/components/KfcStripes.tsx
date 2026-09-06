/** Three red vertical stripes — signature KFC Pakistan accent */
export default function KfcStripes({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-end justify-center gap-[3px] ${className}`} aria-hidden>
      <span className="h-3 w-[3px] rounded-[1px] bg-your-orange" />
      <span className="h-4 w-[3px] rounded-[1px] bg-your-orange" />
      <span className="h-3 w-[3px] rounded-[1px] bg-your-orange" />
    </div>
  );
}
