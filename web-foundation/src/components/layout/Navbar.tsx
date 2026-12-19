import { Link } from 'react-router-dom';

export function Navbar() {
  return (
    <header className="navbar-root is-scrolled">
      <div className="container navbar-inner">
        <Link to="/" className="brand-mark" aria-label="研序首页">
          <span className="brand-square">TA</span>
          <span className="brand-text-group">
            <span className="brand-title">研序</span>
            <span className="brand-sub">研究工作台</span>
          </span>
        </Link>
        <nav className="nav-pill-group" aria-label="主导航">
          <a className="nav-pill-link is-active" href="/">首页</a>
          <a className="nav-pill-link" href="/research-b">科研工具</a>
          <a className="nav-pill-link" href="https://www.teamagents.top/app">TeamAgent 论文工作区</a>
        </nav>
      </div>
    </header>
  );
}
