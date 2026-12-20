// Eksen üst sınırı: veriyi sıkıca saran "yuvarlak" değer (56.440 → 60.000)
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

export function niceCeil(v) {
  if (v <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(v));
  return NICE.find((n) => n * p >= v) * p;
}
