import mongoose from 'mongoose'

const MAX_DESCRIPTION_LENGTH = 200

const expenseSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, 'Description is required.'],
      trim: true,
      maxlength: [
        MAX_DESCRIPTION_LENGTH,
        `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`,
      ],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required.'],
      min: [0.01, 'Amount must be greater than 0.'],
      validate: {
        validator: Number.isFinite,
        message: 'Amount must be a finite number.',
      },
    },
    // Since Week 4, paidBy is one of the group's embedded member names rather
    // than a reference to the removed global Person collection.
    paidBy: {
      type: String,
      required: [true, 'paidBy is required.'],
      trim: true,
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group is required.'],
      immutable: true,
    },
    date: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Every read is scoped to a group and ordered newest first.
expenseSchema.index({ group: 1, date: -1, createdAt: -1 })

const Expense = mongoose.model('Expense', expenseSchema)

export default Expense
export { MAX_DESCRIPTION_LENGTH }
