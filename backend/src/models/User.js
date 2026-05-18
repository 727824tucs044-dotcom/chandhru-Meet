import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.STUDENT,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    faceEmbedding: {
      type: String, // AES-encrypted JSON array
      default: null,
      select: false,
    },
    hasFaceRegistered: {
      type: Boolean,
      default: false,
    },
    deviceIds: [
      {
        fingerprint: { type: String },
        label: { type: String },
        lastUsed: { type: Date, default: Date.now },
        trusted: { type: Boolean, default: true },
      },
    ],
    currentSessionDevice: {
      type: String,
      default: null,
    },
    refreshToken: {
      type: String,
      select: false,
    },
    lastLoginAt: { type: Date },
    lastLoginIP: { type: String },
    lastLoginLocation: {
      city: String,
      country: String,
      lat: Number,
      lon: Number,
    },
    avatar: { type: String, default: null },
    isSuspicious: { type: Boolean, default: false },
    suspiciousReason: { type: String, default: null },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive fields from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.faceEmbedding;
  return obj;
};

const User = mongoose.model('User', userSchema);
export default User;
