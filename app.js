import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function getConfig() {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Application configuration unavailable");
  return response.json();
}

let supabase, lists = [], activeListId = null, activeItems = [], filter = "all", sessionUser;

async function start() {
  const cfg = await getConfig();
  supabase = createClient(cfg.url, cfg.anonKey);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace("/login"); return; }
  sessionUser = session.user;
  document.querySelector("#userEmail").textContent = sessionUser.email;
  supabase.auth.onAuthStateChange((_event, nextSession) => {
    if (!nextSession) location.replace("/login");
  });
  applySavedTheme();
  bind();
  await loadLists();
}

function showError(message) {
  document.querySelector("#appError").textContent = message || "";
}

function bind() {
  document.querySelector("#logout").addEventListener("click", async () => {
    await supabase.auth.signOut(); location.replace("/login");
  });
  document.querySelector("#themeToggle").addEventListener("click", toggleTheme);
  document.querySelector("#newList").addEventListener("click", () => {
    const form = document.querySelector("#newListForm");
    form.hidden = !form.hidden;
    if (!form.hidden) document.querySelector("#newListName").focus();
  });
  document.querySelector("#newListForm").addEventListener("submit", createList);
  document.querySelector("#itemForm").addEventListener("submit", addItem);
  document.querySelector("#deleteList").addEventListener("click", deleteActiveList);
  document.querySelector("#listTitle").addEventListener("change", renameActiveList);
  document.querySelector("#shareList").addEventListener("click", () => {
    const form = document.querySelector("#shareForm"); form.hidden = !form.hidden;
  });
  document.querySelector("#shareForm").addEventListener("submit", shareList);
  document.querySelector("#clearCompleted").addEventListener("click", clearCompleted);
  document.querySelector("#filters").addEventListener("click", (event) => {
    if (!event.target.dataset.filter) return;
    filter = event.target.dataset.filter;
    document.querySelectorAll("#filters button").forEach(b => b.classList.toggle("active", b === event.target));
    renderItems();
  });
}

async function loadLists(preferredId) {
  document.querySelector("#loading").hidden = false;
  const { data, error } = await supabase.from("lists").select("*").order("created_at");
  document.querySelector("#loading").hidden = true;
  if (error) { showError(error.message); return; }
  lists = data || [];
  if (preferredId && lists.some(l => l.id === preferredId)) activeListId = preferredId;
  else if (!lists.some(l => l.id === activeListId)) activeListId = lists[0]?.id || null;
  renderNav();
  if (activeListId) await loadActiveList();
  else { document.querySelector("#listView").hidden = true; document.querySelector("#emptyApp").hidden = false; }
}

function renderNav() {
  const nav = document.querySelector("#listNav"); nav.replaceChildren();
  lists.forEach(list => {
    const button = document.createElement("button");
    button.className = `list-link${list.id === activeListId ? " active" : ""}`;
    button.textContent = list.name;
    button.addEventListener("click", async () => { activeListId = list.id; renderNav(); await loadActiveList(); });
    nav.append(button);
  });
}

async function createList(event) {
  event.preventEvent?.(); event.preventDefault();
  const input = document.querySelector("#newListName"), name = input.value.trim();
  if (!name) { showError("List name is required."); return; }
  const { data, error } = await supabase.from("lists").insert({ name }).select().single();
  if (error) { showError(error.message); return; }
  input.value = ""; document.querySelector("#newListForm").hidden = true; await loadLists(data.id);
}

async function renameActiveList() {
  const list = lists.find(l => l.id === activeListId), input = document.querySelector("#listTitle"), name = input.value.trim();
  if (!list || !name) { if (list) input.value = list.name; showError("List name is required."); return; }
  const { error } = await supabase.from("lists").update({ name }).eq("id", list.id);
  if (error) showError(error.message);
  else { list.name = name; renderNav(); showError(""); }
}

async function deleteActiveList() {
  const list = lists.find(l => l.id === activeListId);
  if (!list || list.user_id !== sessionUser.id) { showError("Only the list owner can delete it."); return; }
  if (!confirm(`Delete "${list.name}" and all of its tasks?`)) return;
  const { error } = await supabase.from("lists").delete().eq("id", list.id);
  if (error) showError(error.message);
  else { activeListId = null; await loadLists(); }
}

async function loadActiveList() {
  const list = lists.find(l => l.id === activeListId);
  if (!list) return;
  document.querySelector("#emptyApp").hidden = true; document.querySelector("#listView").hidden = false;
  document.querySelector("#listTitle").value = list.name;
  document.querySelector("#shareList").hidden = list.user_id !== sessionUser.id;
  document.querySelector("#deleteList").hidden = list.user_id !== sessionUser.id;
  const { data, error } = await supabase.from("items").select("*").eq("list_id", activeListId).order("position", { ascending: true }).order("created_at", { ascending: true });
  if (error) { showError(error.message); return; }
  activeItems = data || []; renderItems(); showError("");
}

