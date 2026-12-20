require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "local-development-secret-change-me";
const DB_FILE = path.join(__dirname, "data", "db.json");

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));
app.use(express.static(path.join(__dirname, "public")));

function loadDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return { users: [], groups: [], notifications: [], messages: [], directGifts: [], mysteryGifts: [] }; }
}
let db = loadDB();
function saveDB() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
const id = () => require("crypto").randomUUID();
const cleanUser = u => ({ id: u.id, name: u.name, email: u.email, city: u.city || "", avatar: u.avatar || "" });
const tokenFor = u => jwt.sign({ sub: u.id }, JWT_SECRET, { expiresIn: "7d" });

function auth(req, res, next) {
  const raw = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!raw) return res.status(401).json({ error: "Please sign in first." });
  try {
    const payload = jwt.verify(raw, JWT_SECRET);
    req.user = db.users.find(u => u.id === payload.sub);
    if (!req.user) return res.status(401).json({ error: "Account not found." });
    next();
  } catch { return res.status(401).json({ error: "Your session expired. Please sign in again." }); }
}
function groupForUser(groupId, userId) {
  const g = db.groups.find(x => x.id === groupId);
  if (!g || !g.members.some(m => m.userId === userId)) return null;
  return g;
}
function notify(userId, title, body, groupId) {
  db.notifications.unshift({ id: id(), userId, title, body, groupId: groupId || null, read: false, createdAt: new Date().toISOString() });
}
function publicGroup(g) {
  return {
    id: g.id, name: g.name, description: g.description, budgetMin: g.budgetMin,
    budgetMax: g.budgetMax, exchangeDate: g.exchangeDate, inviteCode: g.inviteCode,
    createdBy: g.createdBy, members: g.members.map(m => ({ user: cleanUser(db.users.find(u => u.id === m.userId) || { id:m.userId, name:"Former member", email:"" }), joinedAt:m.joinedAt })),
    status: g.status, createdAt: g.createdAt
  };
}

app.get("/api/health", (_, res) => res.json({ status: "ok", app: "Secret Santa, Sorted" }));

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, city } = req.body || {};
  if (!name || !email || !password || password.length < 8) return res.status(400).json({ error: "Enter your name, email and a password with at least 8 characters." });
  const normalized = String(email).trim().toLowerCase();
  if (db.users.some(u => u.email === normalized)) return res.status(409).json({ error: "An account with this email already exists." });
  const user = { id: id(), name: String(name).trim().slice(0,60), email: normalized, passwordHash: await bcrypt.hash(password, 12), city: String(city || "").trim().slice(0,60), createdAt: new Date().toISOString() };
  db.users.push(user); if (!db.projectAdminId) db.projectAdminId = user.id; db.directGifts ||= []; db.mysteryGifts ||= []; saveDB();
  res.status(201).json({ token: tokenFor(user), user: cleanUser(user) });
});
app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const user = db.users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(String(req.body?.password || ""), user.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
  res.json({ token: tokenFor(user), user: cleanUser(user) });
});
app.get("/api/me", auth, (req,res) => res.json({ user: cleanUser(req.user) }));

