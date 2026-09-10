/**
 * Prize Draw Mongoose model.
 * @module modules/prize-draw/prize-draw.model
 */

import mongoose from 'mongoose';

/**
 * A drawn winner. The entrant's name and employee ID are copied in so the
 * result stays readable even if the entry is later removed.
 */
const winnerSchema = new mongoose.Schema(
  {
    entryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PrizeDrawEntry',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    // Entries made before employee IDs existed have none, so this cannot be
    // required — the UI omits the line when it is empty.
    employeeId: { type: String, default: '', trim: true },
    drawnAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const prizeDrawSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
      trim: true,
    },
    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      trim: true,
      default: '',
    },
    prizeDetails: {
      type: String,
      required: [true, 'Prize details are required'],
      maxlength: [500, 'Prize details cannot exceed 500 characters'],
      trim: true,
    },
    entryMethod: {
      type: String,
      required: [true, 'Entry method is required'],
      enum: {
        values: ['automatic', 'manual', 'questionnaire'],
        message: 'Entry method must be one of: automatic, manual, questionnaire',
      },
    },
    // Only set when entryMethod is 'questionnaire' — the questionnaire an
    // entrant must answer on the entry screen before their entry counts.
    questionnaireId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Questionnaire',
      default: null,
      required: [
        function () {
          return this.entryMethod === 'questionnaire';
        },
        'A questionnaire must be selected for questionnaire-based entry',
      ],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['draft', 'active', 'closed'],
        message: 'Status must be one of: draft, active, closed',
      },
      default: 'active',
      index: true,
    },
    // How many winners this draw has. Fixed when the draw is created: the
    // wheel is spun once per slot, and each result locks as it lands.
    winnerCount: {
      type: Number,
      default: 1,
      min: [1, 'A draw must have at least one winner'],
    },
    winners: {
      type: [winnerSchema],
      default: [],
    },
    // Set when the creator deletes the draw. It stays recoverable, and its
    // entries stay readable, until the retention window runs out.
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

prizeDrawSchema.index({ status: 1, startDate: 1 });
prizeDrawSchema.index({ deletedAt: 1 });

const PrizeDraw = mongoose.model('PrizeDraw', prizeDrawSchema);

export default PrizeDraw;
