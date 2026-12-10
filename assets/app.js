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
    $all("[data-admin-link]").forEach(function(el){
      el.innerHTML = isAdmin() ? '<a href="admin.html" class="admin-link">الإدارة</a>' : "";
    });
    $all("[data-mode-badge]").forEach(function(el){
      el.innerHTML = sb
        ? '<span class="tag" style="background:#e6f4ea;color:#1e7d4f">حساب حقيقي — متصل</span>'
        : '<span class="tag" style="background:#fdf3d7;color:#7a5200">حساب تجريبي — على جهازك بس</span>';
    });
    $all("[data-auth-area]").forEach(function(el){
      if(user){
        el.innerHTML = '<span>أهلًا، <b>'+esc(user.name)+'</b> ' + (user.role==="admin" ? '<span class="tag paid">مدير</span> ' : '<span class="tag free">حساب تجريبي</span> ') + '</span> '
          + '<a class="btn btn-teal" style="padding:7px 14px" href="progress.html">لوحتي</a> '
          + '<button class="btn btn-outline" style="padding:7px 14px" data-logout>خروج</button>';
      } else {
        el.innerHTML = '<a class="btn btn-teal" style="padding:7px 14px" href="auth.html">سجّل / ادخل</a>';
      }
    });
    $all("[data-logout]").forEach(function(b){ b.addEventListener("click", function(){
      if(sb){ sb.auth.signOut().then(function(){}, function(){}); }
      localStorage.removeItem(LS_USER); location.reload(); }); });
    $all("[data-user-name]").forEach(function(el){ el.textContent = user ? ("لوحتك يا " + user.name) : "لوحة تقدمك"; });
  }

  /* ---------- auth page ---------- */
  var reg = $("#register-form");
  if(reg){
    reg.addEventListener("submit", function(e){
      e.preventDefault();
      var name = $("#reg-name").value.trim(), email = $("#reg-email").value.trim(),
          pass = $("#reg-pass").value;
      var refCode = $("#reg-ref") ? $("#reg-ref").value.trim().toUpperCase() : "";
      if(!name || !email){ $("#auth-msg").textContent = "اكتب اسمك وإيميلك الأول."; return; }
      if(sb){ // Supabase mode: real account in Supabase Auth (email must be valid; min 6 chars)
        if(!pass || pass.length < 6){ $("#auth-msg").textContent = "كلمة السر لازم ٦ حروف على الأقل."; return; }
        sb.auth.signUp({email:email, password:pass, options:{data:{display_name:name}}}).then(function(res){
          if(res.error){ $("#auth-msg").textContent = res.error.message; return; }
          user = {name:name, email:email, role:"learner", referredBy:refCode||null, demo:false, created:todayISO()};
          save(LS_USER, user); saveAccount(user);
          if(refCode) sb.rpc("claim_referral", {p_code:refCode, p_friend_name:name}).then(function(){}, function(){});
          $("#auth-msg").textContent = "اتعمل حسابك. لو مطلوب تأكيد إيميل، افتحه من إيميلك.";
          setTimeout(function(){ location.href="learn.html"; }, 900);
        });
        return;
      }
      user = {name:name, email:email, role:"learner", referredBy:refCode||null, demo:true, created:todayISO()};
      save(LS_USER, user); saveAccount(user);
      if(refCode) claimReferral(refCode, name);
      if(window.__CX_SEED_DEMO) seedDemoData();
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
      var saved = loadAccounts()[name];
      user = saved || {name:name, email:"", role:"learner", demo:true, created:todayISO()};
      if(!user.role) user.role = "learner";
      save(LS_USER, user); saveAccount(user);
      $("#auth-msg").textContent = "دخلت بحسابك.";
      setTimeout(function(){ location.href = (user.role==="admin" ? "admin.html" : "progress.html"); }, 500);
    });
    var demoBtn = $("#demo-fill");
    if(demoBtn) demoBtn.addEventListener("click", function(){
      window.__CX_SEED_DEMO = true;
      $("#reg-name").value = "متدرب تجريبي"; $("#reg-email").value = "demo@cx-academy.test";
      $("#auth-msg").textContent = "دي بيانات تجريبية جاهزة — دوس «اعمل حسابي» وهتلاقي تقدم ودعوات ورصيد للعرض.";
    });
    /* Referral code from an invite link (?ref=CX-XXXX) pre-fills the field. */
    try{
      var refParam = new URLSearchParams(location.search).get("ref");
      var refInput = $("#reg-ref");
      if(refParam && refInput){ refInput.value = refParam.toUpperCase(); }
    }catch(e){}
    /* Demo admin login: clearly labelled, localStorage only, no password. */
    var adminBtn = $("#demo-admin");
    if(adminBtn) adminBtn.addEventListener("click", function(){
      user = {name:"مدير الأكاديمية", email:"admin@cx-academy.test", role:"admin", demo:true, created:todayISO()};
      save(LS_USER, user); saveAccount(user);
      $("#auth-msg").textContent = "دخلت كمدير تجريبي — دي لوحة إدارة بأرقام عينة للعرض.";
      setTimeout(function(){ location.href="admin.html"; }, 500);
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
    save(LS_PROG, prog);
    markDate("lesson:"+n); recordActivity();
    if(n===1 && !sb) onLesson1Done();
    if(level()>=3) markDate("level:3");
    renderProgress(); renderLadder(); renderAchievements();
    sbSync("lesson_progress", {lesson_no:n});
    if(btn){ btn.disabled = true; btn.textContent = "✓ خلّصته"; }
  }
  function markSim(id, btn){
    if(prog.sims.indexOf(id)===-1) prog.sims.push(id);
    save(LS_PROG, prog);
    markDate("sim:"+id); recordActivity();
    if(level()>=3) markDate("level:3");
    renderProgress(); renderLadder(); renderAchievements();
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
      recordActivity();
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
      recordActivity();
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

  /* ---------- roles, referrals, achievements, admin ---------- */
  var LS_REF_ALL="cx_demo_ref_all", LS_ACT="cx_demo_activity", LS_ACCOUNTS="cx_demo_accounts";
  var REF_TIERS=[{count:1,total:25,badge:"سفير Cx"},{count:3,total:100,badge:""},{count:5,total:200,badge:"سفير مميز"}];
  function todayISO(){ return new Date().toISOString().slice(0,10); }
  function daysAgoISO(n){ var d=new Date(); d.setDate(d.getDate()-n); return d.toISOString().slice(0,10); }
  function loadAccounts(){ return load(LS_ACCOUNTS, {}); }
  function saveAccount(u){ if(!u||!u.name) return; var m=loadAccounts(); m[u.name]=u; save(LS_ACCOUNTS, m); }
  if(user && !user.role) user.role = "learner";
  function isAdmin(){ return !!(user && user.role === "admin"); }

  /* --- referral codes + registry (demo: one browser, all local) --- */
  function genRefCode(){
    var chars="ABCDEFGHJKMNPQRSTUVWXYZ23456789", out="";
    for(var i=0;i<4;i++) out += chars.charAt(Math.floor(Math.random()*chars.length));
    return "CX-" + out;
  }
  function refAll(){ return load(LS_REF_ALL, {}); }
  function saveRefAll(v){ save(LS_REF_ALL, v); }
  function ensureRefCode(){
    if(!user || isAdmin()) return null;
    if(!user.refCode){ user.refCode = genRefCode(); save(LS_USER, user); saveAccount(user); }
    var all = refAll();
    if(!all[user.refCode]){ all[user.refCode] = {owner:user.name, invited:[], ledger:[]}; saveRefAll(all); }
    return user.refCode;
  }
  function myRefEntry(){
    var code = ensureRefCode(); if(!code) return null;
    var all = refAll(); return all[code] || {owner:user.name, invited:[], ledger:[]};
  }
  function myRefBalance(){
    var e = myRefEntry(); if(!e) return 0;
    return e.ledger.reduce(function(t,r){ return t + (r.amount||0); }, 0);
  }
  function countedRefs(entry){
    return (entry.invited||[]).filter(function(f){ return f.status === "credited"; }).length;
  }
  /* Milestone awards (cumulative totals): 1st counted = 25, 3rd = +75 (total 100), 5th = +100 (total 200). */
  function refAwardForCount(count){
    if(count===1) return 25; if(count===3) return 75; if(count===5) return 100; return 0;
  }
  function claimReferral(code, friendName){
    if(!code || !friendName) return;
    var all = refAll(); var entry = all[code];
    if(!entry) return;
    if(entry.owner === friendName) return; // cannot refer yourself
    var exists = entry.invited.some(function(f){ return f.name === friendName; });
    if(!exists){ entry.invited.push({name:friendName, status:"registered", date:todayISO()}); saveRefAll(all); }
  }
  function onLesson1Done(){
    if(!user || !user.referredBy) return;
    var all = refAll(); var entry = all[user.referredBy];
    if(!entry) return;
    var f = null;
    entry.invited.forEach(function(x){ if(x.name === user.name) f = x; });
    if(!f || f.status !== "registered") return;
    f.status = "lesson1_done";
    var count = countedRefs(entry) + 1; // this one is about to count
    var award = refAwardForCount(count);
    f.status = "credited";
    if(award > 0) entry.ledger.push({amount:award, reason:"دعوة محسوبة — " + user.name + " خلّص الدرس الأول", date:todayISO()});
    saveRefAll(all);
  }
  function seedDemoData(){
    prog = {lessons:[1,2], sims:["s1"], weeks:[], dates:{"lesson:1":daysAgoISO(3),"lesson:2":daysAgoISO(1),"sim:s1":daysAgoISO(1)}};
    save(LS_PROG, prog);
    save(LS_ACT, [daysAgoISO(2), daysAgoISO(1), todayISO()]);
    var code = ensureRefCode();
    var all = refAll();
    all[code] = {owner:user.name, invited:[
      {name:"سارة أحمد", status:"credited", date:daysAgoISO(3)},
      {name:"كريم علي", status:"registered", date:daysAgoISO(1)},
      {name:"يوسف إبراهيم", status:"registered", date:todayISO()}
    ], ledger:[{amount:25, reason:"دعوة محسوبة — سارة أحمد خلّصت الدرس الأول", date:daysAgoISO(3)}]};
    saveRefAll(all);
  }

  /* --- practice activity + streak --- */
  function recordActivity(){
    var a = load(LS_ACT, []); var t = todayISO();
    if(a.indexOf(t)===-1){ a.push(t); save(LS_ACT, a); }
  }
  function streakDays(){
    var set = {}; load(LS_ACT, []).forEach(function(d){ set[d]=1; });
    var d = new Date(); var n = 0;
    if(!set[todayISO()]) d.setDate(d.getDate()-1); // streak counts up to yesterday if today is untouched
    while(set[d.toISOString().slice(0,10)]){ n++; d.setDate(d.getDate()-1); }
    return n;
  }
  function markDate(key){
    if(!prog.dates) prog.dates = {};
    if(!prog.dates[key]){ prog.dates[key] = todayISO(); save(LS_PROG, prog); }
  }

  /* --- achievements (derived only from real completed actions) --- */
  function levelName(){ return stageInfo().name; }
  function computeAchievements(){
    var counted = myRefEntry() ? countedRefs(myRefEntry()) : 0;
    var st = streakDays();
    var lv = level();
    var list = [
      {id:"first-lesson", icon:"👣", name:"أول خطوة", desc:"خلّصت الدرس الأول — بداية الطريق.",
       unlocked: prog.lessons.indexOf(1)!==-1, date: prog.dates && prog.dates["lesson:1"],
       hint:"خلّص الدرس الأول من صفحة «اتعلم».",
       share:"أنا خلّصت أول درس في أكاديمية Cx — أول خطوة في طريقي لأول وظيفة كول سنتر."},
      {id:"all-lessons", icon:"📚", name:"جاهز للتقديم", desc:"خلّصت الدروس الأربعة كلها.",
       unlocked: prog.lessons.length>=4, date: prog.dates && prog.dates["lesson:4"],
       hint:"خلّص الدروس الأربعة من صفحة «اتعلم».",
       share:"أنا خلّصت الدروس الأربعة في أكاديمية Cx — جاهز للتقديم على أول وظيفة."},
      {id:"sims", icon:"🎭", name:"محاكي محترف", desc:"اتدربت على السيناريوهات التلاتة.",
       unlocked: prog.sims.length>=3, date: prog.dates && prog.dates["sim:s3"],
       hint:"اتدرّب على السيناريوهات التلاتة من صفحة «اشتغل وتدرّب».",
       share:"أنا اتدربت على ٣ سيناريوهات عملاء في أكاديمية Cx — بقيت أتعامل مع العميل الغضبان بثقة أكتر."},
      {id:"referrer", icon:"🤝", name:"سفير Cx", desc:"صاحبك سجّل وخلّص الدرس الأول عن طريقك.",
       unlocked: counted>=1, date: null,
       hint:"ادعُ صاحب يكمل الدرس الأول من صفحة «ادعُ صحابك».",
       share:"أنا بقيت سفير Cx — صاحبي سجّل وخلّص الدرس الأول عن طريقي."},
      {id:"top-referrer", icon:"🌟", name:"سفير مميز", desc:"خمس دعوات محسوبة — و٢٠٠ كريديت.",
       unlocked: counted>=5, date: null,
       hint:"خمس دعوات محسوبة: كل صاحب يسجّل ويخلّص الدرس الأول.",
       share:"أنا وصلت لـ ٥ دعوات محسوبة في أكاديمية Cx — سفير مميز."},
      {id:"ladder", icon:"🪜", name:"أول درجة على السلم", desc:"وصلت لمستوى «وكيل (تدريبي)» في التدريب.",
       unlocked: lv>=3, date: prog.dates && prog.dates["level:3"],
       hint:"خلّص الدروس الأربعة والسيناريوهات التلاتة.",
       share:"أنا وصلت لأول درجة على سلم الترقية في أكاديمية Cx — وكيل (تدريبي)."},
      {id:"streak", icon:"🔥", name:"أسبوع متواصل", desc:"اتدربت ٧ أيام ورا بعض — الاستمرارية هي اللي بتبني الأرقام.",
       unlocked: st>=7, date: null, streak: st,
       hint:"اتدرّب كل يوم — متتاليتك دلوقتي " + st + " من ٧ أيام.",
       share:"أنا اتدربت ٧ أيام ورا بعض في أكاديمية Cx — الاستمرارية هي اللي بتبني الأرقام."}
    ];
    return list;
  }
  var currentShare = null;
  function shareTextFor(ach){
    return ach.share + " — شوف الأكاديمية: " + siteUrl();
  }
  function siteUrl(){
    try{ return location.href.split("/").slice(0,-1).join("/") + "/"; }
    catch(e){ return "https://cxwmo-debug.github.io/cx-with-mohamed-academy/"; }
  }
  function renderAchievements(){
    var wrap = $("#achievements-list"); if(!wrap) return;
    var list = computeAchievements();
    wrap.innerHTML = list.map(function(a){
      var cls = a.unlocked ? "" : " locked";
      var badge = a.unlocked
        ? '<span class="tag free">✓ اتفتح' + (a.date ? ' — ' + esc(a.date) : '') + '</span>'
        : '<span class="tag later">🔒 مقفول</span>';
      var action = a.unlocked
        ? '<button class="btn btn-teal" type="button" data-share-ach="'+a.id+'">شارك إنجازك</button>'
        : '<p class="small">عشان تفتحه: ' + esc(a.hint) + '</p>';
      return '<div class="card ach'+cls+'"><div class="ach-icon">'+a.icon+'</div>'
        + '<h3>'+esc(a.name)+' '+badge+'</h3><p>'+esc(a.desc)+'</p>' + action + '</div>';
    }).join("");
    $all("[data-share-ach]", wrap).forEach(function(b){
      b.addEventListener("click", function(){ openShareCard(b.getAttribute("data-share-ach")); });
    });
  }
  function openShareCard(id){
    var ach = null;
    computeAchievements().forEach(function(a){ if(a.id===id) ach = a; });
    if(!ach || !ach.unlocked) return;
    currentShare = ach;
    var w = $("#share-card-wrap"); if(!w) return;
    $("#share-ach-name").textContent = ach.name;
    $("#share-user-name").textContent = user ? user.name : "متدرب";
    $("#share-user-level").textContent = "مستواك: " + levelName();
    $("#share-ach-date").textContent = ach.date || todayISO();
    $("#share-msg").textContent = "";
    w.classList.remove("hidden");
    w.scrollIntoView({behavior:"smooth", block:"nearest"});
  }
  function copyText(t, msgEl, okMsg){
    function done(){ if(msgEl) msgEl.textContent = okMsg; }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(t).then(done, function(){ fallbackCopy(t); done(); });
    } else { fallbackCopy(t); done(); }
  }
  function fallbackCopy(t){
    try{
      var ta = document.createElement("textarea"); ta.value = t;
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); document.body.removeChild(ta);
    }catch(e){}
  }
  var shareWinBtn = $("#share-win");
  if(shareWinBtn) shareWinBtn.addEventListener("click", function(){
    if(!currentShare) return;
    var text = shareTextFor(currentShare);
    if(navigator.share){
      navigator.share({title:"إنجازي في أكاديمية Cx", text:text, url:siteUrl()}).catch(function(){});
    } else {
      copyText(text, $("#share-msg"), "اتنسخ — ابعته لصحابك.");
    }
  });
  var shareCopyBtn = $("#share-copy");
  if(shareCopyBtn) shareCopyBtn.addEventListener("click", function(){
    if(!currentShare) return;
    copyText(shareTextFor(currentShare), $("#share-msg"), "اتنسخ رابط إنجازك — ابعته لصحابك.");
  });
  var shareDlBtn = $("#share-download");
  if(shareDlBtn) shareDlBtn.addEventListener("click", function(){
    if(!currentShare) return;
    try{
      var c = document.createElement("canvas"); c.width = 900; c.height = 520;
      var x = c.getContext("2d");
      var g = x.createLinearGradient(0,0,900,520); g.addColorStop(0,"#12304A"); g.addColorStop(1,"#0f4a48");
      x.fillStyle = g; x.fillRect(0,0,900,520);
      x.strokeStyle = "#E8AC46"; x.lineWidth = 10; x.strokeRect(14,14,872,492);
      x.fillStyle = "#E8AC46"; x.font = "90px sans-serif"; x.textAlign = "center"; x.fillText("🎧", 450, 130);
      x.fillStyle = "#ffffff"; x.font = "bold 54px sans-serif"; x.direction = "rtl";
      x.fillText(currentShare.name, 450, 220);
      x.fillStyle = "#dcebf0"; x.font = "34px sans-serif";
      x.fillText((user?user.name:"متدرب") + " · مستواك: " + levelName(), 450, 290);
      x.fillStyle = "#9db8c4"; x.font = "28px sans-serif";
      x.fillText(currentShare.date || todayISO(), 450, 350);
      x.fillStyle = "#ffe1a0"; x.font = "bold 30px sans-serif";
      x.fillText("Cx with Mohamed — CallElite Academy", 450, 440);
      var a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = "cx-achievement-" + currentShare.id + ".png";
      a.click();
      $("#share-msg").textContent = "اتحمّلت الصورة — شاركها من جهازك.";
    }catch(e){
      $("#share-msg").textContent = "تحميل الصورة مش متاح في المتصفح ده — استخدم زرار «شارك» أو «انسخ الرابط».";
    }
  });

  /* --- referral page --- */
  function refInviteLink(){
    var code = ensureRefCode(); if(!code) return "";
    return siteUrl() + "auth.html?ref=" + encodeURIComponent(code);
  }
  function renderRefer(){
    var codeEl = $("#ref-code"); if(!codeEl) return;
    if(!user){
      codeEl.textContent = "—";
      $("#ref-link").value = "اعمل حساب الأول عشان يظهر رابط دعوتك.";
      return;
    }
    var code = ensureRefCode();
    codeEl.textContent = code;
    $("#ref-link").value = refInviteLink();
    if(sb){ // Supabase mode: read real referrals + ledger (best effort; demo is the source of truth until then)
      sbUserId(function(uid){
        sb.from("referrals").select("*").eq("referrer_id", uid).order("created_at", {ascending:false}).then(function(res){
          if(res.data) paintReferrals(res.data.map(function(r){
            return {name:r.referred_name || r.referred_id, status:r.status, date:(r.created_at||"").slice(0,10), credits:r.credits_earned||0};
          }));
        }, function(){});
        sb.from("credit_ledger").select("*").eq("user_id", uid).order("created_at", {ascending:false}).then(function(res){
          if(res.data){
            var bal = res.data.reduce(function(t,r){ return t + (r.amount||0); }, 0);
            $("#credits-balance").textContent = bal;
            $("#credits-ledger").innerHTML = res.data.map(function(r){
              return '<p class="small">+' + r.amount + ' كريديت — ' + esc(r.reason||"") + ' <span class="small">(' + esc((r.created_at||"").slice(0,10)) + ')</span></p>';
            }).join("") || '<p class="small">لسه مفيش رصيد.</p>';
          }
        }, function(){});
      });
      return;
    }
    var entry = myRefEntry();
    $("#credits-balance").textContent = myRefBalance();
    var led = $("#credits-ledger");
    led.innerHTML = entry.ledger.length ? entry.ledger.map(function(r){
      return '<p class="small">+' + r.amount + ' كريديت — ' + esc(r.reason) + ' <span class="small">(' + esc(r.date) + ')</span></p>';
    }).join("") : '<p class="small">لسه مفيش رصيد — ابعت رابط دعوتك لأول صاحب.</p>';
    paintReferrals(entry.invited.map(function(f){
      return {name:f.name, status:f.status, date:f.date, credits:0};
    }));
  }
  function paintReferrals(list){
    var wrap = $("#invited-list"); if(!wrap) return;
    if(!list.length){ wrap.innerHTML = "<p>لسه مدعوتش حد — ابعت رابطك لأول صاحب.</p>"; return; }
    var label = {registered:"سجّل بس", lesson1_done:"خلّص الدرس الأول", credited:"اتحسبت ✓"};
    wrap.innerHTML = '<div class="table-wrap"><table><thead><tr><th>الصاحب</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>'
      + list.map(function(f){
        return "<tr><td><b>" + esc(f.name) + "</b></td><td>" + esc(label[f.status] || f.status) + "</td><td>" + esc(f.date || "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  var refCopyBtn = $("#ref-copy");
  if(refCopyBtn) refCopyBtn.addEventListener("click", function(){
    var v = $("#ref-link").value;
    if(!v || v.indexOf("http") !== 0){ $("#ref-msg").textContent = "اعمل حساب الأول عشان يظهر رابط دعوتك."; return; }
    copyText(v, $("#ref-msg"), "اتنسخ رابط دعوتك — ابعته لصحابك.");
  });
  var refShareBtn = $("#ref-share");
  if(refShareBtn) refShareBtn.addEventListener("click", function(){
    var v = $("#ref-link").value;
    if(!v || v.indexOf("http") !== 0){ $("#ref-msg").textContent = "اعمل حساب الأول عشان يظهر رابط دعوتك."; return; }
    var text = "تعالى اتعلم شغل الكول سنتر معايا في أكاديمية Cx — ابدأ من الدرس الأول وخلّصه، وهنكسب احنا الاتنين. رابط دعوتي: " + v;
    if(navigator.share){ navigator.share({title:"دعوة لأكاديمية Cx", text:text, url:v}).catch(function(){}); }
    else { copyText(text, $("#ref-msg"), "اتنسخت الدعوة — ابعتها لصحابك."); }
  });

  /* --- admin dashboard --- */
  var DEMO_ADMIN_LEARNERS = [
    {name:"أحمد محمد", level:"وكيل (تدريبي)", lessons:4, sims:3, last:"اليوم", refs:2, credits:25},
    {name:"سارة أحمد", level:"جاهز", lessons:4, sims:2, last:"أمس", refs:1, credits:25},
    {name:"كريم علي", level:"متدرب", lessons:2, sims:1, last:"أمس", refs:0, credits:0},
    {name:"منى حسن", level:"مستجد", lessons:1, sims:0, last:"قبل ٣ أيام", refs:0, credits:0},
    {name:"عمر خالد", level:"جاهز", lessons:3, sims:3, last:"اليوم", refs:3, credits:100},
    {name:"يوسف إبراهيم", level:"متدرب", lessons:2, sims:0, last:"قبل يومين", refs:0, credits:0},
    {name:"نور الدين", level:"وكيل (تدريبي)", lessons:4, sims:3, last:"اليوم", refs:5, credits:200},
    {name:"هدى سامي", level:"مستجد", lessons:0, sims:0, last:"قبل أسبوع", refs:0, credits:0}
  ];
  var DEMO_ADMIN_REFERRALS = [
    {referrer:"نور الدين", friend:"يوسف إبراهيم", status:"credited", credits:100, date:"اليوم"},
    {referrer:"عمر خالد", friend:"منى حسن", status:"credited", credits:75, date:"أمس"},
    {referrer:"أحمد محمد", friend:"سارة أحمد", status:"credited", credits:25, date:"قبل ٣ أيام"},
    {referrer:"سارة أحمد", friend:"كريم علي", status:"registered", credits:0, date:"أمس"},
    {referrer:"عمر خالد", friend:"هدى سامي", status:"registered", credits:0, date:"اليوم"}
  ];
  function renderAdmin(){
    var guard = $("#admin-guard"), dash = $("#admin-dash");
    if(!guard || !dash) return;
    if(!isAdmin()){ guard.classList.remove("hidden"); dash.classList.add("hidden"); return; }
    guard.classList.add("hidden"); dash.classList.remove("hidden");
    if(sb){
      sb.from("profiles").select("id,display_name,role,referral_code,created_at").then(function(res){
        if(res.error || !res.data){ $("#admin-learners tbody").innerHTML = "<tr><td colspan='7'>مش قادر أقرأ المتدربين دلوقتي — اتأكد إن ملف supabase-referrals.sql اتشغّل وإن حسابك مدير.</td></tr>"; return; }
        var learners = res.data.filter(function(p){ return p.role !== "admin"; });
        paintAdminLearners(learners.map(function(p){
          return {name:p.display_name, level:"—", lessons:"—", sims:"—", last:"—", refs:"—", credits:"—"};
        }));
        $all("[data-admin-total]").forEach(function(el){
          var k = el.getAttribute("data-admin-total");
          if(k==="learners") el.textContent = learners.length;
        });
      }, function(){});
      sb.from("referrals").select("*").order("created_at", {ascending:false}).limit(20).then(function(res){
        if(res.data) paintAdminReferrals(res.data.map(function(r){
          return {referrer:r.referrer_id, friend:r.referred_name || r.referred_id, status:r.status, credits:r.credits_earned||0, date:(r.created_at||"").slice(0,10)};
        }));
      }, function(){});
      return;
    }
    var L = DEMO_ADMIN_LEARNERS;
    var totals = {
      learners: L.length,
      lessons: L.reduce(function(t,x){ return t + x.lessons; }, 0),
      sims: L.reduce(function(t,x){ return t + x.sims; }, 0),
      referrals: L.reduce(function(t,x){ return t + x.refs; }, 0),
      credits: L.reduce(function(t,x){ return t + x.credits; }, 0)
    };
    $all("[data-admin-total]").forEach(function(el){
      el.textContent = totals[el.getAttribute("data-admin-total")];
    });
    paintAdminLearners(L);
    paintAdminReferrals(DEMO_ADMIN_REFERRALS);
  }
  function paintAdminLearners(rows){
    var tb = $("#admin-learners tbody"); if(!tb) return;
    tb.innerHTML = rows.map(function(r){
      return "<tr><td><b>" + esc(r.name) + "</b></td><td>" + esc(r.level) + "</td><td>" + r.lessons + "</td><td>" + r.sims + "</td><td>" + esc(r.last) + "</td><td>" + r.refs + "</td><td>" + r.credits + "</td></tr>";
    }).join("");
  }
  function paintAdminReferrals(rows){
    var wrap = $("#admin-referrals"); if(!wrap) return;
    var label = {registered:"سجّل بس", lesson1_done:"خلّص الدرس الأول", credited:"اتحسبت ✓"};
    wrap.innerHTML = '<div class="table-wrap"><table><thead><tr><th>الداعي</th><th>المدعو</th><th>الحالة</th><th>رصيد</th><th>التاريخ</th></tr></thead><tbody>'
      + rows.map(function(r){
        return "<tr><td>" + esc(r.referrer) + "</td><td><b>" + esc(r.friend) + "</b></td><td>" + esc(label[r.status] || r.status) + "</td><td>" + (r.credits || 0) + "</td><td>" + esc(r.date || "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* --- test hooks (demo logic only; harmless in the browser) --- */
  window.CX_APP = {
    refAwardForCount: refAwardForCount,
    computeAchievements: computeAchievements,
    streakDays: streakDays,
    countedRefs: countedRefs,
    claimReferral: claimReferral,
    onLesson1Done: onLesson1Done
  };

  renderAuth(); renderProgress(); renderLadder(); renderAchievements(); renderRefer(); renderAdmin();
})();
