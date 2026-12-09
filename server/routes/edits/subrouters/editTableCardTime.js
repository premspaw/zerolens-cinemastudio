// These variables are also used by the seekable document in the stage preview.
export function setCardTime([t, d]) {
  const unit = value => Math.min(1, Math.max(0, value));
  const ease = value => 1 - (1 - unit(value)) ** 3;
  const values = {
    enter: ease(t / 0.28) * unit((d - t) / 0.22),
    draw: ease((t - 0.12) / Math.min(1.4, d * 0.55)), p: unit(t / d),
    s1: unit((t - 0.12) / 0.25), s2: unit((t - 0.45) / 0.25), s3: unit((t - 0.80) / 0.25),
  };
  for (const [key, value] of Object.entries(values)) {
    document.documentElement.style.setProperty(`--${key}`, value.toFixed(4));
  }
}
