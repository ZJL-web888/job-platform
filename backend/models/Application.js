import mongoose from 'mongoose'

const applicationSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  jobseekerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String }, // 求职者投递时可以留言/简单自我介绍
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
})

// 防止同一个人对同一个职位重复投递
applicationSchema.index({ jobId: 1, jobseekerId: 1 }, { unique: true })

export default mongoose.model('Application', applicationSchema)