import express from 'express';
import cookieParser from 'cookie-parser';
import utils from '../pkg/utils/utils.js';
import errors from '../pkg/errors/errors.js';

const { sendResponse } = utils;
const { ErrInvalidInput, ErrNotFound, ErrConflict } = errors;

class App {
  constructor(medicalService, logger) {
    this.app = express();
    this.logger = logger;
    this.medicalService = medicalService;

    this.app.use(cookieParser());
    this.app.use(express.json());
  }

  ping = (req, res) => {
    this.logger.info('Ping endpoint was called');
    sendResponse(res, req, 200, 'Pong!', null, null, this.logger);
  };

  getOrders = async (req, res) => {
    this.logger.info('Get orders endpoint was called');
    try {
      const orders = await this.medicalService.listOrders();
      sendResponse(res, req, 200, orders, 'Orders retrieved successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to fetch orders');
      return;
    }
  };
  
  getPositionsByOrderId = async (req, res) => {
    this.logger.info('Get positions by order ID endpoint was called');
    const { orderId } = req.params;

    if (!orderId) {
      sendResponse(res, req, 400, null, 'Order ID is required', null, this.logger);
      return;
    }

    try {
      const positions = await this.medicalService.listPositionsByOrderId(orderId);
      sendResponse(res, req, 200, positions, 'Positions retrieved successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to fetch positions');
      return;
    }
  };

  createOrder = async (req, res) => {
    this.logger.info('Create order endpoint was called');
    const { customerFullName, orderDate } = req.body;

    if (!customerFullName || !orderDate) {
      sendResponse(res, req, 400, null, 'customerFullName and orderDate are required', null, this.logger);
      return;
    }

    try {
      const order = await this.medicalService.createOrder({ customerFullName, orderDate });
      sendResponse(res, req, 201, order, 'Order created successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to create order');
      return;
    }
  };

  updateOrder = async (req, res) => {
    this.logger.info('Update order endpoint was called');
    const { orderId } = req.params;
    const { customerFullName, orderDate } = req.body;

    if (!customerFullName || !orderDate) {
      sendResponse(res, req, 400, null, 'customerFullName and orderDate are required', null, this.logger);
      return;
    }

    try {
      const order = await this.medicalService.updateOrder(orderId, { customerFullName, orderDate });
      sendResponse(res, req, 200, order, 'Order updated successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to update order');
      return;
    }
  };

  deleteOrder = async (req, res) => {
    this.logger.info('Delete order endpoint was called');
    const { orderId } = req.params;
    try {
      await this.medicalService.deleteOrder(orderId);
      sendResponse(res, req, 200, null, 'Order deleted successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to delete order');
      return;
    }
  };

  addPosition = async (req, res) => {
    this.logger.info('Add position to order endpoint was called');
    const { orderId } = req.params;
    const { medicationId, count, prescriptionConfirmed } = req.body;

    if (!medicationId || count === undefined) {
      sendResponse(res, req, 400, null, 'medicationId and count are required', null, this.logger);
      return;
    }

    try {
      const position = await this.medicalService.addPositionToOrder({
        orderId,
        medicationId,
        count,
        prescriptionConfirmed,
      });
      sendResponse(res, req, 201, position, 'Position added successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to add position');
      return;
    }
  };

  removePosition = async (req, res) => {
    this.logger.info('Remove position endpoint was called');
    const { positionId } = req.params;
    try {
      await this.medicalService.removePosition(positionId);
      sendResponse(res, req, 200, null, 'Position removed successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to remove position');
      return;
    }
  };

  movePosition = async (req, res) => {
    this.logger.info('Move position endpoint was called');
    const { positionId } = req.params;
    const { targetOrderId } = req.body;

    if (!targetOrderId) {
      sendResponse(res, req, 400, null, 'targetOrderId is required', null, this.logger);
      return;
    }

    try {
      await this.medicalService.movePosition(positionId, targetOrderId);
      sendResponse(res, req, 200, null, 'Position moved successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to move position');
      return;
    }
  };

  getMedications = async (req, res) => {
    this.logger.info('Get medications endpoint was called');
    try {
      const meds = await this.medicalService.listMedications();
      sendResponse(res, req, 200, meds, 'Medications retrieved successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to fetch medications');
      return;
    }
  };

  getCurrentDate = async (req, res) => {
    this.logger.info('Get current date endpoint was called');
    try {
      const currentDate = await this.medicalService.getCurrentDate();
      sendResponse(res, req, 200, { currentDate }, 'Current date retrieved', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to get current date');
      return;
    }
  };

  advanceDay = async (req, res) => {
    this.logger.info('Advance day endpoint was called');
    try {
      const newDate = await this.medicalService.advanceDay();
      sendResponse(res, req, 200, { newDate }, 'Day advanced successfully', null, this.logger);
    } catch (err) {
      this.handleError(res, req, err, 'Failed to advance day');
      return;
    }
  };

  handleError(res, req, err, defaultMessage) {
    this.logger.error(`Error in request: ${err.message}`, { stack: err.stack });

    if (err === ErrInvalidInput) {
      sendResponse(res, req, 400, null, 'Invalid input data', err, this.logger);
    } else if (err === ErrNotFound) {
      sendResponse(res, req, 404, null, 'Resource not found', err, this.logger);
    } else if (err === ErrConflict) {
      sendResponse(res, req, 409, null, 'Resource conflict (e.g., duplicate ID)', err, this.logger);
    } else {
      const statusCode = err.message ? 400 : 500;
      const message = err.message || defaultMessage;
      sendResponse(res, req, statusCode, null, message, err, this.logger);
    }
  }

  run(appConf) {
    this.app.get('/api/v1/ping', this.ping);

    this.app.get('/api/v1/medications', this.getMedications);

    this.app.get('/api/v1/orders', this.getOrders);
    this.app.post('/api/v1/orders', this.createOrder);
    this.app.put('/api/v1/orders/:orderId', this.updateOrder);
    this.app.delete('/api/v1/orders/:orderId', this.deleteOrder);

    this.app.post('/api/v1/orders/:orderId/positions', this.addPosition);
    this.app.get('/api/v1/orders/:orderId/positions', this.getPositionsByOrderId);
    this.app.delete('/api/v1/positions/:positionId', this.removePosition);
    this.app.post('/api/v1/positions/:positionId/move', this.movePosition);

    this.app.get('/api/v1/app/current-date', this.getCurrentDate);
    this.app.post('/api/v1/app/advance-day', this.advanceDay);

    this.app.listen(appConf.appPort, appConf.address, () => {
      console.log(`Pharmacist service running on http://${appConf.address}:${appConf.appPort}`);
    });
  }
}

export default App;