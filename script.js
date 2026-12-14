// 1. Add your Supabase project URL and publishable (anon) key here.
// Never put your service_role key in browser JavaScript.
const SUPABASE_URL = "https://einegpqlelypcllwhoik.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZrT_rdRz-1y75m9GWhSrtw_JubbvDKD";
const BUCKET = "academic-documents";

let db = null;
let currentUser = null;
let currentProfile = null;
let allDocuments = [];
let allCategories = [];

const $ = (id) => document.getElementById(id);
const authPage = $("authPage");
const appPage = $("appPage");

function toast(message) {
  const box = $("toast");
  box.textContent = message;
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 3000);
}
function setMessage(id, message, type = "success") {
  const el = $(id);
  el.textContent = message;
  el.style.color = type === "error" ? "#bd3e48" : "#16845b";
}
function isConfigured() {
  return SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("YOUR_") &&
    SUPABASE_KEY && !SUPABASE_KEY.includes("YOUR_");
}
function roleName(role) {
  return role ? role[0].toUpperCase() + role.slice(1) : "User";
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}
function showAuth(message = "") {
  authPage.classList.remove("hidden");
  appPage.classList.add("hidden");
  if (message) setMessage("authMessage", message, "error");
}
function showApp() {
  authPage.classList.add("hidden");
  appPage.classList.remove("hidden");
}
function showTab(which) {
  const login = which === "login";
  $("loginForm").classList.toggle("hidden", !login);
  $("signupForm").classList.toggle("hidden", login);
  $("loginTab").classList.toggle("active", login);
  $("signupTab").classList.toggle("active", !login);
  $("authMessage").textContent = "";
}
function activateRoleControls() {
  document.querySelectorAll(".admin-only").forEach(el =>
    el.classList.toggle("hidden", currentProfile.role !== "admin"));
  document.querySelectorAll(".faculty-only").forEach(el =>
    el.classList.toggle("hidden", !["faculty","admin"].includes(currentProfile.role)));
}
function goTo(view) {
  const allowed = {
    overview: true, documents: true,
    upload: ["faculty","admin"].includes(currentProfile?.role),
    users: currentProfile?.role === "admin",
    categories: currentProfile?.role === "admin",
    activity: currentProfile?.role === "admin"
  };
  if (!allowed[view]) return toast("You do not have permission to open this section.");
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  $(view + "View").classList.remove("hidden");
  document.querySelectorAll(".nav-link").forEach(el =>
    el.classList.toggle("active", el.dataset.view === view));
  const titles = {overview:"Overview",documents:"Documents",upload:"Upload document",
    users:"User management",categories:"Categories",activity:"Activity logs"};
  $("pageTitle").textContent = titles[view];
  if (view === "documents") loadDocuments();
  if (view === "users") loadUsers();
  if (view === "categories") loadCategories();
  if (view === "activity") loadActivity();
}
async function logAction(action) {
  if (!currentUser) return;
  const { error } = await db.from("activity_logs").insert({
    user_id: currentUser.id, action
  });
  if (error) console.warn("Activity log could not be saved:", error.message);
}
async function loadProfile(user) {
  const { data, error } = await db.from("profiles")
    .select("*").eq("id", user.id).single();
  if (error) throw error;
  if (!data.is_active) throw new Error("Your account is inactive. Contact the administrator.");
  if (!data.is_approved && data.role !== "admin") {
    await db.auth.signOut();
    throw new Error("Your account is waiting for administrator approval.");
  }
  return data;
}
async function startSession(user) {
  currentUser = user;
  currentProfile = await loadProfile(user);
  $("sidebarName").textContent = currentProfile.full_name || user.email;
  $("sidebarRole").textContent = roleName(currentProfile.role);
  $("topbarName").textContent = currentProfile.full_name || user.email;
  $("userAvatar").textContent = (currentProfile.full_name || "U").charAt(0).toUpperCase();
  $("topbarAvatar").textContent = $("userAvatar").textContent;
  $("welcomeTitle").textContent = "Welcome, " + (currentProfile.full_name || "User") + "!";
  activateRoleControls();
  showApp();

await loadCategories();
  await logAction("Signed in");
  await refreshOverview();
  goTo("overview");
}
async function refreshOverview() {
  const { data: docs, error: docError } = await db.from("documents").select("id,uploader_id");
  if (docError) return toast(docError.message);
  $("statDocuments").textContent = docs.length;
  $("statUploads").textContent = docs.filter(d => d.uploader_id === currentUser.id).length;
  if (currentProfile.role === "admin") {
    const { data: users } = await db.from("profiles").select("id,is_approved");
    $("statUsers").textContent = users?.length ?? 0;
    $("statPending").textContent = users?.filter(u => !u.is_approved).length ?? 0;
  }
  await loadRecent();
}
function documentCard(doc) {
  const ext = (doc.file_name || "").split(".").pop().toUpperCase().slice(0,4);
  const canManage = currentProfile.role === "admin" ||
    (currentProfile.role === "faculty" && doc.uploader_id === currentUser.id);
  return `<article class="doc-card">
    <div class="doc-top"><div class="file-icon">${safe(ext || "FILE")}</div><span class="pill">${safe(doc.category || "General")}</span></div>
    <h3>${safe(doc.title)}</h3>
    <p>${safe(doc.description || "No description provided.")}</p>
    <div class="doc-meta">${safe(doc.department || "Department not set")} · ${safe(doc.course || "General")}<br>
    Added ${new Date(doc.created_at).toLocaleDateString()}</div>
    <div class="doc-actions">
      <button class="small-button" data-download="${doc.id}">Download</button>
      ${canManage ? `<button class="small-button" data-edit="${doc.id}">Edit</button><button class="small-button danger" data-delete="${doc.id}">Delete</button>` : ""}
    </div></article>`;
}
async function loadRecent() {
  const { data, error } = await db.from("documents").select("*")
    .order("created_at", { ascending:false }).limit(3);
  if (error) return;
  $("recentDocuments").innerHTML = data.length ? data.map(documentCard).join("") :
    '<div class="empty-state">No documents have been uploaded yet.</div>';
}
async function loadDocuments() {
  const { data, error } = await db.from("documents").select("*")
    .order("created_at", { ascending:false });
  if (error) return toast(error.message);
  allDocuments = data || [];
  const departments = [...new Set(allDocuments.map(d => d.department).filter(Boolean))];
  $("departmentFilter").innerHTML = '<option value="">All departments</option>' +
    departments.map(d => `<option value="${safe(d)}">${safe(d)}</option>`).join("");
  renderDocuments();
}
function renderDocuments() {
  const q = $("searchInput").value.toLowerCase();
  const dept = $("departmentFilter").value;
  const category = $("categoryFilter").value;
  const filtered = allDocuments.filter(d =>
    (!q || `${d.title} ${d.description || ""} ${d.course || ""}`.toLowerCase().includes(q)) &&
    (!dept || d.department === dept) && (!category || d.category === category));
  $("documentList").innerHTML = filtered.length ? filtered.map(documentCard).join("") :
    '<div class="empty-state">No matching documents found. Try another search or filter.</div>';
}
async function downloadDocument(id) {
  const doc = allDocuments.find(d => String(d.id) === String(id)) ||
    (await db.from("documents").select("*").eq("id", id).single()).data;
  if (!doc) return toast("Document not found.");
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(doc.storage_path, 60);
  if (error) return toast(error.message);
  window.open(data.signedUrl, "_blank", "noopener");
  await logAction("Downloaded document: " + doc.title);
}
async function deleteDocument(id) {
  const doc = allDocuments.find(d => String(d.id) === String(id));
  if (!doc || !confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
  const { error: fileError } = await db.storage.from(BUCKET).remove([doc.storage_path]);
  if (fileError) return toast(fileError.message);
  const { error } = await db.from("documents").delete().eq("id", id);
  if (error) return toast(error.message);
  await logAction("Deleted document: " + doc.title);
  toast("Document deleted.");
  await loadDocuments(); await refreshOverview();
}
function openEdit(id) {
  const doc = allDocuments.find(d => String(d.id) === String(id));
  if (!doc) return;
  $("editId").value = doc.id;
  $("editTitle").value = doc.title;
  $("editDescription").value = doc.description || "";
  $("editCategory").value = doc.category || "";
  $("editDepartment").value = doc.department || "";
  $("editCourse").value = doc.course || "";
  $("editModal").classList.remove("hidden");
}
async function loadCategories() {
  const { data, error } = await db.from("categories").select("*").order("name");
  if (error) return toast(error.message);
  allCategories = data || [];
  const options = allCategories.map(c => `<option value="${safe(c.name)}">${safe(c.name)}</option>`).join("");
  $("docCategory").innerHTML = options || '<option value="">Add a category first</option>';
  $("editCategory").innerHTML = options;
  $("categoryFilter").innerHTML = '<option value="">All categories</option>' + options;
  $("categoryList").innerHTML = allCategories.length ? allCategories.map(c =>
    `<div class="category-row"><span>${safe(c.name)}</span><button class="small-button danger" data-category-delete="${c.id}">Delete</button></div>`
  ).join("") : '<p class="muted">No categories created yet.</p>';
}
async function loadUsers() {
  const { data, error } = await db.from("profiles").select("*").order("created_at",{ascending:false});
  if (error) return toast(error.message);
  $("usersTable").innerHTML = data.map(u => `<tr>
    <td>${safe(u.full_name)}</td><td>${safe(u.email)}</td><td>${safe(u.department || "—")}</td>
    <td><select data-role-user="${u.id}" ${u.id === currentUser.id ? "disabled" : ""}>
      ${["student","faculty","admin"].map(r => `<option value="${r}" ${u.role===r?"selected":""}>${roleName(r)}</option>`).join("")}
    </select></td>
    <td><span class="status ${u.is_approved?"approved":""}">${u.is_approved?"Approved":"Pending"}</span></td>
    <td><button class="small-button" data-approve="${u.id}" ${u.is_approved?"disabled":""}>Approve</button>
    <button class="small-button danger" data-active="${u.id}" data-state="${u.is_active}">${u.is_active?"Deactivate":"Activate"}</button></td>
    </tr>`).join("");
}
async function loadActivity() {
  const { data, error } = await db.from("activity_logs")
    .select("action,created_at,profiles(full_name,email)")
    .order("created_at",{ascending:false}).limit(100);
  if (error) return toast(error.message);
  $("activityTable").innerHTML = data.length ? data.map(row => `<tr>
    <td>${safe(row.profiles?.full_name || row.profiles?.email || "User")}</td>
    <td>${safe(row.action)}</td><td>${new Date(row.created_at).toLocaleString()}</td>
    </tr>`).join("") : '<tr><td colspan="3">No activity recorded yet.</td></tr>';
}

// Auth tabs
$("loginTab").addEventListener("click", () => showTab("login"));
$("signupTab").addEventListener("click", () => showTab("signup"));
$("togglePassword").addEventListener("click", () => {
  const input = $("loginPassword");
  input.type = input.type === "password" ? "text" : "password";
  $("togglePassword").textContent = input.type === "password" ? "Show" : "Hide";
});

// Sign in
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!db) return setMessage("authMessage","Add your Supabase URL and key in script.js first.","error");
  const { data, error } = await db.auth.signInWithPassword({
    email:$("loginEmail").value.trim(), password:$("loginPassword").value
  });
  if (error) return setMessage("authMessage",error.message,"error");
  try { await startSession(data.user); }
  catch (err) { await db.auth.signOut(); showAuth(err.message); }
});

