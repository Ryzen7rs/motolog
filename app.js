const STORAGE_KEY = 'motolog_state_v1';

// Початковий стан застосунку (Single Source of Truth)
const defaultState = {
  entries: [
    { id: 1, date: '2026-10-12', distance: 240, liters: 9.36, price: 56.0 },
    { id: 2, date: '2026-10-25', distance: 195, liters: 7.75, price: 56.5 }
  ],
  maintenance: [
    { id: 'chain', name: 'Змащення ланцюга', intervalKm: 500, currentKm: 435 },
    { id: 'oil', name: 'Заміна моторного мастила', intervalKm: 3000, currentKm: 1850 },
    { id: 'air_filter', name: 'Чистка / заміна повітряного фільтра', intervalKm: 6000, currentKm: 4200 }
  ]
};

let state = loadState();

// Завантаження стану з localStorage
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

// Збереження стану в localStorage
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Чисті функції для математичних розрахунків
function calculateMetrics(entries) {
  const totalDistance = entries.reduce((sum, item) => sum + item.distance, 0);
  const totalLiters = entries.reduce((sum, item) => sum + item.liters, 0);
  const totalCost = entries.reduce((sum, item) => sum + item.liters * item.price, 0);

  const avgConsumption = totalDistance > 0 ? (totalLiters / totalDistance) * 100 : 0;
  const costPerKm = totalDistance > 0 ? totalCost / totalDistance : 0;

  return { totalDistance, avgConsumption, totalCost, costPerKm };
}

// Оновлення верхніх карток статистики
function renderStats() {
  const { totalDistance, avgConsumption, totalCost, costPerKm } = calculateMetrics(state.entries);

  document.getElementById('totalDistance').textContent = `${totalDistance.toFixed(1)} км`;
  document.getElementById('avgConsumption').textContent = `${avgConsumption.toFixed(2)} л/100 км`;
  document.getElementById('totalCost').textContent = `${totalCost.toFixed(0)} грн`;
  document.getElementById('costPerKm').textContent = `${costPerKm.toFixed(2)} грн/км`;
}

// Рендер прогрес-барів технічного обслуговування
function renderMaintenance() {
  const container = document.getElementById('maintenanceList');
  container.innerHTML = '';

  state.maintenance.forEach((item) => {
    const percent = Math.min((item.currentKm / item.intervalKm) * 100, 100);
    let color = 'var(--ok)';
    if (percent >= 90) color = 'var(--danger)';
    else if (percent >= 70) color = 'var(--warn)';

    const card = document.createElement('div');
    card.className = 'maint-item';
    card.innerHTML = `
      <div class="maint-top">
        <strong>${item.name}</strong>
        <span>${item.currentKm.toFixed(0)} / ${item.intervalKm} км</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width: ${percent}%; background: ${color};"></div>
      </div>
      <button class="btn btn-secondary" data-reset-id="${item.id}">Скинути (обслуговано)</button>
    `;
    container.appendChild(card);
  });
}

// Рендер таблиці історії заправок
function renderHistory() {
  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = '';

  if (state.entries.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="color: var(--muted);">Записів поки немає</td></tr>';
    return;
  }

  state.entries.forEach((entry) => {
    const consumption = (entry.liters / entry.distance) * 100;
    const cost = entry.liters * entry.price;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${entry.date}</td>
      <td>${entry.distance} км</td>
      <td>${entry.liters.toFixed(2)} л</td>
      <td>${consumption.toFixed(2)} л/100 км</td>
      <td>${cost.toFixed(0)} грн</td>
      <td><button class="btn btn-danger" data-delete-id="${entry.id}">Видалити</button></td>
    `;
    tbody.appendChild(tr);
  });
}

// Єдина функція перемальовки інтерфейсу
function renderApp() {
  renderStats();
  renderMaintenance();
  renderHistory();
}

// Додавання нового запису
document.getElementById('fuelForm').addEventListener('submit', (e) => {
  e.preventDefault();

  const date = document.getElementById('dateInput').value;
  const distance = parseFloat(document.getElementById('distanceInput').value);
  const liters = parseFloat(document.getElementById('litersInput').value);
  const price = parseFloat(document.getElementById('priceInput').value);

  if (!date || distance <= 0 || liters <= 0 || price <= 0) return;

  const newEntry = {
    id: Date.now(),
    date,
    distance,
    liters,
    price
  };

  state.entries.unshift(newEntry);

  // Додаємо пройдений пробіг до кожного розхідника
  state.maintenance.forEach((item) => {
    item.currentKm += distance;
  });

  saveState();
  renderApp();
  e.target.reset();
  document.getElementById('dateInput').valueAsDate = new Date();
});

// Делегування подій для кнопок скидання ТО
document.getElementById('maintenanceList').addEventListener('click', (e) => {
  const resetId = e.target.dataset.resetId;
  if (!resetId) return;

  const target = state.maintenance.find((m) => m.id === resetId);
  if (target) {
    target.currentKm = 0;
    saveState();
    renderApp();
  }
});

// Делегування подій для видалення запису з історії
document.getElementById('historyTableBody').addEventListener('click', (e) => {
  const deleteId = Number(e.target.dataset.deleteId);
  if (!deleteId) return;

  const removed = state.entries.find((item) => item.id === deleteId);
  if (!removed) return;

  state.entries = state.entries.filter((item) => item.id !== deleteId);

  // Відкочуємо пробіг у лічильниках ТО
  state.maintenance.forEach((item) => {
    item.currentKm = Math.max(0, item.currentKm - removed.distance);
  });

  saveState();
  renderApp();
});

// Очищення всіх записів
document.getElementById('clearAllBtn').addEventListener('click', () => {
  state.entries = [];
  saveState();
  renderApp();
});

// Експорт у JSON-файл
document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `motolog-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

// Імпорт з JSON-файлу
document.getElementById('importInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);
      if (Array.isArray(parsed.entries) && Array.isArray(parsed.maintenance)) {
        state = parsed;
        saveState();
        renderApp();
      } else {
        alert('Некоректна структура JSON-файлу.');
      }
    } catch {
      alert('Помилка читання JSON.');
    }
  };
  reader.readAsText(file);
});

// Ініціалізація дати та перший рендер
document.getElementById('dateInput').valueAsDate = new Date();
renderApp();