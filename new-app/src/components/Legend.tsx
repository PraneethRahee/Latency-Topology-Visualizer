export default function Legend() {
  return (
    <div className="space-y-3 sm:space-y-4 text-[10px] sm:text-xs text-white/90">
      <div>
        <div className="text-white/80 mb-3 font-bold text-[10px] uppercase tracking-wider bg-gradient-to-r from-blue-400/20 to-purple-400/20 px-2 py-1 rounded-lg">Exchange Servers</div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="relative">
              {/* 3D Cone marker representation */}
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3px] border-r-[3px] border-b-[8px] border-transparent"
                  style={{ borderBottomColor: "#60a5fa" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-30"
                  style={{ background: "#60a5fa" }}
                />
              </div>
            </div>
            <span>AWS Exchange</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3px] border-r-[3px] border-b-[8px] border-transparent"
                  style={{ borderBottomColor: "#f97316" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-30"
                  style={{ background: "#f97316" }}
                />
              </div>
            </div>
            <span>GCP Exchange</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3px] border-r-[3px] border-b-[8px] border-transparent"
                  style={{ borderBottomColor: "#8b5cf6" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-30"
                  style={{ background: "#8b5cf6" }}
                />
              </div>
            </div>
            <span>Azure Exchange</span>
          </div>
        </div>
      </div>
      
      <div className="pt-2 border-t border-white/10">
        <div className="text-white/60 mb-2 font-medium text-[10px] uppercase tracking-wider">Cloud Regions</div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="relative">
              {/* 3D Cylinder marker representation */}
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[6px] h-[6px] rounded-sm"
                  style={{ background: "#60a5fa" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-20"
                  style={{ background: "#60a5fa" }}
                />
              </div>
            </div>
            <span>AWS Region</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[6px] h-[6px] rounded-sm"
                  style={{ background: "#f97316" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-20"
                  style={{ background: "#f97316" }}
                />
              </div>
            </div>
            <span>GCP Region</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-3 h-4 relative">
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[6px] h-[6px] rounded-sm"
                  style={{ background: "#8b5cf6" }}
                />
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-20"
                  style={{ background: "#8b5cf6" }}
                />
              </div>
            </div>
            <span>Azure Region</span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-white/10">
        <div className="text-white/60 mb-2 font-medium text-[10px] uppercase tracking-wider">Latency Colors</div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-3 h-0.5" style={{ background: "#22c55e" }} />
          <span>Low</span>
          <span className="inline-block w-3 h-0.5" style={{ background: "#f59e0b" }} />
          <span>Med</span>
          <span className="inline-block w-3 h-0.5" style={{ background: "#ef4444" }} />
          <span>High</span>
        </div>
      </div>
    </div>
  );
}