// Register student account; administrator approves it
$("signupForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!db) return setMessage("authMessage","Add your Supabase URL and key in script.js first.","error");
  const { data, error } = await db.auth.signUp({
    email:$("signupEmail").value.trim(),
    password:$("signupPassword").value,
    options:{data:{
      full_name:$("signupName").value.trim(),
      department:$("signupDepartment").value.trim()
    }}
  });
  if (error) return setMessage("authMessage",error.message,"error");
  const msg = data.session
    ? "Account created. Please wait for administrator approval."
    : "Account created. Check your email to confirm, then wait for administrator approval.";
  showTab("login");
  setMessage("authMessage",msg);
});

// Password reset
$("forgotButton").addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();
  if (!email) return setMessage("authMessage","Enter your email address first.","error");
  if (!db) return setMessage("authMessage","Connect Supabase first.","error");
  const { error } = await db.auth.resetPasswordForEmail(email);
  setMessage("authMessage",error ? error.message : "If this email is registered, a password reset link will be sent.");
});

// Navigation
document.querySelectorAll(".nav-link").forEach(btn =>
  btn.addEventListener("click", () => goTo(btn.dataset.view)));
document.querySelectorAll("[data-go]").forEach(btn =>
  btn.addEventListener("click", () => goTo(btn.dataset.go)));
