// ===== DOM Elements =====
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const prioritySelect = document.getElementById('priority-select');
const dateInput = document.getElementById('date-input');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const filterButtons = document.querySelectorAll('.filter-btn');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const taskCounter = document.getElementById('task-counter');
const progressBar = document.getElementById('progress-bar');
const progressLabel = document.getElementById('progress-label');
const clearCompletedBtn = document.getElementById('clear-completed');
const themeToggle = document.getElementById('theme-toggle');
const greetingEl = document.getElementById('greeting');
const clockEl = document.getElementById('live-clock');
const quoteTextEl = document.getElementById('quote-text');
const quoteAuthorEl = document.getElementById('quote-author');

// ===== State =====
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let currentFilter = 'all';
let searchQuery = '';
let currentSort = 'custom';
let draggedId = null;

// ===== Storage =====
function saveTasks() {
  localStorage.setItem('tasks', JSON.stringify(tasks));
}

// ===== Helpers =====
function isOverdue(task) {
  if (task.done || !task.date) return false;
  const today = new Date().setHours(0, 0, 0, 0);
  const dueDate = new Date(task.date + 'T00:00:00').getTime();
  return dueDate < today;
}

function getFilteredAndSortedTasks() {
  let list = tasks.filter(task => {
    const matchesFilter =
      currentFilter === 'all' ||
      (currentFilter === 'done' && task.done) ||
      (currentFilter === 'active' && !task.done);
    const matchesSearch = task.text.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (currentSort === 'priority') {
    const order = { high: 3, medium: 2, low: 1 };
    list = [...list].sort((a, b) => order[b.priority] - order[a.priority]);
  } else if (currentSort === 'name') {
    list = [...list].sort((a, b) => a.text.localeCompare(b.text));
  } else if (currentSort === 'date') {
    list = [...list].sort((a, b) => {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(a.date) - new Date(b.date);
    });
  }

  return list;
}

// ===== Render =====
function render() {
  const list = getFilteredAndSortedTasks();
  taskList.innerHTML = '';

  if (list.length === 0) {
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
    list.forEach(task => {
      const li = document.createElement('li');
      li.className = `task-item priority-${task.priority}${task.done ? ' done' : ''}`;
      li.dataset.id = task.id;
      li.draggable = currentSort === 'custom';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checkbox';
      checkbox.checked = task.done;
      checkbox.setAttribute('aria-label', `Mark "${task.text}" as done`);

      const content = document.createElement('div');
      content.className = 'task-content';

      const textSpan = document.createElement('span');
      textSpan.className = 'task-text';
      textSpan.textContent = task.text;
      textSpan.title = 'Double-click to edit';
      content.appendChild(textSpan);

      if (task.date) {
        const meta = document.createElement('div');
        const overdue = isOverdue(task);
        meta.className = `task-meta${overdue ? ' overdue' : ''}`;
        const formatted = new Date(task.date + 'T00:00:00').toLocaleDateString();
        meta.textContent = overdue ? `Overdue: ${formatted}` : `Due: ${formatted}`;
        content.appendChild(meta);
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'delete-btn';
      deleteBtn.setAttribute('aria-label', 'Delete task');
      deleteBtn.textContent = '✕';

      li.append(checkbox, content, deleteBtn);
      taskList.appendChild(li);
    });
  }

  // Update counter & progress bar
  const remaining = tasks.filter(t => !t.done).length;
  const doneCount = tasks.length - remaining;
  taskCounter.textContent = `${remaining} ${remaining === 1 ? 'task' : 'tasks'} left`;

  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  progressBar.style.width = `${pct}%`;
  progressLabel.textContent = `${pct}%`;

  // Disable Clear Completed if none done
  clearCompletedBtn.disabled = doneCount === 0;
}

// ===== Add Task =====
taskForm.addEventListener('submit', e => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;

  tasks.push({
    id: Date.now(),
    text,
    done: false,
    priority: prioritySelect.value,
    date: dateInput.value
  });

  saveTasks();
  render();
  taskInput.value = '';
  dateInput.value = '';
  taskInput.focus();
});

// ===== Toggle Done & Delete (Event Delegation) =====
taskList.addEventListener('change', e => {
  if (!e.target.classList.contains('task-checkbox')) return;
  const id = Number(e.target.closest('li').dataset.id);
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.done = !task.done;
    saveTasks();
    render();
  }
});

taskList.addEventListener('click', e => {
  if (!e.target.classList.contains('delete-btn')) return;
  const id = Number(e.target.closest('li').dataset.id);
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  render();
});

// ===== Edit Task on Double-Click =====
taskList.addEventListener('dblclick', e => {
  if (!e.target.classList.contains('task-text')) return;
  const li = e.target.closest('li');
  const id = Number(li.dataset.id);
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'edit-input';
  input.value = task.text;
  e.target.replaceWith(input);
  input.focus();

  const saveEdit = () => {
    const updated = input.value.trim();
    if (updated) task.text = updated;
    saveTasks();
    render();
  };

  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') saveEdit();
    if (ev.key === 'Escape') render();
  });
  input.addEventListener('blur', saveEdit);
});

