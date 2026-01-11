import { randomUUID } from 'crypto';
import errors from '../pkg/errors/errors.js';

const { ErrNotFound, ErrInvalidInput, ErrConflict } = errors;

class MedicalService {
  constructor(medicalStore) {
    this.store = medicalStore;
  }

  async listMedications() {
    const medications = await this.store.getMedications();
    return medications;
  }

  async listOrders() {
    const orders = await this.store.getOrders();
    return orders;
  }

  async listPositionsByOrderId(orderId) {
    if (!orderId) {
      throw ErrInvalidInput;
    }

    const positions = await this.store.getPositionsByOrderId(orderId);
    return positions;
  }


  async createOrder(orderData) {
    const { customerFullName, orderDate } = orderData;

    if (!customerFullName || !orderDate) {
      throw ErrInvalidInput;
    }

    const date = new Date(orderDate);
    if (isNaN(date.getTime())) {
      throw new Error('Invalid date format');
    }

    const orderDateString = date.toISOString().split('T')[0];
    const currentDate = await this.getCurrentDate();

    if (orderDateString < currentDate) {
      throw new Error('Order date cannot be in the past');
    }

    const id = randomUUID();
    const existing = await this.store.getOrderById(id);
    if (existing) {
      throw ErrConflict;
    }

    const order = await this.store.createOrder({
      id,
      customerFullName,
      orderDate: orderDateString,
    });

    return order;
  }

  async updateOrder(orderId, updateData) {
    if (!orderId) throw ErrInvalidInput;

    const { customerFullName, orderDate } = updateData;
    if (!customerFullName || !orderDate) throw ErrInvalidInput;

    const date = new Date(orderDate);
    if (isNaN(date.getTime())) {
      throw new Error('Invalid date format');
    }

    const orderDateString = date.toISOString().split('T')[0];
    const currentDate = await this.getCurrentDate();

    if (orderDateString < currentDate) {
      throw new Error('Order date cannot be in the past');
    }

    const order = await this.store.updateOrder(orderId, {
      customerFullName,
      orderDate: orderDateString,
    });

    if (!order) {
      throw ErrNotFound;
    }

    return order;
  }

  async deleteOrder(orderId) {
    if (!orderId) throw ErrInvalidInput;

    const exists = await this.store.getOrderById(orderId);
    if (!exists) {
      throw ErrNotFound;
    }

    const positions = await this.store.getPositionsByOrderId(orderId);
    for (const pos of positions) {
      await this.store.increaseMedicationStock(pos.medication_id, pos.count);
    }

    await this.store.deleteOrderWithPositions(orderId);
  }

  async addPositionToOrder(positionData) {
    const { orderId, medicationId, count, prescriptionConfirmed = false } = positionData;

    if (!orderId || !medicationId || count === undefined) {
      throw ErrInvalidInput;
    }

    if (typeof count !== 'number' || count <= 0 || !Number.isInteger(count)) {
      throw new Error('Count must be a positive integer');
    }

    const order = await this.store.getOrderById(orderId);
    if (!order) throw ErrNotFound;

    const med = await this.store.getMedicationById(medicationId);
    if (!med) throw ErrNotFound;

    if (med.requires_prescription && !prescriptionConfirmed) {
      throw new Error('Prescription is required for this medication');
    }

    if (med.stock_quantity < count) {
      throw new Error(
        `Insufficient stock for medication "${med.name}". Available: ${med.stock_quantity}, requested: ${count}`
      );
    }

    const id = randomUUID();
    const existingPos = await this.store.getPositionById(id);
    if (existingPos) throw ErrConflict;

    await this.store.decreaseMedicationStock(medicationId, count);

    const position = await this.store.addPositionToOrder({
      id,
      orderId,
      medicationId,
      count,
      prescriptionConfirmed: !!prescriptionConfirmed,
    });

    return position;
  }

  async removePosition(positionId) {
    if (!positionId) throw ErrInvalidInput;

    const position = await this.store.getPositionById(positionId);
    if (!position) throw ErrNotFound;

    await this.store.increaseMedicationStock(position.medication_id, position.count);

    await this.store.removePosition(positionId);
  }

  async movePosition(positionId, targetOrderId) {
    if (!positionId || !targetOrderId) throw ErrInvalidInput;

    const position = await this.store.getPositionById(positionId);
    if (!position) throw ErrNotFound;

    const targetOrder = await this.store.getOrderById(targetOrderId);
    if (!targetOrder) throw ErrNotFound;

    if (position.order_id === targetOrderId) {
      throw new Error('Position is already in the target order');
    }

    await this.store.movePosition(positionId, targetOrderId);
  }

  async getCurrentDate() {
    const currentDate = await this.store.getCurrentDate();
    return currentDate;
  }

  async advanceDay() {
    const currentDate = await this.getCurrentDate();

    const ordersToComplete = await this.store.getOrdersByDate(currentDate);

    for (const order of ordersToComplete) {
      await this.store.deleteOrderWithPositions(order.id);
    }

    const medications = await this.store.getMedications();
    for (const med of medications) {
      const restock = Math.floor(Math.random() * 50) + 1;
      await this.store.increaseMedicationStock(med.id, restock);
    }

    const newDate = await this.store.advanceDay();
    return newDate;
  }

  async cleanupExpiredOrders() {
    const currentDate = await this.getCurrentDate();
    await this.store.deleteOrdersBeforeDate(currentDate);
  }
}

export default MedicalService;