import express from "express";

import {
  getTransactions,
  getTransactionSummary,
  getTransactionById,
  createIncomingTransaction,
  createOutgoingTransaction,
  createStockAdjustment
} from "../controllers/transactions.controller.js";

import { authenticateToken, authorizeRoles } from "../middlewares/auth.middleware.js";
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();

router.use(authenticateToken);
router.use(recordActivity);

router.get("/summary", getTransactionSummary);
router.get("/:id", getTransactionById);
router.get("/", getTransactions);
router.post("/incoming", (req, res, next) => {
  if (req.body?.transaction_type === "OPENING_BALANCE") {
    return authorizeRoles("admin")(req, res, next);
  }
  return next();
}, createIncomingTransaction);
router.post("/outgoing", createOutgoingTransaction);
router.post("/adjustment", createStockAdjustment);

export default router;