// ===== Drag & Drop Reorder =====
taskList.addEventListener('dragstart', e => {
  const li = e.target.closest('li');
  if (!li || currentSort !== 'custom') return;
  draggedId = Number(li.dataset.id);
  li.classList.add('dragging');
});

taskList.addEventListener('dragend', e => {
  const li = e.target.closest('li');
  if (li) li.classList.remove('dragging');
});

taskList.addEventListener('dragover', e => {
  if (currentSort !== 'custom') return;
  e.preventDefault();
});

taskList.addEventListener('drop', e => {
  if (currentSort !== 'custom') return;
  e.preventDefault();
  const targetLi = e.target.closest('li');
  if (!targetLi || draggedId === null) return;

  const targetId = Number(targetLi.dataset.id);
  if (targetId === draggedId) return;

  const fromIndex = tasks.findIndex(t => t.id === draggedId);
  const toIndex = tasks.findIndex(t => t.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return;

  const [moved] = tasks.splice(fromIndex, 1);
  tasks.splice(toIndex, 0, moved);
  draggedId = null;
  saveTasks();
  render();
});

// ===== Search, Filter, Sort, Clear Completed =====
searchInput.addEventListener('input', e => {
  searchQuery = e.target.value;
  render();
});

filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    filterButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

sortSelect.addEventListener('change', e => {
  currentSort = e.target.value;
  render();
});

clearCompletedBtn.addEventListener('click', () => {
  if (confirm('Clear all completed tasks?')) {
    tasks = tasks.filter(t => !t.done);
    saveTasks();
    render();
  }
});

// ===== Theme Toggle =====
function loadTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'dark') {
    document.body.classList.add('dark');
    themeToggle.textContent = '☀️';
  }
}

themeToggle.addEventListener('click', () => {
  const isDark = document.body.classList.toggle('dark');
  themeToggle.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

// ===== Live Clock & Greeting =====
function updateClockAndGreeting() {
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString();

  const hour = now.getHours();
  if (hour < 12) {
    greetingEl.textContent = 'Good morning!';
  } else if (hour < 18) {
    greetingEl.textContent = 'Good afternoon!';
  } else {
    greetingEl.textContent = 'Good evening!';
  }
}

// ===== Quote of the Day =====
async function loadQuote() {
  try {
    const res = await fetch('quotes.json');
    if (!res.ok) throw new Error('Failed to load quotes');
    const data = await res.json();
    const random = data[Math.floor(Math.random() * data.length)];
    quoteTextEl.textContent = `"${random.text}"`;
    quoteAuthorEl.textContent = `— ${random.author}`;
  } catch (err) {
    quoteTextEl.textContent = '"Focus on being productive instead of busy."';
    quoteAuthorEl.textContent = '— Tim Ferriss';
  }
}

// ===== Init =====
loadTheme();
updateClockAndGreeting();
setInterval(updateClockAndGreeting, 1000);
loadQuote();
render();