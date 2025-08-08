import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ChooseBusinessObjectives.css';
import background from '../assets/background.png';
import leadsIcon from '../assets/leads_icon.png'; // Import your icons
import salesIcon from '../assets/sales_icon.png';
import trafficIcon from '../assets/traffic_icon.png';
import engagementIcon from '../assets/engagement_icon.png';


const ChooseBusinessObjectives = () => {
  const navigate = useNavigate();
  const [businessObjectives, setBusinessObjectives] = useState([]);

  const objectives = [
    {
      name: "Leads",
      description: "Track actions that identify visitors as potential customers.",
      icon: leadsIcon,
    },
    {
      name: "Traffic",
      description: "Measure who is visiting the website or app and their sources.",
      icon: trafficIcon,
    },
    {
      name: "User Engagement and Retention",
      description: "Analyse and optimize user engagement and retention.",
      icon: engagementIcon,
    },
  ];

  const handleObjectiveChange = (objectiveName) => {
    setBusinessObjectives((prevObjectives) => {
      if (prevObjectives.includes(objectiveName)) {
        return prevObjectives.filter((obj) => obj !== objectiveName);
      } else {
        return [...prevObjectives, objectiveName];
      }
    });
  };

  const handleNext = () => {
    if (businessObjectives.length === 0) {
      alert("Please select at least one business objective.");
      return;
    }
    navigate('/upload-customer-data');
  };

  return (
    <div className="create-property-container" style={{ backgroundImage: `url(${background})` }}>
      <div className="left-side"></div>
      <div className="right-side">
        <div className="steps-bar">
          <div className="step active">1</div>
          <div className="line active"></div>
          <div className="step active">2</div>
          <div className="line active"></div>
          <div className="step active">3</div>
          <div className="line"></div>
          <div className="step">4</div>
        </div>
        <h1 className="heading">Choose Business Objectives</h1>
        <p className="description">
          For reports that are personalized to your business, select the topics most important to you.
        </p>
        <form className="form">
          <div className="objectives-list">
            {objectives.map((objective) => (
              <div key={objective.name} className="objective-item"> {/* Added a container for each objective */}
                <img src={objective.icon} alt={objective.name} className="objective-icon" /> {/* Icon */}
                <div className="objective-text">  {/* Container for text content */}
                  <h3>{objective.name}</h3>
                  <p>{objective.description}</p>
                </div>
                <input
                  type="checkbox"
                  value={objective.name}
                  checked={businessObjectives.includes(objective.name)}
                  onChange={() => handleObjectiveChange(objective.name)}
                  className="objective-checkbox" // Added class for checkbox styling
                />
              </div>
            ))}
          </div>

          <button type="button" className="next-button" onClick={handleNext}>
            Next
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChooseBusinessObjectives;
