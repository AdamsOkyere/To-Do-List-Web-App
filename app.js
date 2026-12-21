import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function getConfig() {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Application configuration unavailable");
  return response.json();
}

let supabase;
let lists = [];
let activeListId = null;

async function start() {
  let cfg;
  try { cfg = await getConfig(); } catch (error) {
    document.querySelector("#loading").textContent = error.message;
    return;
  }
  supabase = createClient(cfg.url, cfg.anonKey);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace("/login");
    return;
  }
  document.querySelector("#userEmail").textContent = session.user.email;

  supabase.auth.onAuthStateChange((_event, nextSession) => {
    if (!nextSession) location.replace("/login");
  });

  bind();
  await loadLists();
}

function bind() {
  document.querySelector("#logout").addEventListener("click", async () => {
    await supabase.auth.signOut();
    location.replace("/login");
  });
  document.querySelector("#newList").addEventListener("click", () => {
    const form = document.querySelector("#newListForm");
    form.hidden = !form.hidden;
    if (!form.hidden) document.querySelector("#newListName").focus();
  });
  document.querySelector("#newListForm").addEventListener("submit", createList);
  document.querySelector("#itemForm").addEventListener("submit", addItem);
  document.querySelector("#deleteList").addEventListener("click", deleteActiveList);
  document.querySelector("#listTitle").addEventListener("change", renameActiveList);
}

function showError(message) {
  document.querySelector("#appError").textContent = message || "";
}

async function loadLists(preferredId) {
  document.querySelector("#loading").hidden = false;
  const { data, error } = await supabase.from("lists").select("*").order("created_at");
  document.querySelector("#loading").hidden = true;
  if (error) { showError(error.message); return; }
  lists = data || [];
  renderNav();
  if (preferredId && lists.some((list) => list.id === preferredId)) activeListId = preferredId;
  else if (!lists.some((list) => list.id === activeListId)) activeListId = lists[0]?.id || null;
  if (activeListId) await loadActiveList();
  else {
    document.querySelector("#listView").hidden = true;
    document.querySelector("#emptyApp").hidden = false;
  }
}

function renderNav() {
  const nav = document.querySelector("#listNav");
  nav.replaceChildren();
  for (const list of lists) {
    const button = document.createElement("button");
    button.className = `list-link${list.id === activeListId ? " active" : ""}`;
    button.textContent = list.name;
    button.addEventListener("click", async () => { activeListId = list.id; renderNav(); await loadActiveList(); });
    nav.append(button);
  }
}

async function createList(event) {
  event.preventDefault();
  const input = document.querySelector("#newListName");
  const name = input.value.trim();
  if (!name) { showError("List name is required."); return; }
  const { data, error } = await supabase.from("lists").insert({ name }).select().single();
  if (error) { showError(error.message); return; }
  input.value = "";
  document.querySelector("#newListForm").hidden = true;
  await loadLists(data.id);
}

async function renameActiveList() {
  const list = lists.find((entry) => entry.id === activeListId);
  const name = document.querySelector("#listTitle").value.trim();
  if (!list || !name) {
    if (list) document.querySelector("#listTitle").value = list.name;
    showError("List name is required.");
    return;
  }
  const { error } = await supabase.from("lists").update({ name }).eq("id", list.id);
  if (error) { showError(error.message); return; }
  list.name = name;
  renderNav();
  showError("");
}

async function deleteActiveList() {
  const list = lists.find((entry) => entry.id === activeListId);
  if (!list || !confirm(`Delete "${list.name}" and all of its tasks?`)) return;
  const { error } = await supabase.from("lists").delete().eq("id", list.id);
  if (error) { showError(error.message); return; }
  activeListId = null;
  await loadLists();
}

async function loadActiveList() {
  const list = lists.find((entry) => entry.id === activeListId);
  if (!list) return;
  document.querySelector("#emptyApp").hidden = true;
  document.querySelector("#listView").hidden = false;
  document.querySelector("#listTitle").value = list.name;
  const { data, error } = await supabase.from("items").select("*").eq("list_id", activeListId).order("created_at");
  if (error) { showError(error.message); return; }
  renderItems(data || []);
  showError("");
}

function renderItems(items) {
  const container = document.querySelector("#items");
  container.replaceChildren();
  const open = items.filter((item) => !item.done).length;
  document.querySelector("#openCount").textContent = `${open} open item${open === 1 ? "" : "s"}`;
  [...items].sort((a, b) => Number(a.done) - Number(b.done)).forEach((item) => {
    const row = document.createElement("div");
    row.className = `item${item.done ? " done" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.setAttribute("aria-label", `Mark ${item.text} ${item.done ? "open" : "done"}`);
    checkbox.addEventListener("change", () => toggleItem(item.id, checkbox.checked));

    const text = document.createElement("input");
    text.className = "item-text";
    text.value = item.text;
    text.setAttribute("aria-label", "Task text");
    text.addEventListener("change", () => editItem(item.id, text.value));

    const actions = document.createElement("div");
    actions.className = "item-actions";
    const remove = document.createElement("button");
    remove.className = "danger";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteItem(item.id));
    actions.append(remove);

    row.append(checkbox, text, actions);
    container.append(row);
  });
}

async function addItem(event) {
  event.preventDefault();
  const input = document.querySelector("#itemText");
  const text = input.value.trim();
  if (!text) { showError("Task text is required."); return; }
  const { error } = await supabase.from("items").insert({ list_id: activeListId, text });
  if (error) { showError(error.message); return; }
  input.value = "";
  await loadActiveList();
}

async function editItem(id, value) {
  const text = value.trim();
  if (!text) { showError("Task text is required."); await loadActiveList(); return; }
  const { error } = await supabase.from("items").update({ text }).eq("id", id);
  if (error) showError(error.message);
  else showError("");
}

async function toggleItem(id, done) {
  const { error } = await supabase.from("items").update({ done }).eq("id", id);
  if (error) showError(error.message);
  else await loadActiveList();
}

async function deleteItem(id) {
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) showError(error.message);
  else await loadActiveList();
}

start();
