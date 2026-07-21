import jwt from 'jsonwebtoken'

// 验证token是否有效，并把用户信息挂到req上
export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization
  if (!authHeader) {
    return res.status(401).json({ error: '请先登录' })
  }

  const token = authHeader.split(' ')[1] // 格式是 "Bearer xxxxx"
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = decoded // { userId, role }
    next()
  } catch (error) {
    return res.status(401).json({ error: '登录已过期，请重新登录' })
  }
}

// 检查身份必须是企业
export function requireCompany(req, res, next) {
  if (req.user.role !== 'company') {
    return res.status(403).json({ error: '只有企业账号可以发布职位' })
  }
  next()
  
}
export function requireJobseeker(req, res, next) {
  if (req.user.role !== 'jobseeker') {
    return res.status(403).json({ error: '只有求职者账号可以投递职位' })
  }
  next()
}