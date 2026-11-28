"use strict";

const STORAGE_KEY = "pocketful_transactions_v1";
const CATEGORIES = ["Food", "Shopping", "Travel", "Education", "Bills", "Health", "Others"];
const COLORS = ["#8062b8", "#ad91d2", "#d0b9e5", "#779e91", "#d1b76e", "#d98a94", "#aaa4b5"];
const ICONS = { Food: "◉", Shopping: "◇", Travel: "⌁", Education: "▤", Bills: "▧", Health: "✚", Others: "✧" };
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const compactMoney = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });
let transactions = loadTransactions();
let toastTimer;

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not read saved transactions.", error);
    return [];
  }
}

function saveTransactions(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    transactions = next;
    renderAll();
    return true;
  } catch (error) {
    console.error("Could not save transactions.", error);
    notify("Could not save. Check that browser storage is available.");
    return false;
  }
}

function amount(items) { return items.reduce((sum, item) => sum + Number(item.amount || 0), 0); }
function fmt(value) { return money.format(Number(value) || 0); }
function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function monthKey(date) { return dateKey(date).slice(0, 7); }
function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}
function sorted(items) {
  return [...items].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderReports();
}

function renderDashboard() {
  const income = transactions.filter(item => item.type === "income");
  const expenses = transactions.filter(item => item.type === "expense");
  const currentMonth = monthKey(new Date());
  const monthExpenses = expenses.filter(item => item.date.slice(0, 7) === currentMonth);
  document.querySelector("#balance").textContent = fmt(amount(income) - amount(expenses));
  document.querySelector("#income-total").textContent = fmt(amount(income));
  document.querySelector("#expense-total").textContent = fmt(amount(expenses));
  document.querySelector("#month-total").textContent = fmt(amount(monthExpenses));
  document.querySelector("#month-name").textContent = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date());
  renderMonthlyChart(document.querySelector("#dashboard-chart"), 6, new Date().getFullYear());
  renderCategories(document.querySelector("#dashboard-categories"), monthExpenses);
  fillRows(document.querySelector("#recent-list"), sorted(transactions).slice(0, 5), false);
}

function renderTransactions() {
  const query = document.querySelector("#search").value.trim().toLowerCase();
  const category = document.querySelector("#category-filter").value;
  const type = document.querySelector("#type-filter").value;
  const matches = sorted(transactions).filter(item => {
    const text = `${item.name} ${item.category} ${item.type} ${item.date} ${formatDate(item.date)}`.toLowerCase();
    return (category === "all" || item.category === category) &&
      (type === "all" || item.type === type) && text.includes(query);
  });
  document.querySelector("#record-count").textContent = transactions.length;
  fillRows(document.querySelector("#transaction-list"), matches, true);
}

function fillRows(target, items, withActions) {
  target.replaceChildren();
  if (!items.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = withActions ? 6 : 5;
    cell.className = "empty-message";
    cell.textContent = transactions.length && withActions ? "No transactions match these filters." : "No transactions yet. Add income or an expense to get started.";
    row.append(cell);
    target.append(row);
    return;
  }
  items.forEach(item => target.append(createRow(item, withActions)));
}

