# Caption + HUD overlay

## Karaoke caption
- Font: heavy Devanagari sans (Noto Sans Devanagari Black / Mukta ExtraBold / Hind Bold). 54-60 px at 720 wide, line-height 1.1.
- White fill, 6 px dark stroke (`paint-order:stroke`), soft shadow `0 4px 14px #0008`. No box.
- Position: centered, baseline y ~ 830. One line only.
- Phrase = 2-4 words. Break at a pause > 0.35 s, at 4 words, or at punctuation.
- Active word fill `#FFC72C`; past words white; upcoming words white. Active word pops scale 1.0 -> 1.08 over 80 ms.
- Phrase in/out: 80 ms fade; hide during silent beats.

```js
function phrases(words){ // words: [{w,start,end}] from word-level ASR/TTS timings
  const out=[];let cur=[];
  for(const w of words){
    const gap=cur.length?w.start-cur[cur.length-1].end:0;
    if(cur.length&&(cur.length>=4||gap>.35)){out.push(cur);cur=[];}
    cur.push(w);
  }
  if(cur.length)out.push(cur);return out;
}
function captionAt(t,P){
  const ph=P.find(p=>t>=p[0].start-.05&&t<=p[p.length-1].end+.15);
  if(!ph)return '';
  return ph.map(w=>`<span class="${t>=w.start&&t<w.end?'on':''}">${w.w}</span>`).join(' ');
}
```
```css
.cap{position:absolute;left:50%;top:830px;transform:translate(-50%,-100%);width:620px;text-align:center;
 font:900 56px/1.1 'Noto Sans Devanagari',sans-serif;color:#fff;-webkit-text-stroke:6px #0b0b12;paint-order:stroke fill;
 text-shadow:0 4px 14px #0008}
.cap .on{color:#FFC72C;display:inline-block;transform:scale(1.08)}
```

## HUD chips
| Element | Position | Style |
|---|---|---|
| Year chip `- 2026` | top-left (20,28) | black pill 70% opacity, white 700 caps 22 px, dot prefix |
| Cast tag `NEHA - KABIR KI BIWI` | under chip, 14 px caps, white 85% | shown first ~8 s of part only |
| Countdown pill `19 AUG - 6 DIN BAAKI` | top-right | red `#D7263D`, white 800 caps 20 px, 3 px white-30% outline; update text on story-time change |
| Date stamp | centered y ~ 1000 | thin 1 px rules both sides, `13 AUG 2026 - 11:45 PM` 20 px letterspaced, 2 s on shot start |
| Flashback label | top-left under chip | grey caps 20 px, e.g. `DO DIN PEHLE` |

## End card (last 6-8 s, black bg)
Serif display line (Cormorant Garamond 600, 54 px, white, centered): `Part 3 ke liye COMMENT karo: PART 3` with the keyword in white caps.
Thin red rule, small yellow caps `RIGHT SWIPE -> PART 2/5`.
Circle logo + channel name + handle.
Yellow bold line asking the question (e.g. `Part 1 dobara dekho. Neha ne Kabir ki taraf dekha?`).
Final white line in Devanagari: `कमेंट में लिखो` with the last word yellow.
Fade in as a stack, 120 ms stagger, hold 5 s.
