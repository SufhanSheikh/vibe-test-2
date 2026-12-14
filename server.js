const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const cookieParser = require("cookie-parser");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(ROOT, "uploads");
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, "jnp.db"));
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS pages (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, draft TEXT, seo TEXT, status TEXT DEFAULT 'published', updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS services (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT NOT NULL, price TEXT, icon TEXT, image TEXT, enabled INTEGER DEFAULT 1, sort_order INTEGER DEFAULT 0, updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL, original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, details TEXT, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS backups (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL, created_at TEXT NOT NULL);
`);

const now = () => new Date().toISOString();
const getSetting = (key) => db.prepare("SELECT value FROM settings WHERE key = ?").get(key)?.value;
const setSetting = (key, value) => db.prepare(
  "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
).run(key, typeof value === "string" ? value : JSON.stringify(value));
const logActivity = (action, details = "") => db.prepare(
  "INSERT INTO activity(action,details,created_at) VALUES(?,?,?)"
).run(action, details, now());

const defaultTheme = {
  theme: "navy-gold",
  primary: "#15305b",
  accent: "#d4af37",
  background: "#f5f7fb",
  header: "#15305b",
  footer: "#0d203f",
  text: "#1c2b3a",
  headingFont: "Georgia",
  bodyFont: "Inter",
  headingSize: 42,
  paragraphSize: 16,
  buttonSize: 16,
  borderRadius: 12,
  cardRadius: 16,
  shadow: 14,
  sectionSpacing: 72,
  animationSpeed: 420,
  animations: true
};
const defaultContent = {
  websiteName: "JNP Enterprise",
  tagline: "Trusted Services. Professional Solutions.",
  phone: "+92 300 0000000",
  whatsapp: "+923000000000",
  email: "info@jnpenterprise.com",
  address: "Pakistan",
  nav: [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Services", href: "/#services" },
    { label: "Contact", href: "/contact" }
  ],
  social: {}
};

if (!getSetting("content")) setSetting("content", defaultContent);
if (!getSetting("theme")) setSetting("theme", defaultTheme);
if (!getSetting("maintenance")) setSetting("maintenance", "false");

if (!getSetting("admin")) {
  const username = process.env.ADMIN_USERNAME || "admin";
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = crypto.randomBytes(18).toString("base64url");
    console.log(`\nIMPORTANT: Initial admin password: ${password}`);
    console.log("Set ADMIN_USERNAME and ADMIN_PASSWORD environment variables for a permanent account.\n");
  }
  setSetting("admin", { username, passwordHash: bcrypt.hashSync(password, 12) });
}

const seedPages = [
  ["home", "Home", "<h1>Welcome to JNP Enterprise</h1><p>Professional courier, biometric, printing and registration services.</p>"],
  ["about", "About Us", "<h1>About JNP Enterprise</h1><p>We provide dependable services with professionalism and care.</p>"],
  ["contact", "Contact Us", "<h1>Contact JNP Enterprise</h1><p>Get in touch for professional assistance.</p>"],
  ["mnp-courier", "M&P Courier", "<h1>M&P Courier</h1><p>Reliable courier and parcel services.</p>"],
  ["biometric", "Biometric", "<h1>Biometric Services</h1><p>Secure verification and registration assistance.</p>"],
  ["photocopy", "Photocopy", "<h1>Photocopy</h1><p>Fast, clear and high-quality photocopy services.</p>"],
  ["printing", "Printing", "<h1>Printing</h1><p>Professional document and marketing printing.</p>"],
  ["scanning", "Scanning", "<h1>Scanning</h1><p>Digital scanning for documents and records.</p>"],
  ["registration", "Registration", "<h1>Registration</h1><p>Guided assistance for forms and registrations.</p>"],
  ["documentation", "Documentation", "<h1>Documentation</h1><p>Complete and accurate document support.</p>"]
];
for (const [slug, title, content] of seedPages) {
  const exists = db.prepare("SELECT id FROM pages WHERE slug=?").get(slug);
  if (!exists) db.prepare(
    "INSERT INTO pages(slug,title,content,draft,seo,status,updated_at) VALUES(?,?,?,?,?,?,?)"
  ).run(slug, title, content, content, "{}", "published", now());
}

const seedServices = [
  ["Courier Services", "Fast and reliable courier assistance.", "Courier", ""],
  ["Biometric Verification", "Secure biometric verification and registration.", "Fingerprint", ""],
  ["Printing & Photocopy", "High-quality printing and photocopy solutions.", "Printer", ""]
];
for (const [name, description, icon] of seedServices) {
  if (!db.prepare("SELECT id FROM services WHERE name=?").get(name)) {
    db.prepare("INSERT INTO services(name,description,price,icon,image,enabled,sort_order,updated_at) VALUES(?,?,?,?,?,?,?,?)")
      .run(name, description, "", icon, "", 1, db.prepare("SELECT COUNT(*) c FROM services").get().c, now());
  }
}

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
app.use(session({
  name: "__jnp_admin",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge: 1000 * 60 * 30 }
}));

app.use("/uploads", express.static(UPLOAD_DIR, { fallthrough: false }));

function parseSetting(key, fallback) {
  const raw = getSetting(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return raw; }
}

function csrf(req, res, next) {
  if (!req.session) return res.status(401).json({ error: "Unauthorized" });
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString("hex");
  if (req.method === "POST" && req.path === "/admin/login") return next();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const supplied = req.headers["x-csrf-token"] || req.body?.csrfToken;
    if (!supplied || supplied !== req.session.csrfToken) return res.status(403).json({ error: "Invalid CSRF token" });
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}
app.use("/api", csrf);

function requireAdmin(req, res, next) {
  if (!req.session?.admin) return res.status(401).json({ error: "Administrator authentication required" });
  next();
}

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
app.post("/api/admin/login", loginLimiter, async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const admin = parseSetting("admin", null);
  if (!admin || username !== admin.username || !(await bcrypt.compare(password, admin.passwordHash))) {
    logActivity("Failed login", `Username: ${username}`);
    return res.status(401).json({ error: "Invalid username or password" });
  }
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Could not create session" });
    req.session.admin = true;
    req.session.csrfToken = crypto.randomBytes(24).toString("hex");
    logActivity("Admin login", username);
    res.json({ ok: true, csrfToken: req.session.csrfToken });
  });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  logActivity("Admin logout");
  req.session.destroy(() => res.clearCookie("__jnp_admin").json({ ok: true }));
});
app.get("/api/admin/session", (req, res) => res.json({ authenticated: !!req.session.admin, csrfToken: req.session.admin ? req.session.csrfToken : null }));
app.post("/api/admin/password", requireAdmin, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const admin = parseSetting("admin", null);
  if (!admin || !bcrypt.compareSync(String(currentPassword || ""), admin.passwordHash)) return res.status(401).json({ error: "Current password is incorrect" });
  if (String(newPassword || "").length < 12) return res.status(400).json({ error: "New password must be at least 12 characters" });
  setSetting("admin", { username: admin.username, passwordHash: bcrypt.hashSync(newPassword, 12) });
  logActivity("Password changed");
  res.json({ ok: true });
});

app.get("/api/public", (req, res) => {
  res.set("Cache-Control", "no-store");
  const maintenance = getSetting("maintenance") === "true";
  if (maintenance && !req.session?.admin) return res.status(503).json({ maintenance: true });
  res.json({
    content: parseSetting("content", defaultContent),
    theme: parseSetting("theme", defaultTheme),
    services: db.prepare("SELECT * FROM services WHERE enabled=1 ORDER BY sort_order ASC").all(),
    pages: db.prepare("SELECT slug,title,content,seo FROM pages WHERE status='published'").all()
  });
});

app.get("/api/admin/content", requireAdmin, (req, res) => res.json({ content: parseSetting("content", defaultContent), theme: parseSetting("theme", defaultTheme), maintenance: getSetting("maintenance") === "true" }));
app.put("/api/admin/content", requireAdmin, (req, res) => {
  if (req.body.content) setSetting("content", req.body.content);
  if (req.body.theme) setSetting("theme", req.body.theme);
  if (typeof req.body.maintenance === "boolean") setSetting("maintenance", String(req.body.maintenance));
  logActivity("Content or theme updated");
  res.json({ ok: true });
});

app.post("/api/admin/drafts/save", requireAdmin, (req, res) => {
  if (req.body.content) setSetting("contentDraft", req.body.content);
  if (req.body.theme) setSetting("themeDraft", req.body.theme);
  logActivity("Draft saved");
  res.json({ ok: true });
});
app.get("/api/admin/drafts", requireAdmin, (req, res) => res.json({
  content: parseSetting("contentDraft", parseSetting("content", defaultContent)),
  theme: parseSetting("themeDraft", parseSetting("theme", defaultTheme))
}));
app.post("/api/admin/publish", requireAdmin, (req, res) => {
  const content = parseSetting("contentDraft", parseSetting("content", defaultContent));
  const theme = parseSetting("themeDraft", parseSetting("theme", defaultTheme));
  setSetting("content", content);
  setSetting("theme", theme);
  db.prepare("UPDATE pages SET content=CASE WHEN draft IS NOT NULL THEN draft ELSE content END,status='published',updated_at=?").run(now());
  logActivity("Website published");
  res.json({ ok: true });
});

app.get("/api/admin/pages", requireAdmin, (req, res) => {
  res.json(db.prepare("SELECT id,slug,title,content,draft,seo,status,updated_at FROM pages ORDER BY title").all());
});
app.post("/api/admin/pages", requireAdmin, (req, res) => {
  const { slug, title, content = "", seo = "{}", status = "published" } = req.body;
  const cleanSlug = String(slug || "").toLowerTrim?.() || String(slug || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  if (!cleanSlug || !title) return res.status(400).json({ error: "Slug and title are required" });
  try {
    db.prepare("INSERT INTO pages(slug,title,content,draft,seo,status,updated_at) VALUES(?,?,?,?,?,?,?)")
      .run(cleanSlug, String(title), String(content), String(content), JSON.stringify(seo), status, now());
    logActivity("Page created", cleanSlug);
    res.status(201).json({ ok: true, slug: cleanSlug });
  } catch (error) {
    res.status(409).json({ error: "A page with this slug already exists" });
  }
});
app.put("/api/admin/pages/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM pages WHERE id=?").get(id);
  if (!existing) return res.status(404).json({ error: "Page not found" });
  const title = req.body.title ?? existing.title;
  const slug = req.body.slug ?? existing.slug;
  const content = req.body.content ?? existing.content;
  const draft = req.body.draft ?? existing.draft;
  const seo = req.body.seo ?? existing.seo;
  const status = req.body.status ?? existing.status;
  db.prepare("UPDATE pages SET slug=?,title=?,content=?,draft=?,seo=?,status=?,updated_at=? WHERE id=?")
    .run(String(slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, "-"), String(title), String(content), String(draft), typeof seo === "string" ? seo : JSON.stringify(seo), status, now(), id);
  logActivity("Page updated", slug);
  res.json({ ok: true });
});
app.delete("/api/admin/pages/:id", requireAdmin, (req, res) => {
  db.prepare("DELETE FROM pages WHERE id=?").run(Number(req.params.id));
  logActivity("Page deleted", req.params.id);
  res.json({ ok: true });
});

app.get("/api/admin/services", requireAdmin, (req, res) => res.json(db.prepare("SELECT * FROM services ORDER BY sort_order ASC").all()));
app.post("/api/admin/services", requireAdmin, (req, res) => {
  const { name, description = "", price = "", icon = "", image = "", enabled = 1, sort_order } = req.body;
  if (!String(name || "").trim()) return res.status(400).json({ error: "Service name is required" });
  const order = Number.isFinite(Number(sort_order)) ? Number(sort_order) : db.prepare("SELECT COUNT(*) c FROM services").get().c;
  db.prepare("INSERT INTO services(name,description,price,icon,image,enabled,sort_order,updated_at) VALUES(?,?,?,?,?,?,?,?)")
    .run(String(name).trim(), String(description), String(price), String(icon), String(image), enabled ? 1 : 0, order, now());
  logActivity("Service created", name);
  res.status(201).json({ ok: true });
});
app.put("/api/admin/services/:id", requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT * FROM services WHERE id=?").get(Number(req.params.id));
  if (!existing) return res.status(404).json({ error: "Service not found" });
  const values = {
    name: req.body.name ?? existing.name,
    description: req.body.description ?? existing.description,
    price: req.body.price ?? existing.price,
    icon: req.body.icon ?? existing.icon,
    image: req.body.image ?? existing.image,
    enabled: req.body.enabled === undefined ? existing.enabled : (req.body.enabled ? 1 : 0),
    sort_order: req.body.sort_order ?? existing.sort_order
  };
  db.prepare("UPDATE services SET name=?,description=?,price=?,icon=?,image=?,enabled=?,sort_order=?,updated_at=? WHERE id=?")
    .run(values.name, values.description, values.price, values.icon, values.image, values.enabled, values.sort_order, now(), Number(req.params.id));
  logActivity("Service updated", values.name);
  res.json({ ok: true });
});
app.delete("/api/admin/services/:id", requireAdmin, (req, res) => {
  db.prepare("DELETE FROM services WHERE id=?").run(Number(req.params.id));
  logActivity("Service deleted", req.params.id);
  res.json({ ok: true });
});

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
    cb(null, allowed.includes(file.mimetype));
  }
});
app.get("/api/admin/media", requireAdmin, (req, res) => res.json(db.prepare("SELECT * FROM media ORDER BY id DESC").all()));
app.post("/api/admin/media", requireAdmin, upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Upload a JPG, PNG, WEBP or safe SVG file (max 5 MB)" });
  const ext = path.extname(req.file.originalname).toLowerCase() || ".png";
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  fs.renameSync(req.file.path, path.join(UPLOAD_DIR, safeName));
  db.prepare("INSERT INTO media(filename,original_name,mime_type,size,created_at) VALUES(?,?,?,?,?)")
    .run(safeName, req.file.originalname, req.file.mimetype, req.file.size, now());
  logActivity("Media uploaded", req.file.originalname);
  res.status(201).json({ ok: true, url: `/uploads/${safeName}`, filename: safeName });
});
app.delete("/api/admin/media/:id", requireAdmin, (req, res) => {
  const item = db.prepare("SELECT * FROM media WHERE id=?").get(Number(req.params.id));
  if (!item) return res.status(404).json({ error: "Media not found" });
  const target = path.join(UPLOAD_DIR, item.filename);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  db.prepare("DELETE FROM media WHERE id=?").run(item.id);
  logActivity("Media deleted", item.filename);
  res.json({ ok: true });
});

app.get("/api/admin/activity", requireAdmin, (req, res) => res.json(db.prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 100").all()));

function dumpWebsite() {
  return {
    version: 1,
    createdAt: now(),
    settings: db.prepare("SELECT key,value FROM settings").all(),
    pages: db.prepare("SELECT * FROM pages").all(),
    services: db.prepare("SELECT * FROM services").all(),
    media: db.prepare("SELECT * FROM media").all()
  };
}
app.post("/api/admin/backups", requireAdmin, (req, res) => {
  const filename = `jnp-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(dumpWebsite(), null, 2));
  db.prepare("INSERT INTO backups(filename,created_at) VALUES(?,?)").run(filename, now());
  logActivity("Backup created", filename);
  res.status(201).json({ ok: true, filename });
});
app.get("/api/admin/backups", requireAdmin, (req, res) => res.json(db.prepare("SELECT * FROM backups ORDER BY id DESC").all()));
app.get("/api/admin/backups/:id/download", requireAdmin, (req, res) => {
  const backup = db.prepare("SELECT * FROM backups WHERE id=?").get(Number(req.params.id));
  if (!backup) return res.status(404).json({ error: "Backup not found" });
  res.download(path.join(DATA_DIR, backup.filename), backup.filename);
});
app.post("/api/admin/backups/:id/restore", requireAdmin, (req, res) => {
  const backup = db.prepare("SELECT * FROM backups WHERE id=?").get(Number(req.params.id));
  if (!backup) return res.status(404).json({ error: "Backup not found" });
  const file = path.join(DATA_DIR, backup.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ error: "Backup file is missing" });
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM settings").run();
    for (const item of data.settings) db.prepare("INSERT INTO settings(key,value) VALUES(?,?)").run(item.key, item.value);
    db.prepare("DELETE FROM pages").run();
    for (const item of data.pages) db.prepare(
      "INSERT INTO pages(id,slug,title,content,draft,seo,status,updated_at) VALUES(?,?,?,?,?,?,?,?)"
    ).run(item.id, item.slug, item.title, item.content, item.draft, item.seo, item.status, item.updated_at);
    db.prepare("DELETE FROM services").run();
    for (const item of data.services) db.prepare(
      "INSERT INTO services(id,name,description,price,icon,image,enabled,sort_order,updated_at) VALUES(?,?,?,?,?,?,?,?,?)"
    ).run(item.id, item.name, item.description, item.price, item.icon, item.image, item.enabled, item.sort_order, item.updated_at);
    db.prepare("DELETE FROM media").run();
    for (const item of data.media) db.prepare(
      "INSERT INTO media(id,filename,original_name,mime_type,size,created_at) VALUES(?,?,?,?,?,?)"
    ).run(item.id, item.filename, item.original_name, item.mime_type, item.size, item.created_at);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    return res.status(500).json({ error: "Backup could not be restored" });
  }
  logActivity("Backup restored", backup.filename);
  res.json({ ok: true });
});
app.delete("/api/admin/backups/:id", requireAdmin, (req, res) => {
  const backup = db.prepare("SELECT * FROM backups WHERE id=?").get(Number(req.params.id));
  if (!backup) return res.status(404).json({ error: "Backup not found" });
  const file = path.join(DATA_DIR, backup.filename);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  db.prepare("DELETE FROM backups WHERE id=?").run(backup.id);
  logActivity("Backup deleted", backup.filename);
  res.json({ ok: true });
});

