import React from 'react';
import { useNavigate } from 'react-router-dom'; // Import useNavigate for navigation
import './LoginPage.css';

const LoginPage = () => {
  const navigate = useNavigate(); // Initialize navigate function

  const handleLogin = (e) => {
    e.preventDefault();
    // Add authentication logic here, if needed
    navigate('/create-property'); // Navigate to the create property page
  };

  return (
    <div className="login-container">
      <div className="login-left"></div>
      <div className="login-right">
        <h1>See Beyond the Numbers – Discover What Drives Your Customers!</h1>
        <p className="subtitle">Log In to Your Account Here!</p>
        <form onSubmit={handleLogin}>
          <label htmlFor="username">Company Username</label>
          <input type="text" id="username" placeholder="Enter your username" />
          <label htmlFor="password">Enter Password</label>
          <input type="password" id="password" placeholder="Enter your password" />
          <button type="submit" className="login-button">Login</button>
        </form>
        <p className="create-account">
          Or <a href="/signup">create an account</a> if not registered.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