app.get("/api/dashboard", auth, (req,res) => {
  const groups = db.groups.filter(g => g.members.some(m => m.userId === req.user.id)).map(publicGroup);
  const notifications = db.notifications.filter(n => n.userId === req.user.id).slice(0,12);
  res.json({ groups, notifications, unread: notifications.filter(n => !n.read).length });
});
app.post("/api/groups", auth, (req,res) => {
  const { name, description, budgetMin, budgetMax, exchangeDate } = req.body || {};
  const min = Number(budgetMin), max = Number(budgetMax);
  if (!name || !Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) return res.status(400).json({ error: "Enter a group name and a valid budget range." });
  const g = { id:id(), name:String(name).trim().slice(0,80), description:String(description||"").trim().slice(0,240), budgetMin:min, budgetMax:max, exchangeDate:exchangeDate || "", inviteCode:Math.random().toString(36).slice(2,8).toUpperCase(), createdBy:req.user.id, members:[{userId:req.user.id, joinedAt:new Date().toISOString()}], status:"open", assignments:null, createdAt:new Date().toISOString() };
  db.groups.push(g); notify(req.user.id, "Your group is ready", `${g.name} has been created. Invite your friends!`, g.id); saveDB();
  res.status(201).json({ group:publicGroup(g) });
});
app.post("/api/groups/join", auth, (req,res) => {
  const code = String(req.body?.inviteCode || "").trim().toUpperCase();
  const g = db.groups.find(x => x.inviteCode === code);
  if (!g) return res.status(404).json({ error: "That invite code was not found." });
  if (g.members.some(m => m.userId === req.user.id)) return res.status(409).json({ error: "You are already in this group." });
  if (g.status !== "open") return res.status(400).json({ error: "This group has already started its Secret Santa draw." });
  g.members.push({ userId:req.user.id, joinedAt:new Date().toISOString() });
  g.members.forEach(m => { if (m.userId !== req.user.id) notify(m.userId, "A new friend joined", `${req.user.name} joined ${g.name}.`, g.id); });
  notify(req.user.id, "Welcome to the group", `You joined ${g.name}. Add your wishlist before the draw.`, g.id);
  saveDB(); res.json({ group:publicGroup(g) });
});
app.get("/api/groups/:id", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({ error: "Group not found." });
  res.json({ group:publicGroup(g), isCreator:g.createdBy===req.user.id, canDraw:g.createdBy===req.user.id && g.status==="open" && g.members.length>=2 });
});
app.post("/api/groups/:id/draw", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({ error: "Group not found." });
  if (g.createdBy !== req.user.id) return res.status(403).json({ error: "Only the group creator can start the draw." });
  if (g.status !== "open") return res.status(409).json({ error: "The draw has already happened." });
  if (g.members.length < 2) return res.status(400).json({ error: "Add at least 2 members before drawing." });
  // Fisher-Yates shuffle with retry until nobody is assigned to themselves.
  const people = g.members.map(m => m.userId);
  let shuffled = [];
  for (let attempt=0; attempt<1000; attempt++) {
    shuffled = [...people];
    for (let i=shuffled.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]; }
    if (people.every((p,i)=>p!==shuffled[i])) break;
  }
  if (people.some((p,i)=>p===shuffled[i])) return res.status(500).json({ error: "Could not create a valid draw. Please try again." });
  g.assignments = {};
  people.forEach((giver,i) => { g.assignments[giver] = shuffled[i]; notify(giver, "Your Secret Santa is ready!", `Open ${g.name} to reveal your private assignment.`, g.id); });
  g.status = "drawn"; saveDB();
  res.json({ message:"The Secret Santa draw is complete. Each member can reveal only their own recipient." });
});
app.get("/api/groups/:id/my-assignment", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g || g.status !== "drawn" || !g.assignments) return res.status(404).json({ error:"Your assignment is not available yet." });
  const recipientId = g.assignments[req.user.id];
  const recipient = db.users.find(u => u.id === recipientId);
  if (!recipient) return res.status(404).json({ error:"Recipient account not found." });
  res.json({ recipient: { name:recipient.name, city:recipient.city }, revealed:true });
});

