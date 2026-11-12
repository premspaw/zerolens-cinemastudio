// ─────────────────────────────────────────────────────────────────────────────
// Image Storyteller 2 — cinematic camera mapping for the FFmpeg compositor.
// Maps the director's camera_animation movement to a zoompan expression.
// (A flat image + zoompan is a 2.5D move, not true layer parallax — the
// frame prompt asks for depth planes so this move reads as parallax.)
// ─────────────────────────────────────────────────────────────────────────────

export function story2ZoomExpr(movement = 'push_in', frames = 100) {
  const F = Math.max(1, frames);
  const cx = `x='iw/2-(iw/zoom/2)'`;
  const cy = `y='ih/2-(ih/zoom/2)'`;
  switch (String(movement)) {
    case 'pull_out':
      return `z='if(eq(on,1),1.18,max(1.0,zoom-0.0016))':${cx}:${cy}`;
    case 'dramatic_zoom':
      return `z='min(zoom+0.0032,1.35)':${cx}:${cy}`;
    case 'pan_left':
      return `z='1.18':x='(iw-iw/zoom)*(1-on/${F})':${cy}`;
    case 'pan_right':
      return `z='1.18':x='(iw-iw/zoom)*(on/${F})':${cy}`;
    case 'tilt_up':
      return `z='1.18':${cx}:y='(ih-ih/zoom)*(1-on/${F})'`;
    case 'tilt_down':
      return `z='1.18':${cx}:y='(ih-ih/zoom)*(on/${F})'`;
    case 'orbit':
    case 'focus_transition':
      return `z='min(zoom+0.0009,1.12)':x='iw/2-(iw/zoom/2)+(iw/zoom)*0.04*sin(on/${F}*3.14159)':${cy}`;
    case 'slow_drift':
      return `z='min(zoom+0.0007,1.08)':x='iw/2-(iw/zoom/2)+(iw/zoom)*0.03*(on/${F})':${cy}`;
    case 'push_in':
    default:
      return `z='min(zoom+0.0014,1.16)':${cx}:${cy}`;
  }
}
