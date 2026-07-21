import Conversation from './models/Conversation.js'
import Message from './models/Message.js'
import Application from './models/Application.js'
import { authMiddleware, requireCompany, requireJobseeker } from './middleware.js'
import Job from './models/Job.js'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import mongoose from 'mongoose'

dotenv.config()

const app = express()
app.use(cors())
app.use(express.json())

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ 数据库连接成功'))
  .catch((err) => console.error('❌ 数据库连接失败：', err))
  import User from './models/User.js'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
// 注册接口
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, role } = req.body

    if (!username || !password || !role) {
      return res.status(400).json({ error: '请填写完整信息' })
    }

    const existingUser = await User.findOne({ username })
    if (existingUser) {
      return res.status(400).json({ error: '用户名已被注册' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const newUser = new User({ username, password: hashedPassword, role })
    await newUser.save()

    res.json({ message: '注册成功' })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '注册失败，请稍后再试' })
  }
})

// 登录接口
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body

    const user = await User.findOne({ username })
    if (!user) {
      return res.status(400).json({ error: '用户名或密码错误' })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(400).json({ error: '用户名或密码错误' })
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    res.json({
  token,
  user: { userId: user._id, username: user.username, role: user.role },
})
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '登录失败，请稍后再试' })
  }
})
// 发布职位（需要登录 + 必须是企业身份）
app.post('/api/jobs', authMiddleware, requireCompany, async (req, res) => {
  try {
    const { title, description, salary, location } = req.body

    if (!title || !description) {
      return res.status(400).json({ error: '职位标题和描述是必填的' })
    }

    const newJob = new Job({
      title,
      description,
      salary,
      location,
      companyId: req.user.userId,
    })
    await newJob.save()

    res.json({ message: '发布成功', job: newJob })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '发布失败，请稍后再试' })
  }
})

// 获取职位列表（不需要登录，任何人都能看）
app.get('/api/jobs', async (req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 }).populate('companyId', 'username')
    res.json({ jobs })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '获取职位失败' })
  }
})
// 删除职位（需要登录 + 必须是发布者本人）
app.delete('/api/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id)
    if (!job) {
      return res.status(404).json({ error: '职位不存在' })
    }
    if (job.companyId.toString() !== req.user.userId) {
      return res.status(403).json({ error: '只能删除自己发布的职位' })
    }
    await Job.findByIdAndDelete(req.params.id)
    res.json({ message: '删除成功' })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '删除失败' })
  }
})
// 投递职位（需要登录 + 必须是求职者）
app.post('/api/jobs/:jobId/apply', authMiddleware, requireJobseeker, async (req, res) => {
  try {
    const { message } = req.body
    const { jobId } = req.params

    const job = await Job.findById(jobId)
    if (!job) {
      return res.status(404).json({ error: '职位不存在' })
    }

    const existing = await Application.findOne({ jobId, jobseekerId: req.user.userId })
    if (existing) {
      return res.status(400).json({ error: '你已经投递过这个职位了' })
    }

    const application = new Application({
      jobId,
      jobseekerId: req.user.userId,
      message,
    })
    await application.save()

    res.json({ message: '投递成功' })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '投递失败，请稍后再试' })
  }
})

// 求职者查看自己投递过的记录
app.get('/api/my-applications', authMiddleware, requireJobseeker, async (req, res) => {
  try {
    const applications = await Application.find({ jobseekerId: req.user.userId })
      .populate('jobId')
      .sort({ createdAt: -1 })
    res.json({ applications })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '获取投递记录失败' })
  }
})

// 企业查看某个职位收到的投递
app.get('/api/jobs/:jobId/applications', authMiddleware, requireCompany, async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId)
    if (!job) {
      return res.status(404).json({ error: '职位不存在' })
    }
    if (job.companyId.toString() !== req.user.userId) {
      return res.status(403).json({ error: '只能查看自己发布职位的投递' })
    }

    const applications = await Application.find({ jobId: req.params.jobId })
      .populate('jobseekerId', 'username')
      .sort({ createdAt: -1 })
    res.json({ applications })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '获取投递记录失败' })
  }
})
// 发起对话（企业针对某个投递者+职位，创建一个对话；如果已存在则直接返回已有的）
app.post('/api/conversations', authMiddleware, requireCompany, async (req, res) => {
  try {
    const { jobId, jobseekerId } = req.body

    let conversation = await Conversation.findOne({
      jobId,
      companyId: req.user.userId,
      jobseekerId,
    })

    if (!conversation) {
      conversation = new Conversation({
        jobId,
        companyId: req.user.userId,
        jobseekerId,
      })
      await conversation.save()
    }

    res.json({ conversation })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '创建对话失败' })
  }
})

// 获取当前用户参与的所有对话（企业或求职者都能用）
app.get('/api/conversations', authMiddleware, async (req, res) => {
  try {
    const filter = req.user.role === 'company'
      ? { companyId: req.user.userId }
      : { jobseekerId: req.user.userId }

    const conversations = await Conversation.find(filter)
      .populate('jobId', 'title')
      .populate('companyId', 'username')
      .populate('jobseekerId', 'username')
      .sort({ createdAt: -1 })

    res.json({ conversations })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '获取对话列表失败' })
  }
})

// 发送消息
app.post('/api/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const { text } = req.body
    const conversation = await Conversation.findById(req.params.id)

    if (!conversation) {
      return res.status(404).json({ error: '对话不存在' })
    }

    const isParticipant =
      conversation.companyId.toString() === req.user.userId ||
      conversation.jobseekerId.toString() === req.user.userId
    if (!isParticipant) {
      return res.status(403).json({ error: '你不是这个对话的参与者' })
    }

    const message = new Message({
      conversationId: req.params.id,
      senderId: req.user.userId,
      text,
    })
    await message.save()

    res.json({ message })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '发送消息失败' })
  }
})

// 获取某个对话的消息记录
app.get('/api/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
    if (!conversation) {
      return res.status(404).json({ error: '对话不存在' })
    }

    const isParticipant =
      conversation.companyId.toString() === req.user.userId ||
      conversation.jobseekerId.toString() === req.user.userId
    if (!isParticipant) {
      return res.status(403).json({ error: '你不是这个对话的参与者' })
    }

    const messages = await Message.find({ conversationId: req.params.id })
      .populate('senderId', 'username')
      .sort({ createdAt: 1 })

    res.json({ messages })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: '获取消息失败' })
  }
})
app.listen(3001, () => {
  console.log('后端服务器已启动：http://localhost:3001')
})