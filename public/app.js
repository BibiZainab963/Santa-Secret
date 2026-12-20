const $ = s => document.querySelector(s);
const state = { token: localStorage.getItem("ss_token"), user: null, groups: [], currentGroup: null };
const headers = () => ({ "Content-Type":"application/json", ...(state.token ? {Authorization:`Bearer ${state.token}`} : {}) });
async function api(url, options={}) {
  const res = await fetch("/api"+url, { ...options, headers:{...headers(), ...(options.headers||{})} });
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function toast(msg){ const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); }
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showModal(html){$("#modal-content").innerHTML=html;$("#modal").classList.remove("hidden");}
function closeModal(){$("#modal").classList.add("hidden");}
function showAuthError(msg){$("#auth-error").textContent=msg;}
function setAuthMode(mode){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.auth===mode));$("#login-form").classList.toggle("hidden",mode!=="login");$("#register-form").classList.toggle("hidden",mode!=="register");showAuthError("");}
document.querySelectorAll("[data-auth]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.auth)));
$("#register-btn").addEventListener("click",async()=>{
  try{const d=await api("/auth/register",{method:"POST",body:JSON.stringify({name:$("#reg-name").value,email:$("#reg-email").value,password:$("#reg-password").value,city:$("#reg-city").value})});saveSession(d);toast("Welcome to the celebration!");}
  catch(e){showAuthError(e.message);}
});
$("#login-btn").addEventListener("click",async()=>{
  try{const d=await api("/auth/login",{method:"POST",body:JSON.stringify({email:$("#login-email").value,password:$("#login-password").value})});saveSession(d);}
  catch(e){showAuthError(e.message);}
});
function saveSession(d){state.token=d.token;state.user=d.user;localStorage.setItem("ss_token",d.token);renderApp();}
$("#logout").addEventListener("click",()=>{localStorage.removeItem("ss_token");state.token=null;state.user=null;$("#app-view").classList.add("hidden");$("#auth-view").classList.remove("hidden");$("#nav").classList.add("hidden");$("#guest-nav").classList.remove("hidden");});
async function renderApp(){
  $("#auth-view").classList.add("hidden");$("#app-view").classList.remove("hidden");$("#nav").classList.remove("hidden");$("#guest-nav").classList.add("hidden");
  $("#welcome-title").textContent=`Hello, ${state.user.name.split(" ")[0]}.`;
  updateCountdown();
  try{const d=await api("/dashboard");state.groups=d.groups;renderDashboard(d);renderGroups();updateNoticeCount(d.unread);}
  catch(e){toast(e.message);}
}
function updateCountdown(){const now=new Date(), target=new Date(now.getFullYear(),11,25);if(now>target)target.setFullYear(target.getFullYear()+1);const days=Math.ceil((target-now)/86400000);$("#countdown").textContent=`${days} ${days===1?"day":"days"} to go`;}
function groupCard(g){return `<article class="group-card" data-open-group="${g.id}"><div class="group-card-top"><div class="group-emoji">🎄</div><span class="status-pill ${g.status==="drawn"?"drawn":""}">${g.status==="drawn"?"Draw complete":"Open for friends"}</span></div><h3>${esc(g.name)}</h3><p>${esc(g.description||"A little group, a lot of Christmas joy.")}</p><div class="group-meta"><span>👥 ${g.members.length} members</span><span>🎁 ₹${g.budgetMin}–₹${g.budgetMax}</span></div></article>`;}
function renderDashboard(d){$("#stat-groups").textContent=d.groups.length;$("#stat-draws").textContent=d.groups.filter(g=>g.status==="drawn").length;$("#stat-notices").textContent=d.unread;$("#dashboard-groups").innerHTML=d.groups.length?d.groups.slice(0,4).map(groupCard).join(""):'<div class="empty-state">No groups yet. Create one and invite your favourite people.</div>';$("#notification-list").innerHTML=d.notifications.length?d.notifications.map(n=>noticeCard(n)).join(""):'<div class="empty-state">No notifications just yet.</div>';bindGroupCards();bindNoticeButtons();}
function renderGroups(){$("#all-groups").innerHTML=state.groups.length?state.groups.map(groupCard).join(""):'<div class="empty-state">Your Christmas circle starts here. Create a group or join with an invite code.</div>';bindGroupCards();}
function bindGroupCards(){document.querySelectorAll("[data-open-group]").forEach(el=>el.addEventListener("click",()=>openGroup(el.dataset.openGroup)));}
function updateNoticeCount(n){$("#notice-count").textContent=n?`(${n})`:"";}
function noticeCard(n){return `<div class="notice-item"><div><strong>${esc(n.title)}</strong><small>${esc(n.body)} · ${new Date(n.createdAt).toLocaleString()}</small></div>${n.read?"":`<button class="text-button" data-read="${n.id}">Mark read</button>`}</div>`;}
function bindNoticeButtons(){document.querySelectorAll("[data-read]").forEach(b=>b.addEventListener("click",async()=>{try{await api(`/notifications/${b.dataset.read}/read`,{method:"POST"});await renderApp();}catch(e){toast(e.message);}}));}
function switchView(view){document.querySelectorAll(".view-panel").forEach(p=>p.classList.add("hidden"));const el=$(`#view-${view}`);if(el)el.classList.remove("hidden");}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{switchView(b.dataset.view);if(b.dataset.view==="wishlist")loadWishlist();if(b.dataset.view==="notifications")refreshNotifications();}));
async function refreshNotifications(){const d=await api("/dashboard");$("#notification-list").innerHTML=d.notifications.length?d.notifications.map(noticeCard).join(""):'<div class="empty-state">No notifications just yet.</div>';bindNoticeButtons();updateNoticeCount(d.unread);}
document.addEventListener("click",e=>{const a=e.target.closest("[data-action]");if(!a)return;if(a.dataset.action==="create-group")createGroupModal();if(a.dataset.action==="join-group")joinGroupModal();});
function createGroupModal(){showModal(`<div class="card-kicker">BRING YOUR PEOPLE TOGETHER</div><h2>Create a Secret Santa group</h2><label>Group name<input id="new-group-name" placeholder="e.g. CSE Christmas Party"></label><label>A short description<input id="new-group-desc" placeholder="A little note for your group"></label><div class="form-row"><label>Minimum budget (₹)<input id="new-min" type="number" min="0" value="300"></label><label>Maximum budget (₹)<input id="new-max" type="number" min="0" value="1000"></label></div><label>Gift exchange date<input id="new-date" type="date"></label><button id="create-submit" class="button button-primary full">Create group ✦</button>`);$("#create-submit").onclick=async()=>{try{await api("/groups",{method:"POST",body:JSON.stringify({name:$("#new-group-name").value,description:$("#new-group-desc").value,budgetMin:$("#new-min").value,budgetMax:$("#new-max").value,exchangeDate:$("#new-date").value})});closeModal();await renderApp();switchView("groups");toast("Your group has been created!");}catch(e){toast(e.message);}};}
function joinGroupModal(){showModal(`<div class="card-kicker">YOU'RE INVITED</div><h2>Join a group</h2><p class="muted">Ask your friend for the group's six-character invite code.</p><label>Invite code<input id="join-code" maxlength="6" placeholder="e.g. XMAS26"></label><button id="join-submit" class="button button-primary full">Join the celebration</button>`);$("#join-submit").onclick=async()=>{try{await api("/groups/join",{method:"POST",body:JSON.stringify({inviteCode:$("#join-code").value})});closeModal();await renderApp();switchView("groups");toast("You joined the group!");}catch(e){toast(e.message);}};}
async function openGroup(groupId){try{const d=await api(`/groups/${groupId}`);state.currentGroup=d.group;renderGroupDetail(d);document.querySelectorAll(".view-panel").forEach(p=>p.classList.add("hidden"));$("#group-detail").classList.remove("hidden");}catch(e){toast(e.message);}}
function renderGroupDetail(d){const g=d.group;const isCreator=d.isCreator;$("#group-detail").innerHTML=`<button class="text-button" id="back-groups">← Back to groups</button><div class="detail-hero"><div class="card-kicker" style="color:#e8c983">YOUR CHRISTMAS CIRCLE</div><h2>${esc(g.name)}</h2><p>${esc(g.description||"A little group, a lot of Christmas joy.")}</p><div class="detail-actions"><button class="button button-outline" id="copy-invite">Invite code: ${g.inviteCode}</button>${d.canDraw?'<button class="button button-primary" id="run-draw">Start Draw 🎁</button>':""}</div><small>Budget ₹${g.budgetMin}–₹${g.budgetMax} · ${g.members.length} members · ${g.status==="drawn"?"Draw complete":"Waiting for draw"}</small></div><div class="detail-block"><h3>Everyone in the group</h3>${g.members.map(m=>`<div class="member-row"><span>${esc(m.user.name)} ${m.user.id===g.createdBy?"· Organizer":""}</span><span>${esc(m.user.city||"")}</span></div>`).join("")}</div><div class="detail-block"><h3>Your Secret Santa surprise</h3><p class="muted">Only you can see the person assigned to you. The organizer cannot view everybody's matches.</p><div id="assignment-area">${g.status==="drawn"?'<button id="reveal-btn" class="button button-primary">Reveal my Secret Santa ✨</button>':'<p class="muted">Your assignment will appear after the organizer starts the draw.</p>'}</div></div><div class="detail-block"><h3>Your gift progress</h3><label>Gift status<select id="gift-status"><option>Not started</option><option>Gift selected</option><option>Purchased</option><option>Shipped</option><option>Delivered</option></select></label><label>Private note <input id="gift-note" placeholder="Optional reminder for yourself"></label><button id="save-tracking" class="button button-outline">Save my progress</button></div><div class="detail-block"><h3>Send an anonymous note</h3><p class="muted">After the draw, send a little hint or question to your recipient without revealing who you are.</p><label>Your message<textarea id="anon-message" rows="3" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:8px" placeholder="What kind of gift would make you smile?"></textarea></label><button id="send-message" class="button button-outline">Send anonymous note</button><div id="received-messages"></div></div><div class="detail-block"><h3>Your recipient's wishlist</h3><p class="muted">Visible only after your private assignment is ready.</p><div id="recipient-wishlist"><button id="load-recipient-wishlist" class="button button-outline">View wishlist</button></div></div>`;
$("#back-groups").onclick=()=>{switchView("groups");$("#group-detail").classList.add("hidden");};
$("#copy-invite").onclick=()=>{navigator.clipboard?.writeText(g.inviteCode);toast(`Invite code: ${g.inviteCode}`);};
if($("#run-draw"))$("#run-draw").onclick=async()=>{if(!confirm("Start the draw now? New members cannot join after this, and assignments cannot be changed from this demo."))return;try{await api(`/groups/${g.id}/draw`,{method:"POST"});toast("The draw is complete!");await openGroup(g.id);await renderApp();}catch(e){toast(e.message);}};
if($("#reveal-btn"))$("#reveal-btn").onclick=async()=>{try{const a=await api(`/groups/${g.id}/my-assignment`);$("#assignment-area").innerHTML=`<div class="reveal-box revealed"><div class="reveal-gift">🎁</div><small class="card-kicker">YOUR SECRET SANTA RECIPIENT</small><div class="reveal-name">${esc(a.recipient.name)}</div><p class="muted">${esc(a.recipient.city||"")}</p><small>Shhh… keep it a surprise!</small></div>`;}catch(e){toast(e.message);}};
$("#save-tracking").onclick=async()=>{try{await api(`/groups/${g.id}/tracking`,{method:"POST",body:JSON.stringify({status:$("#gift-status").value,note:$("#gift-note").value})});toast("Gift progress saved.");}catch(e){toast(e.message);}};
$("#send-message").onclick=async()=>{try{const d=await api(`/groups/${g.id}/messages`,{method:"POST",body:JSON.stringify({body:$("#anon-message").value})});$("#anon-message").value="";toast(d.message);}catch(e){toast(e.message);}};
$("#load-recipient-wishlist").onclick=async()=>{try{const d=await api(`/groups/${g.id}/my-recipient-wishlist`);$("#recipient-wishlist").innerHTML=d.wishlist.length?d.wishlist.map(w=>`<div class="member-row"><span><strong>${esc(w.title)}</strong><br><small>${esc(w.category)} · ${esc(w.note)}</small></span>${w.link?`<a target="_blank" rel="noopener noreferrer" href="${esc(w.link)}">Open gift link ↗</a>`:`<a target="_blank" rel="noopener noreferrer" href="https://www.amazon.in/s?k=${encodeURIComponent(w.title)}">Find on Amazon ↗</a>`}</div>`).join(""):'<p class="muted">Your recipient has not added wishlist ideas yet.</p>';}catch(e){toast(e.message);}};
loadTracking(g.id);loadMessages(g.id);
}
async function loadTracking(gid){try{const d=await api(`/groups/${gid}/tracking`);if($("#gift-status"))$("#gift-status").value=d.tracking.status;if($("#gift-note"))$("#gift-note").value=d.tracking.note||"";}catch{}}
async function loadMessages(gid){try{const d=await api(`/groups/${gid}/messages`);if($("#received-messages")&&d.messages.length)$("#received-messages").innerHTML='<h4>Anonymous notes for you</h4>'+d.messages.map(m=>`<p class="notice-item">${esc(m.body)}</p>`).join("");}catch{}}
async function loadWishlist(){const sel=$("#wishlist-group");sel.innerHTML=state.groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("");if(!state.groups.length){$("#wishlist-items").innerHTML='<div class="empty-state">Create or join a group before adding wishlist ideas.</div>';return;}await refreshWishlist();}
$("#wishlist-group").addEventListener("change",refreshWishlist);
async function refreshWishlist(){const gid=$("#wishlist-group").value;if(!gid)return;try{const d=await api(`/groups/${gid}/wishlist`);$("#wishlist-items").innerHTML=d.wishlist.length?d.wishlist.map(w=>`<div class="wish-item"><div><strong>${esc(w.title)}</strong><small>${esc(w.category)} · ${esc(w.note)}</small></div><button class="text-button" data-delete-wish="${w.id}">Remove</button></div>`).join(""):'<div class="empty-state">Your wishlist is waiting for its first idea.</div>';document.querySelectorAll("[data-delete-wish]").forEach(b=>b.onclick=async()=>{await api(`/groups/${gid}/wishlist/${b.dataset.deleteWish}`,{method:"DELETE"});refreshWishlist();});}catch(e){toast(e.message);}}
$("#add-wish").onclick=async()=>{const gid=$("#wishlist-group").value;if(!gid)return toast("Choose a group first.");try{await api(`/groups/${gid}/wishlist`,{method:"POST",body:JSON.stringify({title:$("#wish-title").value,category:$("#wish-category").value,note:$("#wish-note").value,link:$("#wish-link").value})});$("#wish-title").value=$("#wish-note").value=$("#wish-link").value="";await refreshWishlist();toast("Added to your wishlist!");}catch(e){toast(e.message);}};
document.querySelectorAll("[data-close]").forEach(x=>x.addEventListener("click",closeModal));
(async()=>{if(state.token){try{const d=await api("/me");state.user=d.user;await renderApp();}catch{localStorage.removeItem("ss_token");state.token=null;}}})();


