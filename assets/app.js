/* Cx Academy — app logic (demo mode: no backend yet)
   Demo auth: name + email are stored in this browser's localStorage ONLY.
   The password is NEVER stored and NEVER sent anywhere — it is only checked
   locally to open the demo session, and even that check is fake.
   Do not type a real password here. */
(function(){
  "use strict";
  var LS_USER="cx_demo_user", LS_PROG="cx_demo_progress", LS_KPI="cx_demo_kpi";

  function $(s, r){ return (r||document).querySelector(s); }
  function $all(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
  function load(k, d){ try{ var v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } }
  function save(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  var user = load(LS_USER, null);
  var prog = load(LS_PROG, {lessons:[], sims:[], weeks:[]});
  var kpi  = load(LS_KPI, null); // null => show the built-in sample demo week

  /* ---------- Supabase (optional, placeholder by default) ----------
     Config lives in assets/supabase-config.js (enabled:false, placeholder
     URL/key). If real values are filled in and it is enabled, the site
     switches to Supabase Auth + tables (see supabase.sql); until then
     everything below falls back to localStorage and the UI says so. */
  var sb = null, sbUid = null;
  function supabaseMode(){
    return !!(window.CX_SUPABASE && window.CX_SUPABASE.enabled
      && window.CX_SUPABASE.url && window.CX_SUPABASE.url.indexOf("YOUR-PROJECT") !== 0
      && window.supabase && window.supabase.createClient);
  }
  function initSupabase(){
    if(!supabaseMode()) return;
    try{ sb = window.supabase.createClient(window.CX_SUPABASE.url, window.CX_SUPABASE.anonKey); }catch(e){ sb = null; }
  }
  initSupabase();
  function sbUserId(cb){
    if(!sb){ return; }
    if(sbUid){ cb(sbUid); return; }
    sb.auth.getUser().then(function(res){
      if(res.data && res.data.user){ sbUid = res.data.user.id; cb(sbUid); }
    }, function(){});
  }
  function sbSync(table, row){
    if(!sb) return; // demo mode: nothing to sync, localStorage is the store
    sbUserId(function(uid){
      row.user_id = uid;
      sb.from(table).upsert(row).then(function(){}, function(){});
    });
  }

  var SAMPLE_KPI = [
    {k:"AHT", label:"متوسط زمن التعامل", value:"6:20 دقيقة", num:72, dir:"lower", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"أقل أحسن، بس مش على حساب الجودة. ده رقم الأسبوع التجريبي."},
    {k:"CSAT", label:"رضا العميل", value:"86%", num:86, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"أهم رقم ليك شخصيًا — من رد العميل نفسه."},
    {k:"QA", label:"سكور الجودة", value:"88 / 100", num:88, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"من مراجعة شغلك: إنت قلتها إزاي."},
    {k:"FCR", label:"حل من أول مرة", value:"78%", num:78, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"المشكلة اتحلت من أول مرة من غير ما العميل يرجع."},
    {k:"VOC", label:"صوت العميل", value:"+12 تعليق إيجابي", num:80, dir:"higher", target:"اقرأ التعليقات، مش الرقم بس", note:"تعليقات العملاء على تجربتهم — اقرأها كل جمعة."},
    {k:"الحضور", label:"الالتزام (Adherence)", value:"96%", num:96, dir:"higher", target:"جدول الشيفت بتاعك", note:"التزامك بجداول الشيفت والبريكات."}
  ];

  /* ---------- mobile nav ---------- */
  var navToggle = $(".nav-toggle");
  if(navToggle){
    navToggle.addEventListener("click", function(){
      var open = document.body.classList.toggle("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
    });
    $all("nav.main a").forEach(function(a){
      a.addEventListener("click", function(){
        document.body.classList.remove("nav-open");
        navToggle.setAttribute("aria-expanded", "false");
        navToggle.setAttribute("aria-label", "فتح القائمة");
      });
    });
  }

  /* ---------- header auth state ---------- */
  function renderAuth(){
    $all("[data-mode-badge]").forEach(function(el){
      el.innerHTML = sb
        ? '<span class="tag" style="background:#e6f4ea;color:#1e7d4f">حساب حقيقي — متصل</span>'
        : '<span class="tag" style="background:#fdf3d7;color:#7a5200">حساب تجريبي — على جهازك بس</span>';
    });
    $all("[data-auth-area]").forEach(function(el){
      if(user){
        el.innerHTML = '<span>أهلًا، <b>'+esc(user.name)+'</b> <span class="tag free">حساب تجريبي</span></span> '
          + '<a class="btn btn-teal" style="padding:7px 14px" href="progress.html">لوحتي</a> '
          + '<button class="btn btn-outline" style="padding:7px 14px" data-logout>خروج</button>';
      } else {
        el.innerHTML = '<a class="btn btn-teal" style="padding:7px 14px" href="auth.html">سجّل / ادخل</a>';
      }
    });
    $all("[data-logout]").forEach(function(b){ b.addEventListener("click", function(){
      if(sb){ sb.auth.signOut().then(function(){}, function(){}); }
      localStorage.removeItem(LS_USER); location.reload(); }); });
    $all("[data-user-name]").forEach(function(el){ el.textContent = user ? user.name : "ضيف"; });
  }

  /* ---------- auth page ---------- */
  var reg = $("#register-form");
  if(reg){
    reg.addEventListener("submit", function(e){
      e.preventDefault();
      var name = $("#reg-name").value.trim(), email = $("#reg-email").value.trim(),
          pass = $("#reg-pass").value;
      if(!name || !email){ $("#auth-msg").textContent = "اكتب اسمك وإيميلك الأول."; return; }
      if(sb){ // Supabase mode: real account in Supabase Auth (email must be valid; min 6 chars)
        if(!pass || pass.length < 6){ $("#auth-msg").textContent = "كلمة السر لازم ٦ حروف على الأقل."; return; }
        sb.auth.signUp({email:email, password:pass, options:{data:{display_name:name}}}).then(function(res){
          if(res.error){ $("#auth-msg").textContent = res.error.message; return; }
          user = {name:name, email:email, demo:false, created:new Date().toISOString().slice(0,10)};
          save(LS_USER, user);
          $("#auth-msg").textContent = "اتعمل حسابك. لو مطلوب تأكيد إيميل، افتحه من إيميلك.";
          setTimeout(function(){ location.href="learn.html"; }, 900);
        });
        return;
      }
      user = {name:name, email:email, demo:true, created:new Date().toISOString().slice(0,10)};
      save(LS_USER, user);
      $("#auth-msg").textContent = "اتعمل حسابك على جهازك بس. كلمة السر متخزنتش أصلًا.";
      setTimeout(function(){ location.href="learn.html"; }, 700);
    });
    var log = $("#login-form");
    if(log) log.addEventListener("submit", function(e){
      e.preventDefault();
      var name = $("#login-name").value.trim() || "متدرب";
      var pass = $("#login-pass").value;
      if(sb){ // Supabase mode: real sign-in; email is the login name here
        var email = name.indexOf("@") > -1 ? name : "";
        if(!email || !pass){ $("#auth-msg").textContent = "الدخول هنا بالإيميل وكلمة السر."; return; }
        sb.auth.signInWithPassword({email:email, password:pass}).then(function(res){
          if(res.error){ $("#auth-msg").textContent = res.error.message; return; }
          user = {name:(res.data.user.user_metadata && res.data.user.user_metadata.display_name) || email, email:email, demo:false, created:new Date().toISOString().slice(0,10)};
          save(LS_USER, user);
          $("#auth-msg").textContent = "دخلت بحسابك.";
          setTimeout(function(){ location.href="progress.html"; }, 500);
        });
        return;
      }
      user = {name:name, email:"", demo:true, created:new Date().toISOString().slice(0,10)};
      save(LS_USER, user);
      $("#auth-msg").textContent = "دخلت بحسابك.";
      setTimeout(function(){ location.href="progress.html"; }, 500);
    });
    var demoBtn = $("#demo-fill");
    if(demoBtn) demoBtn.addEventListener("click", function(){
      $("#reg-name").value = "متدرب تجريبي"; $("#reg-email").value = "demo@cx-academy.test";
    });
  }

  /* ---------- progress ---------- */
  function level(){
    var l = prog.lessons.length, s = prog.sims.length;
    if(l>=4 && s>=3) return 3; if(l>=2 && s>=1) return 2; if(l>=1) return 1; return 0;
  }
  function renderProgress(){
    var done = prog.lessons.length, total = (window.CX?CX.lessons.length:4);
    var pct = Math.round(done/total*100);
    $all("[data-lesson-count]").forEach(function(el){ el.textContent = done + " / " + total + " دروس"; });
    $all("[data-sim-count]").forEach(function(el){ el.textContent = prog.sims.length + " سيناريوهات"; });
    $all("[data-progress-bar]").forEach(function(el){ el.style.width = pct + "%"; });
    $all("[data-progress-pct]").forEach(function(el){ el.textContent = pct + "%"; });
    var lv = level();
    var st = (window.CX && CX.learnerStages) ? CX.learnerStages[lv] : {name:"مستجد", note:""};
    $all("[data-level-name]").forEach(function(el){ el.textContent = st.name; });
    $all("[data-level-note]").forEach(function(el){ el.textContent = st.note; });
    /* Next step: training stage first, then ladder rung 2 (Senior Agent). */
    $all("[data-next-level]").forEach(function(el){
      if(!window.CX) return;
      if(lv < 3){
        var nx = CX.learnerStages[lv+1];
        el.innerHTML = "<b>الخطوة الجاية (تدريب): "+esc(nx.name)+" —</b> "+esc(nx.note);
      } else {
        var r2 = CX.ladder[1];
        el.innerHTML = "<b>الخطوة الجاية على السلم: "+esc(r2.ar)+" ("+esc(r2.en)+") —</b> "+esc(r2.unlock)
          + "<br><span class='small'>دي درجة وظيفية حقيقية: بتتفتح بأرقام ثابتة وخبرة شغل، مش من التدريب بس.</span>";
      }
    });
  }
  function markLesson(n, btn){
    if(prog.lessons.indexOf(n)===-1) prog.lessons.push(n);
    save(LS_PROG, prog); renderProgress(); renderLadder();
    sbSync("lesson_progress", {lesson_no:n});
    if(btn){ btn.disabled = true; btn.textContent = "✓ خلّصته"; }
  }
  function markSim(id, btn){
    if(prog.sims.indexOf(id)===-1) prog.sims.push(id);
    save(LS_PROG, prog); renderProgress(); renderLadder();
    sbSync("simulation_attempts", {scenario_id:id, self_review_score:null, notes:null});
    if(btn){ btn.disabled = true; btn.textContent = "✓ اتدربت عليه"; }
  }
  $all("[data-complete-lesson]").forEach(function(b){
    var n = parseInt(b.getAttribute("data-complete-lesson"),10);
    if(prog.lessons.indexOf(n)!==-1){ b.disabled = true; b.textContent = "✓ خلّصته"; }
    b.addEventListener("click", function(){ markLesson(n, b); });
  });
  $all("[data-complete-sim]").forEach(function(b){
    var id = b.getAttribute("data-complete-sim");
    if(prog.sims.indexOf(id)!==-1){ b.disabled = true; b.textContent = "✓ اتدربت عليه"; }
    b.addEventListener("click", function(){ markSim(id, b); });
  });
  var reset = $("#reset-progress");
  if(reset) reset.addEventListener("click", function(){
    if(confirm("هتمسح تقدمك المحفوظ على جهازك؟")){ prog={lessons:[],sims:[],weeks:[]}; save(LS_PROG, prog); renderProgress(); location.reload(); }
  });

  /* ---------- glossary ---------- */
  var gWrap = $("#glossary-list");
  if(gWrap && window.CX){
    var q = $("#glossary-search");
    var paint = function(){
      var term = (q ? q.value.trim() : "").toLowerCase();
      var list = CX.glossary.filter(function(g){
        return !term || g.t.toLowerCase().indexOf(term)>-1 || g.en.toLowerCase().indexOf(term)>-1 || g.d.indexOf(term)>-1;
      });
      gWrap.innerHTML = list.map(function(g){
        return '<div class="gloss-item"><b>'+esc(g.t)+'</b> <span class="en">'+esc(g.en)+'</span><br>'+esc(g.d)+'</div>';
      }).join("") || '<p class="small">مفيش مصطلح مطابق — جرّب كلمة تانية.</p>';
      var c = $("#glossary-count"); if(c) c.textContent = list.length + " مصطلح";
    };
    if(q) q.addEventListener("input", paint);
    var clr = $("#glossary-clear");
    if(clr && q) clr.addEventListener("click", function(){ q.value = ""; paint(); q.focus(); });
    paint();
  }

  /* ---------- lessons ---------- */
  var lWrap = $("#lessons-list");
  if(lWrap && window.CX){
    lWrap.innerHTML = CX.lessons.map(function(L){
      var done = prog.lessons.indexOf(L.n)!==-1;
      return '<article class="card"><div class="stage"><div class="num-badge">'+L.n+'</div><div>'
        + '<h3>'+esc(L.title)+'</h3><p class="small">'+esc(L.time)+'</p><p>'+esc(L.body)+'</p>'
        + '<ul class="checklist">'+L.points.map(function(p){ return "<li>"+esc(p)+"</li>"; }).join("")+'</ul>'
        + '<button class="btn '+(done?"btn-outline":"btn-teal")+'" data-complete-lesson="'+L.n+'"'+(done?" disabled":"")+'>'+(done?"✓ خلّصته":"علّم الدرس ده كمكتمل")+'</button>'
        + '</div></div></article>';
    }).join("");
    $all("[data-complete-lesson]", lWrap).forEach(function(b){
      var n = parseInt(b.getAttribute("data-complete-lesson"),10);
      b.addEventListener("click", function(){ markLesson(n, b); });
    });
  }

  /* ---------- scenarios + worksheet ---------- */
  var sWrap = $("#scenarios-list");
  if(sWrap && window.CX){
    sWrap.innerHTML = CX.scenarios.map(function(S){
      var done = prog.sims.indexOf(S.id)!==-1;
      return '<article class="card"><span class="tag">'+esc(S.tag)+'</span>'
        + '<h3>'+esc(S.title)+'</h3>'
        + '<p><b>العميل بيقول:</b> «'+esc(S.customer)+'»</p>'
        + '<p class="small">'+esc(S.brief)+'</p>'
        + '<ol>'+S.steps.map(function(s){ return "<li>"+esc(s)+"</li>"; }).join("")+'</ol>'
        + '<p><b>تسليم الحالة:</b> '+esc(S.handover)+'</p>'
        + '<details><summary>جمل إنجليزية جاهزة للموقف ده</summary><ul>'
        + S.phrases.map(function(p){ return "<li dir=\"ltr\" style=\"text-align:left\">"+esc(p)+"</li>"; }).join("")+'</ul></details>'
        + '<button class="btn '+(done?"btn-outline":"btn-teal")+'" data-complete-sim="'+S.id+'"'+(done?" disabled":"")+'>'+(done?"✓ اتدربت عليه":"علّم السيناريو ده كمتدرب عليه")+'</button>'
        + '</article>';
    }).join("");
    $all("[data-complete-sim]", sWrap).forEach(function(b){
      var id = b.getAttribute("data-complete-sim");
      b.addEventListener("click", function(){ markSim(id, b); });
    });
  }
  var ws = $("#worksheet-form");
  if(ws){
    ws.addEventListener("submit", function(e){
      e.preventDefault();
      var notes = $("#ws-notes").value.trim();
      var checked = $all("input[type=checkbox]", ws).filter(function(c){ return c.checked; }).length;
      $("#ws-result").innerHTML = "<b>اتحفظت ورقة المراجعة على جهازك.</b> علّمت "+checked+" من ٦ نقاط. "
        + (checked>=5 ? "ممتاز — كده المحاكاة كاملة." : checked>=3 ? "كويس — راجع النقط اللي سبتها قبل السيناريو الجاي." : "لسه بدري — ارجع للسيناريو وجاوب نقطة نقطة.")
        + (notes ? "<br>ملاحظتك: "+esc(notes) : "");
      try{ localStorage.setItem("cx_demo_worksheet", JSON.stringify({checked:checked, notes:notes, at:new Date().toISOString()})); }catch(e2){}
      var wr = $("#ws-result"); if(wr && wr.scrollIntoView) wr.scrollIntoView({behavior:"smooth", block:"nearest"});
      sbSync("simulation_attempts", {scenario_id:["s1","s2","s3"][($("#ws-scenario")?$("#ws-scenario").selectedIndex:0)]||"s1", self_review_score:checked, notes:notes||null});
    });
  }

  /* ---------- KPI dashboard ---------- */
  var kWrap = $("#kpi-grid");
  if(kWrap){
    var rows = kpi || SAMPLE_KPI;
    var isSample = !kpi;
    kWrap.innerHTML = rows.map(function(r){
      var cls = r.num>=85?"ok":(r.num>=70?"warn":"bad");
      var word = r.num>=85?"ممتاز":(r.num>=70?"كويس — محتاج تثبيت":"محتاج شغل");
      return '<div class="kpi"><div class="small"><b>'+esc(r.k)+'</b> — '+esc(r.label)+'</div>'
        + '<div class="value">'+esc(r.value)+'</div>'
        + '<div class="bar"><span class="'+(r.num<70?"bad":r.num<85?"low":"")+'" style="width:'+Math.min(100,r.num)+'%"></span></div>'
        + '<div style="margin-top:8px"><span class="status '+cls+'">'+word+'</span>'
        + ' <span class="target">التارجت: '+esc(r.target)+'</span></div>'
        + '<p class="small">'+esc(r.note)+'</p></div>';
    }).join("");
    var tag = $("#kpi-sample-tag");
    if(tag) tag.textContent = isSample ? "أرقام عينة للتوضيح بس — مش أرقامك الحقيقية" : "أرقامك اللي دخلتها بنفسك على جهازك";
    var kf = $("#kpi-form");
    if(kf) kf.addEventListener("submit", function(e){
      e.preventDefault();
      var aht = $("#k-aht").value.trim(), csat = parseInt($("#k-csat").value,10),
          qa = parseInt($("#k-qa").value,10), fcr = parseInt($("#k-fcr").value,10);
      if(!aht || isNaN(csat) || isNaN(qa) || isNaN(fcr)){ $("#kpi-msg").textContent="املأ الأربع خانات الأول."; return; }
      kpi = [
        {k:"AHT", label:"متوسط زمن التعامل", value:aht, num:75, dir:"lower", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"رقم دخلته بنفسك — قارنه بتارجت الأكاونت."},
        {k:"CSAT", label:"رضا العميل", value:csat+"%", num:csat, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"رقم دخلته بنفسك."},
        {k:"QA", label:"سكور الجودة", value:qa+" / 100", num:qa, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"رقم دخلته بنفسك."},
        {k:"FCR", label:"حل من أول مرة", value:fcr+"%", num:fcr, dir:"higher", target:"اسأل الـ TL عن تارجت الأكاونت بتاعك", note:"رقم دخلته بنفسك."},
        {k:"VOC", label:"صوت العميل", value:"—", num:70, dir:"higher", target:"اقرأ التعليقات، مش الرقم بس", note:"اكتب تعليق عميل واحد اتعلمت منه الأسبوع ده في الملاحظات."},
        {k:"الحضور", label:"الالتزام (Adherence)", value:"—", num:90, dir:"higher", target:"جدول الشيفت بتاعك", note:"سجّل التزامك الأسبوع ده من جدولك."}
      ];
      save(LS_KPI, kpi);
      (function(){ // sync to Supabase when connected (fire-and-forget; demo fallback is localStorage)
        var parts = aht.split(":"), secs = parts.length===2 ? (parseInt(parts[0],10)||0)*60 + (parseInt(parts[1],10)||0) : null;
        var d = new Date(), day = (d.getDay()+6)%7; d.setDate(d.getDate()-day);
        sbSync("kpi_records", {week_start:d.toISOString().slice(0,10), aht_seconds:secs, csat:csat, qa_score:qa, fcr:fcr, notes:null});
      })();
      location.reload();
    });
    var kr = $("#kpi-reset");
    if(kr) kr.addEventListener("click", function(){ localStorage.removeItem(LS_KPI); location.reload(); });
  }

  /* ---------- career ladder (main line + side tracks) ---------- */
  function renderLadder(){
    if(!window.CX) return;
    var stage = level(); // 0-3 demo training stage; stage 3 == ladder rung 1 in training
    var lad = $("#ladder-list");
    if(lad){
      lad.innerHTML = CX.ladder.map(function(R){
        var reached = (R.n === 1 && stage >= 3);
        var cls = reached ? "current" : "";
        var mark = reached ? "◉" : String(R.n);
        var badge = reached ? ' <span class="tag free">مستواك التدريبي هنا</span>'
          : (R.n > 1 ? ' <span class="tag later">مسار وظيفي — بيتفتح بالخبرة</span>' : "");
        return '<div class="level '+cls+'"><div class="dot">'+mark+'</div><div>'
          + '<h3>'+esc(R.ar)+' <span class="small">('+esc(R.en)+')</span>'+badge+'</h3>'
          + '<p><b>بيعمل إيه فعلًا:</b> '+esc(R.does)+'</p>'
          + '<p><b>مهارات محتاجها:</b> '+R.skills.map(esc).join("، ")+'</p>'
          + '<p><b>أنـهي KPIs بتتقاس عليها:</b> '+esc(R.kpis)+'</p>'
          + '<p><b>إيه اللي يفتح الدرجة اللي بعدها:</b> '+esc(R.unlock)+'</p></div></div>';
      }).join("");
    }
    var lvWrap = $("#levels-list");
    if(lvWrap){
      lvWrap.innerHTML = '<p class="small">مرحلتك التدريبية: <b>'+esc(stageInfo().name)+'</b> — الدرجة ١ (وكيل) هي اللي التدريب بيوصّلك ليها في المحاكاة. باقي السلم مسار وظيفي حقيقي.</p>'
        + CX.ladder.map(function(R){
          var reached = (R.n === 1 && stage >= 3);
          var cls = reached ? "current" : "";
          return '<div class="level '+cls+'"><div class="dot">'+(reached?"◉":String(R.n))+'</div><div>'
            + '<h3>'+esc(R.ar)+' <span class="small">('+esc(R.en)+')</span>'+(reached?' <span class="tag free">مستواك التدريبي هنا</span>':"")+'</h3>'
            + '<p><b>بيعمل إيه فعلًا:</b> '+esc(R.does)+'</p>'
            + '<p><b>إيه اللي يفتح الدرجة اللي بعدها:</b> '+esc(R.unlock)+'</p></div></div>';
        }).join("");
    }
    var st = $("#sidetracks-list");
    if(st){
      st.innerHTML = CX.sideTracks.map(function(T){
        return '<div class="card"><span class="tag">'+esc(T.branch)+'</span>'
          + '<h3>'+esc(T.ar)+' <span class="small">('+esc(T.en)+')</span></h3>'
          + '<p><b>بيعمل إيه فعلًا:</b> '+esc(T.does)+'</p>'
          + '<p><b>مهارات محتاجها:</b> '+T.skills.map(esc).join("، ")+'</p>'
          + '<p><b>أنـهي KPIs بتتقاس عليها:</b> '+esc(T.kpis)+'</p>'
          + '<p class="small">'+esc(T.note)+'</p></div>';
      }).join("");
    }
  }
  function stageInfo(){ return (window.CX && CX.learnerStages) ? CX.learnerStages[level()] : {name:"مستجد", note:""}; }

  renderAuth(); renderProgress(); renderLadder();
})();
