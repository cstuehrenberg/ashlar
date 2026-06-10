import { type MouseEvent } from 'react'

export function Nav() {
  const handleDropdownLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.currentTarget.blur()
  }

  return (
    <header className="nav">
      <div className="nav-inner">
        <div className="logo">
          <img src="/assets/logo-256.webp" alt="Ashlar" className="logo-img" />
        </div>
        <nav className="links">
          <div className="dropdown">
            <a className="drop-header" href="#about">About</a>
            <div className="dropdown-menu">
              <a href="#about-overview" onClick={handleDropdownLinkClick}>Overview</a>
              <a href="#about-team" onClick={handleDropdownLinkClick}>Team</a>
            </div>
          </div>

          <div className="dropdown">
            <a className="drop-header" href="#plan">Plan</a>
            <div className="dropdown-menu">
              <a href="#features-product" onClick={handleDropdownLinkClick}>Products</a>
              <a href="#features-attribute" onClick={handleDropdownLinkClick}>Attributes</a>
              <a href="#features-component" onClick={handleDropdownLinkClick}>Components</a>
              <a href="#features-capability" onClick={handleDropdownLinkClick}>Capabilities</a>
              <a href="#features-risk" onClick={handleDropdownLinkClick}>Risks</a>
              <a href="#features-mission" onClick={handleDropdownLinkClick}>Missions</a>
            </div>
          </div>

          <div className="dropdown">
            <a className="drop-header" href="#plan">Explore</a>
            <div className="dropdown-menu">
              <a href="#features-product" onClick={handleDropdownLinkClick}>Products</a>
              <a href="#features-cycle" onClick={handleDropdownLinkClick}>Cycles</a>
              <a href="#features-mission" onClick={handleDropdownLinkClick}>Missions</a>
              <a href="#features-charter" onClick={handleDropdownLinkClick}>Charters</a>
              <a href="#features-session" onClick={handleDropdownLinkClick}>Sessions</a>
              <a href="#features-debrief" onClick={handleDropdownLinkClick}>Debriefs</a>
            </div>
          </div>

          <div className="dropdown">
            <a className="drop-header" href="#plan">Analyze</a>
            <div className="dropdown-menu">
    
            </div>
          </div>

          <div className="dropdown">
            <a className="drop-header" href="#contact">Contact</a>
            <div className="dropdown-menu">
              <a href="#contact-support" onClick={handleDropdownLinkClick}>Support</a>
              <a href="#contact-sales" onClick={handleDropdownLinkClick}>Sales</a>
              <a href="#contact-careers" onClick={handleDropdownLinkClick}>Careers</a>
            </div>
          </div>
        </nav>
      </div>
    </header>
  )
}
