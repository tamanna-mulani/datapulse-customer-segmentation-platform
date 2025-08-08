import React from 'react';
import { NavLink } from 'react-router-dom'; // For active link styling
import './Navbar.css'; // Import your CSS file
import logo from '../assets/datapulse_logo.png'; // Import your logo
import overviewIcon from '../assets/overview_icon.png';
import dashboardIcon from '../assets/dashboard_icon.png';
import insightsIcon from '../assets/insights_icon.png';
import segmentationIcon from '../assets/segmentation_icon.png';
import settingsIcon from '../assets/settings_icon.png';
import addPropertyIcon from '../assets/add_property_icon.png';
import logoutIcon from '../assets/logout_icon.png';

const Navbar = () => {
  return (
    <nav className="navbar">
      <div className="logo-container">
        <img src={logo} alt="DataPulse Logo" className="logo" />
      </div>

      <div className="nav-links">
        <NavLink to="/overview" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <img src={overviewIcon} alt="Overview Icon" className="nav-icon" /> Overview
        </NavLink>
        <NavLink to="/dashboard" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <img src={dashboardIcon} alt="Dashboard Icon" className="nav-icon" /> Dashboard
        </NavLink>
        <NavLink to="/customerinsight" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <img src={insightsIcon} alt="Insights Icon" className="nav-icon" /> Customer Insights
        </NavLink>
        <NavLink to="/customersegmentation" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <img src={segmentationIcon} alt="Segmentation Icon" className="nav-icon" /> Segmentation Analysis
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <img src={settingsIcon} alt="Settings Icon" className="nav-icon" /> Settings
        </NavLink>
      </div>

      <div className="nav-bottom">
        <NavLink to="/create-property" className={({ isActive }) => isActive ? "nav-link bottom-link" : "nav-link bottom-link"}>
          <img src={addPropertyIcon} alt="Add Property Icon" className="nav-icon" /> Add Property
        </NavLink>
        <NavLink to="/Login" className={({ isActive }) => isActive ? "nav-link bottom-link" : "nav-link bottom-link"}>
          <img src={logoutIcon} alt="Logout Icon" className="nav-icon" /> Log Out
        </NavLink>
      </div>
    </nav>
  );
};

export default Navbar;