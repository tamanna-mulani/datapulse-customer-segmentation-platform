import React, { useState } from 'react';
import './SignUp.css';

const SignUp = () => {
  const [password, setPassword] = useState('');
  const [passwordStrength, setPasswordStrength] = useState('');
  const [error, setError] = useState('');

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);

    const hasLetters = /[a-zA-Z]/.test(value);
    const hasNumbers = /[0-9]/.test(value);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(value);

    if (hasLetters && hasNumbers && hasSpecial) {
      setPasswordStrength('Strong');
    } else if (hasLetters && hasNumbers) {
      setPasswordStrength('Moderate');
    } else if (hasLetters) {
      setPasswordStrength('Weak');
    } else {
      setPasswordStrength('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const companyName = document.getElementById('company-name').value.trim();
    const email = document.getElementById('email').value.trim();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    if (!companyName || !email || !username || !password) {
      alert('All fields are required!');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      alert('Please enter a valid email address!');
      return;
    }
    if (passwordStrength !== 'Strong') {
      alert('Password must be strong (letters, numbers, and special characters)!');
      return;
    }

    // Make the API call to save the data
    try {
      const response = await fetch('http://localhost:5000/api/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyName,
          email,
          username,
          password
        }),
      });

      const data = await response.json();
      if (response.ok) {
        alert('Sign-Up Successful!');
      } else {
        setError(data.message);
      }
    } catch (error) {
      console.error('Error:', error);
      setError('Something went wrong. Please try again later.');
    }
  };

  return (
    <div className="signup-container">
      <div className="signup-left"></div>
      <div className="signup-right">
        <h1>See Beyond the Numbers – Discover What Drives Your Customers!</h1>
        <p className="subtitle">Sign up and create your account here!</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="company-name">Company Name</label>
          <input type="text" id="company-name" placeholder="Enter your company name" />

          <label htmlFor="email">E-mail Address</label>
          <input type="email" id="email" placeholder="Enter your email address" />

          <label htmlFor="username">Create Username</label>
          <input type="text" id="username" placeholder="Create your username" />

          <label htmlFor="password">Create Your Password</label>
          <div className="password-field">
            <input
              type="password"
              id="password"
              placeholder="Create your password"
              value={password}
              onChange={handlePasswordChange}
            />
            <span className={`password-strength ${passwordStrength.toLowerCase()}`}>
              {passwordStrength}
            </span>
          </div>

          <button type="submit" href="/create-property" className="signup-button">Sign Up</button>
        </form>
        {error && <p className="error-message">{error}</p>}
        <p className="login-link">
          Already have an account? <a href="/login">Log In</a>
        </p>
      </div>
    </div>
  );
};

export default SignUp;
