import { Link, useLocation } from 'react-router-dom';

export function Navbar() {
  const { pathname, hash } = useLocation();
  const onHome = pathname === '/';
  const homeLink = (section: string) => `/#${section}`;
  const sectionActive = (section: string) => onHome && hash === `#${section}`;

  return (
    <header className="navbar-root is-scrolled">
      <div className="container navbar-inner">
        <Link to="/" className="brand-mark" aria-label="研序首页">
          <span className="brand-square">研</span>
          <span className="brand-text-group">
            <span className="brand-title">研序</span>
            <span className="brand-sub">研究工作台</span>
          </span>
        </Link>
        <nav className="nav-pill-group" aria-label="主导航">
          <Link className={`nav-pill-link ${onHome && (!hash || hash === '#hero') ? 'is-active' : ''}`} to={homeLink('hero')}>首页</Link>
          <Link className={`nav-pill-link ${sectionActive('demo') ? 'is-active' : ''}`} to={homeLink('demo')}>科研实演</Link>
          <Link className={`nav-pill-link ${sectionActive('overview') ? 'is-active' : ''}`} to={homeLink('overview')}>工作流程</Link>
          <Link className={`nav-pill-link ${sectionActive('case-card') ? 'is-active' : ''}`} to={homeLink('case-card')}>案例卡</Link>
          <Link className={`nav-pill-link ${pathname === '/showcase' || pathname.startsWith('/showcase/') ? 'is-active' : ''}`} to="/showcase">科研工具</Link>
          <Link className={`nav-pill-link ${pathname === '/workspace' ? 'is-active' : ''}`} to="/workspace">个人与团队空间</Link>
          <Link className={`nav-pill-link ${pathname === '/ai' ? 'is-active' : ''}`} to="/ai">AI 助手</Link>
        </nav>
      </div>
    </header>
  );
}
