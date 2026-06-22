import { useEffect, useState } from "react";

// True on narrow viewports (phones / small tablets), so the app can swap the
// desktop floating-window layout for a touch-friendly shell.
export function useIsMobile(breakpoint = 820): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < breakpoint);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return mobile;
}
