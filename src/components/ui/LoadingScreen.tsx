export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b162c] text-white">
      <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-amber-300/30 border-t-amber-300" />
      <h1 className="text-xl font-bold tracking-wider text-amber-300">CHRIST STREET</h1>
      <p className="mt-1 text-xs text-slate-300">Lighting the village Christmas tree...</p>
    </div>
  );
}
