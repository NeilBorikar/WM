import mongoose from "mongoose";
import { enforceReadOnlySchema } from "./readOnlyGuard.js";

const { Schema } = mongoose;

const bizfolioMandalSchema = new Schema(
  {
    ganpatiTitle: { type: String, trim: true },
    mandalName: { type: String, trim: true },
    area: { type: String, trim: true },
    city: { type: String, trim: true },
    phone: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId },
    createdAt: { type: Date },
  },
  {
    collection: "mandals",
    versionKey: false,
    strict: true,
    autoCreate: false,
    autoIndex: false,
  }
);

enforceReadOnlySchema(bizfolioMandalSchema, "BizFolioMandal");

export function createBizFolioMandalModel(conn) {
  return conn.models.BizFolioMandal || conn.model("BizFolioMandal", bizfolioMandalSchema);
}
