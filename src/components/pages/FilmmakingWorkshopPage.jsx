import React, { useEffect, useState } from 'react';
import '@fontsource/anton/400.css';
import { ArrowDown, ArrowRight, Check, Clapperboard, Play, Sparkles, CalendarDays, Clock3, MessageCircle, Video, X } from 'lucide-react';
import { useAppStore } from '../../store';
import { openRazorpayCheckout } from '../../utils/paymentCheckout';
import './filmmakingWorkshop.css';

const films = [
  { number: '01', title: 'Cinematic story', type: 'Create a film', className: 'frame-one', description: 'Turn a simple idea into a cinematic scene.', src: '/workshop/cinematic-story.mp4' },
  { number: '02', title: 'Micro drama', type: 'Build emotion', className: 'frame-two', description: 'Make a short story people feel.', src: '/workshop/micro-drama.mp4' },
  { number: '03', title: 'Movie moment', type: 'See the result', className: 'frame-three', description: 'Watch the final frame come together.', src: '/workshop/movie-moment.mp4' },
];

const INTRO_VIDEO_URL = '/workshop/intro.mp4';
const VIDEO_SLOTS = [
  { key: 'intro', label: 'Talking Head Introduction', localUrl: INTRO_VIDEO_URL },
  ...films.map((film) => ({ key: film.number, label: film.title, localUrl: film.src })),
];
const SLOT_NAME = { intro: 'intro', '01': 'cinematic-story', '02': 'micro-drama', '03': 'movie-moment' };

const packs = [
  { credits: 300, price: 299, caption: 'Start creating', link: 'https://rzp.io/rzp/57B8aajk' },
  { credits: 1000, bonus: 300, price: 999, caption: 'Make more, explore more', link: 'https://rzp.io/rzp/7QeXsmHJ', featured: true },
];

const filmmakerRoadmap = [
  { label: 'YOU ARE HERE', title: 'IDEA TO ACTION', detail: 'Bring one idea. No filmmaking experience needed to begin.', current: true },
  { label: 'LIVE CLASS', title: 'LEARN FILMMAKING', detail: 'Shape a story. Direct the frame. Explore the AI workflow.' },
  { label: 'FIRST FILM', title: 'MAKE YOUR FIRST FILM', detail: 'Turn what you learned into an original film of your own.' },
  { label: 'YOUR NEXT CHAPTER', title: 'BECOME A FILMMAKER', detail: 'Build your voice. Refine your craft. Keep creating.' },
  { label: 'INDIA’S CREATOR COMMUNITY', title: 'FIND YOUR PEOPLE', detail: 'Create with AI filmmakers across India. Share, learn, and build together.' },
  { label: 'THE FINISH LINE', title: 'AI FILMMAKER / DIRECTOR', detail: 'Own the vision. Direct the story. Shape what comes next.', finish: true },
];

const WHATSAPP_NUMBER = String(import.meta.env.VITE_WORKSHOP_WHATSAPP_NUMBER || '').replace(/\D/g, '');

function getNextSunday() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  const dayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const daysUntilSunday = (7 - dayIndex) % 7;
  const daysToAdd = daysUntilSunday === 0 && Number(parts.hour) >= 12 ? 7 : daysUntilSunday;
  const sunday = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + daysToAdd));
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(sunday);
}

