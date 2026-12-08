import { LOCAL_CAROUSEL_REFERENCE_PHOTOS } from './localCarouselReferencePhotography';
import { LOCAL_CAROUSEL_EXTRA_PHOTOS } from './localCarouselExtraPhotography';
import { LOCAL_CAROUSEL_PHOTOS } from './localCarouselPhotography';

// Each reference is a crop from one continuous strip, not four unrelated cards.
const designs = [
  { id:'swipe-banter', name:'Swipe Banter • Chilli Paneer Crunch', category:'food', photo:'paneerBurger', headlines:[['NO PEEKING'],['YOU ACTUALLY SWIPED'],['NOW WE BOTH KNOW'],['THE PANEER REVEAL']], tags:['Food','Character Dialogue','Hide & Reveal'], mechanic:'Use the same simple original line-drawn kitchen mascot throughout four slides, with a new pose and expression on each. It playfully challenges the viewer on slide one, reacts to each swipe on slides two and three, then steps aside beside an accurate photograph of the real product on slide four. Keep the humour short and friendly. Use original dialogue rather than copying a reference.' },
  { id:'across-the-swipe', name:'Across the Swipe • Iced Matcha Latte', category:'food', photo:'matcha', headlines:[['COME CLOSER'],['MATCHA FOUND']], tags:['Food','Mascot','Seamless Two-Panel'], mechanic:'Make a two-panel joke. Put an original mascot on the first slide with both white line-drawn arms extending through the right edge. Continue its arms from exactly the same points on the left edge of the second panel, where they wrap around the customer’s real drink or product. Put the playful setup on the first slide and one short punchline and CTA on the second. Do not add slides or extra objects that break the composition.' },
  { id:'tiny-clue', name:'Tiny Clue • Cobalt Headphones', category:'other', photo:'headphones', headlines:[['LOOK CLOSER'],['A LITTLE CLOSER'],['NOW YOU SEE IT'],['MEET COBALT']], tags:['Tech','Zoom Payoff','Hide & Reveal'], mechanic:'Place a tiny product clue between two illustrated measuring pointers on the first slide. Keep the same object and visual anchor while zooming in on slides two and three. Use scale deliberately: the clue is barely readable first, then grows, then gives way to a full product hero and one clear CTA. Use the exact product photo, no imagined specifications or offers.' },
  { id:'frost-lift', name:'Frost Lift • Iced Matcha Latte', category:'food', photo:'matcha', headlines:[['BEHIND THE FROST'],['A SIP OF GREEN'],['ALMOST CLEAR'],['ICED MATCHA LATTE']], tags:['Café','Hide & Reveal','Frosted Glass'], mechanic:'Use one locked drink photo, lighting and crop. Overlay a frosted glass pane across the product photo. Reveal a narrow clear strip centred on the drink in slide 1, expand the same clear strip on slides 2 and 3, then remove the frost so the full drink is visible on slide 4. Keep the drink labelled on the cover and use a clear menu CTA on the last slide.' },
  { id:'aperture-reveal', name:'Aperture Reveal • Ridge 01 Sneaker', category:'other', photo:'trailShoe', headlines:[['THROUGH THE LENS'],['FIND THE DETAIL'],['OPEN THE SHUTTER'],['RIDGE 01']], tags:['Footwear','Hide & Reveal','Camera Aperture'], mechanic:'Use one locked shoe photograph. A small circular camera aperture shows only the upper on panel 1, expands to show part of the midsole on panel 2 and nearly the whole shoe on panel 3, then opens to a wide clean hero on panel 4. Keep the mask, aperture markings and type crisp, reveal the actual customer product rather than a silhouette or substitute, and finish with a single CTA.' },
  { id:'parcel-pov', name:'Parcel POV • Signal Windbreaker', category:'other', photo:'parcelPov', headlines:[['INSIDE THE BOX'],['PULL IT OUT'],['SCAN THE DETAILS'],['SIGNAL IS OUT']], tags:['Fashion','Packaging POV','Launch'], mechanic:'Build an unboxing sequence from inside the package outward. Open with a wide-angle view from inside a shipping carton, with the product visible on a person reaching into the frame and short text printed on the cardboard rather than floating. Pull back to the full garment on slide 2, use a packing-slip layout with accurate product notes and a detail crop on slide 3, and end on a clean product hero and one CTA. Match the customer’s actual garment and do not invent a date or claim.' },
  { id:'type-crescendo', name:'Type Crescendo • Pulse Mini Speaker', category:'other', photo:'speakerMacro', headlines:[['START QUIET'],['TURN IT UP'],['WAIT FOR IT'],['MEET PULSE MINI']], tags:['Tech','Type Build-up','Product Reveal'], mechanic:'Create suspense with type scale rather than a rope, waveform or background swap. Keep the grid and background stable. Slide 1 uses very small type alongside a subtle product texture, slide 2 makes the type visibly larger, slide 3 deliberately crops one huge word at both edges around an unmistakable close-up, and slide 4 drops the oversized word and reveals the complete product with a short CTA. Use customer-supplied product images, accurate colors and factual copy only.' },
  { id:'burger-blueprint', name:'Burger Blueprint • Chilli Paneer Crunch', category:'food', photo:'paneerBurger', headlines:[['CHILLI PANEER'],['PULL IT APART'],['THE CRUNCH'],['STACK IT BACK']], tags:['Food','Burger','Ingredient Blueprint'], mechanic:'Show the assembled dish on the first panel. Pull apart the layers on panel two with an exploded photographic stack and restrained editorial locator lines. Zoom on the dish’s real signature ingredient on three. Reassemble the same dish for the closing menu or order CTA. Use the user’s real dish photo and confirmed ingredient names; never fabricate a recipe, diet label, or price. Keep the red technical grid and ruler aligned from one panel to the next.' },
  { id:'trail-zine', name:'Rip & Reveal • Ridge 01 Trail Sneaker', category:'other', photo:'trailShoe', headlines:[['RIDGE 01'],['TURN IT OVER'],['FOLLOW THE TREAD'],['TAKE THE TRAIL']], tags:['Fashion','Footwear','Torn Zine'], mechanic:'A jagged torn-paper fold grows as the slides advance to reveal a product contact sheet underneath. Use an actual side profile first, then an outsole detail, then a stitching or material crop, then a big clean hero and single CTA. Stickers, halftone and type are separate from the product. Preserve the user’s shoe colors, proportions, tread, labels, and construction; do not add claims such as waterproofing or measurements unless supplied.' },
  { id:'letter-trail', name:'Letter Trail • Onyx Hoodie Drop', category:'other', photo:'hoodie', label:'STREETWEAR / ONYX', headlines:[['ONYX HOODIE'],['NOT A STRAIGHT LINE.'],['THE GOOD PART.'],['ONYX IS OUT.']], tags:['Fashion','Product Launch','Seamless Typography'], mechanic:'The letters themselves create the continuity. Treat all four slides as one strip. Begin DR on the first slide, make the middle O a string of evenly spaced identical Os following one wave through panels one to four, and resolve the word with P on the last slide. The letter path must cross every seam at one shared position and angle, with no restarted or duplicated lead-in. Keep the product name on the first slide, use a product crop on the first, a single visual pause on the second, a close-up on the third and product plus CTA on the last. Keep the art original and do not copy the source campaign’s wording or offer.' },
  { id:'rope-pull', name:'Rope Pull • Onyx Hoodie', category:'other', photo:'hoodie', bg:'#F8DA4B', ink:'#18150D', accent:'#FCF5CF', label:'STREETWEAR / ONYX 01',
    headlines:[['ONYX HOODIE','PULL THE CORD.'],['MEET THE','ONYX HOODIE.'],['GET A','CLOSER LOOK.'],['MAKE IT','YOURS.']],
    bodies:['Follow the cord to see what’s on the other end.','Black, oversized, and straight to the point.','A look at the hood, cuffs and stitching.','Explore the Onyx Hoodie.'],
    tags:['Fashion','Product Launch','Rope Reveal'], mechanic:'A braided cord enters the first panel, lands at the exact same edge height on the next, loops around the reveal, and pulls toward the closing CTA. Build tension on slide 1, show the whole garment on slide 2, crop to a genuine detail on slide 3, and finish with a shop CTA on slide 4. Name the exact garment on the cover.' },
  { id:'bite-trail', name:'Bite Trail • Tandoori Paneer Wrap', category:'food', photo:'paneer', bg:'#8F2018', ink:'#FFF0CE', accent:'#FF9D68', label:'THE MENU / TANDOORI 01',
    headlines:[['TANDOORI','PANEER WRAP'],['THE','CROSS-SECTION'],['FOLLOW','THE HEAT'],['TAKE','A BITE.']],
    bodies:['A close-up worth swiping for.','Paneer, cabbage and green chutney.','Charred edges and a toasted wrap.','Find it on the menu.'],
    tags:['Food','Restaurant','Ingredient Reveal'], mechanic:'A warm chutney-colored trail runs edge-to-edge along the same curve across four panels; use photo crops like a food editorial. Name the actual dish first, reveal the cut filling, highlight ingredients visible or supplied, then offer a menu or order CTA.' },
  { id:'blue-signal', name:'Soundwave • Cobalt Headphones', category:'other', photo:'headphones', bg:'#111A55', ink:'#EDF4FF', accent:'#80BFFF', label:'PRODUCT LAB / COBALT 01',
    headlines:[['COBALT','HEADPHONES'],['FOLLOW','THE SIGNAL'],['A CLOSER','LISTEN.'],['MEET','COBALT.']],
    bodies:['A swipe-through look at the blue over-ears.','A full view of the headset.','A closer crop of the ear cup and finish.','Explore the headphones.'],
    tags:['Tech','Product Launch','Waveform'], mechanic:'A single waveform crosses four panels without resetting at the seams. Open with the exact product name, reveal the whole product, cut to one visible detail, then end with a product CTA. Don’t invent audio specifications.' },
  { id:'matcha-ribbon', name:'Pour Ribbon • Iced Matcha Latte', category:'food', photo:'matcha', bg:'#D9E4AA', ink:'#182C20', accent:'#55793A', label:'THE DRINKS MENU / MATCHA 01',
    headlines:[['ICED','MATCHA LATTE'],['LOOK AT','THOSE LAYERS.'],['GREEN','OVER ICE.'],['MAKE IT','A MATCHA.']],
    bodies:['Follow the pour across the next slides.','A closer look at the matcha and milk.','Ice, green tea, and that slow swirl.','Find it on the drinks menu.'],
    tags:['Food','Café','Drink Reveal'], mechanic:'A thick matcha-colored ribbon sweeps from one panel edge directly into the next. Use the real drink as the hero, zoom into the actual layers, alternate crop and breathing room, then close with a drinks menu CTA.' },
];

