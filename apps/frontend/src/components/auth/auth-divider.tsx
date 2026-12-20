export default function AuthDivider() {
  return (
    <div
      className="flex items-center gap-3 text-xs font-medium text-slate-600"
      aria-label="o"
    >
      <span className="h-px flex-1 bg-border" />
      <span>o</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
