import mongoose from 'mongoose'

const MAX_GROUP_NAME_LENGTH = 80
const MAX_MEMBER_NAME_LENGTH = 80
const MIN_GROUP_MEMBERS = 2
const MAX_GROUP_MEMBERS = 6

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required.'],
      trim: true,
      maxlength: [
        MAX_GROUP_NAME_LENGTH,
        `Group name must be at most ${MAX_GROUP_NAME_LENGTH} characters.`,
      ],
    },
    // The controller always sets this from req.user._id. It is immutable so an
    // update can never hand a group to another account.
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Group owner is required.'],
      immutable: true,
    },
    // Member names are intentionally embedded. Expenses reference a group and
    // a member name; there is no global people collection any more.
    members: {
      type: [String],
      required: [true, 'Members are required.'],
      set: (members) =>
        Array.isArray(members)
          ? members.map((member) =>
              typeof member === 'string' ? member.trim() : member,
            )
          : members,
      validate: [
        {
          validator: (members) =>
            Array.isArray(members) &&
            members.length >= MIN_GROUP_MEMBERS &&
            members.length <= MAX_GROUP_MEMBERS,
          message: `A group must have between ${MIN_GROUP_MEMBERS} and ${MAX_GROUP_MEMBERS} members.`,
        },
        {
          validator: (members) =>
            Array.isArray(members) &&
            members.every(
              (member) =>
                typeof member === 'string' &&
                member.length > 0 &&
                member.length <= MAX_MEMBER_NAME_LENGTH,
            ),
          message: `Every member name must be between 1 and ${MAX_MEMBER_NAME_LENGTH} characters.`,
        },
        {
          validator: (members) =>
            Array.isArray(members) &&
            members.every((member) => typeof member === 'string') &&
            new Set(members.map((member) => member.toLowerCase())).size ===
              members.length,
          message: 'Member names must be unique within a group.',
        },
      ],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// The list query always scopes by owner and returns the newest group first.
groupSchema.index({ owner: 1, createdAt: -1 })

const Group = mongoose.model('Group', groupSchema)

export default Group
export {
  MAX_GROUP_NAME_LENGTH,
  MAX_MEMBER_NAME_LENGTH,
  MAX_GROUP_MEMBERS,
  MIN_GROUP_MEMBERS,
}
