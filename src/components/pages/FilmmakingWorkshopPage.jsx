import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, Check, Clapperboard, Play, Sparkles, CalendarDays, Clock3, MessageCircle, Video } from 'lucide-react';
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
  const [nextSunday, setNextSunday] = useState(getNextSunday);
  useEffect(() => {
    const timer = window.setInterval(() => setNextSunday(getNextSunday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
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
    openRazorpayCheckout(pack.link);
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
        <a className="workshop-nav-cta" href="#credits">Credits from ₹299 <ArrowRight size={16} /></a>
      </header>

      <section className="workshop-hero" id="top">
        <div className="workshop-hero-copy">
          <div className="workshop-eyebrow"><span /> NEXT LIVE SUNDAY · {nextSunday.toUpperCase()} · 12 PM IST</div>
          <h1>Learn filmmaking.<br /><em>Make your movie.</em></h1>
          <p>Watch a live demo, create a cinematic scene with us, and get your questions answered.</p>
          <div className="workshop-hero-actions"><a className="workshop-button" href="#credits">Buy Credits for Class <ArrowRight size={18} /></a><a className="workshop-text-link" href="#masterclass">See the Live Class <ArrowRight size={15} /></a></div>
          <div className="workshop-hero-note"><strong>₹299</strong><span>300 credits</span><i /><strong>₹999</strong><span>1,300 credits</span></div>
        </div>
        <div className="workshop-hero-visual" aria-label="Filmmaking workshop introduction video">
          <div className="workshop-hero-frame workshop-hero-video">
            {availableVideos.intro ? <video src={videoUrls.intro} controls playsInline preload="none" aria-label="Filmmaking workshop introduction" /> : <div className="workshop-hero-video-fallback"><div className="workshop-sun" /><div className="workshop-horizon" /><div className="workshop-silhouette" /><span className="workshop-video-pending"><Play size={22} fill="currentColor" /> Introduction video coming soon</span></div>}
            <span className="workshop-frame-label">MEET YOUR FILMMAKING GUIDE</span><span className="workshop-frame-bottom">LEARN IT LIVE. MAKE IT YOURS.</span>
          </div>
        </div>
        <a href="#masterclass" className="workshop-scroll">THE LIVE CLASS <ArrowDown size={15} /></a>
      </section>

      <section className="workshop-live" id="masterclass"><div className="workshop-live-top"><div><div className="workshop-section-label">LIVE MASTERCLASS · SUNDAY</div><h2>Watch it. Make it.<br /><em>Ask anything.</em></h2><p>We make a cinematic movie together, live. Use your credits to create along with the class.</p></div><div className="workshop-live-date"><CalendarDays size={25} /><strong>{nextSunday}</strong><span><Clock3 size={15} /> 12:00 PM IST · Live online</span><a href="#credits">Credits from ₹299 <ArrowRight size={16} /></a></div></div><div className="workshop-live-steps"><div><Video size={20} /><strong>See the demo</strong><span>Watch the scene take shape.</span></div><div><Clapperboard size={20} /><strong>Create with us</strong><span>Use credits to make your own movie.</span></div><div><MessageCircle size={20} /><strong>Ask live</strong><span>Get answers while you create.</span></div></div><div className="workshop-live-actions"><a className="workshop-button" href="#credits">Choose Credits <ArrowRight size={18} /></a>{WHATSAPP_NUMBER && <a className="workshop-live-whatsapp" href={whatsappLink(reserveMessage)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> Ask on WhatsApp</a>}</div></section>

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

      <section className="workshop-pricing" id="credits"><div className="workshop-pricing-head"><div className="workshop-section-label">03 / CREATE WITH US</div><h2>Your movie starts here.</h2><p>Choose credits to create your cinematic movie during the live class and keep making after it.</p></div><div className="workshop-pack-grid">{packs.map((pack) => <article className={`workshop-pack ${pack.featured ? 'featured' : ''}`} key={pack.credits}>{pack.featured && <span className="workshop-popular">300 BONUS CREDITS</span>}<span className="workshop-pack-caption">{pack.caption}</span><h3>{pack.credits.toLocaleString('en-IN')} <small>credits</small></h3><div className="workshop-pack-bonus">{pack.bonus ? `+ ${pack.bonus} bonus = ${(pack.credits + pack.bonus).toLocaleString('en-IN')} total credits` : '300 total credits'}</div><div className="workshop-pack-price">₹{pack.price.toLocaleString('en-IN')} <span>one-time</span></div><div className="workshop-pack-rule" /><p><Check size={16} /> Create along with the live class</p><p><Check size={16} /> Keep making after the session</p><button type="button" onClick={() => buy(pack)}>Buy {pack.credits.toLocaleString('en-IN')} Credits <ArrowRight size={17} /></button>{WHATSAPP_NUMBER && <a className="workshop-pack-whatsapp" href={whatsappLink(`Hi, I want to buy the ${pack.credits.toLocaleString('en-IN')} credit pack${pack.bonus ? ' with 300 bonus credits' : ''} and join the live filmmaking masterclass on ${nextSunday}. Please share the details.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> Ask on WhatsApp</a>}</article>)}</div><p className="workshop-pricing-footnote">Credits power the creative tools used during the class. Contact us for the live joining link.</p></section>
      {isAdmin && <section className="workshop-admin" aria-label="Admin video uploads"><div className="workshop-section-label">ADMIN / VIDEO LIBRARY</div><h2>Upload workshop videos</h2><p>Select an MP4 for each slot. Uploads publish to the live page without a redeploy. Videos load only when played.</p><div className="workshop-admin-grid">{VIDEO_SLOTS.map((slot) => <label key={slot.key}><strong>{slot.label}</strong><span>{videoUrls[slot.key] || slot.localUrl}</span><input type="file" accept="video/mp4,.mp4" onChange={(event) => { void uploadWorkshopVideo(slot, event.target.files?.[0]); event.target.value = ''; }} /><small role="status">{uploadState[slot.key] || (availableVideos[slot.key] ? 'Live' : 'No video yet')}</small></label>)}</div></section>}
      <footer className="workshop-footer"><span>THE FILMMAKING WORKSHOP</span><p>Make something that moves people.</p><button type="button" onClick={() => setActiveTab('home')}>Back to studio <ArrowRight size={15} /></button></footer>
      {activeVideo && <div className="workshop-modal" role="dialog" aria-modal="true" aria-label={activeVideo.title}><div className="workshop-modal-content workshop-film-player"><button className="workshop-modal-close" type="button" onClick={() => setActiveVideo(null)} aria-label="Close preview">×</button><video src={activeVideo.src} controls autoPlay playsInline preload="none" aria-label={activeVideo.title} /><h3>{activeVideo.title}</h3></div></div>}
    </main>
  );
}
