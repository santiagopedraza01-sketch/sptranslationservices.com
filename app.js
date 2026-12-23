/* SP Translations — shared behaviour for every page, both languages. */
(function(){
  'use strict';

  /* Interface strings — chosen from the document language, so one script serves both */
  var ES = document.documentElement.lang === 'es';
  var T = ES ? {
    open:'Abrir menú', close:'Cerrar menú', sending:'Enviando…',
    submit:'Solicitar una cotización',
    failed:'No hemos podido enviar tu solicitud. Escríbenos directamente a ',
    failedEnd:' y te responderemos en breve.',
    noEndpoint:'[Formulario de cotización] Sin endpoint configurado. Datos recogidos:',
    rvSend:'Enviar opinión', rvClose:'Cerrar', rvOpen:'Dejar una opinión',
    tooBig:'Los archivos adjuntos superan los {mb} MB en total. Envía menos archivos o escríbenos a '
  } : {
    open:'Open menu', close:'Close menu', sending:'Sending…',
    submit:'Request a quote',
    failed:'Your request could not be transmitted. Please email ',
    failedEnd:' directly and you will have a reply shortly.',
    noEndpoint:'[Quotation form] No endpoint configured. Captured:',
    rvSend:'Send review', rvClose:'Close', rvOpen:'Leave a review',
    tooBig:'The attached files are over {mb} MB in total. Please send fewer files, or email them to '
  };
  /* Preference storage only with cookie consent (see consent.js) */
  function prefsOK(){ return !window.SPConsent || window.SPConsent.allowed('preferences'); }

  var $=function(s,c){return (c||document).querySelector(s)},
      $$=function(s,c){return Array.prototype.slice.call((c||document).querySelectorAll(s))};

  /* ── Form delivery. A Google Apps Script web app (…script.google.com/macros/…/exec, see
        _tools/forms-apps-script.gs) gets the fields as JSON and the files as base64; any other
        action URL gets a FormData post as before. Resolves on success, rejects otherwise. ── */
  var GAS=/^https:\/\/script\.google(usercontent)?\.com\//;
  function readFile(f){
    return new Promise(function(ok,fail){
      var r=new FileReader();
      r.onload=function(){ ok({name:f.name,type:f.type,size:f.size,data:String(r.result).split(',')[1]||''}); };
      r.onerror=function(){ fail(r.error); };
      r.readAsDataURL(f);
    });
  }
  /* Approximate location of the sender (from the IP address), looked up only when a quote or contact
     form is sent. Always resolves within 2.5 s, so a failed or blocked lookup never stops a request. */
  var LOCATE={docket:1,contactForm:1};
  function senderLocation(){
    var none='Unknown (lookup unavailable)';
    var look=new Promise(function(ok){ ok(fetch('https://get.geojs.io/v1/ip/geo.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})); })
      .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){
        return [d.city,d.region,d.country].filter(function(v,i,a){ return v&&a.indexOf(v)===i; }).join(', ')||none;
      })
      .catch(function(){ return none; });
    return Promise.race([look,new Promise(function(ok){ setTimeout(function(){ ok(none); },2500); })]);
  }
  function submitForm(form){
    var url=form.getAttribute('action')||'', fd=new FormData(form);
    if(!GAS.test(url)){
      return fetch(url,{method:'POST',body:fd,headers:{Accept:'application/json'}})
        .then(function(r){ if(!r.ok) throw new Error('Request failed: '+r.status); return r.json(); })
        .then(function(d){ if(d&&String(d.success)==='false') throw new Error(d.message||'Rejected'); });
    }
    var fields={}, jobs=[];
    fd.forEach(function(v,k){
      if(typeof v!=='string'){ if(v&&v.size) jobs.push(readFile(v)); return; }
      fields[k]=k in fields ? fields[k]+', '+v : v;
    });
    var where=LOCATE[form.id]?senderLocation():Promise.resolve('');
    return Promise.all([Promise.all(jobs),where]).then(function(got){
      var files=got[0];
      if(got[1]) fields.approximate_location=got[1];
      var ctl=window.AbortController?new AbortController():null,
          timer=ctl&&setTimeout(function(){ ctl.abort(); }, files.length?120000:30000);
      /* sent as text/plain so the browser makes a simple request (no CORS preflight) */
      return fetch(url,{method:'POST',body:JSON.stringify({form:form.id,page:location.href,lang:ES?'es':'en',fields:fields,files:files}),signal:ctl&&ctl.signal})
        .then(function(r){ clearTimeout(timer); if(!r.ok) throw new Error('Request failed: '+r.status); return r.json(); })
        .then(function(d){ if(!d||d.ok!==true) throw new Error((d&&d.error)||'Rejected'); });
    });
  }

  var yearEl=$('#year'); if(yearEl) yearEl.textContent=new Date().getFullYear();

  /* ── Masthead state ── */
  var masthead=$('#masthead');
  function onScroll(){
    masthead.classList.toggle('settled', window.scrollY>20);
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();

  /* ── Drawer ── */
  var toggle=$('#toggle');
  function closeDrawer(){
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label',T.open);
    document.documentElement.style.overflow='';
  }
  toggle.addEventListener('click',function(){
    var open=document.body.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?T.close:T.open);
    document.documentElement.style.overflow=open?'hidden':'';
  });
  $$('#drawer a').forEach(function(a){a.addEventListener('click',closeDrawer)});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&document.body.classList.contains('menu-open')) closeDrawer();
  });

  /* ── Reveal: opacity and 12px only, lightly staggered ── */
  if('IntersectionObserver' in window){
    var reveal=new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(!en.isIntersecting) return;
        var el=en.target, peers=el.parentElement?$$('.rise',el.parentElement):[], i=peers.indexOf(el);
        el.style.transitionDelay=Math.min(Math.max(i,0)*70,280)+'ms';
        el.classList.add('shown');
        reveal.unobserve(el);
      });
    },{threshold:.1,rootMargin:'0px 0px -60px 0px'});
    $$('.rise').forEach(function(el){reveal.observe(el)});
  }else{
    $$('.rise').forEach(function(el){el.classList.add('shown')});
  }

  /* ── Current section in the masthead ── */
  var links=$$('.nav a').filter(function(a){return a.getAttribute('href').charAt(0)==='#'}),
      targets=links.map(function(a){return document.querySelector(a.getAttribute('href'))}).filter(Boolean);
  if('IntersectionObserver' in window && targets.length){
    var spy=new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(!en.isIntersecting) return;
        links.forEach(function(a){a.classList.toggle('current',a.getAttribute('href')==='#'+en.target.id)});
      });
    },{rootMargin:'-45% 0px -50% 0px'});
    targets.forEach(function(t){spy.observe(t)});
  }

  /* ── Language exchange ── */
  var source=$('#source'), target=$('#target'), exchange=$('#exchange');
  if(exchange){
  exchange.addEventListener('click',function(){
    var held=source.value; source.value=target.value; target.value=held;
    exchange.classList.add('turn');
    setTimeout(function(){exchange.classList.remove('turn')},420);
  });
  }

  /* ── Service-specific fields: show the group the chosen service needs,
        and disable the rest so hidden fields are never submitted ── */
  var service=$('#service'), groups=$$('.group[data-group]');
  function showGroup(){
    var opt=service&&service.options[service.selectedIndex],
        want=opt?opt.getAttribute('data-group'):null;
    groups.forEach(function(g){
      var on=g.getAttribute('data-group')===want;
      g.hidden=!on;
      $$('input,select,textarea',g).forEach(function(el){el.disabled=!on});
    });
    var mode=$('#mode'), preset=opt&&opt.getAttribute('data-mode');
    if(mode&&preset) mode.value=preset;
  }
  if(service&&groups.length){
    service.addEventListener('change',showGroup);
    showGroup();
  }

  /* ── Attachments ── */
  var deposit=$('#deposit'), files=$('#files'), manifest=$('#manifest'),
      LIMIT=(GAS.test(($('#docket')||{getAttribute:function(){return ''}}).getAttribute('action')||'')?20:10)*1024*1024; /* all files together: 20 MB on the Google endpoint, 10 MB on FormSubmit */
  function size(b){
    if(b<1024) return b+' B';
    if(b<1048576) return Math.round(b/1024)+' KB';
    return (b/1048576).toFixed(1)+' MB';
  }
  function total(){ var t=0; Array.prototype.forEach.call(files.files,function(f){t+=f.size}); return t; }
  function listFiles(){
    manifest.innerHTML='';
    var over=total()>LIMIT;
    Array.prototype.forEach.call(files.files,function(f){
      var row=document.createElement('div');
      row.className='manifest__item';
      row.innerHTML='<i aria-hidden="true"></i><b></b><small></small>';
      $('b',row).textContent=f.name;
      $('small',row).textContent=size(f.size);
      if(over) $('small',row).style.color='#9E4B2F';
      manifest.appendChild(row);
    });
  }
  if(files){
  files.addEventListener('change',listFiles);
  ['dragenter','dragover'].forEach(function(ev){
    deposit.addEventListener(ev,function(e){e.preventDefault();deposit.classList.add('over')});
  });
  ['dragleave','drop'].forEach(function(ev){
    deposit.addEventListener(ev,function(e){e.preventDefault();deposit.classList.remove('over')});
  });
  deposit.addEventListener('drop',function(e){
    if(e.dataTransfer&&e.dataTransfer.files.length){files.files=e.dataTransfer.files;listFiles()}
  });
  }

  /* ── Validation and submission ── */
  var form=$('#docket'), received=$('#received'), send=$('#send'), consent=$('#consent'), consentAlert=$('#consentAlert');
  if(form){

  function flag(input,bad){
    var field=input.closest('.f');
    if(field) field.classList.toggle('invalid',bad);
  }
  function emailOk(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())}

  function check(){
    var ok=true, first=null;
    [['#name',function(v){return v.trim().length>1}],
     ['#email',emailOk],
     ['#service',function(v){return v!==''}],
     ['#source',function(v){return v.trim()!==''}],
     ['#target',function(v){return v.trim()!==''}]].forEach(function(rule){
      var el=$(rule[0]), good=rule[1](el.value);
      flag(el,!good);
      if(!good){ok=false;first=first||el}
    });
    consentAlert.style.display=consent.checked?'none':'block';
    if(!consent.checked){ok=false;first=first||consent}
    if(first){first.focus();first.scrollIntoView({behavior:'smooth',block:'center'})}
    return ok;
  }

  ['#name','#email','#service','#source','#target'].forEach(function(sel){
    var el=$(sel);
    el.addEventListener('input',function(){flag(el,false)});
    el.addEventListener('change',function(){flag(el,false)});
  });
  consent.addEventListener('change',function(){consentAlert.style.display=this.checked?'none':'block'});

  function confirmReceipt(){
    form.style.display='none';
    received.classList.add('on');
    received.scrollIntoView({behavior:'smooth',block:'center'});
  }

  if(/[?&]sent=1\b/.test(location.search)){
    confirmReceipt();
    if(history.replaceState) history.replaceState(null,'',location.pathname+'#quote');
  }

  form.addEventListener('submit',function(e){
    e.preventDefault();
    if(!check()) return;

    var endpoint=form.getAttribute('action')||'',
        live=/^https?:\/\//.test(endpoint);

    if(!live){
      console.warn(T.noEndpoint,
        Object.fromEntries(new FormData(form).entries()));
      confirmReceipt();
      return;
    }

    if(files&&files.files.length&&total()>LIMIT){
      $('#notice').innerHTML='<p style="border:1px solid #C9A08C;background:#FBF3EF;color:#8C3F26;padding:14px 16px;font-size:.88rem;line-height:1.6;margin-bottom:22px;border-radius:2px">'+T.tooBig.replace('{mb}',LIMIT/1048576)+
        '<a href="mailto:santiagopedraza01@gmail.com" style="color:inherit;text-decoration:underline">santiagopedraza01@gmail.com</a>.</p>';
      deposit.scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    /* FormSubmit only: attachments reach the inbox with a normal form post, not its /ajax/
       endpoint. So when files are attached the page posts the form itself: each file gets
       its own field, and FormSubmit sends the visitor back here (_next) to the thank-you. */
    if(files&&files.files.length&&!GAS.test(endpoint)){
      send.disabled=true;
      send.textContent=T.sending;
      var back=location.origin+location.pathname+'?sent=1#quote', next=$('input[name="_next"]',form);
      if(!next){ next=document.createElement('input'); next.type='hidden'; next.name='_next'; form.appendChild(next); }
      next.value=back;
      try{
        if(files.files.length>1&&window.DataTransfer){
          Array.prototype.forEach.call(files.files,function(f,i){
            var one=document.createElement('input'), dt=new DataTransfer();
            dt.items.add(f); one.type='file'; one.name='attachment'+(i+1); one.hidden=true; one.files=dt.files;
            form.appendChild(one);
          });
          files.disabled=true;
        }
      }catch(err){ console.error(err); }
      form.setAttribute('action',endpoint.replace('/ajax/','/'));
      form.submit();
      return;
    }

    send.disabled=true;
    send.textContent=T.sending;

    submitForm(form)
      .then(confirmReceipt)
      .catch(function(err){
        console.error(err);
        send.disabled=false;
        send.innerHTML=T.submit+'<span class="btn__arrow" aria-hidden="true"></span>';
        $('#notice').innerHTML='<p style="border:1px solid #C9A08C;background:#FBF3EF;color:#8C3F26;'+
          'padding:14px 16px;font-size:.88rem;line-height:1.6;margin-bottom:22px;border-radius:2px">'+
          T.failed+
          '<a href="mailto:santiagopedraza01@gmail.com" style="color:inherit;text-decoration:underline">santiagopedraza01@gmail.com</a>'+
          T.failedEnd+'</p>';
      });
  });


  }

  /* ── Leave a review: emailed for approval, never published automatically ── */
  var rvForm=$('#reviewForm'), rvOpen=$('#reviewOpen');
  if(rvForm&&rvOpen){
  var rvThanks=$('#reviewThanks'), rvSendBtn=$('#rvSend'), rvConsent=$('#rvConsent'), rvConsentAlert=$('#rvConsentAlert');
  var arrow='<span class="btn__arrow" aria-hidden="true"></span>';
  function rvFlag(el,bad){ var f=el.closest('.f'); if(f) f.classList.toggle('invalid',bad) }
  function rvToggle(open,focus){
    rvForm.hidden=!open;
    rvOpen.setAttribute('aria-expanded',String(open));
    rvOpen.innerHTML=(open?T.rvClose:T.rvOpen)+arrow;
    if(open&&focus) $('#rvName').focus({preventScroll:true});
  }
  rvOpen.addEventListener('click',function(){ rvToggle(rvForm.hidden,true) });
  /* "Leave a Review" links in the nav, drawer and footer open the form on arrival */
  $$('a[href$="#reviews"]').forEach(function(a){
    a.addEventListener('click',function(){ if(rvForm.hidden&&!rvThanks.classList.contains('on')) rvToggle(true,false) });
  });
  if(location.hash==='#reviews') rvToggle(true,false);
  $$('input,textarea',rvForm).forEach(function(el){
    el.addEventListener('input',function(){rvFlag(el,false)});
    el.addEventListener('change',function(){rvFlag(el,false)});
  });
  rvConsent.addEventListener('change',function(){rvConsentAlert.style.display=this.checked?'none':'block'});
  function rvCheck(){
    var ok=true, first=null, rated=$('input[name="rating"]:checked',rvForm);
    [[$('#rvName'),function(v){return v.trim().length>1}],
     [$('#rvEmail'),function(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())}],
     [$('#rvText'),function(v){return v.trim().length>=20}]].forEach(function(r){
      var good=r[1](r[0].value); rvFlag(r[0],!good); if(!good){ok=false;first=first||r[0]}
    });
    rvFlag($('#rv5'),!rated); if(!rated){ok=false;first=first||$('#rv5')}
    rvConsentAlert.style.display=rvConsent.checked?'none':'block';
    if(!rvConsent.checked){ok=false;first=first||rvConsent}
    if(first){first.focus();first.scrollIntoView({behavior:'smooth',block:'center'})}
    return ok;
  }
  rvForm.addEventListener('submit',function(e){
    e.preventDefault();
    if(!rvCheck()) return;
    rvSendBtn.disabled=true; rvSendBtn.textContent=T.sending;
    submitForm(rvForm)
      .then(function(){
        rvForm.hidden=true; rvOpen.hidden=true;
        rvThanks.classList.add('on'); rvThanks.focus();
      })
      .catch(function(err){
        console.error(err);
        rvSendBtn.disabled=false; rvSendBtn.innerHTML=T.rvSend+arrow;
        $('#rvNotice').innerHTML='<p style="border:1px solid #C9A08C;background:#FBF3EF;color:#8C3F26;'+
          'padding:14px 16px;font-size:.88rem;line-height:1.6;border-radius:2px">'+T.failed+
          '<a href="mailto:santiagopedraza01@gmail.com" style="color:inherit;text-decoration:underline">santiagopedraza01@gmail.com</a>'+
          T.failedEnd+'</p>';
      });
  });
  }

  /* ── Testimonials: rendered from testimonials.json (edit it with testimonials-admin.html).
        The HTML already on the page stays as the fallback if the file can't be loaded. ── */
  var testimony=$('.testimony');
  if(testimony&&window.fetch){
    fetch('testimonials.json?t='+Date.now(),{cache:'no-store'})
      .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(list){
        if(!Array.isArray(list)||!list.length) return;
        var lang=ES?'es':'en', other=ES?'en':'es';
        function pick(v){ return v&&typeof v==='object' ? (v[lang]||v[other]||'') : (v||''); }
        function when(m){
          var d=/^(\d{4})-(\d{2})$/.exec(m||''); if(!d) return '';
          var t=new Intl.DateTimeFormat(ES?'es-ES':'en-GB',{month:'long',year:'numeric'}).format(new Date(+d[1],+d[2]-1,1));
          return t.charAt(0).toUpperCase()+t.slice(1);
        }
        var SHOW=6, n=0, old=testimony.parentNode.querySelector('.testimony__more');
        if(old) old.remove();
        testimony.innerHTML='';
        list.forEach(function(t){
          var quote=pick(t.quote); if(!quote||!t.name) return;
          var art=document.createElement('article'); art.className='testimony__item';
          art.innerHTML='<blockquote></blockquote><div class="testimony__attr"><b></b><span></span><em></em></div>';
          $('blockquote',art).textContent='\u201C'+quote+'\u201D';
          $('b',art).textContent=t.name;
          $('span',art).textContent=[pick(t.country),when(t.month)].filter(Boolean).join(' \u00B7 ');
          var doc=pick(t.document), em=$('em',art); if(doc) em.textContent=doc; else { em.textContent='\u00A0'; em.setAttribute('aria-hidden','true'); }
          if(t.source==='google'){
            var g=document.createElement('a'); g.className='testimony__src';
            g.href=t.link||(document.querySelector('.gbadge a')||{}).href||'https://www.google.com/maps?cid=5927597157526332462';
            g.target='_blank'; g.rel='noopener'; g.textContent=ES?'Opinión en Google':'Google review';
            $('.testimony__attr',art).appendChild(g);
          }
          if(n++>=SHOW) art.hidden=true;
          testimony.appendChild(art);
        });
        /* Only the first few show at first; the rest open with "Show all reviews" */
        if(n>SHOW){
          var more=document.createElement('p'); more.className='testimony__more';
          var btn=document.createElement('button'); btn.type='button'; btn.className='btn btn--line btn--sm';
          btn.textContent=ES?'Ver las '+n+' opiniones':'Show all '+n+' reviews';
          btn.addEventListener('click',function(){
            Array.prototype.forEach.call(testimony.children,function(a){ a.hidden=false; });
            more.remove();
          });
          more.appendChild(btn); testimony.parentNode.insertBefore(more,testimony.nextSibling);
        }
      })
      .catch(function(err){ console.warn('[testimonials] using built-in list:',err); });
  }

  /* ── Simple AJAX forms (contact page): <form data-ajax-form action="…formsubmit…"> ── */
  $$('form[data-ajax-form]').forEach(function(f){
    var box=f.parentNode, done=$('[data-received]',box), note=$('[data-notice]',f), btn=$('button[type=submit]',f);
    function check(){
      var first=null;
      $$('input,textarea',f).forEach(function(el){
        if(el.type==='hidden'||el.name==='_honey') return;
        var bad=!el.checkValidity(), wrap=el.closest('.f');
        if(wrap) wrap.classList.toggle('invalid',bad);
        if(el.type==='checkbox'){ var a=$('[data-for="'+el.id+'"]',f); if(a) a.style.display=bad?'block':'none'; }
        if(bad&&!first) first=el;
      });
      if(first){ first.focus(); return false; } return true;
    }
    f.addEventListener('input',function(e){ var w=e.target.closest('.f'); if(w&&e.target.checkValidity()) w.classList.remove('invalid'); });
    f.addEventListener('submit',function(e){
      e.preventDefault(); if(!check()) return;
      var label=btn.innerHTML; btn.disabled=true; btn.textContent=T.sending;
      submitForm(f)
        .then(function(){
          f.style.display='none'; if(done){ done.classList.add('on'); done.focus(); } })
        .catch(function(err){ console.error(err); btn.disabled=false; btn.innerHTML=label;
          if(note) note.innerHTML='<p style="border:1px solid #C9A08C;background:#FBF3EF;color:#8C3F26;padding:14px 16px;font-size:.88rem;line-height:1.6;border-radius:2px">'+T.failed+
            '<a href="mailto:santiagopedraza01@gmail.com" style="color:inherit;text-decoration:underline">santiagopedraza01@gmail.com</a>'+T.failedEnd+'</p>'; });
    });
  });

  /* ── Home hero video: only on wide screens, without reduced motion or data saving; paused off screen ── */
  var hv=$('.hero__video');
  if(hv&&window.matchMedia){
    var wide=matchMedia('(min-width:901px)'), still=matchMedia('(prefers-reduced-motion: reduce)'),
        saver=navigator.connection&&navigator.connection.saveData;
    function startHero(){
      if(hv.getAttribute('src')||!wide.matches||still.matches||saver) return;
      hv.src=innerWidth>=1100?hv.getAttribute('data-src'):hv.getAttribute('data-src-small');
      hv.addEventListener('playing',function(){ hv.classList.add('on'); },{once:true});
      var p=hv.play(); if(p&&p.catch) p.catch(function(){});
    }
    if(document.readyState==='complete') startHero(); else addEventListener('load',startHero);
    if(wide.addEventListener) wide.addEventListener('change',startHero);
    if('IntersectionObserver' in window) new IntersectionObserver(function(en){
      if(!hv.getAttribute('src')) return;
      if(en[0].isIntersecting){ var p=hv.play(); if(p&&p.catch) p.catch(function(){}); } else hv.pause();
    }).observe(hv);
  }

  /* ── Language fields: a datalist only suggests options matching what is already typed, so on
        click/focus the field is cleared to show the whole list, and the old value returns on blur
        if nothing was chosen. ── */
  $$('input[list="languages"]').forEach(function(el){
    var kept='';
    function open(){ if(el.value){ kept=el.value; el.placeholder=kept; el.value=''; } }
    el.addEventListener('focus',open);
    el.addEventListener('mousedown',function(){ if(document.activeElement===el) open(); });
    el.addEventListener('blur',function(){ if(!el.value.trim()&&kept){ el.value=kept; } kept=''; });
  });

  /* ── Filter chips (blog): <div data-filter-group> buttons with data-filter, items with data-cat ── */
  $$('[data-filter-group]').forEach(function(g){
    var list=(g.closest('section')||g.parentNode).querySelector('[data-filter-list]'); if(!list) return;
    g.addEventListener('click',function(e){
      var b=e.target.closest('[data-filter]'); if(!b) return;
      var f=b.getAttribute('data-filter');
      $$('[data-filter]',g).forEach(function(x){ var on=x===b; x.classList.toggle('on',on); x.setAttribute('aria-pressed',String(on)); });
      $$('[data-cat]',list).forEach(function(it){ it.hidden=f!=='all'&&it.getAttribute('data-cat')!==f; });
    });
  });

  /* ── WhatsApp card: opens once on a first visit, then stays dismissed ── */
  var wa=$('#waCard'), waDismiss=$('#waDismiss'), WA_KEY='wa-card-dismissed';
  if(wa){
  function stored(key){ try{ return localStorage.getItem(key) }catch(e){ return null } }
  function store(key,val){ if(!prefsOK()) return; try{ localStorage.setItem(key,val) }catch(e){} }
  function closeCard(){ wa.classList.remove('open'); store(WA_KEY,'1') }
  if(!stored(WA_KEY)){
    setTimeout(function(){
      /* hold back while the visitor is reading the quotation form */
      if(!document.body.classList.contains('menu-open')) wa.classList.add('open');
    },5200);
  }
  if(waDismiss) waDismiss.addEventListener('click',closeCard);
  var waLink=$('#waCardLink'); if(waLink) waLink.addEventListener('click',closeCard);

  }


  /* ══════════════════════════════════════════════════════════════════════
     CURRENCY
     BASE is the currency your fee figures are written in — the data-amount
     values in the HTML. RATES are units of each currency per 1 BASE.

     ⚠ THESE RATES ARE DISPLAY ONLY AND GO STALE. Review them monthly, or
     whenever a rate has moved materially. ARS in particular moves fast.
     Nothing here binds you: the invoice is issued at the figure agreed in
     the written quotation, in the currency the client requests.
     ══════════════════════════════════════════════════════════════════════ */
  var FX = {
    base: 'EUR',
    rates: {
      EUR: 1,        /* Malta, Spain, eurozone */
      USD: 1.08,     /* United States, Ecuador, Panama, El Salvador */
      GBP: 0.85,     /* United Kingdom */
      MXN: 19.80,    /* Mexico */
      COP: 4450,     /* Colombia */
      CLP: 1030,     /* Chile */
      PEN: 4.05,     /* Peru */
      ARS: 1180,     /* Argentina — review often */
      BRL: 6.05      /* Brazil */
    }
  };

  /* Where the visitor appears to be. The device time zone is a better signal
     than the browser language, which is often left on a default. */
  var ZONE_CURRENCY = {
    'America/Bogota':'COP',
    'America/Mexico_City':'MXN','America/Tijuana':'MXN','America/Monterrey':'MXN',
    'America/Cancun':'MXN','America/Merida':'MXN','America/Chihuahua':'MXN',
    'America/Hermosillo':'MXN','America/Mazatlan':'MXN',
    'America/Santiago':'CLP','America/Punta_Arenas':'CLP',
    'America/Lima':'PEN',
    'America/Sao_Paulo':'BRL','America/Bahia':'BRL','America/Fortaleza':'BRL',
    'America/Recife':'BRL','America/Manaus':'BRL','America/Belem':'BRL',
    'America/Campo_Grande':'BRL','America/Cuiaba':'BRL',
    'Europe/London':'GBP'
  };
  var LOCALE_CURRENCY = {
    co:'COP', mx:'MXN', cl:'CLP', pe:'PEN', ar:'ARS', br:'BRL', gb:'GBP',
    us:'USD', ec:'USD', pa:'USD', sv:'USD', ve:'USD', uy:'USD', py:'USD',
    bo:'USD', gt:'USD', hn:'USD', ni:'USD', cr:'USD', do:'USD', pr:'USD', cu:'USD',
    mt:'EUR', es:'EUR', pt:'EUR', fr:'EUR', de:'EUR', it:'EUR', ie:'EUR', nl:'EUR', be:'EUR'
  };

  function guessCurrency(){
    try{
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if(ZONE_CURRENCY[zone]) return ZONE_CURRENCY[zone];
      if(zone.indexOf('America/Argentina/')===0) return 'ARS';
      /* anywhere else in the Americas settles in dollars */
      if(zone.indexOf('America/')===0 || zone.indexOf('Pacific/')===0) return 'USD';
      /* Europe — Malta, Spain and the rest quote in euro */
      if(zone.indexOf('Europe/')===0 || zone.indexOf('Atlantic/')===0) return 'EUR';
      if(zone.indexOf('Africa/')===0 || zone.indexOf('Asia/')===0) return 'EUR';
    }catch(e){}
    var loc = (navigator.language || '').toLowerCase();
    var country = loc.split('-')[1];
    if(country && LOCALE_CURRENCY[country]) return LOCALE_CURRENCY[country];
    return FX.base;
  }

  /* Round to a figure a person would actually quote, whatever the magnitude */
  function tidy(v){
    if(v >= 10000) return Math.round(v/1000)*1000;
    if(v >= 1000)  return Math.round(v/100)*100;
    if(v >= 100)   return Math.round(v/10)*10;
    if(v >= 10)    return Math.round(v);
    return Math.round(v*100)/100;
  }

  function money(amount, cur){
    var v = tidy(amount * (FX.rates[cur] / FX.rates[FX.base]));
    var digits = v < 10 ? 2 : 0;
    try{
      return new Intl.NumberFormat(ES ? 'es-ES' : 'en-GB', {
        style:'currency', currency:cur, currencyDisplay:'code',
        minimumFractionDigits:0, maximumFractionDigits:digits   /* 0.1, not 0.10 */
      }).format(v);
    }catch(e){
      return v + ' ' + cur;
    }
  }

  var fxSelect = $('#fxSelect'), fxNote = $('#fxNote'), FX_KEY = 'fx-currency';

  function applyCurrency(cur){
    if(!FX.rates[cur]) cur = FX.base;
    $$('[data-amount]').forEach(function(el){
      el.textContent = money(parseFloat(el.getAttribute('data-amount')), cur);
    });
    if(fxNote){
      fxNote.innerHTML = cur === FX.base
        ? (ES ? '<b>Importes en ' + cur + '.</b> La factura puede emitirse en la moneda que prefieras.'
              : '<b>Figures in ' + cur + '.</b> Invoices can be issued in the requested currency.')
        : (ES ? '<b>Conversión orientativa a ' + cur + '.</b> La factura puede emitirse en la moneda que prefieras.'
              : '<b>Indicative conversion to ' + cur + '.</b> Invoices can be issued in the requested currency.');
    }
    if(prefsOK()){ try{ localStorage.setItem(FX_KEY, cur) }catch(e){} }
  }

  if(fxSelect){
    var chosen;
    try{ chosen = localStorage.getItem(FX_KEY) }catch(e){}
    if(!chosen || !FX.rates[chosen]) chosen = guessCurrency();
    fxSelect.value = chosen;
    applyCurrency(chosen);
    fxSelect.addEventListener('change', function(){ applyCurrency(this.value) });
  }


  /* ══════════════════════════════════════════════════════════════════════
     WHATSAPP OPENING MESSAGE
     Written in the visitor's own language rather than the page's, so an
     English speaker reading the Spanish site still opens an English chat.
     Preference order: browser languages → the language of this page.
     The hard-coded ?text= in the HTML remains the no-JavaScript fallback.
     SUSTITUIR / REPLACE the wording below to taste.
     ══════════════════════════════════════════════════════════════════════ */
  var WA_TEXT = {
    es: 'Hola, te escribo desde la web de SP Translations. Me gustaría solicitar una cotización para una traducción.',
    en: "Hello, I'm writing from the SP Translations website. I would like a quote for a translation."
  };

  function visitorLanguage(){
    var list = (navigator.languages && navigator.languages.length)
      ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++){
      var tag = (list[i] || '').toLowerCase();
      if (tag.indexOf('es') === 0) return 'es';
      if (tag.indexOf('en') === 0) return 'en';
    }
    return ES ? 'es' : 'en';          /* neither offered — follow the page */
  }

  (function setWhatsAppMessage(){
    var text = WA_TEXT[visitorLanguage()];
    if (!text) return;
    $$('a[href*="wa.me/"]').forEach(function(a){
      var base = (a.getAttribute('href') || '').split('?')[0];
      if (!base) return;
      a.setAttribute('href', base + '?text=' + encodeURIComponent(text));
    });
  })();

  /* ── Smooth scroll fallback ── */
  if(!('scrollBehavior' in document.documentElement.style)){
    $$('a[href^="#"]').forEach(function(a){
      a.addEventListener('click',function(e){
        var t=document.querySelector(a.getAttribute('href'));
        if(!t) return;
        e.preventDefault();
        window.scrollTo(0,t.getBoundingClientRect().top+window.pageYOffset-84);
      });
    });
  }
})();
