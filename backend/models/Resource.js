import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Resource title is required'], trim: true },
    description: { type: String, default: '', trim: true },
    type: {
      type: String,
      enum: [
        'video',
        'article',
        'playlist',
        'sheet',
        'notes',
        'tutorial',
        'course',
        'practice',
        'channel',
        'productivity',
        'other',
      ],
      default: 'article',
    },
    url: { type: String, required: [true, 'Resource URL is required'], trim: true },
    category: { type: String, required: [true, 'Resource category/subject is required'], trim: true },
    tags: [{ type: String, trim: true, lowercase: true }],
    branch: { type: String, default: '', trim: true },
    semester: { type: Number, min: 1, max: 12, default: null },
    reason: { type: String, trim: true },
    source: { type: String, enum: ['admin', 'curated'], default: 'admin' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

resourceSchema.index({ category: 1, isActive: 1, createdAt: -1 });
resourceSchema.index({ source: 1, createdAt: -1 });

const Resource = mongoose.model('Resource', resourceSchema);
export default Resource;
