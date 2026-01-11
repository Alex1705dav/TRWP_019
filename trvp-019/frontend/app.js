const API_BASE = '/api/v1';

let medications = [];
let orders = [];

async function parseApiError(response) {
  try {
    const data = await response.json();
    return data.error || data.message || `Ошибка ${response.status}`;
  } catch (e) {
    return `Ошибка сервера: ${response.status}`;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadMedications();
  await refreshApp();
  setupEventListeners();
});

async function refreshApp() {
  await Promise.all([
    loadCurrentDate(),
    loadOrders()
  ]);
}

async function loadMedications() {
  try {
    const res = await fetch(`${API_BASE}/medications`);
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    const response = await res.json();
    medications = response.data;
    populateMedicationSelects();
  } catch (err) {
    showError('Ошибка загрузки справочника: ' + err.message);
  }
}

async function loadCurrentDate() {
  try {
    const res = await fetch(`${API_BASE}/app/current-date`);
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    const response = await res.json();
    const currentDate = response.data ? response.data.currentDate : response.currentDate;
    document.getElementById('currentDate').textContent = currentDate;
  } catch (err) {
    showError('Ошибка даты: ' + err.message);
  }
}

async function loadOrders() {
  try {
    const res = await fetch(`${API_BASE}/orders`);
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    const response = await res.json();
    orders = response.data;
    renderOrders();
  } catch (err) {
    showError('Ошибка заказов: ' + err.message);
  }
}

function populateMedicationSelects() {
  const selects = document.querySelectorAll('#medicationId, #moveMedicationId');
  selects.forEach(select => {
    select.innerHTML = '';
    medications.forEach(med => {
      const option = document.createElement('option');
      option.value = med.id;
      option.textContent = `${med.name} (${med.stock_quantity} шт${med.requires_prescription ? ', рецепт' : ''})`;
      if (med.requires_prescription) {
        option.classList.add('prescription-required');
      }
      select.appendChild(option);
    });
  });

  const targetSelect = document.getElementById('targetOrderId');
  if (targetSelect) {
    targetSelect.innerHTML = '';
    orders.forEach(order => {
      const option = document.createElement('option');
      option.value = order.id;
      option.textContent = `#${order.id} — ${order.customer_full_name} (${order.order_date})`;
      targetSelect.appendChild(option);
    });
  }
}

function renderOrders() {
  const container = document.getElementById('ordersContainer');
  if (orders.length === 0) {
    container.innerHTML = '<p class="text-muted">Нет активных заказов.</p>';
    return;
  }

  container.innerHTML = '';
  orders.forEach(order => {
    const card = document.createElement('div');
    card.className = 'order-card';
    card.innerHTML = `
      <div class="d-flex justify-content-between">
        <div>
          <strong>Заказ #${order.id}</strong><br>
          <small>ФИО: ${order.customer_full_name}</small><br>
          <small>Дата: ${order.order_date}</small>
        </div>
        <div>
          <button class="btn btn-sm btn-outline-primary edit-order" data-id="${order.id}">✏️ Редактировать</button>
          <button class="btn btn-sm btn-outline-danger delete-order" data-id="${order.id}">🗑️ Удалить</button>
        </div>
      </div>
      <hr>
      <div class="positions-list" id="positions-${order.id}">
        <em>Загрузка позиций...</em>
      </div>
      <button class="btn btn-sm btn-success mt-2 add-position" data-id="${order.id}">+ Добавить препарат</button>
    `;
    container.appendChild(card);
    loadPositionsForOrder(order.id);
  });
}

async function loadPositionsForOrder(orderId) {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderId}/positions`);
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    const response = await res.json();
    const positions = response.data;
    renderPositions(orderId, positions);
  } catch (err) {
    document.getElementById(`positions-${orderId}`).innerHTML = `<span class="text-danger">Ошибка: ${err.message}</span>`;
  }
}

function renderPositions(orderId, positions) {
  const container = document.getElementById(`positions-${orderId}`);
  if (!container) return;

  if (positions.length === 0) {
    container.innerHTML = '<em>Нет препаратов в заказе.</em>';
    return;
  }

  let html = '';
  positions.forEach(pos => {
    const med = medications.find(m => m.id === pos.medication_id);
    html += `
      <div class="position-item d-flex justify-content-between align-items-center">
        <div>
          <strong>${med?.name || 'Неизвестный'}</strong> — ${pos.count} шт
          ${pos.prescription_confirmed ? '✅ рецепт' : med?.requires_prescription ? '⚠️ рецепт не подтверждён' : ''}
        </div>
        <div>
          <button class="btn btn-sm btn-warning move-position" 
                  data-id="${pos.id}" 
                  data-order-id="${orderId}">↔️ Переместить</button>
          <button class="btn btn-sm btn-danger remove-position" 
                  data-id="${pos.id}">🗑️ Удалить</button>
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

