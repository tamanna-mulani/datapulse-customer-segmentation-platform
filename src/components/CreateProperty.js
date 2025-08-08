import React, { useState } from 'react';
import './CreateProperty.css';
import background from '../assets/background.png';
import { useNavigate } from 'react-router-dom';

const CreateProperty = () => {
  const [propertyName, setPropertyName] = useState('');
  const [timeZone, setTimeZone] = useState('');
  const [currency, setCurrency] = useState('');

  const timeZones = [
    "UTC+14:00 Christmas Island/Kiribati (LINT - Kiritimati)",
    "UTC+13:45 Chatham Islands/New Zealand (CHADT - Chatham Islands)",
    "UTC+13:00 New Zealand and 5 more (NZDT - Auckland)",
    "UTC+12:00 Fiji, small region of Russia and 7 more (ANAT - Anadyr)",
    "UTC+11:00 Much of Australia and 6 more (AEDT - Melbourne)",
    "UTC+10:30 Small region of Australia (ACDT - Adelaide)",
    "UTC+10:00 Queensland/Australia and 6 more (AEST - Brisbane)",
    "UTC+09:30 Northern Territory/Australia (ACST - Darwin)",
    "UTC+09:00 Japan, South Korea and 5 more (JST - Tokyo)",
    "UTC+08:45 Western Australia/Australia (ACWST - Eucla)",
    "UTC+08:00 China, Philippines and 11 more (CST - Beijing)",
    "UTC+07:00 Much of Indonesia, Thailand and 7 more (WIB - Jakarta)",
    "UTC+06:30 Myanmar and Cocos Islands (MMT - Yangon)",
    "UTC+06:00 Bangladesh and 5 more (BST - Dhaka)",
    "UTC+05:45 Nepal (NPT - Kathmandu)",
    "UTC+05:30 India and Sri Lanka (IST - New Delhi)",
    "UTC+05:00 Pakistan and 9 more (UZT - Tashkent)",
    "UTC+04:30 Afghanistan (AFT - Kabul)",
    "UTC+04:00 Azerbaijan and 8 more (GST - Dubai)",
    "UTC+03:30 Iran (IRST - Tehran)",
    "UTC+03:00 Moscow/Russia and 23 more (MSK - Moscow)",
    "UTC+02:00 Greece and 30 more (EET - Cairo)",
    "UTC+01:00 Germany and 45 more (CET - Brussels)",
    "UTC+00:00 United Kingdom and 24 more (GMT - London)",
    "UTC-01:00 Azores/Portugal and Cabo Verde (CVT - Praia)",
    "UTC-02:00 Most of Greenland and 2 more (WGT - Nuuk)",
    "UTC-03:00 Most of Brazil, Argentina and 8 more (ART - Buenos Aires)",
    "UTC-03:30 Newfoundland and Labrador/Canada (NST - St. John's)",
    "UTC-04:00 Some regions of Canada and 29 more (VET - Caracas)",
    "UTC-05:00 Regions of USA and 14 more (EST - New York)",
    "UTC-06:00 Regions of USA and 9 more (CST - Mexico City)",
    "UTC-07:00 Some regions of USA and 2 more (MST - Calgary)",
    "UTC-08:00 Regions of USA and 4 more (PST - Los Angeles)",
    "UTC-09:00 Alaska/USA and regions of French Polynesia (AKST - Anchorage)",
    "UTC-09:30 Marquesas Islands/French Polynesia (MART - Taiohae)",
    "UTC-10:00 Small region of USA and 3 more (HST - Honolulu)",
    "UTC-11:00 Regions of US Minor Outlying Islands and 2 more (NUT - Alofi)",
    "UTC-12:00 Regions of US Minor Outlying Islands"
  ];

  const currencies = [
    "AED", "AFN", "ALL", "AMD", "ANG", "AOA", "ARS", "AUD", "AWG", "AZN", 
    "BAM", "BBD", "BDT", "BGN", "BHD", "BIF", "BMD", "BND", "BOB", "BRL", 
    "BSD", "BTN", "BWP", "BYN", "BZD", "CAD", "CDF", "CHF", "CLP", "CNY", 
    "COP", "CRC", "CUP", "CVE", "CZK", "DJF", "DKK", "DOP", "DZD", "EGP", 
    "ERN", "ETB", "EUR", "FJD", "FKP", "FOK", "GBP", "GEL", "GGP", "GHS", 
    "GIP", "GMD", "GNF", "GTQ", "GYD", "HKD", "HNL", "HRK", "HTG", "HUF", 
    "IDR", "ILS", "IMP", "INR", "IQD", "IRR", "ISK", "JEP", "JMD", "JOD", 
    "JPY", "KES", "KGS", "KHR", "KID", "KMF", "KRW", "KWD", "KYD", "KZT", 
    "LAK", "LBP", "LKR", "LRD", "LSL", "LYD", "MAD", "MDL", "MGA", "MKD", 
    "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN", 
    "NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", 
    "PHP", "PKR", "PLN", "PYG", "QAR", "RON", "RSD", "RUB", "RWF", "SAR", 
    "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE", "SOS", "SRD", "SSP", 
    "STN", "SYP", "SZL", "THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", 
    "TVD", "TWD", "TZS", "UAH", "UGX", "USD", "UYU", "UZS", "VES", "VND", 
    "VUV", "WST", "XAF", "XCD", "XDR", "XOF", "XPF", "YER", "ZAR", "ZMW", 
    "ZWL"
  ];
  

  const navigate = useNavigate(); // Initialize useNavigate

  const handleNext = () => {
    if (!propertyName.trim()) {
      alert("Property name is required!");
      return;
    }

    // Navigate to the Business Details page
    navigate('/business-details'); // Replace '/business-details' with your actual route
  };
  return (
    <div className="create-property-container" style={{ backgroundImage: `url(${background})` }}>
      <div className="left-side"></div>
      <div className="right-side">
        <div className="steps-bar">
          <div className="step active">1</div>
          <div className="line"></div>
          <div className="step">2</div>
          <div className="line"></div>
          <div className="step">3</div>
          <div className="line"></div>
          <div className="step">4</div>
        </div>
        <h1 className="heading">Create a property</h1>
        <p className="description">
          To measure your web and app data, create a property. Each property you create holds all your 
          measurement data for any selection of websites and apps you choose.
        </p>
        <form className="form">
          <label>Property name (Required)</label>
          <input
            type="text"
            placeholder="Enter property name"
            value={propertyName}
            onChange={(e) => setPropertyName(e.target.value)}
          />
          <div className="dropdowns">
            <div className="dropdown">
              <label>Reporting time zone</label>
              <select value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                <option value="">Select time zone</option>
                {timeZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </div>
            <div className="dropdown">
              <label>Currency</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="">Select currency</option>
                {currencies.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button type="button" className="next-button" onClick={handleNext}>
            Next
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateProperty;
