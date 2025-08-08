// BusinessDetails.js
import React, { useState } from 'react';
import './BusinessDetails.css'; // Import the same CSS
import { useNavigate } from 'react-router-dom';
const BusinessDetails = () => {
  const [industryCategory, setIndustryCategory] = useState('');
  const [businessSize, setBusinessSize] = useState('');

  const industryCategories = [
    "Select One", // Default option
    "Retail",
    "Technology",
    "Healthcare",
    "Finance",
    // ... add more categories
  ];
  const businessSizes = [
    "Select One",
    "Small - 1 to 10 employees",
    "Medium - 11 to 100 employees",
    "Large - 101 to 500 employees",
    "Very Large - 501+ employees",
  ];
  const navigate = useNavigate(); 
  const handleNext = () => {
    if (!industryCategory || industryCategory === "Select One") {
      alert("Industry Category is required!");
      return;
    }
    if (!businessSize) {
      alert("Business Size is required!");
      return;
    }
    // Handle navigation to the next step
    navigate('/choose-business-objective');
  };

  return (
    <div className="create-property-container" style={{ backgroundImage: `url(${require('../assets/background.png')})` }}> {/* Corrected image import */}
      <div className="left-side"></div>
      <div className="right-side">
        <div className="steps-bar">
          <div className="step active">1</div>
          <div className="line active"></div>
          <div className="step active">2</div>
          <div className="line"></div>
          <div className="step">3</div>
          <div className="line"></div>
          <div className="step">4</div>
        </div>
        <h1 className="heading">Business Details</h1>
        <p className="description">
          Help us better understand your business by answering the following. Your input helps improve DataPulse.
        </p>
        <form className="form">
          <label>Industry Category (Required)</label>
          <select
            value={industryCategory}
            onChange={(e) => setIndustryCategory(e.target.value)}
          >
            {industryCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <label>Business size (Required)</label> {/* Business Size as dropdown */}
          <select
            value={businessSize}
            onChange={(e) => setBusinessSize(e.target.value)}
          >
            {businessSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>

          <button type="button" className="next-button" onClick={handleNext}>
            Next
          </button>
        </form>
      </div>
    </div>
  );
};

export default BusinessDetails;