import mongoose from 'mongoose'

const conversationSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  jobseekerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
})

// 同一个职位+同一对企业/求职者，只能有一个对话
conversationSchema.index({ jobId: 1, companyId: 1, jobseekerId: 1 }, { unique: true })

export default mongoose.model('Conversation', conversationSchema)