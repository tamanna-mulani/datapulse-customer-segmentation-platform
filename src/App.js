import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Login from './components/LoginPage';
import SignUp from './components/SignUp';
import CreateProperty from './components/CreateProperty';
import BusinessDetails from './components/BusinessDetails';
import ChooseBusinessObjectives from './components/ChooseBusinessObjectives';
import UploadCustomerData from './components/UploadCustomerData';
import Overview from './components/Overview';
import Dashboard from './components/Dashboard';
import ArconeCustomerInsights from './components/CustomerInsight';
import CustomerSegmentation from './components/CustomerSegmentation';
import SettingsPage from "./components/Settings";
const App = () => {
  return (
    <div>
      <Routes>
        {/* Route for Login Page */}
        <Route path="/Login" element={<Login />} />
        
        {/* Route for Sign-Up Page */}
        <Route path="/signup" element={<SignUp />} />
        
        {/* Route for Create-Property Page */}
        <Route path="/create-property" element={<CreateProperty />} />
        <Route path="/business-details" element={<BusinessDetails />} /> 
        <Route path="/choose-business-objective" element={<ChooseBusinessObjectives />} /> 
        <Route path="/upload-customer-data" element={<UploadCustomerData />} /> 
        <Route path="/overview" element={<Overview/>} /> 
        <Route path='/dashboard'element={<Dashboard/>}/>
        <Route path='/customerinsight' element={<ArconeCustomerInsights/>}/>
        <Route path='/customersegmentation' element={<CustomerSegmentation/>}></Route>
        <Route path='/settings' element={<SettingsPage/>}/>
      </Routes>
    </div>
  );
};

export default App;