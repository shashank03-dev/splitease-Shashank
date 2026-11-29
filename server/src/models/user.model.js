import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'

const MAX_NAME_LENGTH = 80
const MAX_EMAIL_LENGTH = 254
const MIN_PASSWORD_LENGTH = 8
// bcrypt uses at most the first 72 bytes of input. The API caps passwords at
// 72 characters, so ordinary ASCII passwords fit without silent truncation.
const MAX_PASSWORD_LENGTH = 72
const BCRYPT_SALT_ROUNDS = 12

// Deliberately simple: one @, no whitespace, and a dot in the domain. The
// unique index, not the pattern, is the authority on whether an account exists.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      maxlength: [
        MAX_NAME_LENGTH,
        `Name must be at most ${MAX_NAME_LENGTH} characters.`,
      ],
    },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      trim: true,
      lowercase: true,
      maxlength: [
        MAX_EMAIL_LENGTH,
        `Email must be at most ${MAX_EMAIL_LENGTH} characters.`,
      ],
      match: [EMAIL_PATTERN, 'Email must be a valid email address.'],
    },
    password: {
      type: String,
      required: [true, 'Password is required.'],
      // Never load the hash unless a query explicitly asks for it.
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Hash at the model layer so every write path is covered, including future
// password-reset or admin flows. Controllers never store a plain password.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return
  }

  this.password = await bcrypt.hash(this.password, BCRYPT_SALT_ROUNDS)
})

/**
 * Compare a candidate password with the stored hash. The password field must
 * be selected explicitly by the caller (`select('+password')`).
 */
userSchema.methods.verifyPassword = function verifyPassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password)
}

/**
 * The only user shape that may leave the API. Keeping this allow-list in one
 * place makes it hard to leak the hash or future sensitive fields.
 */
userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  }
}

// The unique index is the final duplicate-email guard, including concurrent
// registrations. The controller also checks first for a friendly 409 response.
userSchema.index({ email: 1 }, { unique: true })

const User = mongoose.model('User', userSchema)

export default User
export {
  EMAIL_PATTERN,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
}
