// vocab.mjs - the closed vocabulary of the Toon3D kit.
// The storyboard may only use names listed here. The validator and the runtime both import this file.

export const VOCAB = {
  moods: ['golden_hour', 'noon', 'dawn', 'dusk', 'night', 'storm', 'mist', 'pastel'],
  eases: ['linear', 'inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic',
          'inOutSine', 'outSine', 'inBack', 'outBack', 'outElastic', 'outBounce', 'hold'],
  bodyTypes: ['biped', 'quad', 'blob'],
  builds: ['kid', 'adult', 'elder', 'chibi'],
  hair: ['none', 'short', 'bun', 'turban', 'cap', 'long'],
  accessories: ['beard', 'glasses', 'scarf', 'backpack', 'skirt'],
  skins: ['fair', 'wheat', 'tan', 'brown', 'deep'],
  quads: ['dog', 'bull', 'deer', 'cat'],
  clips: {
    biped: ['idle', 'walk', 'run', 'jump', 'wave', 'cheer', 'point', 'scared', 'sit',
            'meditate', 'namaste', 'talk', 'fall', 'sleep', 'shrug'],
    quad: ['idle', 'walk', 'run', 'jump', 'sit'],
    blob: ['idle', 'walk', 'run', 'jump', 'sit'],
  },
  emotes: ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'sleepy', 'determined', 'laugh'],
  props: ['tree', 'pine', 'palm', 'rock', 'house', 'hut', 'temple', 'mountain', 'cloud', 'sun',
          'moon', 'kite', 'lantern', 'diya', 'flower', 'fence'],
  layerKinds: ['ridge'],
  particles: ['fireflies', 'rain', 'snow', 'leaves', 'dust', 'embers', 'stars'],
  shots: ['static', 'dolly', 'orbit', 'crane', 'track', 'dolly_zoom', 'parallax_truck', 'handheld', 'whip'],
  faceModes: ['travel', 'fixed', 'camera'],   // or "actor:<id>"
  transitions: ['cut', 'fade'],
};

export const isActorFace = (m) => typeof m === 'string' && m.startsWith('actor:');
