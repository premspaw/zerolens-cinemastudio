# Motion recipes (all pure functions of t, seconds)

```js
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;          // inOutCubic
const lerp=(a,b,k)=>a+(b-a)*k;
const seg=(t,t0,d)=>clamp((t-t0)/d);                           // 0..1 inside [t0,t0+d]
const noise=(t,seed=1)=>Math.sin(t*1.7+seed)*.5+Math.sin(t*2.9+seed*2.3)*.5; // seeded, deterministic
```

## Camera
```js
// slow push-in, always on. dur = shot length
const pushIn=(t,dur,from=1.0,to=1.08)=>lerp(from,to,ease(clamp(t/dur)));
// gentle drift so stills never freeze
const drift=(t,ax=6,ay=4)=>({x:noise(t*.15,1)*ax,y:noise(t*.15,2)*ay});
// apply: stage.style.transform=`translate(${x}px,${y}px) scale(${s})`
```

## Character
```js
const breathe=(t)=>1+Math.sin(t*1.6)*.006;                      // torso scale
const blink=(t)=>{const p=t%4.2;return p<.12?1-Math.sin(p/.12*Math.PI):0;} // 0 open..1 closed
const fingerTwitch=(t,t0)=>seg(t,t0,.18)*(1-seg(t,t0+.18,.35))*8;         // deg
const eyeDart=(t,t0,dx)=>lerp(0,dx,ease(seg(t,t0,.12)));                   // one nervous glance
const handEnter=(t,t0,dur=.9)=>lerp(260,0,ease(seg(t,t0,dur)));            // px from right edge
```

## Props & scare beats
```js
// footprints: n prints appear sequentially, 0.32 s apart, 120 ms fade
const prints=(t,t0,n)=>[...Array(n)].map((_,i)=>clamp((t-(t0+i*.32))/.12));
// phone screen ring pulse
const ringPulse=(t)=>.5+.5*Math.sin(t*9);                        // 0..1
// light flicker (lamp), seeded
const flicker=(t)=>.9+noise(t*8,3)*.1;
// the single scare hit: 4 frames of 3% scale-up + exposure bump, then settle
const hit=(t,t0)=>{const k=seg(t,t0,.13);return k<1?Math.sin(k*Math.PI)*.03:0;}
```

## Shot transitions
- Hard cut on a sound hit, or 8-frame cross-dissolve between locations. No wipes, no zooms-through.
- Palette change on location change must happen on the cut, not eased.
- Dip to black (6 frames) only before the end card.

## Timing
- Push-in 6-9% over shot length. Faster than 12% reads as horror-cliche, avoid.
- Ambient loop speeds: breath 0.25 Hz, blink every 4 s, flicker 8 Hz noise.
- Anything revealed (object, hand, footprint) takes 0.3-0.9 s with ease-out, never pops.