function setupEventListeners() {
  document.getElementById('createOrderBtn').addEventListener('click', () => {
    document.getElementById('orderModalLabel').textContent = 'Новый заказ';
    document.getElementById('orderId').value = '';
    document.getElementById('customerFullName').value = '';
    document.getElementById('orderDate').valueAsDate = new Date();
    const modal = new bootstrap.Modal(document.getElementById('orderModal'));
    modal.show();
  });

  document.getElementById('saveOrderBtn').addEventListener('click', saveOrder);

  document.getElementById('ordersContainer').addEventListener('click', (e) => {
    if (e.target.classList.contains('add-position')) {
      const orderId = e.target.dataset.id;
      document.getElementById('positionOrderId').value = orderId;
      const modal = new bootstrap.Modal(document.getElementById('positionModal'));
      modal.show();
    }
  });

  document.getElementById('addPositionBtn').addEventListener('click', addPosition);

  document.getElementById('ordersContainer').addEventListener('click', async (e) => {
    if (e.target.classList.contains('delete-order')) {
      const orderId = e.target.dataset.id;
      if (confirm('Удалить заказ и все его позиции?')) {
        await deleteOrder(orderId);
      }
    }
  });

  document.getElementById('ordersContainer').addEventListener('click', (e) => {
    if (e.target.classList.contains('edit-order')) {
      const orderId = e.target.dataset.id;
      const order = orders.find(o => o.id === orderId);
      if (order) {
        document.getElementById('orderModalLabel').textContent = 'Редактировать заказ';
        document.getElementById('orderId').value = order.id;
        document.getElementById('customerFullName').value = order.customer_full_name;
        document.getElementById('orderDate').value = order.order_date;
        const modal = new bootstrap.Modal(document.getElementById('orderModal'));
        modal.show();
      }
    }
  });

  document.getElementById('ordersContainer').addEventListener('click', async (e) => {
    if (e.target.classList.contains('remove-position')) {
      const posId = e.target.dataset.id;
      if (confirm('Удалить позицию?')) {
        await removePosition(posId);
      }
    }
  });

  document.getElementById('ordersContainer').addEventListener('click', (e) => {
    if (e.target.classList.contains('move-position')) {
      const posId = e.target.dataset.id;
      const currentOrderId = e.target.dataset.orderId;
      document.getElementById('movePositionId').value = posId;
      const targetSelect = document.getElementById('targetOrderId');
      targetSelect.innerHTML = '';
      orders
        .filter(o => o.id !== currentOrderId)
        .forEach(order => {
          const option = document.createElement('option');
          option.value = order.id;
          option.textContent = `#${order.id} — ${order.customer_full_name}`;
          targetSelect.appendChild(option);
        });
      if (targetSelect.options.length === 0) {
        alert('Нет других заказов для перемещения.');
        return;
      }
      const modal = new bootstrap.Modal(document.getElementById('movePositionModal'));
      modal.show();
    }
  });

  document.getElementById('movePositionBtn').addEventListener('click', movePosition);

  document.getElementById('advanceDayBtn').addEventListener('click', async () => {
    if (confirm('Переключить дату на следующий день?\nВсе сегодняшние заказы будут удалены!')) {
      try {
        const res = await fetch(`${API_BASE}/app/advance-day`, { method: 'POST' });
        if (!res.ok) {
          const errorMsg = await parseApiError(res);
          throw new Error(errorMsg);
        }
        await refreshApp();
        showSuccess('День переключён успешно!');
      } catch (err) {
        showError('Ошибка: ' + err.message);
      }
    }
  });
}

async function saveOrder() {
  const orderId = document.getElementById('orderId').value;
  const customerFullName = document.getElementById('customerFullName').value.trim();
  const orderDate = document.getElementById('orderDate').value;

  if (!customerFullName || !orderDate) {
    alert('Заполните все поля');
    return;
  }

  try {
    let res;
    if (orderId) {
      res = await fetch(`${API_BASE}/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerFullName, orderDate })
      });
    } else {
      res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerFullName, orderDate })
      });
    }

    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }

    bootstrap.Modal.getInstance(document.getElementById('orderModal')).hide();
    await refreshApp();
    showSuccess(orderId ? 'Заказ обновлён!' : 'Заказ создан!');
  } catch (err) {
    showError('Ошибка: ' + err.message);
  }
}

async function addPosition() {
  const orderId = document.getElementById('positionOrderId').value;
  const medicationId = document.getElementById('medicationId').value;
  const count = parseInt(document.getElementById('count').value);
  const prescriptionConfirmed = document.getElementById('prescriptionConfirmed').checked;

  if (!medicationId || count <= 0) {
    alert('Заполните все поля');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/orders/${orderId}/positions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medicationId, count, prescriptionConfirmed })
    });

    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }

    bootstrap.Modal.getInstance(document.getElementById('positionModal')).hide();
    await loadPositionsForOrder(orderId);
    await loadMedications();
    showSuccess('Позиция добавлена!');
  } catch (err) {
    showError('Ошибка: ' + err.message);
  }
}

async function deleteOrder(orderId) {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderId}`, { method: 'DELETE' });
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    await refreshApp();
    showSuccess('Заказ удалён.');
  } catch (err) {
    showError('Ошибка: ' + err.message);
  }
}

async function removePosition(posId) {
  try {
    const res = await fetch(`${API_BASE}/positions/${posId}`, { method: 'DELETE' });
    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }
    await refreshApp();
    showSuccess('Позиция удалена.');
  } catch (err) {
    showError('Ошибка: ' + err.message);
  }
}

async function movePosition() {
  const posId = document.getElementById('movePositionId').value;
  const targetOrderId = document.getElementById('targetOrderId').value;

  if (!targetOrderId) {
    alert('Выберите целевой заказ');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/positions/${posId}/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetOrderId })
    });

    if (!res.ok) {
      const errorMsg = await parseApiError(res);
      throw new Error(errorMsg);
    }

    bootstrap.Modal.getInstance(document.getElementById('movePositionModal')).hide();
    await refreshApp();
    showSuccess('Позиция перемещена.');
  } catch (err) {
    showError('Ошибка: ' + err.message);
  }
}

function showError(message) {
  alert('❌ Ошибка: ' + message);
}

function showSuccess(message) {
  alert('✅ ' + message);
}