function whatsappLink(message) {
  return WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}` : null;
}

export default function FilmmakingWorkshopPage() {
  const setActiveTab = useAppStore((state) => state.setActiveTab);
  const isAdmin = useAppStore((state) => state.isAdmin);
  const [activeVideo, setActiveVideo] = useState(null);
  const [availableVideos, setAvailableVideos] = useState({});
  const [videoUrls, setVideoUrls] = useState({});
  const [uploadState, setUploadState] = useState({});
  const [registrationPack, setRegistrationPack] = useState(null);
  const [registration, setRegistration] = useState({ name: '', email: '', phone: '' });
  const [registrationState, setRegistrationState] = useState({ busy: false, error: '', success: '' });
  const [registrations, setRegistrations] = useState([]);
  const [registrationListError, setRegistrationListError] = useState('');
  const [nextSunday, setNextSunday] = useState(getNextSunday);
  useEffect(() => {
    const timer = window.setInterval(() => setNextSunday(getNextSunday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    fetch('/api/admin/workshop/registrations', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load registrations.');
        setRegistrations(data.registrations || []);
        setRegistrationListError('');
      })
      .catch((error) => { if (error.name !== 'AbortError') setRegistrationListError('Could not load workshop registrations.'); });
    return () => controller.abort();
  }, [isAdmin]);
  useEffect(() => {
    const controller = new AbortController();
    const loadVideos = async () => {
      let published = {};
      try {
        const response = await fetch('/api/workshop/videos', { signal: controller.signal });
        if (response.ok) published = (await response.json()).videos || {};
      } catch { /* Local files remain available if the API is offline. */ }
      if (controller.signal.aborted) return;
      const urls = Object.fromEntries(VIDEO_SLOTS.map((slot) => [slot.key, published[SLOT_NAME[slot.key]] || slot.localUrl]));
      setVideoUrls(urls);
      const results = await Promise.all(VIDEO_SLOTS.map(async ({ key }) => {
        if (published[SLOT_NAME[key]]) return [key, true];
        const src = urls[key];
      try {
        const response = await fetch(src, { method: 'HEAD', signal: controller.signal });
        return [key, response.ok && (response.headers.get('content-type') || '').startsWith('video/')];
      } catch {
        return [key, false];
      }
      }));
      if (!controller.signal.aborted) setAvailableVideos(Object.fromEntries(results));
    };
    void loadVideos();
    return () => controller.abort();
  }, []);
  const reserveMessage = `Hi, I want to join the live filmmaking masterclass on Sunday, ${nextSunday} at 12:00 PM IST. Please share how to reserve my place.`;

  const buy = (pack) => {
    setRegistrationPack(pack);
    setRegistrationState({ busy: false, error: '', success: '' });
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (!registrationPack || registrationState.busy) return;
    if (registrationState.success) {
      openRazorpayCheckout(registrationPack.link, { fallbackEmail: registration.email });
      setRegistrationPack(null);
      return;
    }
    setRegistrationState({ busy: true, error: '', success: '' });
    try {
      const response = await fetch('/api/workshop/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...registration, packCredits: registrationPack.credits, packPrice: registrationPack.price, workshopDate: nextSunday }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save your registration.');
      setRegistrationState({ busy: false, error: '', success: 'Your details are saved. Continue to payment to finish signing up.' });
    } catch (error) {
      setRegistrationState({ busy: false, error: error.message || 'Could not save your registration.', success: '' });
    }
  };

  const uploadWorkshopVideo = async (slot, file) => {
    if (!file) return;
    const key = slot.key;
    if (file.type !== 'video/mp4' || file.size > 500 * 1024 * 1024) {
      setUploadState((current) => ({ ...current, [key]: 'Choose an MP4 under 500 MB.' }));
      return;
    }
    setUploadState((current) => ({ ...current, [key]: 'Preparing upload…' }));
    try {
      const signedResponse = await fetch('/api/admin/workshop/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: SLOT_NAME[key], contentType: 'video/mp4', fileSize: file.size }) });
      const signed = await signedResponse.json();
      if (!signedResponse.ok) throw new Error(signed.error || 'Could not prepare upload.');
      setUploadState((current) => ({ ...current, [key]: 'Uploading video…' }));
      const uploadResponse = await fetch(signed.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body: file });
      if (!uploadResponse.ok) throw new Error('Upload failed. Please try again.');
      const publishResponse = await fetch('/api/admin/workshop/videos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: SLOT_NAME[key], url: signed.publicUrl }) });
      const published = await publishResponse.json();
      if (!publishResponse.ok) throw new Error(published.error || 'Video uploaded but could not be published.');
      setVideoUrls((current) => ({ ...current, [key]: signed.publicUrl }));
      setAvailableVideos((current) => ({ ...current, [key]: true }));
      setUploadState((current) => ({ ...current, [key]: 'Published' }));
    } catch (error) {
      setUploadState((current) => ({ ...current, [key]: error.message || 'Upload failed.' }));
    }
  };

  return (
    <main className="workshop-page">
      <header className="workshop-nav">
        <a className="workshop-wordmark" href="#top" aria-label="Filmmaking Workshop home"><span className="workshop-mark"><Clapperboard size={18} /></span> THE FILMMAKING <strong>WORKSHOP</strong></a>
        <nav aria-label="Workshop navigation"><a href="#curriculum">The Workshop</a><a href="#films">The Films</a><a href="#credits">Credits</a></nav>
        <a className="workshop-nav-cta" href="#masterclass">Free Workshop <ArrowRight size={16} /></a>
      </header>

      <section className="workshop-hero" id="top">
        <div className="workshop-hero-copy">
          <div className="workshop-eyebrow"><span /> NEXT LIVE SUNDAY · {nextSunday.toUpperCase()} · 12 PM IST</div>
          <h1>Learn filmmaking.<br /><em>Make your movie.</em></h1>
          <p>Watch a live demo, create a cinematic scene with us, and get your questions answered.</p>
          <div className="workshop-hero-actions"><a className="workshop-button" href="#masterclass">See the Free Workshop <ArrowRight size={18} /></a><a className="workshop-text-link" href="#credits">Credits to Create <ArrowRight size={15} /></a></div>
          <div className="workshop-hero-note"><strong>FREE</strong><span>to attend</span><i /><strong>₹299+</strong><span>credits to create</span></div>
        </div>
        <div className="workshop-hero-visual" aria-label="Filmmaking workshop introduction video">
          <div className="workshop-hero-frame workshop-hero-video">
            {availableVideos.intro ? <video src={videoUrls.intro} controls playsInline preload="none" aria-label="Filmmaking workshop introduction" /> : <div className="workshop-hero-video-fallback"><div className="workshop-sun" /><div className="workshop-horizon" /><div className="workshop-silhouette" /><span className="workshop-video-pending"><Play size={22} fill="currentColor" /> Introduction video coming soon</span></div>}
            <span className="workshop-frame-label">MEET YOUR FILMMAKING GUIDE</span><span className="workshop-frame-bottom">LEARN IT LIVE. MAKE IT YOURS.</span>
          </div>
        </div>
        <a href="#masterclass" className="workshop-scroll">THE LIVE CLASS <ArrowDown size={15} /></a>
      </section>

      <section className="workshop-before-after" aria-labelledby="workshop-before-after-title">
        <div className="workshop-before-after-heading">
          <div className="workshop-section-label">A GLIMPSE OF THE JOURNEY</div>
          <h2 id="workshop-before-after-title">Before <em>&amp;</em> after.</h2>
          <p>See the creative journey from a first attempt to a more cinematic result.</p>
        </div>
        <div className="workshop-before-after-grid">
          <article className="workshop-before-after-card">
            <video src="/workshop/before-workshop.mp4" controls playsInline preload="metadata" aria-label="Before the workshop" />
            <div><span>BEFORE</span><h3>Before the workshop</h3><p>Starting with an idea.</p></div>
          </article>
          <article className="workshop-before-after-card workshop-after-card">
            <video src="/workshop/after-workshop.mp4" controls playsInline preload="metadata" aria-label="After learning the filmmaking process" />
            <div><span>AFTER</span><h3>After learning the process</h3><p>Bringing the idea to life with intention.</p></div>
          </article>
        </div>
      </section>

      <section className="workshop-roadmap" aria-labelledby="workshop-roadmap-title">
        <div className="workshop-roadmap-heading workshop-roadmap-banner">
          <div className="workshop-section-label">MORE THAN A COURSE / A CREATIVE CAREER</div>
          <h2 id="workshop-roadmap-title">THE AI ERA<br /><em>NEEDS FILMMAKERS.</em></h2>
          <p>Learn the craft, build a portfolio, and create films and micro ads with India’s AI filmmaking community.</p>
        </div>
        <div className="workshop-roadmap-path" aria-label="Roadmap from starting out to joining India's AI filmmaking community">
          <div className="workshop-roadmap-track" aria-hidden="true"><span /></div>
          <div className="workshop-roadmap-stops">
            {filmmakerRoadmap.map((stop, index) => <article className={`workshop-roadmap-stop ${stop.current ? 'is-current' : ''} ${stop.finish ? 'is-finish' : ''}`} key={stop.label}>
              <span className="workshop-roadmap-marker" aria-hidden="true">{stop.finish ? <Clapperboard size={14} /> : String(index + 1).padStart(2, '0')}</span>
              <div className="workshop-roadmap-card"><span>{stop.label}</span><h3>{stop.title}</h3><p>{stop.detail}</p></div>
            </article>)}
          </div>
        </div>
      </section>

      <section className="workshop-single-generation" aria-labelledby="single-generation-title">
        <div className="workshop-single-generation-copy">
          <div className="workshop-section-label">ONE PROMPT / ONE GENERATION</div>
          <h2 id="single-generation-title">One prompt.<br /><em>A complete scene.</em></h2>
          <p>A single generation can bring together multiple image references, voice, music, and AI-generated sound effects in one continuous result.</p>
          <span className="workshop-single-generation-note">Imagine what a few thoughtful tweaks can unlock.</span>
        </div>
        <div className="workshop-single-generation-video">
          <video src="/workshop/single-prompt-generation.mp4" controls playsInline preload="metadata" aria-label="Single prompt AI film generation sample" />
        </div>
      </section>

      <section className="workshop-live" id="masterclass"><div className="workshop-live-top"><div><div className="workshop-section-label">FREE LIVE WORKSHOP · SUNDAY</div><h2>Watch it. Make it.<br /><em>Ask anything.</em></h2><p>Join the live filmmaking class for free. Buy credits to generate and create along with us.</p></div><div className="workshop-live-date"><CalendarDays size={25} /><span className="workshop-free-tag">FREE TO ATTEND</span><strong>{nextSunday}</strong><span><Clock3 size={15} /> 12:00 PM IST · Live online</span><a href="#credits">Credits for creating from ₹299 <ArrowRight size={16} /></a></div></div><div className="workshop-live-steps"><div><Video size={20} /><strong>See the demo</strong><span>Watch the scene take shape.</span></div><div><Clapperboard size={20} /><strong>Create with us</strong><span>Use credits to make your own movie.</span></div><div><MessageCircle size={20} /><strong>Ask live</strong><span>Get answers while you create.</span></div></div><div className="workshop-live-actions"><a className="workshop-button" href="#credits">Get Credits to Create <ArrowRight size={18} /></a>{WHATSAPP_NUMBER && <a className="workshop-live-whatsapp" href={whatsappLink(reserveMessage)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> Ask on WhatsApp</a>}</div></section>

      <section className="workshop-intro" id="curriculum"><div className="workshop-section-label">01 / THE EXPERIENCE</div><div><h2>Not just lessons.<br /><em>A way of seeing.</em></h2><p>Good filmmaking starts before you press record. Build your eye for story, light, movement, sound, and the edit, one practical step at a time.</p></div></section>

      <section className="workshop-pillars" aria-label="What you will learn">
        {[['01', 'Find your story', 'Shape an idea into scenes worth watching.'], ['02', 'Direct the frame', 'Use composition, light, and camera movement with purpose.'], ['03', 'Cut with feeling', 'Build rhythm, tension, and meaning in the edit.'], ['04', 'Make your film', 'Bring the whole process together in your own work.']].map(([n, title, body]) => <article key={n}><span>{n}</span><h3>{title}</h3><p>{body}</p><ArrowRight size={18} /></article>)}
      </section>

      <section className="workshop-films" id="films"><div className="workshop-section-heading"><div><div className="workshop-section-label">02 / MADE IN THE WORKSHOP</div><h2>From idea<br /><em>to movie.</em></h2></div><p>Cinematic scenes and micro dramas made with the same creative process you will use live.</p></div>
        <div className="workshop-video-grid">
          {films.map((film) => <article className="workshop-film-card" key={film.number}><div className={`workshop-video-art ${film.className}`}><span className="workshop-video-kicker">{film.type}</span>{availableVideos[film.number] ? <button type="button" aria-label={`Play ${film.title}`} onClick={() => setActiveVideo({ ...film, src: videoUrls[film.number] })}><Play size={20} fill="currentColor" /></button> : <span className="workshop-film-pending">Film coming soon</span>}<span className="workshop-film-index">{film.number}</span></div><div className="workshop-video-meta"><div><span>{film.type.toUpperCase()}</span><h3>{film.title}</h3><p>{film.description}</p></div><ArrowRight size={17} /></div></article>)}
        </div>
        {films.every((film) => !availableVideos[film.number]) && <p className="workshop-media-note">Film previews are coming soon.</p>}
      </section>

      <section className="workshop-details" aria-label="Masterclass details"><div><span>THE LIVE PROCESS</span><h2>One idea.<br /><em>A film by the end.</em></h2></div><div className="workshop-details-list"><p><strong>01 / Plan the story</strong><span>Find the moment, mood, and shot that make the film work.</span></p><p><strong>02 / Create the scene</strong><span>Build your cinematic sequence with the creative tools and your credits.</span></p><p><strong>03 / Shape the final cut</strong><span>See how sound, pacing, and edits make a short scene feel like a movie.</span></p><p><strong>04 / Ask live</strong><span>Bring your questions and get help while we make it together.</span></p></div></section>

      <section className="workshop-quote"><Sparkles size={22} /><blockquote>“You don’t need permission to start making films. You need a story, a frame, and the courage to begin.”</blockquote><span>THE WORKSHOP PHILOSOPHY</span></section>

      <section className="workshop-pricing" id="credits"><div className="workshop-pricing-head"><div className="workshop-section-label">03 / CREDITS FOR CREATING</div><h2>Create along with us.</h2><p>The workshop is free to attend. Buy credits to generate with the AI tools during class, then keep using any remaining credits afterward.</p></div><div className="workshop-pack-grid">{packs.map((pack) => <article className={`workshop-pack ${pack.featured ? 'featured' : ''}`} key={pack.credits}>{pack.featured && <span className="workshop-popular">300 BONUS CREDITS</span>}<span className="workshop-pack-caption">{pack.caption}</span><h3>{pack.credits.toLocaleString('en-IN')} <small>credits</small></h3><div className="workshop-pack-bonus">{pack.bonus ? `+ ${pack.bonus} bonus = ${(pack.credits + pack.bonus).toLocaleString('en-IN')} total credits` : '300 total credits'}</div><div className="workshop-pack-price">₹{pack.price.toLocaleString('en-IN')} <span>one-time</span></div><div className="workshop-pack-rule" /><p><Check size={16} /> Use credits to generate in the workshop</p><p><Check size={16} /> Keep making after the session</p><button type="button" onClick={() => buy(pack)}>Buy {pack.credits.toLocaleString('en-IN')} Credits <ArrowRight size={17} /></button>{WHATSAPP_NUMBER && <a className="workshop-pack-whatsapp" href={whatsappLink(`Hi, I want to buy the ${pack.credits.toLocaleString('en-IN')} credit pack${pack.bonus ? ' with 300 bonus credits' : ''} and join the live filmmaking masterclass on ${nextSunday}. Please share the details.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> Ask on WhatsApp</a>}</article>)}</div><p className="workshop-pricing-footnote">The live workshop is free. Credits are required for generations, and any remaining credits stay in your account after class. Contact us for the joining link.</p></section>
      {isAdmin && <section className="workshop-admin" aria-label="Admin video uploads"><div className="workshop-section-label">ADMIN / VIDEO LIBRARY</div><h2>Upload workshop videos</h2><p>Select an MP4 for each slot. Uploads publish to the live page without a redeploy. Videos load only when played.</p><div className="workshop-admin-grid">{VIDEO_SLOTS.map((slot) => <label key={slot.key}><strong>{slot.label}</strong><span>{videoUrls[slot.key] || slot.localUrl}</span><input type="file" accept="video/mp4,.mp4" onChange={(event) => { void uploadWorkshopVideo(slot, event.target.files?.[0]); event.target.value = ''; }} /><small role="status">{uploadState[slot.key] || (availableVideos[slot.key] ? 'Live' : 'No video yet')}</small></label>)}</div></section>}
      {isAdmin && <section className="workshop-admin" aria-label="Workshop registrations"><div className="workshop-registration-heading"><div><div className="workshop-section-label">ADMIN / REGISTRATIONS</div><h2>Workshop interest</h2></div><button type="button" onClick={async () => { try { setRegistrationListError(''); const response = await fetch('/api/admin/workshop/registrations'); const data = await response.json(); if (!response.ok) throw new Error(); setRegistrations(data.registrations || []); } catch { setRegistrationListError('Could not load workshop registrations.'); } }}>Refresh list</button></div>{registrationListError ? <p role="alert">{registrationListError}</p> : registrations.length ? <div className="workshop-registration-list">{registrations.map((item) => <article key={item.id}><strong>{item.name}</strong><span>{item.email} · {item.phone}</span><small>{item.pack_credits} credits · ₹{item.pack_price} · {item.workshop_date} · {item.status}</small></article>)}</div> : <p>No registrations yet.</p>}</section>}
      <footer className="workshop-footer"><span>THE FILMMAKING WORKSHOP</span><p>Make something that moves people.</p><button type="button" onClick={() => setActiveTab('home')}>Back to studio <ArrowRight size={15} /></button></footer>
      {registrationPack && <div className="workshop-modal" role="dialog" aria-modal="true" aria-label="Join the workshop"><form className="workshop-modal-content workshop-registration-form" onSubmit={submitRegistration}><button className="workshop-modal-close" type="button" onClick={() => { setRegistrationPack(null); setRegistrationState({ busy: false, error: '', success: '' }); }} aria-label="Close registration"><X size={20} /></button><span className="workshop-section-label">JOIN THE WORKSHOP</span><h3>Save your place</h3><p>Enter your details before continuing to the ₹{registrationPack.price} credit pack checkout.</p><label>Name<input required autoComplete="name" maxLength={120} value={registration.name} onChange={(event) => setRegistration((value) => ({ ...value, name: event.target.value }))} /></label><label>Email<input required type="email" autoComplete="email" maxLength={254} value={registration.email} onChange={(event) => setRegistration((value) => ({ ...value, email: event.target.value }))} /></label><label>Phone number<input required type="tel" autoComplete="tel" maxLength={20} value={registration.phone} onChange={(event) => setRegistration((value) => ({ ...value, phone: event.target.value }))} /></label><p className="workshop-registration-privacy">We?ll use these details to contact you about this workshop.</p>{registrationState.error && <p role="alert" className="workshop-registration-error">{registrationState.error}</p>}{registrationState.success && <p role="status" className="workshop-registration-success">{registrationState.success}</p>}<button className="workshop-button" type="submit" disabled={registrationState.busy}>{registrationState.busy ? 'Saving details…' : registrationState.success ? 'Continue to Payment' : 'Save & Continue to Payment'} <ArrowRight size={17} /></button></form></div>}
      {activeVideo && <div className="workshop-modal" role="dialog" aria-modal="true" aria-label={activeVideo.title}><div className="workshop-modal-content workshop-film-player"><button className="workshop-modal-close" type="button" onClick={() => setActiveVideo(null)} aria-label="Close preview">×</button><video src={activeVideo.src} controls autoPlay playsInline preload="none" aria-label={activeVideo.title} /><h3>{activeVideo.title}</h3></div></div>}
    </main>
  );
}
