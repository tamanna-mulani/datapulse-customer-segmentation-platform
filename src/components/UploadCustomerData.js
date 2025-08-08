import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './UploadCustomerData.css';
import background from '../assets/background.png';

const UploadCustomerData = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setUploadStatus(null);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setFile(e.dataTransfer.files[0]);
    setUploadStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      alert("Please select a file to upload.");
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:5000/api/upload_data', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setUploadStatus("success");
        alert('File uploaded successfully!');
        navigate('/overview');
      } else {
        try {
          const errorData = await response.json();
          setUploadStatus("error");
          alert(`Error uploading file: ${errorData.message || "Unknown error"}`);
        } catch (jsonError) {
          setUploadStatus("error");
          alert("File upload failed. Please try again.");
          console.error("Non-JSON error response:", await response.text());
        }
      }
    } catch (error) {
      console.error("Upload Error:", error);
      setUploadStatus("error");
      alert('An error occurred during upload.');
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current.click();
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
          <div className="line active"></div>
          <div className="step active">4</div>
        </div>
        <h1 className="heading">Upload Customer Data</h1>
        <p className="description">
          To set up data collection for your company, upload customer and user data in CSV format.
          Once the data is uploaded, the system will process it for analysis,
          providing valuable insights into customer behavior and segmentation.
        </p>

        <div className="upload-box" onDragOver={handleDragOver} onDrop={handleDrop}>
          <p>Drag and drop CSV file here or</p>
          <button type="button" onClick={handleBrowseClick}>Browse</button>
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            ref={fileInputRef}
            style={{ display: 'none' }}
          />
          {file && <p>Selected file: {file.name}</p>}
        </div>

        <form className="form" onSubmit={handleSubmit}>
          {uploadStatus === "success" && <p className="upload-message success">File uploaded successfully!</p>}
          {uploadStatus === "error" && <p className="upload-message error">File upload failed. Please try again.</p>}
          <button type="submit" className="next-button">Finish</button>
        </form>
      </div>
    </div>
  );
};

export default UploadCustomerData;