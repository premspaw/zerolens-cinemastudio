// gen_schema.mjs - writes references/storyboard.schema.json from vocab.mjs so schema and runtime never drift.
// Usage: node gen_schema.mjs > ../references/storyboard.schema.json
import { VOCAB } from './vocab.mjs';
const vec = (n) => ({ type: 'array', items: { type: 'number' }, minItems: n, maxItems: n });
const ease = { enum: VOCAB.eases };
const point = { oneOf: [vec(3), { type: 'object', properties: { actor: { type: 'string' }, prop: { type: 'string' }, offset: vec(3), lag: { type: 'number' } } }] };
const schema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Toon3D storyboard',
  type: 'object',
  required: ['meta', 'style', 'characters', 'scenes'],
  properties: {
    meta: { type: 'object', required: ['duration', 'aspect'], properties: { title: { type: 'string' }, duration: { type: 'number' }, fps: { type: 'integer', default: 30 }, aspect: { type: 'string', pattern: '^\\d+:\\d+$' }, seed: { type: 'integer' } } },
    style: { type: 'object', properties: { hero: { type: 'string', description: 'hex; every colour is derived from it' }, mood: { enum: VOCAB.moods }, rampSteps: { type: 'integer', minimum: 2, maximum: 5 }, outline: { type: 'object', properties: { enabled: { type: 'boolean' }, color: { type: 'string' }, scale: { type: 'number' } } }, palette: { type: 'object', description: 'optional hex overrides: hero, accent, ground, foliage, roof, ...' } } },
    characters: { type: 'object', additionalProperties: { type: 'object', properties: {
      type: { enum: VOCAB.bodyTypes }, build: { enum: VOCAB.builds }, skin: { type: 'string' }, hair: { enum: VOCAB.hair },
      accessories: { type: 'array', items: { enum: VOCAB.accessories } }, kind: { enum: VOCAB.quads }, size: { type: 'number' }, scale: { type: 'number' }, height: { type: 'number' },
      colors: { type: 'object', description: 'top, bottom, shoe, hair, accent, accent2, cheek, body' }, seed: { type: 'integer' } } } },
    scenes: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'start', 'end', 'camera'], properties: {
      id: { type: 'string' }, start: { type: 'number' }, end: { type: 'number' }, mood: { enum: VOCAB.moods },
      in: { type: 'object', properties: { type: { enum: VOCAB.transitions }, dur: { type: 'number' }, color: { type: 'string' } } },
      out: { type: 'object', properties: { type: { enum: VOCAB.transitions }, dur: { type: 'number' }, color: { type: 'string' } } },
      world: { type: 'object', properties: {
        fog: { type: 'number', description: 'multiplier on the mood fog density (0 = none)' },
        ground: { oneOf: [{ const: false }, { type: 'object', properties: { color: { type: 'string' }, radius: { type: 'number' }, patches: { type: 'integer' }, grass: { type: 'integer' } } }] },
        layers: { type: 'array', items: { type: 'object', required: ['kind', 'z'], properties: { kind: { enum: VOCAB.layerKinds }, z: { type: 'number', maximum: -20 }, height: { type: 'number' }, seed: { type: 'integer' }, peaky: { type: 'boolean' }, color: { type: 'string' } } } },
        props: { type: 'array', items: { type: 'object', required: ['prop'], properties: { id: { type: 'string' }, prop: { enum: VOCAB.props }, pos: vec(3), s: { type: 'number' }, rotY: { type: 'number', description: 'degrees' }, opts: { type: 'object' }, path: { type: 'array' }, attach: { type: 'object', description: '{actor, joint (handL|handR|head...), offset}' } } } },
        scatter: { type: 'array', items: { type: 'object', required: ['prop', 'count', 'area'], properties: { prop: { enum: VOCAB.props }, count: { type: 'integer' }, area: { type: 'array', items: { type: 'number' }, minItems: 4, maxItems: 4, description: '[xmin,zmin,xmax,zmax]' }, s: {}, seed: { type: 'integer' }, avoid: { type: 'array', description: '[[x,z,radius],...]' } } } },
        particles: { type: 'array', items: { type: 'object', required: ['kind'], properties: { kind: { enum: VOCAB.particles }, count: { type: 'integer', maximum: 400 }, area: vec(3), center: vec(3) } } } } },
      actors: { type: 'array', maxItems: 4, items: { type: 'object', required: ['ref'], properties: {
        id: { type: 'string' }, ref: { type: 'string' }, scale: { type: 'number' },
        face: { description: 'travel | fixed | camera | actor:<id>, or a list of {t, mode}' },
        path: { type: 'array', items: { type: 'object', required: ['t', 'pos'], properties: { t: { type: 'number' }, pos: vec(3), rotY: { type: 'number' }, ease } } },
        clips: { type: 'array', items: { type: 'object', required: ['t', 'clip'], properties: { t: { type: 'number' }, clip: { type: 'string', description: 'see vocab.clips[bodyType]' }, speed: { type: 'number' }, amp: { type: 'number' }, dur: { type: 'number' }, h: { type: 'number' }, inPlace: { type: 'boolean' } } } },
        emote: { type: 'array', items: { type: 'object', required: ['t', 'emote'], properties: { t: { type: 'number' }, emote: { enum: VOCAB.emotes } } } },
        talk: { type: 'array', items: { type: 'object', required: ['t0', 't1'], properties: { t0: { type: 'number' }, t1: { type: 'number' }, amt: { type: 'number' } } } },
        look: { type: 'array', items: { type: 'object', required: ['t'], properties: { t: { type: 'number' }, target: { description: '"camera" | [x,y,z] | {actor|prop, offset} | null' }, w: { type: 'number' } } } } } } },
      links: { type: 'array', items: { type: 'object', required: ['from', 'to'], properties: { from: { type: 'object' }, to: { type: 'object' }, sag: { type: 'number' }, color: { type: 'string' } } } },
      camera: { type: 'object', properties: { shot: { enum: VOCAB.shots }, keys: { type: 'array', items: { type: 'object', required: ['t'], properties: { t: { type: 'number' }, pos: point, look: point, fov: { type: 'number', minimum: 20, maximum: 75 }, roll: { type: 'number', description: 'degrees' }, ease } } },
        orbit: { type: 'object', required: ['center', 'radius', 'angle', 'height'], properties: { center: point, radius: vec(2), angle: vec(2), height: vec(2), lookOffset: vec(3), fov: vec(2), ease, t0: { type: 'number' }, t1: { type: 'number' } } },
        shake: { type: 'object', properties: { amp: { type: 'number' }, freq: { type: 'number' }, rot: { type: 'number' } } } } },
      captions: { type: 'array', items: { type: 'object', required: ['t', 'text'], properties: { t: { type: 'number' }, dur: { type: 'number' }, text: { type: 'string', maxLength: 60 } } } } } } },
  },
};
console.log(JSON.stringify(schema, null, 2));