const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));

const connector = {
  'rope-pull': '<path d="M-15 340 C160 340 248 182 403 242 S595 439 747 335 S912 195 1058 266 S1304 514 1458 327" stroke="#24180E" stroke-width="18"/><path d="M-15 340 C160 340 248 182 403 242 S595 439 747 335 S912 195 1058 266 S1304 514 1458 327" stroke="#F0B764" stroke-width="12"/><path d="M-15 340 C160 340 248 182 403 242 S595 439 747 335 S912 195 1058 266 S1304 514 1458 327" stroke="#4D2D1E" stroke-width="4" stroke-dasharray="2 8"/>',
  'bite-trail': '<path d="M-12 379 C171 399 240 295 385 287 S610 432 758 345 S920 222 1113 309 S1319 429 1450 359" stroke="#D84921" stroke-width="48"/><path d="M-12 379 C171 399 240 295 385 287 S610 432 758 345 S920 222 1113 309 S1319 429 1450 359" stroke="#FFA36A" stroke-width="3" stroke-dasharray="2 12"/>',
  'blue-signal': '<path d="M-8 332H137l16-18 16 36 17-60 18 84 18-47 15 5h150l18-12 13 30 16-50 18 65 17-44 20 11h125l19-14 15 25 18-54 21 76 18-44 17 11h100l18-20 17 42 17-66 19 75 18-44 18 13h117l20-20 17 43 16-66 18 73 19-40 14 10h121" stroke="#5CA0FF" stroke-width="6"/><path d="M-8 332h1460" stroke="#8BD7FF" stroke-width="1" opacity=".55"/>',
  'matcha-ribbon': '<path d="M-12 388 C122 392 239 286 375 305 S586 406 749 323 S925 260 1069 318 S1259 447 1454 339" stroke="#55793A" stroke-width="42"/><path d="M-12 388 C122 392 239 286 375 305 S586 406 749 323 S925 260 1069 318 S1259 447 1454 339" stroke="#B1CA76" stroke-width="14" opacity=".8"/>'
};