function createRow(item, withActions) {
  const row = document.createElement("tr");
  const titleCell = document.createElement("td");
  const title = document.createElement("span");
  title.className = "transaction-name";
  const icon = document.createElement("span");
  icon.className = `transaction-icon${item.type === "income" ? " income" : ""}`;
  icon.textContent = item.type === "income" ? "↙" : (ICONS[item.category] || "✧");
  const name = document.createElement("span");
  name.textContent = item.name;
  title.append(icon, name);
  titleCell.append(title);
  const date = document.createElement("td");
  date.textContent = formatDate(item.date);
  const category = document.createElement("td");
  const categoryTag = document.createElement("span");
  categoryTag.className = "category-tag";
  categoryTag.textContent = item.category;
  category.append(categoryTag);
  const typeCell = document.createElement("td");
  const typeTag = document.createElement("span");
  typeTag.className = `type-tag ${item.type}`;
  typeTag.textContent = item.type === "income" ? "Income" : "Expense";
  typeCell.append(typeTag);
  const value = document.createElement("td");
  value.className = `amount${item.type === "income" ? " income" : ""}`;
  value.textContent = `${item.type === "income" ? "+" : "−"}${fmt(item.amount)}`;
  row.append(titleCell, date, category, typeCell, value);
  if (withActions) {
    const actionCell = document.createElement("td");
    actionCell.className = "right";
    const actions = document.createElement("span");
    actions.className = "actions";
    const edit = document.createElement("button");
    edit.className = "row-action";
    edit.type = "button";
    edit.textContent = "✎";
    edit.title = "Edit";
    edit.setAttribute("aria-label", `Edit ${item.name}`);
    edit.addEventListener("click", () => openDialog(item.type, item));
    const remove = document.createElement("button");
    remove.className = "row-action delete";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete";
    remove.setAttribute("aria-label", `Delete ${item.name}`);
    remove.addEventListener("click", () => deleteTransaction(item));
    actions.append(edit, remove);
    actionCell.append(actions);
    row.append(actionCell);
  }
  return row;
}

function renderMonthlyChart(container, count, year) {
  const monthNow = new Date().getMonth();
  const months = Array.from({ length: count }, (_, index) => {
    const monthIndex = count === 12 ? index : monthNow - (count - index - 1);
    const date = new Date(year, monthIndex, 1);
    return { date, key: monthKey(date) };
  });
  const values = months.map(month => amount(transactions.filter(item => item.type === "expense" && item.date.slice(0, 7) === month.key)));
  const maximum = Math.max(...values, 1);
  container.replaceChildren();
  months.forEach((month, index) => {
    const group = document.createElement("div");
    group.className = "bar-group";
    group.title = `${new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(month.date)}: ${fmt(values[index])}`;
    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = values[index] ? compactMoney.format(values[index]) : "";
    const track = document.createElement("span");
    track.className = "bar-track";
    const bar = document.createElement("span");
    bar.className = `bar-fill${index === months.length - 1 ? " current" : ""}`;
    bar.style.height = `${values[index] ? Math.max(4, values[index] / maximum * 100) : 0}%`;
    track.append(bar);
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = new Intl.DateTimeFormat("en-IN", { month: "short" }).format(month.date);
    group.append(value, track, label);
    container.append(group);
  });
}

function renderCategories(container, items) {
  const totals = CATEGORIES.map((category, index) => ({
    category, color: COLORS[index], total: amount(items.filter(item => item.category === category))
  })).filter(item => item.total > 0).sort((a, b) => b.total - a.total);
  container.replaceChildren();
  if (!totals.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "Add expenses to see your category breakdown.";
    container.append(empty);
    return;
  }
  const max = totals[0].total;
  totals.forEach(item => {
    const row = document.createElement("div");
    row.className = "category-item";
    row.innerHTML = `<span class="category-name"><i class="category-dot" style="background:${item.color}"></i>${item.category}</span><span class="category-track"><span style="width:${item.total / max * 100}%;background:${item.color}"></span></span><strong class="category-value">${fmt(item.total)}</strong>`;
    container.append(row);
  });
}

function renderReports() {
  const yearSelect = document.querySelector("#report-year");
  const thisYear = new Date().getFullYear();
  if (!yearSelect.options.length) {
    for (let year = thisYear; year >= thisYear - 5; year -= 1) {
      const option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year);
      yearSelect.append(option);
    }
  }
  const year = Number(yearSelect.value || thisYear);
  const yearlyExpenses = transactions.filter(item => item.type === "expense" && item.date.startsWith(String(year)));
  document.querySelector("#year-total").textContent = fmt(amount(yearlyExpenses));
  renderMonthlyChart(document.querySelector("#report-chart"), 12, year);
  renderCategories(document.querySelector("#report-categories"), yearlyExpenses);
}

