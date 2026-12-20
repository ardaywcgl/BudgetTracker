import { useEffect, useRef, useState } from "react";

/** Kapsayıcının genişliğini izler; SVG'nin piksel-net çizilmesi için kullanılır. */
export default function useWidth(initial = 640, min = 280) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(min, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, width];
}