// The repeated letter is itself the connector. Every slide crops the same global waveform.
function letterTrailFrame(index) {
  const x0=index*360, paper='#E9F453', ink='#170D2B';
  const y = x => 190 + 54*Math.sin((x-158)/118) + 22*Math.sin((x-158)/47);
  const letters=[];
  for(let x=157; x<=1197;){
    const angle=Math.atan2(y(x+1)-y(x-1),2)*180/Math.PI;
    letters.push('<text x="'+x.toFixed(2)+'" y="'+y(x).toFixed(2)+'" text-anchor="middle" dominant-baseline="central" transform="rotate('+angle.toFixed(2)+' '+x.toFixed(2)+' '+y(x).toFixed(2)+')">O</text>');
    const slope=(y(x+1)-y(x-1))/2;
    x+=22/Math.sqrt(1+slope*slope);
  }
  const start='<text x="89" y="'+(y(157)+12)+'">DR</text>';
  const tail='<text x="1208" y="'+(y(1197)+12)+'">P.</text>';
  const panels=[
    ['ONYX HOODIE','The new black heavyweight.','Follow the letters','153','250','182','173'],
    ['NOT A STRAIGHT LINE.','The drop keeps going.','Keep swiping','0','0','0','0'],
    ['THE GOOD PART.','A closer look at the Onyx Hoodie.','One more swipe','59','257','258','166'],
    ['ONYX IS OUT.','Shop the Onyx Hoodie.','See the drop','187','253','148','172'],
  ];
  const [head,sub,cta,px,py,pw,ph]=panels[index];
  const product=index===1 ? '' : '<defs><clipPath id="hood"><rect x="'+px+'" y="'+py+'" width="'+pw+'" height="'+ph+'" rx="3"/></clipPath></defs><rect x="'+px+'" y="'+py+'" width="'+pw+'" height="'+ph+'" fill="#F4CA46"/><image href="'+LOCAL_CAROUSEL_PHOTOS.hoodie+'" x="'+px+'" y="'+py+'" width="'+pw+'" height="'+ph+'" preserveAspectRatio="xMidYMid slice" clip-path="url(#hood)"/>';
  const bottom = index===3 ? '<rect x="22" y="366" width="152" height="33" rx="16" fill="'+ink+'"/><text x="98" y="387" text-anchor="middle" font-size="10" font-weight="900" letter-spacing="1.1" fill="'+paper+'">SHOP THE HOODIE</text>' : '';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480">'
    +'<rect width="360" height="480" fill="'+paper+'"/>'
    +'<g font-family="Arial, sans-serif" fill="'+ink+'">'
    +'<text x="22" y="32" font-size="10" font-weight="900" letter-spacing="2">ONYX / STREETWEAR</text>'
    +'<path d="M22 42H338" stroke="'+ink+'" opacity=".6"/>'
    +'<text x="338" y="32" text-anchor="end" font-size="10" font-weight="900" letter-spacing="1.5">0'+(index+1)+' / 04</text>'
    +'<g transform="translate(-'+x0+' 0)" font-size="36" font-weight="900" letter-spacing="-2">'+start+letters.join('')+tail+'</g>'
    +product+'<text x="22" y="'+(index===2?'248':'306')+'" font-size="'+(index===2?'18':'24')+'" font-weight="900" letter-spacing="-.8">'+head+'</text>'
    +'<text x="22" y="'+(index===2?'444':'327')+'" font-size="11" font-weight="700">'+sub+'</text>'
    +bottom+'<path d="M22 430H338" stroke="'+ink+'" opacity=".6"/>'
    +'<text x="338" y="458" text-anchor="end" font-size="10" font-weight="900" letter-spacing="1.2">'+cta.toUpperCase()+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Photo-led local previews: two storytelling mechanisms distinct from a continuous word or trailing cord.
function blueprintFrame(index) {
  const heads=[['CHILLI PANEER','CRUNCH BURGER'],['PULL IT','APART.'],['THE CRUNCH','IS HERE.'],['STACK IT','BACK.']];
  const label=['THE ASSEMBLED BURGER','THE EXPLODED VIEW','THE CRISPY PANEER','BACK IN ONE BITE'][index];
  const foreground='#FBEBC2', dark='#2D0D13', acid='#FFE37A';
  const photo=index===1||index===2?LOCAL_CAROUSEL_EXTRA_PHOTOS.burgerParts:LOCAL_CAROUSEL_EXTRA_PHOTOS.paneerBurger;
  const art=index===2
    ? '<image href="'+photo+'" x="-8" y="27" width="401" height="401"/>'
    : '<image href="'+photo+'" x="46" y="132" width="268" height="268"/>';
  const diagram=index===1?'<g fill="'+foreground+'" stroke="'+foreground+'" stroke-width="1.2"><path d="M43 170h55l18 15M266 237h38m-76 46 41 24h38" fill="none"/><circle cx="116" cy="185" r="2.2"/><circle cx="266" cy="237" r="2.2"/><circle cx="228" cy="283" r="2.2"/></g><g fill="'+foreground+'" font-size="9" font-weight="800"><text x="42" y="158">01 · SESAME BUN</text><text x="309" y="229" text-anchor="end">02 · SLAW</text><text x="310" y="320" text-anchor="end">03 · PANEER</text></g>':'';
  const top=index===0 ? 'FOOD LAB / 01' : 'CHILLI PANEER CRUNCH';
  const sub=['Meet the burger before we pull it apart.','Take it layer by layer.','Golden crust, soft centre.','Find it on the menu.'][index];
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><defs><clipPath id="bfood"><rect x="25" y="128" width="310" height="266" rx="24"/></clipPath><pattern id="bgrid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0v36" fill="none" stroke="'+foreground+'" opacity=".28"/></pattern></defs>'
    +'<rect width="360" height="480" fill="#811D1B"/><rect width="360" height="480" fill="url(#bgrid)"/><path d="M0 352H360m0 10H0" opacity=".42" stroke="'+foreground+'" stroke-width="1.5"/><rect x="18" y="14" width="324" height="452" rx="23" fill="none" stroke="'+foreground+'" opacity=".55"/>'
    +'<g font-family="Arial, sans-serif" fill="'+foreground+'"><text x="31" y="44" font-size="11" font-weight="800" letter-spacing="1.8">'+top+'</text><text x="330" y="44" text-anchor="end" font-size="10" font-weight="800">0'+(index+1)+' / 04</text>'
    +'<text x="29" y="86" font-size="'+(index===0?33:41)+'" font-weight="900" letter-spacing="-1.5">'+heads[index][0]+'</text><text x="29" y="119" font-size="'+(index===0?32:40)+'" font-weight="900" letter-spacing="-1.5">'+heads[index][1]+'</text>'
    +'<rect x="25" y="128" width="310" height="266" rx="24" fill="#CC3527"/><g clip-path="url(#bfood)">'+art+diagram+'</g>'
    +'<rect x="31" y="140" width="139" height="20" rx="10" fill="'+dark+'"/><text x="41" y="153" font-size="8.5" font-weight="800" letter-spacing=".65">'+label+'</text>'
    +'<text x="31" y="422" font-size="11.5" font-weight="700">'+sub+'</text><path d="M30 433H330" stroke="'+foreground+'" opacity=".68"/>'
    +'<text x="31" y="451" font-size="9" font-weight="900" fill="'+acid+'" letter-spacing="1.3">'+(index===3?'VIEW THE MENU':'SWIPE TO DISSECT  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function zineFrame(index) {
  const heads=[['RIDGE 01','TRAIL SNEAKER'],['TURN IT','OVER.'],['FOLLOW','THE TREAD.'],['TAKE','THE TRAIL.']];
  const captions=['Meet the Ridge 01 in ultramarine.','An up-close look at the heel and lugs.','Orange stitching against blue mesh.','Get a closer look at the Ridge 01.'];
  const photo=index===1||index===2?LOCAL_CAROUSEL_EXTRA_PHOTOS.shoeDetail:LOCAL_CAROUSEL_EXTRA_PHOTOS.trailShoe;
  const angle=[-8,7,-6,4][index];
  const y=[147,149,147,144][index];
  const inks={paper:'#C7B7FF',back:'#131226',flare:'#FF814B',white:'#F7F1DC'};
  const edges=Array.from({length:21},(_,j)=>{
    const x=j*18, stripX=index*360+x;
    const edge=351-.086*stripX+(j%2===0?0:(j%3===0?9:-8));
    return x+','+edge.toFixed(2);
  });
  const seam='M'+edges.join(' L')+' V480 H0 Z';
  const bigger=index===2?'xMidYMid slice':'xMidYMid meet';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><defs><pattern id="znoise" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".45" fill="'+inks.back+'" opacity=".25"/></pattern><clipPath id="zphoto"><rect x="43" y="'+y+'" width="274" height="221"/></clipPath></defs>'
    +'<rect width="360" height="480" fill="'+inks.paper+'"/><rect width="360" height="480" fill="url(#znoise)"/><path d="'+seam+'" fill="'+inks.back+'"/><path d="'+seam+'" transform="translate(0 -5)" fill="none" stroke="'+inks.white+'" stroke-width="5" stroke-dasharray="40 1 17 2"/>'
    +'<g font-family="Arial, sans-serif" fill="'+inks.back+'"><text x="24" y="32" font-size="11" font-weight="900" letter-spacing="2">RIDGE SERIES / OUTDOORS</text><text x="336" y="32" text-anchor="end" font-size="10" font-weight="900">0'+(index+1)+'/04</text><text x="20" y="84" font-size="46" font-weight="900" letter-spacing="-3">'+heads[index][0]+'</text><text x="20" y="126" font-size="43" font-weight="900" letter-spacing="-2.6">'+heads[index][1]+'</text>'
    +'<g transform="rotate('+angle+' 180 266)"><rect x="34" y="'+(y-9)+'" width="291" height="244" fill="'+inks.white+'"/><image href="'+photo+'" x="43" y="'+(index===2?y-28:y)+'" width="274" height="'+(index===2?277:221)+'" preserveAspectRatio="'+bigger+'" clip-path="url(#zphoto)"/><rect x="129" y="'+(y-13)+'" width="102" height="18" fill="'+inks.flare+'" opacity=".9"/><text x="180" y="'+(y-1)+'" text-anchor="middle" font-size="9" font-weight="900" letter-spacing="1.4">'+['SIDE PROFILE','HEEL / OUTSOLE','DETAIL CROP','TRAIL READY'][index]+'</text></g>'
    +'<text x="23" y="430" fill="'+inks.white+'" font-size="12" font-weight="800">'+captions[index]+'</text><path d="M23 442H338" stroke="'+inks.white+'" opacity=".63"/><text x="23" y="462" fill="'+inks.flare+'" font-size="10" font-weight="900" letter-spacing="1">'+(index===3?'SHOP THE RIDGE 01':'TEAR INTO THE NEXT SLIDE  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function parcelFrame(index) {
  const p=LOCAL_CAROUSEL_REFERENCE_PHOTOS;
  const photos=[p.parcelPov,p.signalJacket,p.signalJacket,p.signalJacket];
  const heads=[['INSIDE','THE BOX.'],['PULL IT','OUT.'],['SCAN THE','DETAILS.'],['SIGNAL','IS OUT.']];
  const asn=['A first look at the Signal windbreaker.','Coral shell. Silver zip.','A closer look at the shell and zipper.','Explore the Signal Windbreaker.'];
  const bg='#1B1A28',card='#EBDECA',white='#F3EDDC',orange='#FF744E';
  const crop='<defs><clipPath id="parcelcrop"><path d="M25 139H335V401H25Z"/></clipPath></defs>';
  const art=index===0
    ? '<image href="'+photos[0]+'" width="360" height="480" preserveAspectRatio="xMidYMid slice"/><path d="M0 0H360L325 82 43 110Z M0 404L360 391V480H0Z" fill="#181819" opacity=".8"/>'
    : index===2
      ? '<rect x="23" y="133" width="314" height="249" rx="4" fill="'+card+'"/><g clip-path="url(#parcelcrop)"><image href="'+photos[2]+'" x="-38" y="40" width="328" height="414" preserveAspectRatio="xMidYMid slice"/></g><path d="M228 135h108v249H228z" fill="'+card+'"/>'
        +'<g fill="'+bg+'" font-size="10" font-weight="900" letter-spacing=".8"><text x="242" y="162">PACKING SLIP</text><path d="M241 176h85m-85 39h85m-85 39h85" stroke="'+bg+'" stroke-dasharray="3 2" stroke-width="1"/><text x="242" y="199">01 · CORAL</text><text x="242" y="237">02 · SILVER ZIP</text><text x="242" y="277">SIGNAL SHELL</text><path d="M243 300v28m4-28v28m7-28v28m4-28v28m3-28v28m5-28v28m8-28v28m4-28v28m8-28v28m3-28v28m7-28v28m5-28v28m8-28v28m4-28v28" stroke="'+bg+'" stroke-width="2"/></g>'
      : '<path d="M90 139H302L340 180V367L305 396H88L50 362V181Z" fill="'+orange+'"/><g clip-path="url(#parcelcrop)"><image href="'+photos[index]+'" x="58" y="140" width="244" height="248" preserveAspectRatio="xMidYMid meet"/></g>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480">'+crop
    +'<rect width="360" height="480" fill="'+bg+'"/><g font-family="Arial, sans-serif">'+art
    +'<text x="22" y="28" fill="'+orange+'" font-size="9" font-weight="900" letter-spacing="2">SIGNAL / WINDBREAKER</text>'
    +'<text x="338" y="28" text-anchor="end" fill="'+white+'" font-size="10" font-weight="900">0'+(index+1)+' / 04</text>'
    +'<text x="20" y="69" fill="'+white+'" font-size="36" font-weight="900" letter-spacing="-1.8">'+heads[index][0]+'</text>'
    +'<text x="20" y="103" fill="'+(index===0?white:orange)+'" font-size="35" font-weight="900" letter-spacing="-1.6">'+heads[index][1]+'</text>'
    +'<rect x="15" y="410" width="330" height="49" rx="3" fill="'+bg+'" opacity=".91"/><text x="24" y="432" fill="'+white+'" font-size="11" font-weight="800">'+asn[index]+'</text>'
    +'<text x="24" y="449" fill="'+orange+'" font-size="9" font-weight="900" letter-spacing="1.5">'+(index===3?'SHOP SIGNAL':'SWIPE TO UNBOX  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function crescendoFrame(index) {
  const photo=index===3?LOCAL_CAROUSEL_REFERENCE_PHOTOS.speakerHero:LOCAL_CAROUSEL_REFERENCE_PHOTOS.speakerMacro;
  const bg='#08182A',lime='#D9F445',white='#F1F5EF';
  const bars=Array.from({length:18},(_,j)=>'<rect x="'+(23+j*17.2)+'" y="415" width="12" height="4" rx="2" fill="'+(j<((index+1)*5)?lime:'#294357')+'"/>').join('');
  const sizes=[{x:114,y:208,w:137,h:142,opacity:'.43'},{x:87,y:197,w:189,h:169,opacity:'.63'},{x:24,y:176,w:312,h:208,opacity:'.88'},{x:26,y:124,w:307,h:261,opacity:'1'}][index];
  const size=[24,61,169,43][index],headline=['start quiet.','TURN IT UP.','BASS','PULSE MINI'][index];
  const ox=[23,19,-75,19][index],oy=[158,154,163,101][index];
  const line=['A tiny glimpse of the Pulse Mini.','The close-up is getting louder.','One last swipe for the whole speaker.','Meet the pocket-sized Pulse Mini.'][index];
  const frame='<rect x="'+sizes.x+'" y="'+sizes.y+'" width="'+sizes.w+'" height="'+sizes.h+'" rx="15"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><defs><clipPath id="pulsePhoto">'+frame+'</clipPath></defs><rect width="360" height="480" fill="'+bg+'"/>'
    +'<path d="M22 43H338M22 396H338" stroke="#416078" stroke-width="1"/><g font-family="Arial, sans-serif">'
    +'<text x="23" y="31" fill="'+lime+'" font-size="10" font-weight="900" letter-spacing="2">PULSE / SOUND OBJECTS</text><text x="337" y="31" fill="'+white+'" text-anchor="end" font-size="10" font-weight="800">0'+(index+1)+'/04</text>'
    +'<text x="'+ox+'" y="'+oy+'" font-size="'+size+'" font-weight="900" letter-spacing="'+(index===2?'-12':'-1.4')+'" fill="'+(index===2?lime:white)+'">'+headline+'</text>'
    +'<image href="'+photo+'" x="'+sizes.x+'" y="'+sizes.y+'" width="'+sizes.w+'" height="'+sizes.h+'" preserveAspectRatio="xMidYMid '+(index===3?'meet':'slice')+'" opacity="'+sizes.opacity+'" clip-path="url(#pulsePhoto)"/>'
    +bars+'<text x="23" y="439" fill="'+white+'" font-size="11" font-weight="700">'+line+'</text><text x="23" y="462" fill="'+lime+'" font-size="9" letter-spacing="1.8" font-weight="900">'+(index===3?'EXPLORE PULSE MINI':'SWIPE TO TURN IT UP  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function frostLiftFrame(index) {
  const photo=LOCAL_CAROUSEL_PHOTOS.matcha, shade='#E4EDDD', dark='#213A2F', accent='#296C58';
  const widths=[64,132,204,312], width=widths[index], x=(360-width)/2;
  const headlines=['BEHIND THE FROST','A SIP OF GREEN','ALMOST CLEAR','ICED MATCHA LATTE'];
  const notes=['One clear glimpse. Three swipes to go.','The colour gives it away.','You can see the ice now.','Find it on the drinks menu.'];
  const picture='<image href="'+photo+'" x="24" y="122" width="312" height="278" preserveAspectRatio="xMidYMid slice"/>';
  const glaze=index===3?'':'<g clip-path="url(#frostOuter)"><g filter="url(#softFrost)">'+picture+'</g><rect x="24" y="122" width="312" height="278" fill="#DEEFDD" opacity=".68"/><rect x="24" y="122" width="312" height="278" fill="url(#frostGrain)" opacity=".85"/></g>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><defs><clipPath id="frostOuter"><rect x="24" y="122" width="312" height="278" rx="22"/></clipPath><clipPath id="frostClear"><rect x="'+x+'" y="122" width="'+width+'" height="278" rx="'+(index===3?22:10)+'"/></clipPath><filter id="softFrost"><feGaussianBlur stdDeviation="13"/></filter><pattern id="frostGrain" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".6" fill="#FFF"/></pattern></defs>'
    +'<rect width="360" height="480" fill="'+shade+'"/><g font-family="Arial, sans-serif" fill="'+dark+'">'
    +'<text x="24" y="33" font-size="10" font-weight="800" letter-spacing="2">ICED MATCHA / CAFÉ NO. 02</text><text x="336" y="33" text-anchor="end" font-size="10" font-weight="800">0'+(index+1)+'/04</text><path d="M24 45H336" stroke="'+dark+'" opacity=".5"/>'
    +'<text x="24" y="91" font-size="'+(index===3?27:30)+'" font-weight="900" letter-spacing="-1.4">'+headlines[index]+'</text>'
    +'<rect x="24" y="122" width="312" height="278" fill="#C2D4BC" rx="22"/>'+glaze+'<g clip-path="url(#frostClear)">'+picture+'</g>'
    +'<rect x="'+x+'" y="122" width="'+width+'" height="278" rx="'+(index===3?22:10)+'" fill="none" stroke="#F1FDEE" opacity=".85"/>'
    +'<text x="24" y="430" font-size="11" font-weight="700">'+notes[index]+'</text><text x="24" y="457" font-size="10" font-weight="900" letter-spacing="1.4" fill="'+accent+'">'+(index===3?'EXPLORE THE DRINKS MENU':'SWIPE TO CLEAR THE FROST  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function apertureRevealFrame(index) {
  const photo=LOCAL_CAROUSEL_EXTRA_PHOTOS.trailShoe, dark='#121219', white='#F3F1ED', green='#CEF955';
  const radius=[34,75,112,180][index], title=['THROUGH THE LENS','FIND THE DETAIL','OPEN THE SHUTTER','RIDGE 01'];
  const copy=['A glimpse of the ultramarine upper.','The shape starts to come into focus.','See the tread and orange stitching.','Explore the Ridge 01 trail sneaker.'];
  const ticks=Array.from({length:36},(_,i)=>'<path d="M180 115v'+(i%3===0?7:3)+'" transform="rotate('+i*10+' 180 253)"/>').join('');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><defs><clipPath id="aperturePanel"><rect x="25" y="125" width="310" height="265" rx="10"/></clipPath><clipPath id="apertureCut">'+(index<3?'<circle cx="180" cy="253" r="'+radius+'"/>':'<rect x="25" y="125" width="310" height="265" rx="10"/>')+'</clipPath></defs>'
    +'<rect width="360" height="480" fill="'+dark+'"/><g font-family="Arial, sans-serif">'
    +'<text x="23" y="32" fill="'+green+'" font-size="10" font-weight="900" letter-spacing="2">RIDGE 01 / OPTICAL TEST</text><text x="338" y="32" text-anchor="end" fill="'+white+'" font-size="10" font-weight="700">0'+(index+1)+'/04</text>'
    +'<text x="22" y="91" fill="'+white+'" font-size="'+(index===3?46:28)+'" font-weight="900" letter-spacing="-1.6">'+title[index]+'</text>'
    +'<rect x="25" y="125" width="310" height="265" rx="10" fill="#252631"/><g clip-path="url(#aperturePanel)"><path d="M25 253h310M180 125v265" stroke="#3D4050"/><g clip-path="url(#apertureCut)"><image href="'+photo+'" x="25" y="115" width="310" height="285" preserveAspectRatio="xMidYMid slice"/></g></g>'
    +(index<3?'<g stroke="'+green+'" opacity=".75">'+ticks+'</g><circle cx="180" cy="253" r="'+radius+'" fill="none" stroke="'+green+'" stroke-width="2"/>':'')
    +'<text x="24" y="422" fill="'+white+'" font-size="11" font-weight="700">'+copy[index]+'</text><path d="M24 434H336" stroke="#575961"/><text x="24" y="457" fill="'+green+'" font-size="10" font-weight="900" letter-spacing="1.5">'+(index===3?'SHOP RIDGE 01':'SWIPE TO OPEN THE LENS  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function banterFrame(index) {
  const bg='#271943',pop='#FFAB79',paper='#FFF2D9';
  const heads=[['STEP AWAY','FROM THE BUN.'],['STILL HERE?','I SAW THAT.'],['FINE.','ONE MORE SWIPE.'],['CHILLI PANEER','CRUNCH BURGER']];
  const foot=['Chef Buns is guarding something good.','Chef Buns is not impressed.','The chef has left the kitchen.','Find it on the menu.'];
  const paths=[
    'M255 254l-47 24M259 259l54-35m-56 74-37 47m37-47 39 48',
    'M254 252l-52-40m53 44 41-56m-38 98-39 48m39-48 38 47',
    'M253 251l-46 46m47-43 48 16m-50 28-28 45m29-45 37 46',
    'M286 235l-42 20m44-19 31-17m-32 46-19 28m20-28 18 25'
  ];
  const j=index===3;
  const face=j?'M279 208q10 10 21 0':'M242 226q14 -8 29 1';
  const mascot='<g stroke="'+paper+'" stroke-width="'+(j?3:5)+'" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="'+(j?288:255)+'" cy="'+(j?203:214)+'" r="'+(j?18:27)+'"/><path d="'+face+'M'+(j?'289 224v43':'255 239v59')+' '+paths[index]+'"/><path d="'+(j?'M279 203h1m15 0h1':'M245 210h2m18 0h2')+'"/></g>';
  const photo=j?'<defs><clipPath id="bant"><rect x="25" y="147" width="221" height="248" rx="22"/></clipPath></defs><g clip-path="url(#bant)"><image href="'+LOCAL_CAROUSEL_EXTRA_PHOTOS.paneerBurger+'" x="25" y="147" width="221" height="248" preserveAspectRatio="xMidYMid slice"/></g>':'<path d="M25 174h169v103h-22l-13 15v-15H25z" fill="'+pop+'"/><text x="38" y="212" fill="'+bg+'" font-size="40" font-weight="900" letter-spacing="-2">'+['NOPE.','HEY!','OKAY…'][index]+'</text>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><rect width="360" height="480" fill="'+bg+'"/><g font-family="Arial,sans-serif" fill="'+paper+'"><text x="24" y="31" font-size="10" letter-spacing="2" font-weight="900">THE BUN COUNTER</text><text x="336" y="31" text-anchor="end" font-size="10" font-weight="900">0'+(index+1)+'/04</text><path d="M24 44H336" opacity=".5" stroke="'+paper+'"/><text x="23" y="89" font-size="'+(j?30:34)+'" font-weight="900" letter-spacing="-1.4">'+heads[index][0]+'</text><text x="23" y="127" font-size="'+(j?29:32)+'" font-weight="900" letter-spacing="-1.4">'+heads[index][1]+'</text>'+photo+mascot+'<text x="24" y="427" font-size="11" font-weight="700">'+foot[index]+'</text><text x="24" y="455" fill="'+pop+'" font-size="10" letter-spacing="2" font-weight="900">'+(j?'SEE THE MENU':'IF YOU MUST, SWIPE  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function acrossSwipeFrame(index) {
  const bg='#26564E',cream='#F6F6DA',lime='#D8EE71';
  const arms='<path d="M163 245C227 213 279 220 360 220C421 220 498 212 529 237S554 259 589 251M157 268C236 245 288 251 360 251C427 251 457 275 508 279S559 265 586 272" fill="none" stroke="'+cream+'" stroke-width="3.2" stroke-linecap="round"/>';
  const d=index===0?'<g fill="'+lime+'" stroke="'+cream+'" stroke-width="3"><ellipse cx="130" cy="220" rx="55" ry="46" transform="rotate(-10 130 220)"/><ellipse cx="128" cy="291" rx="35" ry="40" transform="rotate(16 128 291)"/></g><path d="M109 221q9-12 14 0m17-6q8-10 13 0m-27 20q14 11 25-4m-46 83-29 35m72-29 31 24" fill="none" stroke="'+cream+'" stroke-width="3.5" stroke-linecap="round"/><path d="M72 160l-11-10m124 12 10-9m-8 160 12 7" stroke="'+lime+'" stroke-width="3"/>':'<defs><clipPath id="hug-photo"><ellipse cx="195" cy="258" rx="120" ry="129"/></clipPath></defs><ellipse cx="195" cy="258" rx="120" ry="129" fill="'+lime+'"/><image href="'+LOCAL_CAROUSEL_PHOTOS.matcha+'" x="74" y="133" width="244" height="251" preserveAspectRatio="xMidYMid slice" clip-path="url(#hug-photo)"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><rect width="360" height="480" fill="'+bg+'"/><g font-family="Arial,sans-serif" fill="'+cream+'"><text x="24" y="30" font-size="10" font-weight="900" letter-spacing="2">CAFÉ / ICED MATCHA LATTE</text><text x="336" y="30" text-anchor="end" font-size="10" font-weight="900">0'+(index+1)+'/02</text><text x="22" y="90" font-size="38" font-weight="900" letter-spacing="-1.8">'+(index===0?'COME CLOSER.':'MATCHA FOUND.')+'</text>'+d+'<g transform="translate(-'+(index*360)+' 0)">'+arms+'</g><text x="24" y="425" font-size="12" font-weight="800">'+(index===0?'I wasn’t reaching for you.':'It was the iced matcha all along.')+'</text><text x="24" y="453" fill="'+lime+'" font-size="10" font-weight="900" letter-spacing="1.7">'+(index===0?'FOLLOW THE ARMS  →':'SEE THE DRINKS MENU')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function tinyClueFrame(index) {
  const bg='#FFF1DD',ink='#23264A',verb='#DC482D';
  const heights=[25,62,115,219],h=heights[index],scale=[10,16,25,0][index];
  const square='<image href="'+LOCAL_CAROUSEL_PHOTOS.headphones+'" x="'+(180-h/2)+'" y="'+(245-h/2)+'" width="'+h+'" height="'+h+'"/>';
  const logo='<path d="M70 229l26-17 49 23-12 11m160-21-33-14-44 25 13 10" fill="none" stroke="'+verb+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480"><rect width="360" height="480" fill="'+bg+'"/><g font-family="Arial,sans-serif" fill="'+ink+'"><text x="24" y="32" font-size="10" font-weight="900" letter-spacing="2">COBALT / THE CLOSE-UP</text><text x="336" y="32" text-anchor="end" font-size="10" font-weight="900">0'+(index+1)+'/04</text><path d="M24 45H336" opacity=".45" stroke="'+ink+'"/><text x="22" y="98" font-size="'+(index===3?38:34)+'" fill="'+verb+'" font-weight="900" letter-spacing="-1.4">'+['LOOK CLOSER.','A LITTLE CLOSER.','NOW YOU SEE IT.','MEET COBALT.'][index]+'</text><text x="24" y="123" font-size="11" font-weight="700">The Cobalt headphones, one detail at a time.</text>'+square+(index<3?logo+'<text x="180" y="'+[280,302,329][index]+'" font-size="'+scale+'" text-anchor="middle" font-weight="900">THE BLUE DETAIL.</text>':'')+'<path d="M24 415H336" opacity=".45" stroke="'+ink+'"/><text x="24" y="445" fill="'+verb+'" font-size="10" font-weight="900" letter-spacing="1.7">'+(index===3?'EXPLORE THE HEADPHONES':'SWIPE TO ZOOM  →')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

function frame(design,index) {
  if (design.id === 'swipe-banter') return banterFrame(index);
  if (design.id === 'across-the-swipe') return acrossSwipeFrame(index);
  if (design.id === 'tiny-clue') return tinyClueFrame(index);
  if (design.id === 'frost-lift') return frostLiftFrame(index);
  if (design.id === 'aperture-reveal') return apertureRevealFrame(index);
  if (design.id === 'parcel-pov') return parcelFrame(index);
  if (design.id === 'type-crescendo') return crescendoFrame(index);
  if (design.id === 'burger-blueprint') return blueprintFrame(index);
  if (design.id === 'trail-zine') return zineFrame(index);
  if (design.id === 'letter-trail') return letterTrailFrame(index);
  const photo = LOCAL_CAROUSEL_PHOTOS[design.photo];
  const [a,b] = design.headlines[index];
  const {bg,ink,accent} = design;
  const x = 360 * index;
  const isCircular = design.photo === 'paneer';
  const photoX = [105,55,30,109][index], photoY = [136,139,154,134][index];
  const w = [226,253,300,216][index], h = [233,244,220,244][index];
  const crop = index === 2 ? 'xMidYMid slice' : 'xMidYMid meet';
  const turned = design.photo === 'hoodie' ? [-8,3,-4,6][index] : design.photo === 'matcha' ? [7,-5,6,-6][index] : 0;
  const radius = design.photo === 'headphones' ? 27 : 10;
  const area = isCircular ? '<ellipse cx="'+(photoX+w/2)+'" cy="'+(photoY+h/2)+'" rx="'+w/2+'" ry="'+h/2+'"/>' : '<rect x="'+photoX+'" y="'+photoY+'" width="'+w+'" height="'+h+'" rx="'+radius+'"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 360 480">'
    +'<defs><clipPath id="photo">'+area+'</clipPath><pattern id="paper" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".42" fill="'+ink+'" opacity=".19"/></pattern></defs>'
    +'<rect width="360" height="480" fill="'+bg+'"/><rect width="360" height="480" fill="url(#paper)"/>'
    +'<g transform="translate(-'+x+' 0)" fill="none" stroke-linecap="round" stroke-linejoin="round">'+connector[design.id]+'</g>'
    +'<g transform="rotate('+turned+' '+(photoX+w/2)+' '+(photoY+h/2)+')"><g transform="translate(3 8)" fill="#000" opacity=".24">'+area+'</g><g fill="'+accent+'">'+area+'</g>'
    +'<image href="'+photo+'" x="'+(index===2?photoX-24:photoX)+'" y="'+(index===2?photoY-41:photoY)+'" width="'+(index===2?w+47:w)+'" height="'+(index===2?h+81:h)+'" preserveAspectRatio="'+crop+'" clip-path="url(#photo)"/></g>'
    +'<g font-family="Arial, sans-serif" fill="'+ink+'"><text x="23" y="29" font-size="10" font-weight="700" letter-spacing="2">'+escape(design.label)+'</text>'
    +'<path d="M23 39h314" stroke="'+ink+'" opacity=".55"/>'
    +'<text x="21" y="84" font-size="'+(a.length>13?32:42)+'" font-weight="900" letter-spacing="-1.7">'+escape(a)+'</text>'
    +'<text x="21" y="121" font-size="'+(b.length>13?29:39)+'" font-weight="900" letter-spacing="-1.6">'+escape(b)+'</text>'
    +'<rect x="15" y="410" width="330" height="59" rx="11" fill="'+bg+'" opacity=".91"/>'
    +'<text x="24" y="431" font-size="11" font-weight="700">'+escape(design.bodies[index])+'</text>'
    +'<text x="24" y="453" font-size="9" font-weight="700" letter-spacing="2">0'+(index+1)+' / 04</text>'
    +'<text x="337" y="453" text-anchor="end" font-size="9" font-weight="700" letter-spacing="1.4">'+(index===3?'END OF STRIP':'SWIPE FOR THE NEXT')+'</text></g></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const master = 'Create an original four-slide 3:4 carousel from the customer brief. Use the reference slides only for composition, hierarchy, product placement and the continuous graphic. Replace every sample product, name and line with the customer’s corresponding subject and supplied facts. Name and show the actual product or dish on slide one, preserve the exact supplied colors, labels, proportions and ingredients, then vary photo scale and crop. The recurring visual connector must enter and exit at the same seam positions as the corresponding reference, with consistent weight and color. Keep text away from seams and readable on mobile. Use the customer’s CTA, language and brand colors. Never invent price, specifications, results or claims.';

export const LOCAL_CAROUSEL_TEMPLATES = import.meta.env.DEV ? designs.map(design => {
  const slides = design.headlines.map((_, index) => frame(design,index));
  return { id:'local-carousel-'+design.id, name:design.name, tags:design.tags, category:design.category, kind:'carousel', aspect:'3:4', imageUrl:slides[0], slides, localPreview:true, prompt:master+' Template direction: '+design.mechanic };
}) : [];

export async function rasterizeLocalCarouselPreview(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare the carousel preview image.');
  context.drawImage(image, 0, 0);
  return canvas.toDataURL('image/png');
}