app.get("/api/groups/:id/wishlist", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({ error:"Group not found." });
  const list = g.wishlists?.[req.user.id] || [];
  res.json({ wishlist:list });
});
app.post("/api/groups/:id/wishlist", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({ error:"Group not found." });
  const { title, category, note, link } = req.body || {};
  if (!title) return res.status(400).json({ error:"Add a gift idea name." });
  g.wishlists ||= {}; g.wishlists[req.user.id] ||= [];
  g.wishlists[req.user.id].push({ id:id(), title:String(title).slice(0,100), category:String(category||"Other").slice(0,40), note:String(note||"").slice(0,240), link:String(link||"").slice(0,500) });
  saveDB(); res.status(201).json({ wishlist:g.wishlists[req.user.id] });
});
app.delete("/api/groups/:id/wishlist/:itemId", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({ error:"Group not found." });
  g.wishlists ||= {}; g.wishlists[req.user.id] = (g.wishlists[req.user.id]||[]).filter(x=>x.id!==req.params.itemId);
  saveDB(); res.json({ wishlist:g.wishlists[req.user.id] });
});
app.get("/api/groups/:id/my-recipient-wishlist", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g || g.status!=="drawn" || !g.assignments) return res.status(404).json({error:"Your assignment is not ready."});
  const recipientId = g.assignments[req.user.id];
  res.json({ wishlist:g.wishlists?.[recipientId] || [] });
});
app.get("/api/groups/:id/tracking", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({error:"Group not found."});
  const t = g.tracking?.[req.user.id] || {status:"Not started", note:""};
  res.json({ tracking:t });
});
app.post("/api/groups/:id/tracking", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({error:"Group not found."});
  const allowed = ["Not started","Gift selected","Purchased","Shipped","Delivered"];
  const status = String(req.body?.status||"");
  if (!allowed.includes(status)) return res.status(400).json({error:"Choose a valid gift status."});
  g.tracking ||= {}; g.tracking[req.user.id] = {status, note:String(req.body?.note||"").slice(0,180), updatedAt:new Date().toISOString()};
  saveDB(); res.json({tracking:g.tracking[req.user.id]});
});
app.post("/api/groups/:id/messages", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g || g.status!=="drawn" || !g.assignments) return res.status(400).json({error:"Messages are available after the draw."});
  const recipientId = g.assignments[req.user.id];
  const body = String(req.body?.body||"").trim().slice(0,500);
  if (!body) return res.status(400).json({error:"Write a message first."});
  db.messages.push({id:id(), groupId:g.id, fromUserId:req.user.id, toUserId:recipientId, body, createdAt:new Date().toISOString()});
  notify(recipientId,"A Secret Santa note arrived","Your Secret Santa sent you an anonymous note.",g.id);
  saveDB(); res.status(201).json({message:"Your anonymous note was sent."});
});
app.get("/api/groups/:id/messages", auth, (req,res) => {
  const g = groupForUser(req.params.id, req.user.id);
  if (!g) return res.status(404).json({error:"Group not found."});
  const items = db.messages.filter(m=>m.groupId===g.id && m.toUserId===req.user.id).map(m=>({id:m.id,body:m.body,createdAt:m.createdAt}));
  res.json({messages:items});
});
app.post("/api/notifications/:id/read", auth, (req,res) => {
  const n = db.notifications.find(x=>x.id===req.params.id && x.userId===req.user.id);
  if (!n) return res.status(404).json({error:"Notification not found."});
  n.read=true; saveDB(); res.json({ok:true});
});


