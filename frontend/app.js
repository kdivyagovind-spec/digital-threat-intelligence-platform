
    (function(){
      "use strict";
      var STORAGE_KEY="dti_demo_cases_v1";
      var cases=[];
      var selectedId=null;
      var localChanges=false;
      var useLocalApi=location.hostname==="127.0.0.1"||location.hostname==="localhost";
      function syncCasesToServer(){if(!useLocalApi)return Promise.resolve({saved:cases.length,storage:"browser"});return fetch("/api/investigations",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({cases:cases})}).then(function(r){if(!r.ok)throw new Error("Database save failed");return r.json()})}
      var activeSources=new Set(["text"]);
      try{
        var saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");
        cases=Array.isArray(saved)?saved:[];
      }catch(e){cases=[]}
      function esc(value){return String(value==null?"":value).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
      function toast(message){var el=document.getElementById("toast");el.textContent=message;el.style.display="block";window.clearTimeout(toast.timer);toast.timer=window.setTimeout(function(){el.style.display="none"},2400)}
      function save(){localChanges=true;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(cases))}catch(e){toast("Could not save in this browser. Check available storage.")}updateCount();syncCasesToServer().catch(function(){toast("Database connection lost; a browser backup was saved.")})}
      function updateCount(){document.getElementById("caseCountNav").textContent=cases.length?"("+cases.length+")":"";document.getElementById("headerCaseCount").textContent=cases.length}
      function navigate(page){
        document.body.classList.toggle("home",page==="investigate");
        document.querySelectorAll(".page").forEach(function(el){el.classList.toggle("active",el.id==="page-"+page)});
        document.querySelectorAll(".navbtn").forEach(function(el){el.classList.toggle("active",el.dataset.page===page)});
        document.querySelectorAll(".module-link").forEach(function(el){el.classList.toggle("selected",el.dataset.page===page)});
        if(page==="dashboard")renderDashboard();
        if(page==="intelligence")renderIntel();
        if(page==="report")renderReport();
        window.scrollTo({top:0,behavior:"smooth"});
      }
      document.addEventListener("click",function(e){var target=e.target.closest("[data-page]");if(target){e.preventDefault();navigate(target.dataset.page)}});
      document.getElementById("globalSearch").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();var query=this.value.trim();navigate("dashboard");if(query){var input=document.getElementById("caseSearch");if(input){input.value=query;input.dispatchEvent(new Event("input"))}}}});
      function syncSourceCards(){document.querySelectorAll(".source-card").forEach(function(card){var active=activeSources.has(card.dataset.sourceChoice);card.classList.toggle("selected",active);card.setAttribute("aria-pressed",active?"true":"false")});document.querySelectorAll(".source-input").forEach(function(field){field.classList.toggle("active",activeSources.has(field.dataset.sourceInput))})}
      document.querySelectorAll(".source-card").forEach(function(card){card.addEventListener("click",function(){activeSources=new Set([card.dataset.sourceChoice]);syncSourceCards()})});
      function analyze(text,kind,source,sender,organization,isDemo,extra){
        extra=extra||{};
        var findings=[];
        var rules=[
          {re:/\b(otp|one[- ]time password|pin|cvv|password|passcode)\b/i,title:"Requests a password, PIN, or one-time code",reason:"A legitimate service should not ask you to share these secrets in a message or external form.",severity:"High"},
          {re:/\b(account.{0,25}(suspend|block|freeze|deactivat)|kyc.{0,20}(urgent|expire|update|pending))\b/i,title:"Urgent account or KYC threat",reason:"A threat of immediate account loss can pressure people into acting before verifying.",severity:"High"},
          {re:/\b(urgent|immediately|within \d+ hours?|last warning|act now|expires today)\b/i,title:"Creates urgency",reason:"Artificial deadlines are often used to discourage independent verification.",severity:"Medium"},
          {re:/\b(refund|cashback|prize|lottery|reward|scholarship.{0,20}approved|claim now)\b/i,title:"Unexpected reward or refund offer",reason:"Unexpected offers may be used to collect fees or payment information.",severity:"Medium"},
          {re:/\b(upi pin|scan (the )?qr to receive|collect request|transfer funds|processing fee|pay now)\b/i,title:"Requests payment or financial action",reason:"Verify payment requests through the official service before approving or sending money.",severity:"High"},
          {re:/\b(install.{0,15}(apk|app)|download.{0,15}(apk|file)|anydesk|teamviewer|remote access)\b/i,title:"Asks you to install software or grant remote access",reason:"Unverified apps and remote access can expose messages, accounts, and device activity.",severity:"High"},
          {re:/\b(police|cyber cell|arrest|warrant|digital arrest|legal action)\b/i,title:"Uses authority or legal pressure",reason:"Verify legal or government claims independently using official contact details.",severity:"High"}
        ];
        rules.forEach(function(rule){var match=text.match(rule.re);if(match)findings.push({title:rule.title,reason:rule.reason,severity:rule.severity,evidence:match[0]})});
        if(/(?:bit\.ly|tinyurl\.com|t\.co|is\.gd|cutt\.ly)\//i.test(text))findings.push({title:"Shortened link hides its destination",reason:"A shortened URL conceals the final site. This local demo does not follow redirects; verify through the official service directly.",severity:"Medium",evidence:(text.match(/(?:bit\.ly|tinyurl\.com|t\.co|is\.gd|cutt\.ly)\/[^\s<>"]*/i)||[])[0]||"Shortened URL"});
        if(/\b(?:spf|dkim|dmarc)\s*=?\s*fail\b/i.test(text))findings.push({title:"Email authentication failure mentioned",reason:"Pasted header text reports an authentication failure. Header claims are not independently verified here.",severity:"High",evidence:(text.match(/(?:spf|dkim|dmarc)\s*=?\s*fail/i)||[])[0]||"Authentication failure"});
        var brandMatch=text.toLowerCase().match(/\b(sbi|hdfc|icici|axis|amazon|google|microsoft|paypal|fedex|dhl)\b/),hostMatch=text.match(/https?:\/\/([^\s/]+)/i);
        if(brandMatch&&hostMatch&&!hostMatch[1].toLowerCase().includes(brandMatch[1])&&!/\.(gov\.in|nic\.in)$/i.test(hostMatch[1]))findings.push({title:"Brand name and link domain do not match",reason:"The message refers to "+brandMatch[1].toUpperCase()+" but its URL host is "+hostMatch[1]+". Verify using a known official address.",severity:"High",evidence:brandMatch[1].toUpperCase()+" + "+hostMatch[1]});
        var rawUrls=text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi)||[];
        var indicators=[];
        rawUrls.forEach(function(raw){var value=raw.replace(/[),.;!?]+$/,"");if(!indicators.some(function(x){return x.value.toLowerCase()===value.toLowerCase()}))indicators.push({type:"Link",value:value})});
        var emails=text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[];
        emails.forEach(function(value){if(!/@(?:okaxis|okhdfcbank|oksbi|okicici|ybl|ibl|paytm|upi)$/i.test(value)&&!indicators.some(function(x){return x.value.toLowerCase()===value.toLowerCase()}))indicators.push({type:"Email",value:value})});
        (text.match(/[A-Z0-9._%+-]+@(?:okaxis|okhdfcbank|oksbi|okicici|ybl|ibl|paytm|upi)\b/gi)||[]).forEach(function(value){if(!indicators.some(function(x){return x.value.toLowerCase()===value.toLowerCase()}))indicators.push({type:"UPI ID",value:value})});
        var phones=text.match(/(?:\+?\d[\d ()-]{8,}\d)/g)||[];
        phones.forEach(function(value){var digits=value.replace(/\D/g,"");if(digits.length>=10&&digits.length<=13&&!indicators.some(function(x){return x.value===value}))indicators.push({type:"Phone",value:value.trim()})});
        (text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[]).forEach(function(value){if(!indicators.some(function(x){return x.value===value}))indicators.push({type:"IP",value:value})});
        var domains=[];
        rawUrls.forEach(function(raw){try{var u=new URL(raw.indexOf("http")===0?raw:"https://"+raw);var host=u.hostname.toLowerCase();if(!domains.includes(host)){domains.push(host);indicators.push({type:"Domain",value:host})}}catch(e){}});
        var classification="Unverified";
        if(findings.some(function(f){return f.severity==="High"}))classification="Suspicious";
        else if(findings.length)classification="Needs caution";
        else if(/\.gov\.in\b|\.nic\.in\b/i.test(text))classification="Likely official domain";
        var result={
          id:"DTI-"+new Date().getFullYear()+"-"+Math.random().toString(36).slice(2,7).toUpperCase(),
          createdAt:new Date().toISOString(),
          kind:kind||"Message",
          source:source||"Not specified",
          sender:sender||"Not provided",
          organization:organization||"Not provided",
          evidenceSources:extra.sources||[source||"Manual entry"],
          evidenceFile:extra.file||null,
          confidence:findings.length>=2||indicators.length>=3?"Moderate":findings.length||indicators.length?"Low":"Low",
          relatedCases:cases.filter(function(c){return (c.indicators||[]).some(function(old){return indicators.some(function(now){return old.type===now.type&&old.value.toLowerCase()===now.value.toLowerCase()})})}).map(function(c){return c.id}),
          content:redactSensitive(text),
          userContext:redactSensitive(extra.context||""),
          userInteracted:!!extra.interacted,
          findings:findings,
          indicators:indicators,
          classification:classification,
          isDemo:!!isDemo
        };
        cases.unshift(result);cases=cases.slice(0,60);selectedId=result.id;save();navigate("report");
      }
      function redactSensitive(value){return String(value||"").replace(/\b(?:\d[ -]*?){13,16}\b/g,"[REDACTED-CARD-NUMBER]").replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g,"[REDACTED-12-DIGIT-ID]").replace(/\b(password|passwd|pwd|cvv|pin)\s*[:=]\s*\S+/gi,"$1: [REDACTED]")}
      function selected(){return cases.find(function(item){return item.id===selectedId})||cases[0]||null}
      function classificationClass(value){return value==="Suspicious"?"red":value==="Likely official domain"?"green":value==="Needs caution"?"amber":"blue"}
      function renderReport(){
        var root=document.getElementById("reportContent"),item=selected();
        if(!item){root.innerHTML='<div class="card empty"><h2>No investigation report yet</h2><p>Run an investigation or open a case from Dashboard.</p><button class="btn primary" data-page="investigate">Start an investigation</button></div>';return}
        var findings=item.findings.length?item.findings.map(function(f){return '<div class="finding"><div class="detail-title">'+esc(f.title)+' <span class="badge '+(f.severity==="High"?"red":"amber")+'">'+esc(f.severity)+'</span></div>'+(f.evidence?'<p><strong>Matched:</strong> “'+esc(f.evidence)+'”</p>':'')+'<p><strong>Why:</strong> '+esc(f.reason)+'</p></div>'}).join(""):'<div class="finding"><div class="detail-title">No known warning pattern matched</div><p>This does not prove the content is safe. Verify unexpected requests with the organization through its official app or website.</p></div>';
        var why=item.classification==="Suspicious"?"The submitted content matched one or more high-priority warning patterns.":item.classification==="Needs caution"?"A caution pattern matched, but no high-priority pattern was found.":item.classification==="Likely official domain"?"The text contains a government-style domain pattern; ownership was not verified.":"The local rules did not find enough evidence for a strong classification.";
        var pay=/upi|payment|collect request|refund|transfer|bank|money/i.test(item.content),actions=["Do not click the link, reply with a code, install a file, or approve a payment from this message.","Verify the request independently using the organization’s official app, a saved bookmark, or contact details you already trust."];
        if(pay)actions.push("For a UPI request, never enter a PIN to receive money. If you approved a payment or lost money, contact your bank now; in India call 1930 promptly.");
        if(item.userInteracted)actions.push("Because an interaction was reported, open Incident Response and select exactly what happened to get recovery steps.");
        var actionHtml='<ul class="action-list">'+actions.map(function(x){return '<li>'+esc(x)+'</li>'}).join("")+'</ul>';
        var indicators=item.indicators.length?'<div class="indicator-list">'+item.indicators.map(function(i){return '<span class="indicator">'+esc(i.type)+': '+esc(i.value)+'</span>'}).join("")+'</div>':'<p>No supported links or contact details were extracted.</p>';
        var evidence=esc(item.content);if(evidence.length>260)evidence=evidence.slice(0,260)+'…';
        root.innerHTML='<div class="card report-summary"><div class="summary-top"><div><span class="badge '+classificationClass(item.classification)+'">'+esc(item.classification)+'</span><div class="summary-text">'+esc(item.kind)+' · '+esc(item.source)+' · '+new Date(item.createdAt).toLocaleString()+'</div></div><div class="case-meta">'+esc(item.id)+'</div></div><p class="report-verdict">'+esc(why)+'</p><div class="case-links"><span class="badge blue">Confidence: '+esc(item.confidence||"Low")+'</span><span class="badge blue">'+(item.evidenceSources||[item.source]).length+' source type(s)</span><span class="badge amber">'+(item.relatedCases||[]).length+' related case(s)</span></div></div><div class="report-grid"><div class="card report-box"><h2>Why it was flagged</h2>'+findings+'</div><div class="card report-box"><h2>What to do next</h2>'+actionHtml+'<button class="btn primary" data-page="incident">Get personal recovery steps</button><p class="hint">This local check does not open links or verify live threat data.</p></div></div><details class="card evidence-details"><summary>Evidence and extracted details</summary><div class="evidence-body"><p><strong>Submitted:</strong> '+evidence+'</p>'+indicators+'<p class="hint">Sender: '+esc(item.sender)+' · Claimed organization: '+esc(item.organization)+(item.userContext?' · Context: '+esc(item.userContext):'')+'</p><p class="hint">No live reputation, sender ownership, redirect, or email authentication checks were performed.</p></div></details>';
      }
      function renderDashboard(){
        var root=document.getElementById("dashboardContent");
        if(!cases.length){root.innerHTML='<div class="card empty"><h2>No saved investigations yet</h2><p>Choose Investigate and run an example to populate this dashboard.</p><button class="btn primary" data-page="investigate">Start an investigation</button></div>';return}
        var flagged=cases.filter(function(c){return c.classification==="Suspicious"||c.classification==="Needs caution"}).length, total=cases.reduce(function(n,c){return n+(c.indicators||[]).length},0), interacted=cases.filter(function(c){return c.userInteracted}).length;
        var sources={};cases.forEach(function(c){(c.evidenceSources||[c.source]).forEach(function(x){sources[x]=(sources[x]||0)+1})});
        var sourceHtml=Object.keys(sources).map(function(x){return '<div class="list-item compact-item"><span>'+esc(x)+'</span><strong>'+sources[x]+'</strong></div>'}).join("")||'<p class="hint">Source breakdown appears when you save cases.</p>';
        var domains={};cases.forEach(function(c){(c.indicators||[]).forEach(function(i){if(i.type==="Domain")domains[i.value]=(domains[i.value]||0)+1})});
        var topDomains=Object.keys(domains).sort(function(a,b){return domains[b]-domains[a]}).slice(0,4);
        var domainHtml=topDomains.map(function(x){return '<div class="list-item compact-item"><span class="indicator">'+esc(x)+'</span><strong>'+domains[x]+'</strong></div>'}).join("")||'<p class="hint">Domains from submitted links appear here.</p>';
        root.innerHTML='<div class="kpis four"><div class="card kpi"><div class="kpi-label">Investigations</div><div class="kpi-value">'+cases.length+'</div></div><div class="card kpi"><div class="kpi-label">Flagged for review</div><div class="kpi-value" style="color:var(--red)">'+flagged+'</div></div><div class="card kpi"><div class="kpi-label">Indicators found</div><div class="kpi-value">'+total+'</div></div><div class="card kpi"><div class="kpi-label">Interaction reported</div><div class="kpi-value">'+interacted+'</div></div></div><div class="split dashboard-summary"><div class="card list-card"><h2>Evidence sources</h2>'+sourceHtml+'</div><div class="card list-card"><h2>Most repeated domains</h2>'+domainHtml+'<p class="hint">A repeated domain is a clue to review, not proof of fraud.</p></div></div><div class="card history-card"><div class="history-heading"><div><h2>Investigation history</h2><p class="subhead">Search a saved case and open its report.</p></div><button class="btn small" id="clearBtn">Clear history</button></div><div class="row history-filters"><div class="field"><label for="caseSearch">Search</label><input id="caseSearch" type="text" placeholder="Case, sender, organization, link"></div><div class="field"><label for="riskFilter">Risk</label><select id="riskFilter"><option value="">All results</option><option>Suspicious</option><option>Needs caution</option><option>Unverified</option><option>Likely official domain</option></select></div></div><div class="case-list" id="caseList"></div></div>';
        function paint(){var q=document.getElementById("caseSearch").value.toLowerCase(),f=document.getElementById("riskFilter").value,filtered=cases.filter(function(c){return (!f||c.classification===f)&&(!q||[c.id,c.sender,c.organization,c.content].join(" ").toLowerCase().includes(q))}),list=document.getElementById("caseList");list.innerHTML=filtered.length?filtered.map(function(c){return '<article class="card case-row"><div><span class="badge '+classificationClass(c.classification)+'">'+esc(c.classification)+'</span> <span class="badge blue">'+esc(c.kind)+'</span><p>'+esc(c.content)+'</p><div class="case-meta">'+esc(c.id)+' · '+new Date(c.createdAt).toLocaleString()+' · '+(c.findings||[]).length+' reasons</div></div><button class="btn small openCase" data-id="'+esc(c.id)+'">Open report</button></article>'}).join(""):'<div class="card empty"><p>No matching cases. Change the search or filter.</p></div>';list.querySelectorAll(".openCase").forEach(function(btn){btn.addEventListener("click",function(){selectedId=btn.dataset.id;navigate("report")})})}paint();document.getElementById("caseSearch").addEventListener("input",paint);document.getElementById("riskFilter").addEventListener("change",paint);
        document.getElementById("clearBtn").addEventListener("click",function(){if(confirm("Clear all saved checks from this browser?")){cases=[];selectedId=null;save();renderDashboard();toast("Saved checks cleared.")}});
      }
      function renderIntel(){
        var root=document.getElementById("intelContent"),map={};
        cases.forEach(function(c){(c.indicators||[]).forEach(function(i){var key=i.type+"|"+i.value.toLowerCase();if(!map[key])map[key]={type:i.type,value:i.value,cases:[]};map[key].cases.push(c)})});
        var values=Object.keys(map).map(function(k){return map[k]}).sort(function(a,b){return b.cases.length-a.cases.length});
        if(!values.length){root.innerHTML='<div class="card empty"><h2>No indicators yet</h2><p>Run an investigation to see links, email addresses, phone numbers, or UPI IDs found in saved cases.</p><button class="btn primary" data-page="investigate">Start an investigation</button></div>';return}
        var shared=values.filter(function(i){return i.cases.length>1});
        root.innerHTML='<div class="intel-grid"><div class="card list-card"><h2>Repeated clues</h2><p class="hint">The same exact detail appeared in more than one saved report.</p>'+(shared.length?shared.map(function(i){return '<div class="list-item"><span class="badge amber">'+esc(i.type)+'</span> <span class="indicator">'+esc(i.value)+'</span><div class="case-meta">Appears in '+i.cases.length+' cases · '+i.cases.map(function(c){return '<button class="btn small intelCase" data-id="'+esc(c.id)+'">Open '+esc(c.id)+'</button>'}).join(" ")+'</div></div>'}).join(""):'<p class="hint">No repeated details yet. Similar cases appear here automatically.</p>')+'</div><div class="card list-card"><h2>Details found in reports</h2><div class="intel-tools"><input type="text" id="intelSearch" placeholder="Search a link, email, phone, or UPI ID"><select id="intelType"><option value="">All detail types</option>'+Array.from(new Set(values.map(function(i){return i.type}))).map(function(t){return '<option>'+esc(t)+'</option>'}).join("")+'</select></div><div class="intel-list" id="indicatorResults">'+values.map(function(i){return '<div class="list-item intelRow" data-type="'+esc(i.type)+'" data-value="'+esc(i.value.toLowerCase())+'"><span class="badge blue">'+esc(i.type)+'</span> <span class="indicator">'+esc(i.value)+'</span><div class="case-meta">In '+i.cases.length+' saved case(s)</div></div>'}).join("")+'</div></div></div>';
        root.querySelectorAll(".intelCase").forEach(function(btn){btn.addEventListener("click",function(){selectedId=btn.dataset.id;navigate("report")})});
        function filter(){var q=document.getElementById("intelSearch").value.toLowerCase(),t=document.getElementById("intelType").value;root.querySelectorAll(".intelRow").forEach(function(row){row.style.display=(!q||row.dataset.value.includes(q)||row.dataset.type.toLowerCase().includes(q))&&(!t||row.dataset.type===t)?"block":"none"})}document.getElementById("intelSearch").addEventListener("input",filter);document.getElementById("intelType").addEventListener("change",filter);
      }
      document.getElementById("evidenceFile").addEventListener("change",function(){var f=this.files[0];document.getElementById("fileHint").textContent=f?f.name+" · "+(f.size/1024).toFixed(1)+" KB · local metadata only until submitted":"Text and EML files can be read locally. Other files are recorded by name and metadata only; no file is uploaded.";if(f&&f.size>10*1024*1024){this.value="";document.getElementById("fileHint").textContent="File exceeds the 10 MB size limit.";toast("Files must be 10 MB or smaller.")}});
      document.getElementById("qrImage").addEventListener("change",async function(){var file=this.files[0];if(!file)return;if(file.size>10*1024*1024){this.value="";toast("Images must be 10 MB or smaller.");return}var hint=this.parentElement.querySelector(".hint");hint.textContent=file.name+" · "+(file.size/1024).toFixed(1)+" KB · checking for QR locally…";if(!("BarcodeDetector" in window)||!window.createImageBitmap){hint.textContent=file.name+" selected. This browser cannot decode QR automatically; paste the visible text or URL.";return}try{var detector=new BarcodeDetector({formats:["qr_code"]}),bitmap=await createImageBitmap(file),codes=await detector.detect(bitmap);bitmap.close();if(codes.length){document.getElementById("qrPayload").value=codes[0].rawValue;document.getElementById("qrPayload").dispatchEvent(new Event("input"));hint.textContent="QR code decoded in this browser. Review the detected text before submitting."}else hint.textContent="No QR code detected. Paste any visible URL or text manually."}catch(err){hint.textContent="Could not decode automatically. Paste any visible URL or text manually."}});
      var sourceExamples={
        text:{field:"content",value:"URGENT: Your SBI account KYC is pending. Complete verification within 2 hours or the account may be restricted. Reply with the OTP from your SMS or verify at https://sbi-kyc-check.test/secure"},
        url:{field:"urlEvidence",value:"https://bit.ly/account-review-placeholder-2026"},
        email:{field:"emailHeaders",value:"From: alerts@bank-notice.test\nReply-To: verifydesk@outside-mail.test\nSubject: Action required: complete KYC by 6 PM\nAuthentication-Results: spf=fail; dkim=fail\n\nDear customer, your SBI KYC review is pending. Complete it by 6 PM to avoid service restrictions. Verify at https://bit.ly/account-review-placeholder-2026"},
        qr:{field:"qrPayload",value:"https://parcel-refund.test/claim?upi=refunddesk@okaxis"},
        payment:{field:"paymentRef",value:"UPI ID: refund.help@okaxis\n\nA caller said a ₹4,999 refund is waiting. They asked me to approve a collect request and enter my UPI PIN to receive it."}
      };
      document.querySelectorAll(".example-fill").forEach(function(button){button.addEventListener("click",function(){var example=sourceExamples[button.dataset.fill];if(!example)return;var field=document.getElementById(example.field);field.value=example.value;field.dispatchEvent(new Event("input"));toast("Synthetic example loaded. The .test addresses are placeholders.")})});
      document.getElementById("qrPayload").addEventListener("input",function(){var context=document.getElementById("userContext");if(this.value&&this.value.includes("parcel-refund.test")&&!context.value)context.value="The WhatsApp message says: Scan the QR to receive a parcel refund and enter your UPI PIN."});
      document.getElementById("checkForm").addEventListener("submit",function(e){
        e.preventDefault();var text=document.getElementById("content").value.trim();
        var headers=activeSources.has("email")?document.getElementById("emailHeaders").value.trim():"",payment=activeSources.has("payment")?document.getElementById("paymentRef").value.trim():"",qr=activeSources.has("qr")?document.getElementById("qrPayload").value.trim():"",url=activeSources.has("url")?document.getElementById("urlEvidence").value.trim():"";
        var file=activeSources.has("file")?document.getElementById("evidenceFile").files[0]:null,emailFile=activeSources.has("email")?document.getElementById("emailFile").files[0]:null,qrFile=activeSources.has("qr")?document.getElementById("qrImage").files[0]:null;
        var includeText=activeSources.has("text")?text:"";
        var context=document.getElementById("userContext").value.trim(),interacted=false;
        var base=[includeText, url&&"WEBSITE / PAYMENT LINK:\n"+url,headers&&"EMAIL DETAILS:\n"+headers,payment&&"PAYMENT DETAILS:\n"+payment,qr&&"QR / SCREENSHOT TEXT:\n"+qr].filter(Boolean).join("\n\n");
        if(!base&&!file&&!emailFile&&!qrFile){toast("Add evidence in at least one selected source module.");return}
        var labels={text:"Text & Messages",url:"Website / Payment Link",email:"Email & Headers",qr:"Screenshot / QR Code",file:"Document / File",payment:"UPI / Phone / Payment"};var sources=Array.from(activeSources).filter(function(key){return key==="text"?!!includeText:key==="url"?!!url:key==="email"?!!(headers||emailFile):key==="qr"?!!(qr||qrFile):key==="file"?!!file:!!payment}).map(function(key){return labels[key]});
        var attachments=[file,emailFile,qrFile].filter(Boolean);if(attachments.some(function(f){return f.size>10*1024*1024})){toast("Files must be 10 MB or smaller.");return}
        function finish(fileText){var combined=[base,fileText&&"ATTACHMENT TEXT:\n"+fileText,context&&"ADDITIONAL CONTEXT:\n"+context].filter(Boolean).join("\n\n");attachments.forEach(function(f){if(!(/\.(txt|eml)$/i).test(f.name))combined+=(combined?"\n\n":"")+"Attachment file: "+f.name+" ("+f.type+", "+f.size+" bytes; metadata only)"});if(!combined){toast("The selected evidence could not be read.");return}var typeMap={"Text & Messages":"Message","Website / Payment Link":"URL","Email & Headers":"Email","Screenshot / QR Code":"Image / QR","Document / File":"Document / File","UPI / Phone / Payment":"Payment / UPI"},kind=sources.length===1?(typeMap[sources[0]]||"Message"):"Multi-source investigation";document.getElementById("kind").value=kind;var platform=document.getElementById("source").value||(sources.length===1?sources[0]:sources.join(" + ")||"Manual entry");analyze(combined,kind,platform,document.getElementById("sender").value.trim(),document.getElementById("organization").value.trim(),false,{sources:sources,file:attachments[0]?{name:attachments[0].name,type:attachments[0].type,size:attachments[0].size}:null,context:context,interacted:interacted})}
        var textFiles=attachments.filter(function(f){return /\.(txt|eml)$/i.test(f.name)});function readTextFiles(index,parts){if(index>=textFiles.length){finish(parts.join("\n\n"));return}var reader=new FileReader();reader.onload=function(){parts.push(String(reader.result||""));readTextFiles(index+1,parts)};reader.onerror=function(){readTextFiles(index+1,parts)};reader.readAsText(textFiles[index])}readTextFiles(0,[]);
      });
      var incidentOptions=[
        ["onlyReceived","I only received it; I did not interact",[["Have you blocked the sender?",["Yes","No"]],["Did you report it in the app?",["Yes","No"]],["Did anyone else receive it?",["Yes","No","Not sure"]]]],
        ["clicked","I clicked a link",[["Did you enter a password or other details?",["No","Password","Bank/payment details","Not sure"]],["Did you download a file?",["No","Yes","Not sure"]],["Did the page ask you to pay or scan a QR?",["No","Yes","Not sure"]]]],
        ["password","I entered a password",[["Which account was it for?",["Email","Bank/payment","Social media","Other"]],["Did you reuse that password?",["No","Yes","Not sure"]],["Can you still sign in?",["Yes","No","Not sure"]]]],
        ["otp","I shared an OTP or PIN",[["Which service was the code for?",["Bank/payment","Email","Social media","Other / not sure"]],["Did you share a UPI or ATM PIN?",["No","Yes","Not sure"]],["Have you noticed an unfamiliar sign-in or transaction?",["No","Yes","Not checked"]]]],
        ["file","I downloaded or opened a file",[["Did you open the file?",["No","Yes","Not sure"]],["Was an app installed?",["No","Yes","Not sure"]],["Is the device behaving unusually?",["No","Yes","Not sure"]]]],
        ["app","I installed an APK or remote support app",[["Is it still installed?",["Yes","No","Not sure"]],["Did you allow screen sharing or accessibility access?",["No","Yes","Not sure"]],["Did you use banking while it was installed?",["No","Yes","Not sure"]]]],
        ["financial","I shared banking, UPI, or card information",[["What type of details were shared?",["UPI","Card","Bank login","Other / not sure"]],["Have you contacted the bank?",["Yes","No"]],["Do you see an unfamiliar transaction?",["No","Yes","Not checked"]]]],
        ["money","I sent money or approved a payment",[["What is the payment status?",["Pending","Completed","Not sure"]],["Have you contacted your bank/payment app?",["Yes","No"]],["Do you have the transaction reference?",["Yes","No"]]]],
        ["account","I lost access to an account",[["Which account is affected?",["Email","Bank/payment","Social media","Other"]],["Have you started official recovery?",["Yes","No"]],["Can you access the recovery email or phone?",["Yes","No","Not sure"]]]],
        ["personal","I shared a personal ID or address",[["What was shared?",["ID document","Address/contact","Both","Not sure"]],["Was it sent to an unknown person/site?",["Yes","No","Not sure"]],["Have you seen signs of misuse?",["No","Yes","Not sure"]]]]
      ];
      var incidentRoot=document.getElementById("incidentChecks");
      incidentOptions.forEach(function(option){var wrap=document.createElement("div");wrap.className="incident-option";var check='<label class="checkrow"><input type="checkbox" value="'+option[0]+'">'+option[1]+'</label>';var questions=option[2].map(function(q,index){return '<label class="incident-question">'+q[0]+'<select data-question="'+index+'">'+q[1].map(function(answer){return '<option>'+esc(answer)+'</option>'}).join("")+'</select></label>'}).join("");wrap.innerHTML=check+'<div class="incident-followup" hidden>'+questions+'</div>';incidentRoot.appendChild(wrap)});
      incidentRoot.addEventListener("change",function(e){if(e.target.matches('input[type="checkbox"]')){var follow=e.target.closest(".incident-option").querySelector(".incident-followup");follow.hidden=!e.target.checked}});
      document.getElementById("planBtn").addEventListener("click",function(){
        var selected=Array.from(document.querySelectorAll("#incidentChecks input:checked")).map(function(el){return el.value});
        if(!selected.length){toast("Select what happened to see relevant next steps.");return}
        var answers={};document.querySelectorAll("#incidentChecks .incident-option").forEach(function(row){var box=row.querySelector('input[type="checkbox"]');if(box.checked)answers[box.value]=Array.from(row.querySelectorAll("select")).map(function(sel){return sel.value})});
        var steps=[];
        if(selected.includes("money")||selected.includes("financial")||(selected.includes("otp")&&answers.otp&&answers.otp[0]==="Bank/payment"))steps.push("CONTACT YOUR BANK NOW — Use its official app or the number on your card. Ask it to secure the account, review activity, and stop a pending payment if possible. If money was lost in India, call 1930 promptly.");
        if(selected.includes("onlyReceived"))steps.push("Do not reply, click, scan, pay, or share a code. Block the sender and report it in the app. Use Chakshu on Sanchar Saathi for a suspected fraud call, SMS, or WhatsApp.");
        if(selected.includes("clicked")){var a=answers.clicked||[];if(a[0]&&a[0]!=="No")steps.push("Treat details entered on the page as exposed. Change passwords from a trusted device and contact the affected service through its official channel.");if(a[1]==="Yes")steps.push("Do not open the downloaded file. If it was opened or installed, disconnect the device from banking and get help from a trusted technician.");if(a[2]==="Yes")steps.push("Do not pay or approve another request. Verify the claim using a trusted company contact.");if(a.every(function(x){return x==="No"}))steps.push("Close the page and do not revisit it. Monitor the account if you entered any details.")}
        if(selected.includes("password")){var a=answers.password||[];steps.push("Change the exposed password through the service’s official app or website, sign out unknown sessions, and turn on multi-factor authentication.");if(a[1]==="Yes")steps.push("Change that password anywhere it was reused, starting with email and financial accounts.");if(a[2]==="No")steps.push("Start the service’s official recovery process and secure its recovery email and phone.")}
        if(selected.includes("otp")){var a=answers.otp||[];if(a[1]==="Yes"||a[0]==="Bank/payment")steps.push("Never share another OTP or PIN. Ask the bank/service to review recent sign-ins, beneficiaries, and transactions.");else steps.push("Never share another OTP. Use the affected service’s official recovery page, review sessions, and sign out devices you do not recognize.");if(a[2]==="Yes")steps.push("Report the unfamiliar sign-in or transaction immediately and save the complaint reference.")}
        if(selected.includes("file")||selected.includes("app")){var a=answers.file||answers.app||[];if(a.includes("Yes")||selected.includes("app"))steps.push("Disconnect the device from the internet and do not use it for banking. Revoke remote access, accessibility, and screen sharing; get help from a trusted technician. Change important passwords using a different trusted device.");else steps.push("Do not open the file. Delete it without running it and keep the device software updated.")}
        if(selected.includes("financial"))steps.push("Ask your bank to block or replace exposed payment credentials and review recent activity. If a transaction looks unfamiliar, report it immediately.");
        if(selected.includes("money")){var a=answers.money||[];steps.push(a[0]==="Pending"?"Tell the bank/payment app that the transfer is pending and ask if it can be stopped. Save the transaction reference.":"Report the transfer to your bank/payment app immediately and request a complaint reference. If money was lost in India, call 1930 promptly.")}
        if(selected.includes("account"))steps.push("Recover the account only through the provider’s official page. Secure the recovery email and phone, sign out unknown sessions, and warn contacts about unexpected messages.");
        if(selected.includes("personal"))steps.push("Keep the original message and monitor for misuse. Contact the issuing organization through its official channel if an ID document was shared.");
        steps.push("Save the original message, sender, time, screenshots, and transaction references. Report using the official links on Safety Resources; never use contact details sent by the suspicious sender.");
        document.getElementById("planOutput").innerHTML='<div class="card plan"><h2>Your next steps</h2><ul class="action-list">'+steps.map(function(x){return '<li>'+esc(x)+'</li>'}).join("")+'</ul><p class="hint">This page gives guidance; it cannot block accounts or reverse payments.</p></div>';
      });
      updateCount();
      document.body.classList.remove("home");renderDashboard();syncSourceCards();
      if(!useLocalApi){document.getElementById("storageModeLabel").textContent="This browser only";document.getElementById("storageNote").textContent="Checks run in your browser. Saved cases stay in this browser only; no live threat feed is connected."}
      if(useLocalApi)fetch("/api/investigations").then(function(r){if(!r.ok)throw new Error("Could not read project database");return r.json()}).then(function(data){
        if(localChanges)return syncCasesToServer();
        var serverCases=Array.isArray(data.cases)?data.cases:[];
        if(serverCases.length){cases=serverCases;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(cases))}catch(e){}}
        else if(cases.length)return syncCasesToServer();
        updateCount();renderDashboard();
      }).catch(function(){toast("Could not connect to the project database. Start the server with run.bat.")});
    })();
  