// Individual gifting and the rotating 10-slot mystery-gift demo.
async function loadDirectGifts(){
  try{const d=await api("/direct-gifts");const host=$("#my-gifts");host.innerHTML=d.gifts.length?d.gifts.map(g=>`<div class="gift-plan"><strong>🎁 ${esc(g.title)}</strong><div class="muted">For ${esc(g.recipientName)}${g.recipientEmail?` · ${esc(g.recipientEmail)}`:""}</div><p>${esc(g.note||"")}</p>${g.link?`<a href="${esc(g.link)}" target="_blank" rel="noopener">Open gift link ↗</a>`:""}</div>`).join(""):'<div class="empty-state">Your personal gift plans will appear here.</div>';}catch(e){toast(e.message);}
}
$("#send-direct-gift").addEventListener("click",async()=>{
  try{await api("/direct-gifts",{method:"POST",body:JSON.stringify({recipientName:$("#direct-name").value,recipientEmail:$("#direct-email").value,title:$("#direct-title").value,note:$("#direct-note").value,link:$("#direct-link").value})});["#direct-name","#direct-email","#direct-title","#direct-note","#direct-link"].forEach(id=>$(id).value="");await loadDirectGifts();toast("Your personal gift plan is saved!");}catch(e){toast(e.message);}
});
$("#amazon-open").addEventListener("click",()=>{const q=$("#amazon-search").value.trim();if(!q)return toast("Enter a gift idea first.");window.open("https://www.amazon.in/s?k="+encodeURIComponent(q),"_blank","noopener,noreferrer");});
async function loadMysteryGifts(){
 try{
  const d=await api("/mystery-gifts");
  const gate=$("#mystery-gate"), confirmBtn=$("#confirm-amazon-order"), gateText=$("#mystery-gate-text");
  $("#admin-vault").classList.toggle("hidden",!d.admin);
  $("#vault-status").textContent=d.admin?"You are the project owner. Only this account can manage mystery gifts.":"";
  $("#save-vault").classList.toggle("hidden",!d.admin);
  if(d.claim){
    gateText.textContent="Your one mystery gift has already been selected. Your clue is shown below.";
    confirmBtn.classList.add("hidden");
    $("#mystery-slots").innerHTML=`<div class="detail-block"><h3>SECRET SANTA ${d.claim.slot}</h3><p class="mystery-clue">${esc(d.claim.clue)}</p><p class="tiny-label">One selection per account. The gift identity stays secret.</p></div>`;
  } else if(d.orderConfirmed){
    gateText.textContent="Amazon purchase confirmation recorded. Choose one of the 10 secret slots. This demo cannot independently verify the Amazon order.";
    confirmBtn.classList.add("hidden");
    $("#mystery-slots").innerHTML=d.slots.map(x=>`<button class="mystery-tile" data-mystery="${x.slot}">🎁<span>SECRET SANTA ${x.slot}</span></button>`).join("");
    document.querySelectorAll("[data-mystery]").forEach(b=>b.onclick=async()=>{
      if(!confirm("Choose this mystery gift? You can choose only once."))return;
      try{const picked=await api("/mystery-gifts/claim",{method:"POST",body:JSON.stringify({slot:Number(b.dataset.mystery)})});toast("Your mystery clue is unlocked!");await loadMysteryGifts();}
      catch(e){toast(e.message);}
    });
  } else {
    gateText.textContent="Mystery gifts are locked until you confirm that you completed your Amazon order.";
    confirmBtn.classList.remove("hidden");
    $("#mystery-slots").innerHTML='<div class="empty-state">Complete your Amazon purchase first, then confirm to unlock the 10 mystery slots.</div>';
  }
  confirmBtn.onclick=async()=>{
    if(!confirm("Please confirm that you completed your purchase on Amazon. This demo cannot verify Amazon orders."))return;
    try{await api("/mystery-gifts/confirm-order",{method:"POST"});toast("Mystery gifts unlocked!");await loadMysteryGifts();}
    catch(e){toast(e.message);}
  };
 }catch(e){toast(e.message);}
}
$("#save-vault").addEventListener("click",async()=>{try{const d=await api("/mystery-gifts",{method:"POST",body:JSON.stringify({number:$("#vault-number").value,name:$("#vault-name").value,clue:$("#vault-clue").value})});toast(d.message);$("#vault-name").value=$("#vault-clue").value="";await loadMysteryGifts();}catch(e){toast(e.message);}});
document.querySelectorAll('[data-view="gifts"]').forEach(b=>b.addEventListener("click",loadDirectGifts));
document.querySelectorAll('[data-view="surprise"]').forEach(b=>b.addEventListener("click",loadMysteryGifts));