$("logoutButton").addEventListener("click", async () => {
  await logAction("Signed out");
  await db.auth.signOut();
  currentUser = currentProfile = null;
  showAuth();
});

// Upload document
$("uploadForm").addEventListener("submit", async e => {
  e.preventDefault();
  const file = $("docFile").files[0];
  if (!file) return setMessage("uploadMessage","Choose a file.","error");
  const allowed = ["pdf","doc","docx","ppt","pptx","jpg","jpeg","png"];
  const ext = file.name.split(".").pop().toLowerCase();
  if (!allowed.includes(ext)) return setMessage("uploadMessage","This file type is not allowed.","error");
  if (file.size > 10 * 1024 * 1024) return setMessage("uploadMessage","File must be 10 MB or smaller.","error");
  setMessage("uploadMessage","Uploading file...");
  const path = `${currentUser.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
  const { error: storageError } = await db.storage.from(BUCKET).upload(path,file,{upsert:false});
  if (storageError) return setMessage("uploadMessage",storageError.message,"error");
  const record = {
    title:$("docTitle").value.trim(),
    description:$("docDescription").value.trim(),
    category:$("docCategory").value,
    department:$("docDepartment").value.trim(),
    course:$("docCourse").value.trim(),
    file_name:file.name,
    storage_path:path,
    uploader_id:currentUser.id
  };
  const { error } = await db.from("documents").insert(record);
  if (error) {
    await db.storage.from(BUCKET).remove([path]);
    return setMessage("uploadMessage",error.message,"error");
  }
  await logAction("Uploaded document: " + record.title);
  $("uploadForm").reset();
  setMessage("uploadMessage","Document uploaded successfully.");
  toast("Document uploaded.");
  await refreshOverview();
});

// Edit document details
$("editForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("editId").value;
  const { error } = await db.from("documents").update({
    title:$("editTitle").value.trim(),
    description:$("editDescription").value.trim(),
    category:$("editCategory").value,
    department:$("editDepartment").value.trim(),
    course:$("editCourse").value.trim()
  }).eq("id",id);
  if (error) return toast(error.message);
  $("editModal").classList.add("hidden");
  await logAction("Updated document details");
  toast("Document details updated.");
  await loadDocuments(); await refreshOverview();
});
$("closeEdit").addEventListener("click", () => $("editModal").classList.add("hidden"));

// Add category
$("categoryForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("newCategory").value.trim();
  const { error } = await db.from("categories").insert({name});
  if (error) return toast(error.message);
  $("newCategory").value = "";
  await logAction("Added category: " + name);
  toast("Category added.");
  await loadCategories();
});

// Click actions inside dynamically created cards/tables
document.addEventListener("click", async e => {
  const download = e.target.closest("[data-download]");
  const edit = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-delete]");
  const approve = e.target.closest("[data-approve]");
  const active = e.target.closest("[data-active]");
  const catDel = e.target.closest("[data-category-delete]");
  if (download) await downloadDocument(download.dataset.download);
  if (edit) openEdit(edit.dataset.edit);
  if (del) await deleteDocument(del.dataset.delete);
  if (approve) {
    const {error} = await db.from("profiles").update({is_approved:true}).eq("id",approve.dataset.approve);
    if (error) return toast(error.message);
    await logAction("Approved a user account"); toast("User approved."); await loadUsers(); await refreshOverview();
  }
  if (active) {
    const next = active.dataset.state !== "true";
    const {error} = await db.from("profiles").update({is_active:next}).eq("id",active.dataset.active);
    if (error) return toast(error.message);
    await logAction(next?"Activated a user account":"Deactivated a user account");
    toast("User status updated."); await loadUsers();
  }
  if (catDel) {
    if (!confirm("Delete this category?")) return;
    const {error} = await db.from("categories").delete().eq("id",catDel.dataset.categoryDelete);
    if (error) return toast(error.message);
    toast("Category deleted."); await loadCategories();
  }
});
document.addEventListener("change", async e => {
  const select = e.target.closest("[data-role-user]");
  if (!select) return;
  const {error} = await db.from("profiles").update({role:select.value}).eq("id",select.dataset.roleUser);
  if (error) return toast(error.message);
  await logAction("Changed a user's role to " + select.value);
  toast("User role updated.");
});

// Search and filters
$("searchInput").addEventListener("input",renderDocuments);
$("departmentFilter").addEventListener("change",renderDocuments);
$("categoryFilter").addEventListener("change",renderDocuments);

// Start application
(async function init() {
  $("rememberMe").addEventListener("change", () => {
    if ($("rememberMe").checked) toast("This browser session will remain signed in until you sign out.");
  });
  if (!isConfigured()) {
    showAuth("Setup needed: add your Supabase project URL and publishable/anon key in script.js.");
    return;
  }
  db = window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
  const {data:{session}} = await db.auth.getSession();
  if (session) {
    try { await startSession(session.user); }
    catch (err) { await db.auth.signOut(); showAuth(err.message); }
  }
  db.auth.onAuthStateChange(async (_event,session) => {
    if (!session) { currentUser = currentProfile = null; showAuth(); }
  });
})();
