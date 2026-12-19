import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Check, CircleUserRound, Clock3, FolderKanban, LogOut, MessageSquare, Plus, Save, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

type Team = { id: number; name: string; invite_code: string; role: string };
type Paper = { id: number; title: string; goal: string; status: string; updated_at: number; section_count: number; open_tasks: number };
type Section = { id: number; title: string; owner_id: number; owner: string; reviewer_id: number | null; reviewer: string | null; status: string; revision: number };
type SectionDetail = { id: number; title: string; content: string; owner_id: number; reviewer_id: number | null; status: string; revision: number; lock_by: number | null; lock_until: number };
type Comment = { id: number; quote: string; body: string; username: string; resolved: number; created_at: number };
type Revision = { revision: number; note: string; actor_id: number; username: string; created_at: number };
type Activity = { id: number; action: string; target_type: string; target_id: number; detail: string; username: string; created_at: number };
type Task = { id: number; title: string; description: string; status: string; assignee: string | null; due_at: string };
async function workspaceRequest<T extends object>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/workspace${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || `请求失败（${response.status}）`);
  return result as T;
}

const statusLabel: Record<string, string> = { todo: '待开始', doing: '进行中', writing: '撰写中', review: '待审核', rework: '待修改', done: '已定稿' };

export function WorkspacePage() {
  const [user, setUser] = useState<{ id: number; username: string } | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState<number | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [paperId, setPaperId] = useState<number | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [section, setSection] = useState<SectionDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Array<{ id: number; username: string; role: string }>>([]);
  const [locked, setLocked] = useState(false);
  const [content, setContent] = useState('');
  const [commentText, setCommentText] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [paperTitle, setPaperTitle] = useState('');
  const [paperGoal, setPaperGoal] = useState('');
  const [paperTemplate, setPaperTemplate] = useState('论文');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeTeam = useMemo(() => teams.find((team) => team.id === teamId) ?? null, [teams, teamId]);
  const activePaper = useMemo(() => papers.find((paper) => paper.id === paperId) ?? null, [papers, paperId]);
  const activeSection = useMemo(() => sections.find((item) => item.id === section?.id) ?? null, [sections, section?.id]);

  const loadPapers = useCallback(async (id: number) => {
    const result = await workspaceRequest<{ papers: Paper[] }>(`/teams/${id}/papers`);
    setPapers(result.papers);
    setPaperId((current) => current && result.papers.some((p) => p.id === current) ? current : result.papers[0]?.id ?? null);
  }, []);

  const loadPaper = useCallback(async (id: number) => {
    const result = await workspaceRequest<{ paper: Paper; sections: Section[]; tasks: Task[]; activity: Activity[] }>(`/papers/${id}`);
    setSections(result.sections);
    setTasks(result.tasks);
    setActivity(result.activity);
    setSection((current) => current && result.sections.some((s) => s.id === current.id) ? current : null);
  }, []);

  const loadSection = useCallback(async (id: number) => {
    const result = await workspaceRequest<{ section: SectionDetail; comments: Comment[]; revisions: Revision[] }>(`/sections/${id}`);
    setSection(result.section);
    setContent(result.section.content || '');
    setComments(result.comments);
    setRevisions(result.revisions);
    setLocked(false);
  }, []);

  const loadWorkspace = useCallback(async (preferredTeamId?: number | null) => {
    const result = await workspaceRequest<{ user: { id: number; username: string }; teams: Team[] }>('/me');
    setUser(result.user);
    setTeams(result.teams);
    const selected = preferredTeamId ?? teamId;
    const nextTeamId = selected && result.teams.some((team) => team.id === selected) ? selected : result.teams[0]?.id ?? null;
    setTeamId(nextTeamId);
    if (nextTeamId) {
      const roster = await workspaceRequest<{ members: Array<{ id: number; username: string; role: string }> }>(`/teams/${nextTeamId}/members`);
      setMembers(roster.members);
      await loadPapers(nextTeamId);
    }
  }, [loadPapers, teamId]);

  useEffect(() => {
    void loadWorkspace().catch((cause: unknown) => {
      if (cause instanceof Error && !cause.message.includes('请先登录')) setError(cause.message);
    });
  }, [loadWorkspace]);

  useEffect(() => {
    if (paperId) void loadPaper(paperId).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '读取项目失败。'));
    else { setSections([]); setSection(null); setTasks([]); }
  }, [paperId, loadPaper]);

  useEffect(() => {
    if (section?.id) void loadSection(section.id).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '读取章节失败。'));
  }, [section?.id, loadSection]);

  useEffect(() => {
    if (!locked || !section) return undefined;
    const timer = window.setInterval(() => {
      void workspaceRequest(`/sections/${section.id}/lock`, 'POST').catch((cause: unknown) => {
        setLocked(false);
        setError(cause instanceof Error ? cause.message : '编辑锁续期失败，请重新获取编辑权。');
      });
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [locked, section?.id]);

  const run = async (action: () => Promise<void>, success?: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await action(); if (success) setNotice(success); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败，请稍后重试。'); }
    finally { setBusy(false); }
  };

  const handleAuth = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const data = await workspaceRequest<{ user: { id: number; username: string }; teams: Team[] }>(`/${authMode}`, 'POST', { username, password });
      setUser(data.user); setTeams(data.teams); setPassword('');
      const firstTeam = data.teams[0];
      if (firstTeam) {
        setTeamId(firstTeam.id);
        setNotice(authMode === 'register' ? `个人空间已创建，邀请码 ${firstTeam.invite_code}` : '已进入你的研序空间。');
        await loadPapers(firstTeam.id);
        const roster = await workspaceRequest<{ members: typeof members }>(`/teams/${firstTeam.id}/members`);
        setMembers(roster.members);
      }
    });
  };

  const handleTeamChange = async (id: number) => run(async () => {
    setTeamId(id); setPaperId(null); setSection(null);
    const roster = await workspaceRequest<{ members: typeof members }>(`/teams/${id}/members`);
    setMembers(roster.members); await loadPapers(id);
  });

  const createTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    await run(async () => {
      const result = await workspaceRequest<{ team: Team }>('/teams', 'POST', { name: teamName });
      setTeamName(''); await loadWorkspace(result.team.id); setNotice(`团队已创建。把邀请码 ${result.team.invite_code} 分享给成员即可加入。`);
    });
  };

  const joinTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    await run(async () => {
      const result = await workspaceRequest<{ team: Team }>('/teams/join', 'POST', { invite_code: inviteCode });
      setInviteCode(''); await loadWorkspace(result.team.id); setNotice(`已加入「${result.team.name}」。`);
    });
  };

  const createPaper = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!teamId) return;
    await run(async () => {
      const result = await workspaceRequest<{ paper_id: number }>(`/teams/${teamId}/papers`, 'POST', { title: paperTitle, goal: paperGoal, template: paperTemplate });
      setPaperTitle(''); setPaperGoal(''); await loadPapers(teamId); setPaperId(result.paper_id); setNotice('研究项目已创建，章节模板已就绪。');
    });
  };

  const acquireLock = async () => run(async () => {
    if (!section) return;
    await workspaceRequest(`/sections/${section.id}/lock`, 'POST'); setLocked(true); setNotice('编辑锁已取得，保存时会检查版本号。');
  });

  const saveSection = async () => run(async () => {
    if (!section) return;
    const result = await workspaceRequest<{ revision: number }>(`/sections/${section.id}/save`, 'POST', { content, base_revision: section.revision });
    setSection({ ...section, content, revision: result.revision, status: 'writing' });
    await loadSection(section.id);
    if (paperId) await loadPaper(paperId);
    setNotice(`已保存为第 ${result.revision} 版。`);
  });

  const addComment = async (event: React.FormEvent) => {
    event.preventDefault();
    await run(async () => {
      if (!section) return;
      await workspaceRequest(`/sections/${section.id}/comments`, 'POST', { body: commentText });
      setCommentText(''); await loadSection(section.id); setNotice('批注已记录。');
    });
  };

  const submitReview = async () => run(async () => {
    if (!section) return;
    await workspaceRequest(`/sections/${section.id}/submit`, 'POST', {}); setLocked(false);
    if (paperId) await loadPaper(paperId);
    setNotice('章节已提交审核。');
  });

  const reviewSection = async (decision: 'approve' | 'revise') => run(async () => {
    if (!section) return;
    await workspaceRequest(`/sections/${section.id}/review`, 'POST', { decision, comment: commentText });
    setCommentText(''); if (paperId) await loadPaper(paperId); await loadSection(section.id);
    setNotice(decision === 'approve' ? '审核通过，章节已定稿。' : '已退回修改，并向负责人发送批注。');
  });

  const assignSection = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!section) return;
    const form = new FormData(event.currentTarget);
    await run(async () => {
      await workspaceRequest(`/sections/${section.id}/assign`, 'POST', {
        owner_id: Number(form.get('owner_id')),
        reviewer_id: form.get('reviewer_id') ? Number(form.get('reviewer_id')) : null,
      });
      if (paperId) await loadPaper(paperId);
      await loadSection(section.id);
      setNotice('章节分工已更新。');
    });
  };

  const toggleTask = async (task: Task) => {
    await run(async () => {
      await workspaceRequest(`/tasks/${task.id}`, 'POST', { status: task.status === 'done' ? 'todo' : 'done' });
      if (paperId) await loadPaper(paperId);
    });
  };

  const loadRevision = async (revision: number) => run(async () => {
    if (!section) return;
    const result = await workspaceRequest<{ revision: { content: string } }>(`/sections/${section.id}/revisions/${revision}`);
    setContent(result.revision.content);
    setLocked(false);
    setNotice(`已载入第 ${revision} 版。当前内容处于只读状态，可重新获取编辑权后保存为新版本。`);
  });

  const createTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!teamId) return;
    await run(async () => {
      const selectedId = Number(taskAssigneeId);
      const assigneeId = members.some((member) => member.id === selectedId) ? selectedId : user?.id;
      await workspaceRequest(`/teams/${teamId}/tasks`, 'POST', { title: taskTitle, assignee_id: assigneeId, paper_id: paperId, section_id: section?.id });
      setTaskTitle(''); setTaskAssigneeId(''); if (paperId) await loadPaper(paperId); setNotice('科研任务已添加。');
    });
  };

  const signOut = () => void run(async () => {
    await workspaceRequest('/logout', 'POST'); setUser(null); setTeams([]); setTeamId(null); setPapers([]); setPaperId(null); setSection(null); setNotice('已退出研序工作区。');
  });

  if (!user) return (
    <div className="workspace-page">
      <div className="workspace-container">
        <Link className="workspace-back" to="/"><ArrowLeft size={16} /> 返回研序首页</Link>
        <section className="workspace-auth panel-surface">
          <span className="workspace-eyebrow">YANXU // PERSONAL &amp; TEAM RESEARCH</span>
          <h1>进入你的科研空间</h1>
          <p>创建个人空间，或登录后加入团队。论文、任务、批注和修订记录保存在研序项目的独立空间。</p>
          {error && <div className="workspace-alert is-error" role="alert">{error}</div>}
          {notice && <div className="workspace-alert" role="status">{notice}</div>}
          <form className="workspace-form" onSubmit={handleAuth}>
            <label>用户名<input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></label>
            <label>密码<input type="password" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={10} maxLength={128} required /></label>
            <button className="btn-skew btn-skew-cyan" disabled={busy}>{busy ? '处理中…' : authMode === 'register' ? '创建个人空间' : '登录'}</button>
          </form>
          <button className="workspace-text-button" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setError(''); setNotice(''); }}>
            {authMode === 'register' ? '已有账号？登录' : '第一次使用？创建空间'}
          </button>
          <div className="workspace-auth-note"><ShieldCheck size={15} /> 研序账户与其他项目空间相互独立。</div>
        </section>
      </div>
    </div>
  );

  return (
    <div className="workspace-page">
      <div className="workspace-container">
        <header className="workspace-header">
          <Link className="workspace-back" to="/"><ArrowLeft size={16} /> 研序首页</Link>
          <div className="workspace-account"><CircleUserRound size={17} /><span>{user.username}</span><button aria-label="退出登录" onClick={signOut}><LogOut size={15} />退出</button></div>
        </header>
        <div className="workspace-title-row">
          <div><span className="workspace-eyebrow">YANXU // COLLABORATIVE RESEARCH</span><h1>个人与团队工作区</h1><p>从论文分工、章节修订到复现实验，把团队协作留在同一个项目里。</p></div>
          <div className="workspace-trust"><ShieldCheck size={18} /><span>独立空间<br />版本可追溯</span></div>
        </div>
        {(error || notice) && <div className={`workspace-alert ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice(''); }}>×</button></div>}
        <section className="workspace-teambar panel-surface">
          <div className="workspace-team-select"><Users size={18} /><label htmlFor="team-select">当前团队</label><select id="team-select" value={teamId ?? ''} onChange={(e) => void handleTeamChange(Number(e.target.value))}>{teams.map((team) => <option key={team.id} value={team.id}>{team.name} · {team.role === 'owner' ? '负责人' : '成员'}</option>)}</select></div>
          {activeTeam && <div className="workspace-invite"><span>邀请码 <strong>{activeTeam.invite_code}</strong></span><button onClick={() => void navigator.clipboard?.writeText(activeTeam.invite_code)}>复制</button></div>}
          <form className="workspace-inline-form" onSubmit={createTeam}><input aria-label="新团队名称" placeholder="新建团队名称" value={teamName} onChange={(e) => setTeamName(e.target.value)} /><button disabled={busy}><Plus size={15} /> 建团队</button></form>
          <form className="workspace-inline-form" onSubmit={joinTeam}><input aria-label="团队邀请码" placeholder="输入邀请码加入团队" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} /><button disabled={busy}>加入</button></form>
        </section>
        <div className="workspace-grid">
          <aside className="workspace-sidebar">
            <section className="panel-surface workspace-panel">
              <div className="workspace-panel-heading"><div><FolderKanban size={17} /><h2>研究项目</h2></div><span>{papers.length}</span></div>
              <form className="workspace-create-paper" onSubmit={createPaper}>
                <input aria-label="项目标题" placeholder="论文或研究项目名称" value={paperTitle} onChange={(e) => setPaperTitle(e.target.value)} required />
                <select aria-label="项目模板" value={paperTemplate} onChange={(e) => setPaperTemplate(e.target.value)}><option>论文</option><option>开题报告</option><option>文献综述</option><option>实验报告</option></select>
                <textarea aria-label="研究目标" placeholder="研究目标或问题（可选）" value={paperGoal} onChange={(e) => setPaperGoal(e.target.value)} rows={2} />
                <button className="btn-skew btn-skew-cyan" disabled={busy}><Plus size={15} /> 新建研究项目</button>
              </form>
              <div className="workspace-paper-list">{papers.map((paper) => <button key={paper.id} className={`workspace-paper-item ${paper.id === paperId ? 'is-active' : ''}`} onClick={() => { setPaperId(paper.id); setSection(null); }}><strong>{paper.title}</strong><span>{paper.section_count} 个章节 · {paper.open_tasks} 项待办</span></button>)}{!papers.length && <p className="workspace-empty">创建一个研究项目开始协作。</p>}</div>
            </section>
            {activeTeam && <section className="panel-surface workspace-panel"><div className="workspace-panel-heading"><div><Users size={17} /><h2>团队成员</h2></div><span>{members.length}</span></div><div className="workspace-member-list">{members.map((member) => <div key={member.id}><span className="workspace-avatar">{member.username.slice(0, 1).toUpperCase()}</span><span>{member.username}</span><small>{member.role === 'owner' ? '负责人' : '成员'}</small></div>)}</div></section>}
          </aside>
          <main className="workspace-main">
            {activePaper ? <>
              <section className="panel-surface workspace-paper-head"><div><span className="workspace-eyebrow">RESEARCH PROJECT · {activePaper.status}</span><h2>{activePaper.title}</h2><p>{activePaper.goal || '围绕研究问题协作整理章节、来源和实验记录。'}</p></div><div className="workspace-member-faces">{members.slice(0, 5).map((member) => <span title={member.username} key={member.id}>{member.username.slice(0, 1).toUpperCase()}</span>)}</div></section>
              <section className="workspace-editor-layout">
                <div className="panel-surface workspace-panel workspace-sections"><div className="workspace-panel-heading"><div><BookOpen size={17} /><h2>论文目录</h2></div><span>{sections.length} 章</span></div>{sections.map((item) => <button key={item.id} onClick={() => void loadSection(item.id)} className={`workspace-section-item ${item.id === section?.id ? 'is-active' : ''}`}><span className={`workspace-status-dot is-${item.status}`} /><span><strong>{item.title}</strong><small>{item.owner} 负责 · {statusLabel[item.status] || item.status}</small></span><span className="workspace-revision">v{item.revision}</span></button>)}</div>
                <section className="panel-surface workspace-editor">
                  {section ? <>
                    <div className="workspace-editor-heading">
                      <div>
                        <span className="workspace-eyebrow">SECTION · {section.id}</span>
                        <h2>{section.title}</h2>
                        <p>负责人 {activeSection?.owner || user.username} · 当前版本 {section.revision}</p>
                        {activeTeam?.role === 'owner' && (
                          <form className="workspace-assignment" onSubmit={assignSection}>
                            <label>负责人
                              <select name="owner_id" defaultValue={section.owner_id}>
                                {members.map((member) => <option key={member.id} value={member.id}>{member.username}</option>)}
                              </select>
                            </label>
                            <label>审核人
                              <select name="reviewer_id" defaultValue={section.reviewer_id ?? ''}>
                                <option value="">未指定（由其他成员审核）</option>
                                {members.filter((member) => member.id !== section.owner_id).map((member) => <option key={member.id} value={member.id}>{member.username}</option>)}
                              </select>
                            </label>
                            <button disabled={busy}>更新分工</button>
                          </form>
                        )}
                      </div>
                      <div className="workspace-editor-actions">
                        {!locked ? <button onClick={() => void acquireLock()} disabled={busy}>获取编辑权</button> : <button onClick={() => void saveSection()} disabled={busy}><Save size={15} />保存修订</button>}
                        {activeSection?.owner_id === user.id && section.content.trim() && section.status !== 'review' && section.status !== 'done' && <button className="is-primary" onClick={() => void submitReview()} disabled={busy}><Check size={15} />提交审核</button>}
                        {section.status === 'review' && activeSection?.owner_id !== user.id && <><button className="is-primary" onClick={() => void reviewSection('approve')} disabled={busy}><Check size={15} />通过</button><button onClick={() => void reviewSection('revise')} disabled={busy}>退回修改</button></>}
                      </div>
                    </div>
                    <div className="workspace-lock-note"><Clock3 size={14} />{locked ? '编辑锁已取得，将自动续期。保存时会检查版本号。' : section.lock_by && section.lock_until > Date.now() / 1000 ? '当前有其他成员持有编辑锁。' : '编辑前请获取编辑权，其他成员仍可添加批注。'}</div>
                    <textarea className="workspace-content-editor" value={content} onChange={(e) => setContent(e.target.value)} readOnly={!locked} placeholder="从研究问题、方法和证据开始写作。正文会保留每次修订记录。" />
                    <form className="workspace-comment-form" onSubmit={addComment}><label htmlFor="workspace-comment"><MessageSquare size={15} />章节批注</label><div><input id="workspace-comment" placeholder="添加问题、建议或待核对事项" value={commentText} onChange={(e) => setCommentText(e.target.value)} required /><button disabled={busy}>添加批注</button></div></form>
                    <div className="workspace-comments">{comments.map((comment) => <article key={comment.id}><div><strong>{comment.username}</strong><time>{new Date(comment.created_at * 1000).toLocaleString()}</time></div>{comment.quote && <blockquote>{comment.quote}</blockquote>}<p>{comment.body}</p></article>)}{!comments.length && <p className="workspace-empty">还没有批注。</p>}</div>
                    <div className="workspace-revisions"><h3>修订记录</h3>{revisions.map((revision) => <button key={revision.revision} onClick={() => void loadRevision(revision.revision)}><span>v{revision.revision}</span><span>{revision.username}</span><time>{new Date(revision.created_at * 1000).toLocaleString()}</time></button>)}{!revisions.length && <p className="workspace-empty">保存章节后会在这里保留每个版本。</p>}</div>
                  </> : <div className="workspace-editor-empty"><BookOpen size={30} /><h2>选择一个章节</h2><p>编辑时需要短时锁，保存会生成版本记录，提交后由另一位成员审核。</p></div>}
                </section>
              </section>
              <section className="panel-surface workspace-tasks"><div className="workspace-panel-heading"><div><Check size={17} /><h2>科研工作项</h2></div><span>{tasks.filter((task) => task.status !== 'done').length} 待办</span></div><form onSubmit={createTask}><input aria-label="新科研工作项" placeholder="添加检索、实验、数据复核或人工事项" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required /><select aria-label="任务负责人" value={taskAssigneeId} onChange={(e) => setTaskAssigneeId(e.target.value)}><option value="">由我负责</option>{members.filter((member) => member.id !== user.id).map((member) => <option key={member.id} value={member.id}>{member.username}</option>)}</select><button disabled={busy}><Plus size={15} />添加</button></form><div className="workspace-task-list">{tasks.map((task) => <article key={task.id}><span className={`workspace-status-dot is-${task.status}`} /><div><strong>{task.title}</strong><small>{task.assignee || '待分配'}{task.due_at ? ` · 截止 ${task.due_at}` : ''}</small></div><button className={`workspace-task-status ${task.status === 'done' ? 'is-done' : ''}`} onClick={() => void toggleTask(task)}>{task.status === 'done' ? '已完成' : '标为完成'}</button></article>)}{!tasks.length && <p className="workspace-empty">把文献检索、实验和复核拆成可跟进的工作项。</p>}</div></section>
              <section className="panel-surface workspace-tasks"><div className="workspace-panel-heading"><div><Clock3 size={17} /><h2>项目活动记录</h2></div><span>{activity.length} 条</span></div><div className="workspace-activity-list">{activity.map((item) => <article key={item.id}><span className="workspace-activity-dot" /><div><strong>{item.username} · {item.action}</strong><small>{item.detail || `${item.target_type} #${item.target_id}`}</small></div><time>{new Date(item.created_at * 1000).toLocaleString()}</time></article>)}{!activity.length && <p className="workspace-empty">新建项目、保存章节和审核结果都会留在活动记录中。</p>}</div></section>
            </> : <section className="panel-surface workspace-project-empty"><FolderKanban size={30} /><h2>先创建或选择研究项目</h2><p>项目创建后，研序会准备章节目录，并把团队协作记录在当前空间中。</p></section>}
          </main>
        </div>
        <section className="workspace-powered"><ShieldCheck size={15} />章节负责人、短时编辑锁、版本校验、批注与审核流程由研序工作区提供，数据保存在研序独立空间。</section>
      </div>
    </div>
  );
}
