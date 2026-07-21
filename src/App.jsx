import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [form, setForm] = useState({ username: '', password: '', role: 'jobseeker' })
  const [jobs, setJobs] = useState([])
  const [jobForm, setJobForm] = useState({ title: '', description: '', salary: '', location: '' })
  const [showJobForm, setShowJobForm] = useState(false)
  const [error, setError] = useState('')
  const [myApplications, setMyApplications] = useState([])
  const [viewingApplicants, setViewingApplicants] = useState(null)
  const [applicants, setApplicants] = useState([])
  const [conversations, setConversations] = useState([])
  const [showConversations, setShowConversations] = useState(false)
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [messageInput, setMessageInput] = useState('')

  useEffect(() => {
    const savedToken = localStorage.getItem('token')
    const savedUser = localStorage.getItem('user')
    if (savedToken && savedUser) {
      setToken(savedToken)
      setUser(JSON.parse(savedUser))
    }
    fetchJobs()
  }, [])

  useEffect(() => {
    if (user && user.role === 'jobseeker' && token) {
      fetchMyApplications()
    }
  }, [user, token])

  useEffect(() => {
    if (!activeConversation) return
    const interval = setInterval(() => {
      fetchMessages(activeConversation._id)
    }, 3000)
    return () => clearInterval(interval)
  }, [activeConversation])

  const fetchJobs = async () => {
    const res = await fetch('http://localhost:3001/api/jobs')
    const data = await res.json()
    setJobs(data.jobs || [])
  }

  const handleAuthSubmit = async () => {
    setError('')
    const url = authMode === 'login' ? '/api/login' : '/api/register'
    try {
      const res = await fetch(`http://localhost:3001${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || '操作失败')
        return
      }

      if (authMode === 'login') {
        setToken(data.token)
        setUser(data.user)
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))
      } else {
        alert('注册成功，请登录')
        setAuthMode('login')
      }
    } catch (err) {
      setError('网络错误，请重试')
    }
  }

  const handleLogout = () => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  const handlePostJob = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(jobForm),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || '发布失败')
        return
      }
      setJobForm({ title: '', description: '', salary: '', location: '' })
      setShowJobForm(false)
      fetchJobs()
    } catch (err) {
      alert('网络错误，请重试')
    }
  }

  const handleApply = async (jobId) => {
    try {
      const res = await fetch(`http://localhost:3001/api/jobs/${jobId}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: '' }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || '投递失败')
        return
      }
      alert('投递成功！')
      fetchMyApplications()
    } catch (err) {
      alert('网络错误，请重试')
    }
  }

  const fetchMyApplications = async () => {
    const res = await fetch('http://localhost:3001/api/my-applications', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    setMyApplications(data.applications || [])
  }

  const fetchApplicants = async (jobId) => {
    const res = await fetch(`http://localhost:3001/api/jobs/${jobId}/applications`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    setApplicants(data.applications || [])
    setViewingApplicants(jobId)
  }

  const isJobApplied = (jobId) => {
    return myApplications.some(app => app.jobId?._id === jobId)
  }

  const startConversation = async (jobId, jobseekerId) => {
    try {
      const res = await fetch('http://localhost:3001/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jobId, jobseekerId }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || '创建对话失败')
        return
      }
      openConversation(data.conversation)
    } catch (err) {
      alert('网络错误，请重试')
    }
  }

  const fetchConversations = async () => {
    const res = await fetch('http://localhost:3001/api/conversations', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    setConversations(data.conversations || [])
  }

  const openConversation = (conversation) => {
    setActiveConversation(conversation)
    setShowConversations(false)
    fetchMessages(conversation._id)
  }

  const fetchMessages = async (conversationId) => {
    const res = await fetch(`http://localhost:3001/api/conversations/${conversationId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    setMessages(data.messages || [])
  }

  const sendMessage = async () => {
    if (!messageInput.trim()) return
    try {
      const res = await fetch(`http://localhost:3001/api/conversations/${activeConversation._id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: messageInput }),
      })
      if (!res.ok) {
        alert('发送失败')
        return
      }
      setMessageInput('')
      fetchMessages(activeConversation._id)
    } catch (err) {
      alert('网络错误，请重试')
    }
  }

  return (
    <div className="app-container">
      <header className="top-bar">
        <h1>💼 招聘平台</h1>
        {user ? (
          <div className="user-info">
            <button onClick={() => { setShowConversations(!showConversations); if (!showConversations) fetchConversations() }}>
              💬 我的对话
            </button>
            <span>{user.username}（{user.role === 'company' ? '企业' : '求职者'}）</span>
            <button onClick={handleLogout}>退出</button>
          </div>
        ) : (
          <span>未登录</span>
        )}
      </header>

      {!user && (
        <div className="auth-box">
          <div className="auth-tabs">
            <button className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>登录</button>
            <button className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>注册</button>
          </div>

          <input
            type="text"
            placeholder="用户名"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
          <input
            type="password"
            placeholder="密码"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />

          {authMode === 'register' && (
            <div className="role-select">
              <label>
                <input
                  type="radio"
                  checked={form.role === 'jobseeker'}
                  onChange={() => setForm({ ...form, role: 'jobseeker' })}
                />
                求职者
              </label>
              <label>
                <input
                  type="radio"
                  checked={form.role === 'company'}
                  onChange={() => setForm({ ...form, role: 'company' })}
                />
                企业
              </label>
            </div>
          )}

          {error && <p className="error-text">{error}</p>}

          <button className="submit-btn" onClick={handleAuthSubmit}>
            {authMode === 'login' ? '登录' : '注册'}
          </button>
        </div>
      )}

      {user && user.role === 'company' && (
        <div className="post-job-area">
          <button onClick={() => setShowJobForm(!showJobForm)}>
            {showJobForm ? '取消' : '+ 发布新职位'}
          </button>

          {showJobForm && (
            <div className="job-form">
              <input
                type="text"
                placeholder="职位标题"
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
              />
              <textarea
                placeholder="职位描述"
                value={jobForm.description}
                onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              />
              <input
                type="text"
                placeholder="薪资，比如 15k-25k"
                value={jobForm.salary}
                onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })}
              />
              <input
                type="text"
                placeholder="工作地点"
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
              />
              <button onClick={handlePostJob}>确认发布</button>
            </div>
          )}
        </div>
      )}

      <div className="job-list">
        <h2>职位列表</h2>
        {jobs.length === 0 && <p className="empty-text">暂无职位</p>}
        {jobs.map((job) => (
          <div key={job._id} className="job-card">
            <div className="job-title">{job.title}</div>
            <div className="job-meta">
              <span>💰 {job.salary || '面议'}</span>
              <span>📍 {job.location || '未填写'}</span>
              <span>🏢 {job.companyId?.username}</span>
            </div>
            <div className="job-description">{job.description}</div>

            {user && user.role === 'jobseeker' && (
              <button
                className="apply-btn"
                disabled={isJobApplied(job._id)}
                onClick={() => handleApply(job._id)}
              >
                {isJobApplied(job._id) ? '已投递' : '投递'}
              </button>
            )}

            {user && user.role === 'company' && job.companyId?._id === user.userId && (
              <button className="view-applicants-btn" onClick={() => fetchApplicants(job._id)}>
                查看投递者
              </button>
            )}

            {viewingApplicants === job._id && (
              <div className="applicants-list">
                {applicants.length === 0 && <p>暂无投递</p>}
                {applicants.map((app) => (
                  <div key={app._id} className="applicant-item">
                    <span>👤 {app.jobseekerId?.username}</span>
                    <button className="chat-btn" onClick={() => startConversation(job._id, app.jobseekerId._id)}>
                      💬 发起对话
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {showConversations && (
        <div className="conversations-panel">
          <h3>我的对话</h3>
          {conversations.length === 0 && <p>暂无对话</p>}
          {conversations.map((conv) => (
            <div key={conv._id} className="conversation-item" onClick={() => openConversation(conv)}>
              <div>{conv.jobId?.title}</div>
              <div className="conversation-sub">
                {user.role === 'company' ? conv.jobseekerId?.username : conv.companyId?.username}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeConversation && (
        <div className="chat-window">
          <div className="chat-header">
            <span>
              {activeConversation.jobId?.title} —{' '}
              {user.role === 'company' ? activeConversation.jobseekerId?.username : activeConversation.companyId?.username}
            </span>
            <button onClick={() => setActiveConversation(null)}>关闭</button>
          </div>
          <div className="chat-messages">
            {messages.map((msg) => (
              <div
                key={msg._id}
                className={`chat-message ${msg.senderId?._id === user.userId ? 'mine' : 'theirs'}`}
              >
                {msg.text}
              </div>
            ))}
          </div>
          <div className="chat-input-area">
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="输入消息..."
            />
            <button onClick={sendMessage}>发送</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App