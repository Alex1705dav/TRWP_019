import Pg from 'pg';
const { Pool } = Pg;

class MedicalRelationalStore {
  constructor(pool) {
    this.pool = pool;
  }

  async getMedications() {
    const client = await this.pool.connect();
    try {
      const res = await client.query('SELECT id, name, requires_prescription, stock_quantity FROM medication');
      return res.rows;
    } catch (err) {
      throw new Error(`Error fetching medications: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getMedicationById(id) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        'SELECT id, name, requires_prescription, stock_quantity FROM medication WHERE id = $1',
        [id]
      );
      return res.rows[0] || null;
    } catch (err) {
      throw new Error(`Error fetching medication by ID: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async decreaseMedicationStock(medId, amount) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query(
        `UPDATE medication 
         SET stock_quantity = stock_quantity - $1 
         WHERE id = $2 AND stock_quantity >= $1
         RETURNING stock_quantity`,
        [amount, medId]
      );
      if (res.rowCount === 0) {
        await client.query('ROLLBACK');
        throw new Error('Insufficient stock or medication not found');
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Error decreasing medication stock: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async increaseMedicationStock(medId, amount) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        'UPDATE medication SET stock_quantity = stock_quantity + $1 WHERE id = $2 RETURNING stock_quantity',
        [amount, medId]
      );
      if (res.rowCount === 0) {
        throw new Error('Medication not found');
      }
    } catch (err) {
      throw new Error(`Error increasing medication stock: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getOrders() {
    const client = await this.pool.connect();
    try {
      const res = await client.query('SELECT id, customer_full_name, order_date FROM "order"');
      return res.rows;
    } catch (err) {
      throw new Error(`Error fetching orders: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getOrderById(id) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        'SELECT id, customer_full_name, order_date FROM "order" WHERE id = $1',
        [id]
      );
      return res.rows[0] || null;
    } catch (err) {
      throw new Error(`Error fetching order by ID: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getOrdersByDate(date) {
    const client = await this.pool.connect();
    try {
      const res = await client.query('SELECT id FROM "order" WHERE order_date = $1', [date]);
      return res.rows;
    } catch (err) {
      throw new Error(`Error fetching orders by date: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async createOrder({ id, customerFullName, orderDate }) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `INSERT INTO "order" (id, customer_full_name, order_date)
         VALUES ($1, $2, $3)
         RETURNING id, customer_full_name, order_date`,
        [id, customerFullName, orderDate]
      );
      return res.rows[0];
    } catch (err) {
      throw new Error(`Error creating order: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async updateOrder(orderId, { customerFullName, orderDate }) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `UPDATE "order"
         SET customer_full_name = $1, order_date = $2
         WHERE id = $3
         RETURNING id, customer_full_name, order_date`,
        [customerFullName, orderDate, orderId]
      );
      return res.rows[0] || null;
    } catch (err) {
      throw new Error(`Error updating order: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async deleteOrderWithPositions(orderId) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM order_position WHERE order_id = $1', [orderId]);
      await client.query('DELETE FROM "order" WHERE id = $1', [orderId]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Error deleting order with positions: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async deleteOrdersBeforeDate(date) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM order_position WHERE order_id IN (SELECT id FROM "order" WHERE order_date < $1)', [date]);
      await client.query('DELETE FROM "order" WHERE order_date < $1', [date]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Error cleaning up expired orders: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getPositionById(id) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `SELECT id, order_id, medication_id, count, prescription_confirmed
         FROM order_position
         WHERE id = $1`,
        [id]
      );
      return res.rows[0] || null;
    } catch (err) {
      throw new Error(`Error fetching position by ID: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getPositionsByOrderId(orderId) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `SELECT id, order_id, medication_id, count, prescription_confirmed
         FROM order_position
         WHERE order_id = $1`,
        [orderId]
      );
      return res.rows;
    } catch (err) {
      throw new Error(`Error fetching positions by order ID: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async addPositionToOrder({ id, orderId, medicationId, count, prescriptionConfirmed }) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `INSERT INTO order_position (id, order_id, medication_id, count, prescription_confirmed)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, order_id, medication_id, count, prescription_confirmed`,
        [id, orderId, medicationId, count, prescriptionConfirmed]
      );
      return res.rows[0];
    } catch (err) {
      throw new Error(`Error adding position to order: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async removePosition(positionId) {
    const client = await this.pool.connect();
    try {
      await client.query('DELETE FROM order_position WHERE id = $1', [positionId]);
    } catch (err) {
      throw new Error(`Error removing position: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async movePosition(positionId, targetOrderId) {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        'UPDATE order_position SET order_id = $1 WHERE id = $2 RETURNING id',
        [targetOrderId, positionId]
      );
      if (res.rowCount === 0) {
        throw new Error('Position not found');
      }
    } catch (err) {
      throw new Error(`Error moving position: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async getCurrentDate() {
    const client = await this.pool.connect();
    try {
      const res = await client.query('SELECT business_date FROM app_state LIMIT 1');
      if (res.rowCount === 0) {
        throw new Error('Application state not initialized');
      }
      return res.rows[0].business_date;
    } catch (err) {
      throw new Error(`Error getting current business_date date: ${err.message}`);
    } finally {
      client.release();
    }
  }

  async advanceDay() {
    const client = await this.pool.connect();
    try {
      const res = await client.query(`
        UPDATE app_state 
        SET business_date = business_date + INTERVAL '1 day' 
        RETURNING business_date
      `);
      if (res.rowCount === 0) {
        throw new Error('Failed to advance day: app_state is empty');
      }
      return res.rows[0].business_date;
    } catch (err) {
      throw new Error(`Error advancing day: ${err.message}`);
    } finally {
      client.release();
    }
  }
}

const createMedicalStore = (config) => {
  const pool = new Pool({
    user: config.user,
    host: config.host,
    database: config.dbname,
    password: config.password,
    port: config.port,
    max: config.maxOpenConns || 10,
  });

  return new MedicalRelationalStore(pool);
};

export default createMedicalStore;