export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b162c] p-4 text-white">
      <div className="cs-wood-board relative flex flex-col items-center rounded-3xl px-8 py-6 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-4 right-4 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7]"
        />
        <div className="mb-3 h-11 w-11 animate-spin rounded-full border-4 border-[#fde047]/30 border-t-[#fde047]" />
        <h1 className="text-xl font-extrabold tracking-wider text-[#ffe082] drop-shadow">
          CHRIST STREET
        </h1>
        <p className="mt-1 text-xs font-medium text-[#ffebc2]">
          Lighting the village Christmas tree...
        </p>
      </div>
    </div>
  );
}
