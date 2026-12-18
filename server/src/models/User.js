import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Excluded from queries unless asked for with .select('+passwordHash')
    passwordHash: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, { _id, name, email, createdAt }) => ({ id: _id, name, email, createdAt }),
    },
  },
);

export const User = mongoose.model('User', userSchema);