function openDialog(type, existing) {
  const dialog = document.querySelector("#transaction-dialog");
  const select = document.querySelector("#transaction-category");
  document.querySelector("#transaction-form").reset();
  document.querySelector("#form-error").textContent = "";
  document.querySelector("#transaction-id").value = existing ? existing.id : "";
  document.querySelector("#transaction-type").value = type;
  const income = type === "income";
  document.querySelector("#dialog-title").textContent = existing ? `Edit ${type}` : `Add ${type}`;
  document.querySelector("#name-label").textContent = income ? "Income source" : "Expense name";
  document.querySelector("#category-label").textContent = income ? "Income source type" : "Category";
  select.replaceChildren();
  const options = income ? ["Salary", "Freelance", "Business", "Investment", "Gift", "Other"] : CATEGORIES;
  options.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    select.append(option);
  });
  document.querySelector("#transaction-date").value = existing ? existing.date : dateKey(new Date());
  if (existing) {
    document.querySelector("#transaction-name").value = existing.name;
    document.querySelector("#transaction-amount").value = existing.amount;
    select.value = existing.category;
  }
  dialog.showModal();
  document.querySelector("#transaction-name").focus();
}

function saveTransaction(event) {
  event.preventDefault();
  const id = document.querySelector("#transaction-id").value;
  const type = document.querySelector("#transaction-type").value;
  const name = document.querySelector("#transaction-name").value.trim();
  const amountValue = Number(document.querySelector("#transaction-amount").value);
  const category = document.querySelector("#transaction-category").value;
  const date = document.querySelector("#transaction-date").value;
  if (!name || !category || !date || !Number.isFinite(amountValue) || amountValue <= 0) {
    document.querySelector("#form-error").textContent = "Enter a name, valid amount, date and category.";
    return;
  }
  const previous = transactions.find(item => item.id === id);
  const record = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
    type, name, amount: amountValue, category, date, createdAt: previous ? previous.createdAt : Date.now()
  };
  const next = previous ? transactions.map(item => item.id === id ? record : item) : [...transactions, record];
  if (saveTransactions(next)) {
    document.querySelector("#transaction-dialog").close();
    notify(previous ? "Transaction updated." : `${type === "income" ? "Income" : "Expense"} added.`);
  }
}

function deleteTransaction(item) {
  if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
  if (saveTransactions(transactions.filter(record => record.id !== item.id))) notify("Transaction deleted.");
}

function exportCsv() {
  if (!transactions.length) { notify("There are no transactions to export yet."); return; }
  const values = [["Date", "Type", "Name", "Category or source", "Amount"],
    ...sorted(transactions).map(item => [item.date, item.type, item.name, item.category, item.amount])];
  const csv = values.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `pocketful-transactions-${dateKey(new Date())}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  notify("CSV export downloaded.");
}

function clearAll() {
  if (!transactions.length) { notify("There are no transactions to clear."); return; }
  if (confirm("Delete all transaction records? This cannot be undone.") && saveTransactions([])) notify("All transactions cleared.");
}

function showView(name) {
  document.querySelectorAll(".view").forEach(view => {
    const active = view.id === `view-${name}`;
    view.hidden = !active;
    view.classList.toggle("active", active);
  });
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  document.querySelector("#breadcrumb").textContent = name[0].toUpperCase() + name.slice(1);
  document.querySelector("#sidebar").classList.remove("open");
  if (name === "reports") renderReports();
}

document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showView(button.dataset.go)));
document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openDialog(button.dataset.open)));
document.querySelector("#transaction-form").addEventListener("submit", saveTransaction);
document.querySelector("#close-dialog").addEventListener("click", () => document.querySelector("#transaction-dialog").close());
document.querySelector("#cancel-dialog").addEventListener("click", () => document.querySelector("#transaction-dialog").close());
document.querySelector("#search").addEventListener("input", renderTransactions);
document.querySelector("#category-filter").addEventListener("change", renderTransactions);
document.querySelector("#type-filter").addEventListener("change", renderTransactions);
document.querySelector("#report-year").addEventListener("change", renderReports);
document.querySelector("#export-button").addEventListener("click", exportCsv);
document.querySelector("#clear-button").addEventListener("click", clearAll);
document.querySelector("#menu-button").addEventListener("click", () => document.querySelector("#sidebar").classList.toggle("open"));
document.addEventListener("keydown", event => { if (event.key === "Escape") document.querySelector("#sidebar").classList.remove("open"); });

document.querySelector("#today").textContent = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date());
renderAll();