// Individual gift plans: users can send a personal gift note/link to a friend.
app.get("/api/direct-gifts", auth, (req,res) => {
  const items=(db.directGifts||[]).filter(x=>x.senderId===req.user.id).map(({id,recipientName,recipientEmail,title,note,link,createdAt})=>({id,recipientName,recipientEmail,title,note,link,createdAt}));
  res.json({gifts:items});
});
app.post("/api/direct-gifts", auth, (req,res) => {
  const recipientName=String(req.body?.recipientName||"").trim().slice(0,80);
  const title=String(req.body?.title||"").trim().slice(0,120);
  const note=String(req.body?.note||"").trim().slice(0,500);
  const recipientEmail=String(req.body?.recipientEmail||"").trim().slice(0,160);
  const link=String(req.body?.link||"").trim().slice(0,500);
  if(!recipientName||!title) return res.status(400).json({error:"Enter your friend's name and gift name."});
  if(link && !/^https?:\/\//i.test(link)) return res.status(400).json({error:"Gift link must start with http:// or https://"});
  const gift={id:id(),senderId:req.user.id,recipientName,recipientEmail,title,note,link,createdAt:new Date().toISOString()};
  db.directGifts ||= []; db.directGifts.unshift(gift); saveDB();
  res.status(201).json({gift:{id:gift.id,recipientName,title,note,link,createdAt:gift.createdAt}});
});

const defaultMysteryGifts = () => Array.from({length:10},(_,i)=>({number:i+1,name:`Mystery Gift ${i+1}`,clue:["A cosy companion for winter evenings.","A little sparkle for everyday moments.","Something useful for a fresh start.","A treat made for a relaxed day.","A thoughtful surprise for curious minds.","A small upgrade to your daily routine.","A festive pick that brings people together.","A handy helper for busy days.","A cheerful touch for your favourite space.","A surprise chosen to make someone smile."][i]}));
function shuffledMystery(){
  db.mysteryGifts ||= defaultMysteryGifts();
  if(db.mysteryGifts.length!==10) db.mysteryGifts=defaultMysteryGifts();
  const bucket=Math.floor(Date.now()/1800000);
  const crypto=require("crypto");
  return [...db.mysteryGifts].sort((a,b)=>crypto.createHash("sha256").update(`${bucket}:${a.number}`).digest("hex").localeCompare(crypto.createHash("sha256").update(`${bucket}:${b.number}`).digest("hex")));
}
app.get("/api/mystery-gifts", auth, (req,res)=>{
  db.mysteryOrders ||= [];
  db.mysteryClaims ||= [];
  const orderConfirmed=db.mysteryOrders.some(x=>x.userId===req.user.id);
  const claim=db.mysteryClaims.find(x=>x.userId===req.user.id);
  const gifts=shuffledMystery();
  res.json({
    orderConfirmed,
    claim:claim ? {slot:claim.slot,clue:claim.clue,createdAt:claim.createdAt} : null,
    slots:orderConfirmed && !claim ? gifts.map((g,i)=>({slot:i+1,clue:g.clue})) : [],
    admin:req.user.id===db.projectAdminId
  });
});
app.post("/api/mystery-gifts/confirm-order", auth, (req,res)=>{
  db.mysteryOrders ||= [];
  if(db.mysteryOrders.some(x=>x.userId===req.user.id)) return res.json({ok:true,message:"Purchase confirmation already recorded."});
  db.mysteryOrders.push({userId:req.user.id,confirmedAt:new Date().toISOString(),method:"user-confirmed-demo"});
  saveDB();
  res.json({ok:true,message:"Mystery gifts unlocked. Amazon order verification is not available in this demo."});
});
app.post("/api/mystery-gifts/claim", auth, (req,res)=>{
  db.mysteryOrders ||= [];
  db.mysteryClaims ||= [];
  if(!db.mysteryOrders.some(x=>x.userId===req.user.id)) return res.status(403).json({error:"Confirm your Amazon purchase before choosing a mystery gift."});
  if(db.mysteryClaims.some(x=>x.userId===req.user.id)) return res.status(409).json({error:"You have already selected your one mystery gift."});
  const slot=Number(req.body?.slot);
  if(!Number.isInteger(slot)||slot<1||slot>10) return res.status(400).json({error:"Choose a mystery gift from 1 to 10."});
  const gift=shuffledMystery()[slot-1];
  if(!gift) return res.status(404).json({error:"Mystery gift not found."});
  db.mysteryClaims.push({userId:req.user.id,slot,clue:gift.clue,createdAt:new Date().toISOString()});
  saveDB();
  res.status(201).json({ok:true,claim:{slot,clue:gift.clue}});
});
app.post("/api/mystery-gifts", auth, (req,res)=>{
  if(req.user.id!==db.projectAdminId) return res.status(403).json({error:"Only the first registered project-owner account can manage the demo mystery gifts."});
  const number=Number(req.body?.number), name=String(req.body?.name||"").trim().slice(0,120), clue=String(req.body?.clue||"").trim().slice(0,300);
  if(!Number.isInteger(number)||number<1||number>10||!name||!clue) return res.status(400).json({error:"Choose a slot and enter both a secret gift name and a clue."});
  db.mysteryGifts ||= defaultMysteryGifts();
  const old=db.mysteryGifts.find(x=>x.number===number);
  if(old){old.name=name;old.clue=clue;}else db.mysteryGifts.push({number,name,clue});
  saveDB(); res.json({ok:true,message:`Mystery gift ${number} saved. The public view only shows its clue.`});
});

app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT, () => console.log(`Secret Santa, Sorted running at http://localhost:${PORT}`));