app.use("/admin", (req, res, next) => {
  if (req.path === "/login" || req.path === "/login.html") return next();
  if (!req.session.admin) return res.redirect("/admin/login");
  next();
});
app.use("/admin", express.static(path.join(ROOT, "admin")));
app.use("/css", express.static(path.join(ROOT, "css")));
app.use("/js", express.static(path.join(ROOT, "js")));
app.use(express.static(path.join(ROOT, "public")));

app.get("/admin/login", (req, res) => res.sendFile(path.join(ROOT, "admin", "login.html")));
app.get("/admin/dashboard", (req, res) => res.sendFile(path.join(ROOT, "admin", "dashboard.html")));
app.get("/admin/editor", (req, res) => res.sendFile(path.join(ROOT, "admin", "editor.html")));
app.get("/admin/:page", (req, res, next) => {
  const file = path.join(ROOT, "admin", `${req.params.page}.html`);
  if (fs.existsSync(file)) return res.sendFile(file);
  next();
});
app.get("/page/:slug", (req, res) => res.sendFile(path.join(ROOT, "public", "page.html")));
app.get("/", (req, res) => res.sendFile(path.join(ROOT, "public", "index.html")));

app.get("/:slug", (req, res, next) => {
  if (req.params.slug === "api" || req.params.slug === "admin" || req.params.slug === "css" || req.params.slug === "js" || req.params.slug === "uploads") return next();
  const exists = db.prepare("SELECT id FROM pages WHERE slug=? AND status='published'").get(req.params.slug);
  if (exists) return res.sendFile(path.join(ROOT, "public", "page.html"));
  next();
});

app.listen(Number(process.env.PORT || 3000), () => {
  console.log(`JNP Enterprise CMS running on http://localhost:${process.env.PORT || 3000}`);
});