function renderItems() {
  const container = document.querySelector("#items"); container.replaceChildren();
  const open = activeItems.filter(i => !i.done).length;
  document.querySelector("#openCount").textContent = `${open} open item${open === 1 ? "" : "s"}`;
  activeItems.filter(i => filter === "all" || (filter === "open" ? !i.done : i.done)).forEach((item, visibleIndex) => {
    const row = document.createElement("div");
    row.className = `item${item.done ? " done" : ""}${isOverdue(item) ? " overdue" : ""}`;
    row.draggable = true; row.dataset.id = item.id;
    row.addEventListener("dragstart", event => event.dataTransfer.setData("text/plain", item.id));
    row.addEventListener("dragover", event => event.preventDefault());
    row.addEventListener("drop", event => { event.preventEvent?.(); event.preventDefault(); reorderItem(event.dataTransfer.getData("text/plain"), item.id); });
    const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = item.done;
    checkbox.className = "item-checkbox";
    checkbox.setAttribute("aria-label", `Mark ${item.text} ${item.done ? "open" : "done"}`);
    checkbox.addEventListener("change", () => toggleItem(item.id, checkbox.checked));
    const text = document.createElement("input"); text.className = "item-text"; text.value = item.text;
    text.setAttribute("aria-label", "Task text"); text.addEventListener("change", () => editItem(item.id, text.value));
    const due = document.createElement("input"); due.type = "datetime-local"; due.className = "due-input";
    due.value = item.due_at ? item.due_at.slice(0,16) : ""; due.setAttribute("aria-label", `Due date for ${item.text}`);
    due.addEventListener("change", () => updateDue(item.id, due.value));
    const actions = document.createElement("div"); actions.className = "item-actions";
    const up = document.createElement("button"); up.textContent = "↑"; up.setAttribute("aria-label", `Move ${item.text} up`);
    up.disabled = visibleIndex === 0; up.addEventListener("click", () => moveItem(item.id, -1));
    const down = document.createElement("button"); down.textContent = "↓"; down.setAttribute("aria-label", `Move ${item.text} down`);
    down.addEventListener("click", () => moveItem(item.id, 1));
    const remove = document.createElement("button"); remove.className = "danger"; remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${item.text}`); remove.addEventListener("click", () => deleteItem(item.id));
    actions.append(up, down, remove); row.append(checkbox, text, due, actions); container.append(row);
  });
}

function isOverdue(item) {
  return !item.done && item.due_at && new Date(item.due_at).getTime() < Date.now();
}

async function addItem(event) {
  event.preventDefault();
  const textInput = document.querySelector("#itemText"), text = textInput.value.trim();
  if (!text) { showError("Task text is required."); return; }
  const dueValue = document.querySelector("#itemDue").value;
  const position = activeItems.length;
  let { error } = await supabase.from("items").insert({ list_id: activeListId, text, due_at: dueValue ? new Date(dueValue).toISOString() : null, position });
  if (error && /due_at|position|column/i.test(error.message)) {
    ({ error } = await supabase.from("items").insert({ list_id: activeListId, text }));
  }
  if (error) showError(error.message);
  else { textInput.value = ""; document.querySelector("#itemDue").value = ""; await loadActiveList(); }
}

async function editItem(id, value) {
  const text = value.trim(); if (!text) { showError("Task text is required."); await loadActiveList(); return; }
  const { error } = await supabase.from("items").update({ text }).eq("id", id);
  if (error) showError(error.message); else showError("");
}
async function toggleItem(id, done) {
  const { error } = await supabase.from("items").update({ done }).eq("id", id);
  if (error) showError(error.message); else await loadActiveList();
}
async function updateDue(id, value) {
  const { error } = await supabase.from("items").update({ due_at: value ? new Date(value).toISOString() : null }).eq("id", id);
  if (error) showError(error.message.includes("column") ? "Due dates require the expanded Supabase schema to be applied." : error.message);
  else await loadActiveList();
}
async function deleteItem(id) {
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) showError(error.message); else await loadActiveList();
}
async function clearCompleted() {
  const completed = activeItems.filter(i => i.done);
  if (!completed.length || !confirm(`Delete ${completed.length} completed task(s)?`)) return;
  const { error } = await supabase.from("items").delete().in("id", completed.map(i => i.id));
  if (error) showError(error.message); else await loadActiveList();
}

async function moveItem(id, delta) {
  const index = activeItems.findIndex(i => i.id === id), target = activeItems[index + delta];
  if (!target) return;
  const ids = activeItems.map(i => i.id);
  ids.splice(index, 1);
  ids.splice(index + delta, 0, id);
  await persistOrder(ids);
}
async function reorderItem(sourceId, targetId) {
  const ids = activeItems.map(i => i.id), source = ids.indexOf(sourceId), target = ids.indexOf(targetId);
  if (source < 0 || target < 0) return;
  ids.splice(source, 1); ids.splice(target, 0, sourceId);
  await persistOrder(ids);
}
async function persistOrder(ids) {
  for (let position = 0; position < ids.length; position++) {
    const { error } = await supabase.from("items").update({ position }).eq("id", ids[position]);
    if (error) { showError(error.message.includes("column") ? "Reordering requires the expanded Supabase schema to be applied." : error.message); return; }
  }
  await loadActiveList();
}

async function shareList(event) {
  event.preventDefault();
  const email = document.querySelector("#shareEmail").value.trim();
  if (!email) { showError("Collaborator email is required."); return; }
  const { error } = await supabase.rpc("share_list_by_email", { p_list_id: activeListId, p_email: email });
  if (error) showError(error.message);
  else { document.querySelector("#shareEmail").value = ""; document.querySelector("#shareForm").hidden = true; showError("List shared."); }
}

function applySavedTheme() {
  document.documentElement.dataset.theme = localStorage.getItem("todo-theme") || "light";
}
function toggleTheme() {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme; localStorage.setItem("todo-theme", theme);
}

start();
